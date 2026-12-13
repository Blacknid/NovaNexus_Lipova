import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createCameraDirector } from './robot-camera.js';
import { currentPart } from './pages.js';

import { buildRobot } from './robot-model.js';
import { createExhibit, createTrack } from './exhibit.js';
import { smooth as ramp } from './journey.js';

export function initRobot(motion, journey) {
  const container = document.querySelector('#robot-canvas');
  const mobile = () => window.innerWidth <= 760;
  const surface = document.createElement('canvas');
  const config = { antialias: true, alpha: true, powerPreference: 'high-performance' };
  const context = surface.getContext('webgl2',config);
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({ canvas:surface, context, ...config });
  const lowPower = navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4;
  const maxPixels = lowPower ? 1600000 : 3600000;
  renderer.shadowMap.enabled = !mobile() && !lowPower;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const environment = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environmentMap = pmrem.fromScene(environment, .04);
  scene.environment = environmentMap.texture;
  environment.dispose();
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(36, 1, .1, 90);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = .055;
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.minPolarAngle = .25;
  controls.maxPolarAngle = Math.PI * .62;
  renderer.domElement.style.touchAction = 'pan-y';

  const {
    root, materials, componentMeshes, selectable, assemblies, anchors,
    wheels, gears, jaws, carriage, wrist, roller, chassis, electronics, lift, intake, indicatorLights
  } = buildRobot();
  scene.add(root);
  const canvas = renderer.domElement;
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let tap = null;
  canvas.addEventListener('portrait:vortex',({detail})=>{
    tap = null;
    controls.enableRotate = !detail.active;
  });
  canvas.addEventListener('pointerdown', event => {
    tap = event.isPrimary && event.button === 0
      ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
  });
  canvas.addEventListener('pointermove', event => {
    if (tap?.id === event.pointerId && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 6) tap = null;
  });
  canvas.addEventListener('pointercancel', () => { tap = null; });
  canvas.addEventListener('pointerup', event => {
    const start = tap;
    tap = null;
    if (!start || start.id !== event.pointerId || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6) return;
    const rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
    raycaster.setFromCamera(pointer, camera);
    const [hit] = raycaster.intersectObjects(selectable, false);
    if (hit) document.dispatchEvent(new CustomEvent('robot:inspect', { detail: hit.object.userData.part }));
  });

  const ground = new THREE.Mesh(new THREE.CircleGeometry(5.8,96),new THREE.ShadowMaterial({opacity:.34}));
  ground.position.y = -.17;
  ground.rotation.x = -Math.PI/2;
  ground.receiveShadow = true;
  scene.add(ground);
  const dial = new THREE.Group();
  dial.scale.setScalar(.91);
  scene.add(dial);
  const marker = new THREE.Vector3();
  const ticks = [];
  for (let i=0;i<180;i++) {
    const theta = Math.PI*i/90;
    for (const r of [3.38, i%15===0 ? 3.56 : 3.43]) {
      ticks.push(marker.set(Math.cos(theta)*r,-.16,Math.sin(theta)*r).clone());
    }
  }
  dial.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(ticks),
    new THREE.LineBasicMaterial({color:0xaab5be,transparent:true,opacity:.23})));
  for(const radius of [3.32,3.8]){
    const orbit = new THREE.Mesh(new THREE.RingGeometry(radius,radius+.007,180),
      new THREE.MeshBasicMaterial({color:0xabb7be,transparent:true,opacity:radius < 3.5 ? .12 : .055,side:THREE.DoubleSide}));
    orbit.position.y=-.16;
    orbit.rotation.x=-Math.PI/2;
    dial.add(orbit);
  }
  const key=new THREE.DirectionalLight(0xfff4ef,2.6);key.position.set(4,8,5);key.castShadow=true;
  key.shadow.mapSize.set(mobile()?1024:2048,mobile()?1024:2048);key.shadow.camera.left=-7;key.shadow.camera.right=7;key.shadow.camera.top=8;key.shadow.camera.bottom=-5;key.shadow.normalBias=.025;key.shadow.bias=-.0003;scene.add(key);
  const rim=new THREE.DirectionalLight(0xb5c6db,2.3);rim.position.set(-5,3,-4);scene.add(rim);
  const fill=new THREE.DirectionalLight(0xcdd5dc,1.5);fill.position.set(-3,2,6);scene.add(fill);
  scene.add(new THREE.AmbientLight(0xdddddc,.3));
  const pivots = new Set([...assemblies.map(item=>item.group), ...wheels, ...gears,
    ...jaws.map(item=>item.jaw), carriage, roller, wrist]);
  const exhibit = createExhibit({renderer,root,materials,componentMeshes,pivots,motion});
  const wristBase = wrist.position.clone();
  const director = createCameraDirector(camera,controls,container,root,{
    chassis, wheels:wheels.at(-1).parent, electronics, lift, gripper:wrist, intake
  },motion);
  // A few local bounds on the outermost moving parts are enough for the camera.
  const bounds = [
    ...wheels.map(wheel=>[wheel,0,0,0,.57]),
    [lift,0,3.08,.04,.32],
    ...[-1,1].flatMap(sign=>[
      [lift,.98*sign,2.88,0,.2],
      [intake,1.15*sign,.05,.55,.3]
    ])
  ];
  const track = createTrack(camera,controls,director,root,container,anchors,journey,motion,bounds);
  let progress=0, explosion=0, manualExplode=null, run=false, wire=false;
  let visible=true, time=0, last=performance.now(), mode=null, previousGoal=0;
  let selectedPart=null, demoStart=0, stillExtended=false;
  function selectShot(key) {
    selectedPart=key;
    stillExtended=false;
    demoStart=performance.now()+620;
    exhibit.setWire(false);
    director.select(key);
  }
  document.addEventListener('site:page',event=>{
    if(event.detail.page==='robot') selectShot(event.detail.part);
    else if(selectedPart){
      selectedPart=null;
      exhibit.setWire(wire);
      director.leave(event.detail.page!=='home');
    }
  });
  document.addEventListener('robot:replay',()=>{
    stillExtended=!stillExtended;
    demoStart=performance.now();
    if(selectedPart) director.select(selectedPart);
  });
  function resize() {
    const width=container.clientWidth, height=container.clientHeight;
    if (width<1 || height<1) return;
    camera.fov = mobile() ? 42 : 36;
    const ratio = Math.min(devicePixelRatio, mobile() ? 1.4 : 1.7, Math.sqrt(maxPixels/(width*height)));
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    renderer.setSize(width,height,false);
    camera.aspect=width/height;
    camera.updateProjectionMatrix();
    director.resize();
  }
  camera.position.set(6,5.4,8.5);
  controls.target.set(0,1.77,0);
  resize();
  controls.update();
  new ResizeObserver(resize).observe(container);
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;}).observe(container);
  const explodeButton=document.querySelector('#robot-explode');
  const wireButton=document.querySelector('#robot-wire');
  const runButton=document.querySelector('#robot-run');
  const pointsButton=document.querySelector('#robot-points');
  const solidButton=document.querySelector('#robot-solid');
  function setMode(next) {
    mode = next;
    if (next !== 'solid') {
      wire = false;
      exhibit.setWire(false);
      wireButton.setAttribute('aria-pressed','false');
    }
  }
  pointsButton.addEventListener('click',()=>setMode('points'));
  solidButton.addEventListener('click',()=>setMode('solid'));
  explodeButton.addEventListener('click',()=>{manualExplode = explosion < .5;});
  wireButton.addEventListener('click',()=>{
    setMode('solid');
    wire=!wire;
    exhibit.setWire(wire);
    wireButton.setAttribute('aria-pressed',String(wire));
  });
  runButton.addEventListener('click',()=>{
    run=!run;
    runButton.setAttribute('aria-pressed',String(run));
  });
  function resetView() {
    track.reset();
    manualExplode=null;
    run=false;
    setMode(null);
    runButton.setAttribute('aria-pressed','false');
  }
  document.querySelector('#robot-reset').addEventListener('click',resetView);
  document.addEventListener('tour:start',resetView);
  document.querySelector('#rotate-left').addEventListener('click',()=>track.rotate(-1));
  document.querySelector('#rotate-right').addEventListener('click',()=>track.rotate(1));
  document.querySelector('#zoom-in').addEventListener('click',()=>track.zoom(.88));
  document.querySelector('#zoom-out').addEventListener('click',()=>track.zoom(1.12));
  const smooth=(a,b,t)=>a+(b-a)*t;
  const ease=(x)=>x*x*(3-2*x);
  const clamp=(x)=>Math.max(0,Math.min(1,x));
  function demoPose(now) {
    const t=clamp((now-demoStart)/3000);
    const reduced=motion.paused||motion.reduced;
    const travel=reduced?(stillExtended?1:0):ease(clamp(t/.39))*(1-ease(clamp((t-.59)/.4)));
    const spin=reduced?(stillExtended?.9:0):Math.PI*4*(t-Math.sin(t*Math.PI*2)/(Math.PI*2));
    carriage.position.y=selectedPart==='lift'?.72+travel*1.64:1.15;
    jaws.forEach(({jaw,sign})=>jaw.rotation.y=sign*(.06+(selectedPart==='gripper'?travel*.88:0)));
    wrist.rotation.z=selectedPart==='gripper'?-.045*travel:0;
    if(selectedPart==='wheels') wheels.forEach(w=>w.rotation.x=spin);
    if(selectedPart==='intake') {roller.rotation.x=spin;gears.forEach(g=>g.rotation.x=spin);}
    indicatorLights.forEach((led,i)=>{
      const pulse=!reduced && selectedPart==='electronics'?Math.max(0,1-Math.abs(t-(.27+i*.18))/.13):0;
      // Keep the indicator materials self-lit when other metalwork is highlighted.
      led.emissiveIntensity=1.05+pulse*5+(reduced&&stillExtended?1.5:0);

    });
    return selectedPart==='electronics'?.66:selectedPart==='chassis'?travel*.92:0;
  }
  // A paused portrait only needs another frame after input or a resize.
  let dirty = true;
  function invalidate() { dirty = true; }
  for (const type of ['site:motion','site:language','site:page','robot:replay','click']) {
    document.addEventListener(type,invalidate);
  }
  controls.addEventListener('change',invalidate);
  new ResizeObserver(invalidate).observe(container);
  function tick(now){
    requestAnimationFrame(tick);
    const delta=Math.min((now-last)/1000,motion.tour?.active ? .12 : .04);last=now;
    if(!visible||document.hidden)return;
    const active=!motion.paused && !motion.reduced;
    // Once a component demonstration has settled, redraw only for input.
    const resting = selectedPart && now > demoStart + 3500;
    if ((!active || resting) && !dirty && !director.busy) return;
    dirty = false;
    const tour = motion.tour;
    const rolling = tour?.active && tour.playing;
    if(active && (!tour?.active || rolling))time+=delta;
    const lightBlend = motion.paused || motion.reduced ? 1 : 1 - Math.exp(-delta * 5);
    renderer.toneMappingExposure = smooth(renderer.toneMappingExposure, selectedPart ? .88 : .84, lightBlend);
    key.intensity = smooth(key.intensity, selectedPart ? 2.55 : 2.28, lightBlend);
    fill.intensity = smooth(fill.intensity, selectedPart ? .95 : 1.5, lightBlend);
    rim.intensity = smooth(rim.intensity, selectedPart ? 1.8 : 2.3, lightBlend);
    const story = !selectedPart && document.documentElement.dataset.page==='home';
    if (story) progress = track.advance(delta);
    const automatic = ramp(1,1.93,progress)*(1-ramp(7.08,7.96,progress));
    const targetExplosion = selectedPart ? demoPose(now) : manualExplode===null ? automatic : Number(manualExplode);
    const instant = motion.paused || motion.reduced;
    explosion = smooth(explosion,targetExplosion,instant ? 1 : 1-Math.exp(-delta*11));
    if (story) {
      const solid = mode ? mode==='solid' : progress>.54;
      if (solidButton.getAttribute('aria-pressed')!==String(solid)) {
        pointsButton.setAttribute('aria-pressed',String(!solid));
        solidButton.setAttribute('aria-pressed',String(solid));
      }
      if (explodeButton.getAttribute('aria-pressed')!==String(targetExplosion>.5)) {
        explodeButton.setAttribute('aria-pressed',String(targetExplosion>.5));
      }
    }
    assemblies.forEach(({group,base,offset})=>group.position.copy(base).addScaledVector(offset,explosion));
    wrist.position.copy(wristBase);
    wrist.position.z+=explosion*.77;
    if (selectedPart) root.rotation.y=smooth(root.rotation.y,0,instant?1:1-Math.exp(-delta*6));
    if (story) {
      const cue = shot => tour?.active && shot===tour.shot ? tour.travel : 0;
      const speed = run && active ? 2.8 : 0;
      const drive = speed + (rolling ? 4.2*cue(3) : 0);
      const collect = speed*1.8 + (rolling ? 6.7*cue(7) : 0);
      wheels.forEach(w=>w.rotation.x+=delta*drive);
      roller.rotation.x+=delta*collect;
      gears.forEach(g=>g.rotation.x+=delta*collect);
      indicatorLights.forEach((led,i)=>{
        led.emissiveIntensity = 1.05 + cue(4)*(3+2.5*Math.cos(time*7-i*1.5));
      });
      const manualLift = run ? Math.sin(time*1.4)*.65 : 0;
      const open = run ? Math.sin(time*2)*.32 : 0;
      const pose = instant ? 1 : 1-Math.exp(-delta*13);
      carriage.position.y=smooth(carriage.position.y,1.15+manualLift+cue(5)*1.13,pose);
      jaws.forEach(({jaw,sign})=>jaw.rotation.y=smooth(jaw.rotation.y,sign*(.18+open+cue(6)*.68),pose));
      wrist.rotation.z=smooth(wrist.rotation.z,run ? Math.sin(time*.75)*.14 : -.055*cue(6),pose);
      if (!director.busy) track.frame(delta,time,explosion);
    }
    dial.visible = story;
    ground.visible = !!selectedPart || (story && (mode==='solid' || (!mode && progress>.85)));
    exhibit.update(delta,progress,selectedPart,mode,time);
    director.update(now);
    controls.update(delta);
    renderer.render(scene,camera);
    if (story) track.annotate();
  }
  if(document.documentElement.dataset.page==='robot')selectShot(currentPart());
  document.querySelector('.part-replay').disabled=false;
  requestAnimationFrame(tick);
  container.querySelector('.scene-loading')?.remove();
  container.dataset.ready='true';
  let meshes=0;root.traverse(o=>{if(o.isMesh)meshes+=o.isInstancedMesh?o.count:1;});container.dataset.components=String(meshes);
  return {
    setProgress(value) {
      invalidate();
      if (Math.abs(value-previousGoal)>.002) {
        manualExplode=null;
        if(mode!==null) setMode(null);
      }
      previousGoal=value;
      track.setProgress(value);
    },
    renderer, root
  };
}
