import * as THREE from 'three';
import { createPortrait } from './portrait.js';
import { smooth, stacked, systems, lastChapter } from './journey.js';

const { lerp } = THREE.MathUtils;

export function createExhibit({renderer, root, materials, componentMeshes, pivots, motion}) {
  root.updateMatrixWorld(true);
  const palette = new Map([
    [materials.steel, [.85,.87,.89]], [materials.darkSteel, [.51,.56,.61]],
    [materials.black, [.33,.36,.4]], [materials.rubber, [.47,.49,.52]],
    [materials.trim,[.63,.78,.92]], [materials.anodized,[.52,.64,.76]],
    [materials.copper,[.87,.86,.83]], [materials.red,[.64,.68,.71]],
    [materials.glass,[.71,.78,1]], [materials.led,[.96,.97,1]]
  ]);
  const objects = [...componentMeshes.values()].flat();
  const updateCloud = createPortrait(renderer,objects,pivots,palette,innerWidth<761,motion);
  const solid = {value:0};
  const emphasis = new THREE.Color(0x73bcff);
  // Back the silver points with graphite where the title crosses the robot.
  // Keep the depth pass intact when the silhouette dissolves into the vortex.
  const ink = { value:0 };
  const underlay = new THREE.MeshBasicMaterial({toneMapped:false});
  underlay.onBeforeCompile = shader=>{
    shader.uniforms.ink = ink;
    shader.fragmentShader = `uniform float ink;
      void main() { gl_FragColor=vec4(.047,.058,.075,1.)*ink; }`;
  };
  const groups = new Map();
  for (const [part,meshes] of componentMeshes) {
    const copies = new Map();
    for (const mesh of meshes) {
      const original = mesh.material;
      if (!copies.has(original)) {
        const mat = original.clone();
        // Dither opaque surfaces into the same depth buffer as the point cloud.
        // This keeps the electronics behind the rails through the entire reveal.
        mat.onBeforeCompile = shader=>{
          shader.uniforms.reveal = solid;
          shader.fragmentShader = 'uniform float reveal;\n' + shader.fragmentShader.replace(
            '#include <clipping_planes_fragment>',
            `#include <clipping_planes_fragment>
             if (reveal < 1.) {
               float grain = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
               if (grain > reveal) { gl_FragColor=vec4(0.); return; }
             }`
          );
        };
        copies.set(original,mat);
      }
      mesh.material = copies.get(original);
      mesh.userData.finish = mesh.material;
    }
    groups.set(part,copies);
  }
  let drawingMetal = true;
  function setWire(value) {
    for (const copies of groups.values()) {
      for (const mat of copies.values()) mat.wireframe = value;
    }
  }
  function update(delta,position,selected,mode,time) {
    const still = motion.paused || motion.reduced;
    const automatic = smooth(.18,.92,position);
    const target = selected ? 1 : mode === null ? automatic : Number(mode === 'solid');
    solid.value = lerp(solid.value,target,still || mode === null && !selected ? 1 : 1-Math.exp(-delta*9));
    if (Math.abs(solid.value-target)<.001) solid.value=target;
    if (drawingMetal !== (solid.value>0)) {
      drawingMetal = !drawingMetal;
      for (const mesh of objects) mesh.material = drawingMetal ? mesh.userData.finish : underlay;
      renderer.shadowMap.autoUpdate = drawingMetal;
    }
    ink.value = updateCloud(delta,solid.value,mode === 'points' ? 0 : smooth(0,.68,position),time) || 0;
    if (!drawingMetal) return;
    const isolation = selected ? 0 : smooth(1.48,2,position)*(1-smooth(lastChapter-1,lastChapter-.5,position));
    for (const [part,copies] of groups) {
      const distance = Math.abs(position - (systems.indexOf(part)+2));
      const weight = selected ? Number(selected===part)*.18 : 1-smooth(.2,.8,distance);
      const dim = 1-isolation*(1-weight)*.72;
      for (const [src,mat] of copies) {
        mat.color.copy(src.color).lerp(emphasis,weight*.53).multiplyScalar(dim);
        mat.emissive.copy(src.emissive).lerp(emphasis,weight);
        mat.emissiveIntensity = lerp(src.emissiveIntensity,.15,weight)*dim;
        mat.envMapIntensity = dim;
      }
    }
  }
  return { update, setWire };
}

