import * as THREE from 'three';
import { buildRobot } from './robot-model.js';
import { currentPart } from './pages.js';
import { stacked, systems } from './journey.js';

// Without WebGL, draw the model's real silhouettes and hard edges once per chapter.
export function initDiagram(journey) {
  const host = document.querySelector('#robot-canvas');
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  const {root, assemblies, componentMeshes, anchors, wrist} = buildRobot();
  const geometry = new Map(), matrix = new THREE.Matrix4(), point = new THREE.Vector3();
  const wristZ = wrist.position.z;
  host.replaceChildren(canvas);
  host.dataset.ready = 'diagram';
  host.style.cursor = 'default';
  document.querySelector('.view-switch').hidden = true;
  document.querySelector('.part-replay').hidden = true;
  journey.refresh();
  let active = -1;
  function paint() {
    const width = host.clientWidth, height = host.clientHeight;
    if (!width || !height) return;
    const studio = document.documentElement.dataset.page === 'robot';
    const small = studio ? innerWidth <= 760 : stacked.matches;
    const part = studio ? currentPart() : systems[active-2];
    const spread = part ? 1 : 0;
    const pixelRatio = Math.min(2,devicePixelRatio);
    canvas.width = width*pixelRatio;
    canvas.height = height*pixelRatio;
    const intro = !studio && active <= 0;
    const scale = Math.min((intro || small ? .9 : .53)*width/(5.3+spread*1.6),
      (intro ? .63 : studio ? .82 : small ? .39 : .69)*height/(4.8+spread*1.4));
    const x = width*(intro || small ? .5 : studio ? .31 : .695);
    const y = height*(intro ? .585 : studio ? .53 : small ? .66 : .5);
    context.setTransform(pixelRatio,0,0,pixelRatio,x*pixelRatio,y*pixelRatio);
    assemblies.forEach(({group,base,offset})=>group.position.copy(base).addScaledVector(offset,spread));
    wrist.position.z = wristZ+spread*.77;
    root.rotation.set(.38,-.55,0);
    root.position.set(0,-1.7-spread*.48,0).applyEuler(root.rotation);
    root.updateMatrixWorld(true);
    function draw(key,meshes) {
      context.beginPath();
      for (const mesh of meshes) {
        if (!geometry.has(mesh.geometry)) {
          geometry.set(mesh.geometry,new THREE.EdgesGeometry(mesh.geometry,28).attributes.position);
        }
        const edges = geometry.get(mesh.geometry);
        for (let i=0;i<(mesh.isInstancedMesh ? mesh.count : 1);i++) {
          if (mesh.isInstancedMesh) {
            mesh.getMatrixAt(i,matrix);
            matrix.premultiply(mesh.matrixWorld);
          } else matrix.copy(mesh.matrixWorld);
          for (let j=0;j<edges.count;j+=2) {
            point.fromBufferAttribute(edges,j).applyMatrix4(matrix);
            context.moveTo(point.x*scale,-point.y*scale);
            point.fromBufferAttribute(edges,j+1).applyMatrix4(matrix);
            context.lineTo(point.x*scale,-point.y*scale);
          }
        }
      }
      context.strokeStyle = key===part ? '#a5c9ec' : part ? '#a6a7b062' : '#b9b9c0ca';
      context.lineWidth = key===part ? 1.1 : .65;
      context.stroke();
    }
    for (const [key,meshes] of componentMeshes) if (key!==part) draw(key,meshes);
    if (part) {
      draw(part,componentMeshes.get(part));
      const [node,anchor] = anchors[part];
      node.localToWorld(point.fromArray(anchor));
      journey.project(x+point.x*scale,y-point.y*scale);
    }
  }
  new ResizeObserver(paint).observe(host);
  document.addEventListener('site:page',paint);
  document.addEventListener('site:language',paint);
  paint();
  return {
    setProgress(position) {
      const index = Math.round(position);
      journey.update(index);
      if (index===active) return;
      active=index;
      paint();
    }
  };
}