// A reversible track. Index 0 is the portrait, 1 is the complete robot,
// 2–7 isolate the real mechanical systems and 8 brings them back together.
export function createTrack(camera,controls,director,root,container,anchors,journey,motion,bounds) {
  const aim = new THREE.Vector3(), local = new THREE.Vector3();
  const pointer = new THREE.Vector2(), follow = new THREE.Vector2();
  const glow = document.querySelector('.scene-glow');
  const stage = document.querySelector('.scene-sticky');
  const path = [0,.31,.52,.06,.87,1.15,.23,.48,.64];
  const elevation = [0,.08,.19,.02,.37,.03,.13,.06,.09];
  let cinema = 0, pan = 0;
  let orbit = false, lastPosition = 0, zoom = 1, rotation = 0;
  let position = 0, requested = 0, initial = true;
  controls.addEventListener('start',()=>{orbit=true;});
  document.addEventListener('site:page',()=>{initial=true;});
  stage.addEventListener('pointermove',event=>{
    if (motion.paused || motion.reduced) return;
    const x = event.clientX/innerWidth, y = event.clientY/innerHeight;
    pointer.set(x-.5,y-.5);
    glow.style.setProperty('--x',x*100+'%');
    glow.style.setProperty('--y',y*100+'%');
  });
  stage.addEventListener('pointerleave',()=>pointer.set(0,0));
  function trackValue(values) {
    const i = Math.floor(position);
    return lerp(values[i],values[Math.min(lastChapter,i+1)],smooth(.12,.88,position-i));
  }
  function advance(delta) {
    const still = motion.paused || motion.reduced;
    const goal = still ? Math.round(requested) : requested;
    const blend = initial || still ? 1 : 1-Math.exp(-delta*13);
    position = lerp(position,goal,blend);
    if (Math.abs(position-goal) < .001) position = goal;
    if (initial || Math.round(position)!==Math.round(lastPosition)) {
      container.dataset.chapter = String(Math.round(position));
    }
    initial = false;
    lastPosition = position;
    journey.update(position);
    return position;
  }
  // Fit the moving bounds inside the usable part of the perspective frustum.
  // This keeps the wheels and intake clear of the controls even mid-orbit.
  const right = new THREE.Vector3(), up = new THREE.Vector3(), back = new THREE.Vector3();
  function safeDistance(azimuth,angle,room,height,tangent) {
    right.set(Math.cos(azimuth),0,-Math.sin(azimuth));
    back.set(Math.sin(azimuth)*Math.cos(angle),Math.sin(angle),Math.cos(azimuth)*Math.cos(angle));
    up.crossVectors(back,right);
    const vertical = Math.min(.707,1-(height < 575 ? 127 : 193)/height);
    const xFit = 1/(tangent*camera.aspect*room);
    const yFit = 1/(tangent*Math.max(.47,vertical));
    const xRadius = Math.hypot(1,xFit), yRadius = Math.hypot(1,yFit);
    let farthest = 0;
    for (const [part,x,y,z,r] of bounds) {
      part.localToWorld(local.set(x,y,z)).sub(aim);
      const depth = local.dot(back);
      farthest = Math.max(farthest,
        depth + Math.abs(local.dot(right))*xFit + r*xRadius,
        depth + Math.abs(local.dot(up))*yFit + r*yRadius);
    }
    return farthest;
  }
  function frame(delta,time,spread) {
    const still = motion.paused || motion.reduced;
    const portrait = stacked.matches;
    const zoomIn = smooth(.12,1,position);
    const focus = smooth(1.45,2,position)*(1-smooth(7,8,position));
    const yaw = trackValue(path);
    const pitch = trackValue(elevation);
    const ease = still ? 1 : 1-Math.exp(-delta*8);
    const tour = motion.tour;
    if (still || tour?.active) follow.set(0,0);
    else follow.lerp(pointer,ease);
    cinema = lerp(cinema,tour?.active ? 1 : 0,ease);
    pan = lerp(pan,tour?.active ? Math.sin(tour.time*.74-1.6) : 0,ease);
    const height = container.clientHeight;
    const compact = portrait && height < 740;
    const dolly = cinema*focus*(compact ? .22 : portrait ? .6 : 1);
    const idle = still ? 0 : Math.sin(time*.49)*.045;
    root.rotation.y = lerp(root.rotation.y,rotation+yaw+idle+follow.x*.14+pan*.27,ease);
    // Keep room for the story panel, exploded intake and bottom controls.
    const layout = smooth(.015,.61,position);
    const room = lerp(.93,portrait ? .94 : container.clientWidth < 960 ? .525 : .56,layout);
    const usable = portrait ? THREE.MathUtils.clamp((height-340)*.86/height,.27,.43)
      : height < 575 ? .55 : .62;
    const fitWidth = (5.48+spread*1.72)/(camera.aspect*room);
    const fitHeight = (4.72 + spread*1.62)/lerp(portrait ? .56 : .63,usable,layout);
    const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov*.5));
    const radius = Math.max(fitWidth,fitHeight)/(2*tangent);
    let distance = radius*(1-zoomIn*.043+focus*.015-dolly*(.145+.035*pan)-cinema*.024);
    const y = 1.58 + spread*.38;
    aim.set(0,y,0);
    if (focus>0) {
      for (const [index,key] of systems.entries()) {
        const weight = 1-smooth(.12,.88,Math.abs(position-index-2));
        if (weight<=0) continue;
        const [node,target] = anchors[key];
        node.localToWorld(local.fromArray(target));
        aim.x += local.x*weight*dolly*.27;
        aim.y += (local.y-y)*weight*(.052+dolly*.23);
        aim.z += local.z*weight*dolly*.27;
      }
    }
    const azimuth = .62;
    const angle = .347 + pitch + follow.y*.085 + pan*.065;
    if (!orbit) {
      if (!portrait && cinema>.001) {
        const min = safeDistance(azimuth,angle,room,height,tangent);
        distance += Math.max(0,min-distance)*cinema;
      }
      distance *= zoom;
      controls.target.lerp(aim,ease);
      local.set(Math.sin(azimuth)*Math.cos(angle),Math.sin(angle),Math.cos(azimuth)*Math.cos(angle));
      camera.position.lerp(local.multiplyScalar(distance).add(aim),ease);
    }
    const vertical = compact ? -107/height : -.135;
    director.frame(portrait ? 0 : -.195*layout,lerp(-.085,portrait ? vertical : -.002,layout));
  }
  function annotate() {
    const key = systems[Math.round(position)-2];
    if (!key) return;
    const [node,target] = anchors[key];
    node.localToWorld(local.fromArray(target)).project(camera);
    journey.project((local.x+1)*container.clientWidth/2,(1-local.y)*container.clientHeight/2);
  }
  return {
    advance, frame, annotate,
    setProgress(value) {
      if (Math.abs(requested-value)>.001) {
        orbit = false;
        zoom = 1;
        rotation = 0;
      }
      requested = value;
    },
    reset() { orbit = false; rotation = 0; zoom = 1; },
    rotate(direction) { rotation += direction*Math.PI/12; },
    zoom(factor) {
      if (orbit) camera.position.sub(controls.target).multiplyScalar(factor).clampLength(4,32).add(controls.target);
      else zoom = THREE.MathUtils.clamp(zoom*factor,.48,1.9);
    }
  };
}
