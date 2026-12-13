import * as THREE from 'three';

// Each table is shared by every instance of the same geometry. Sample triangles
// by area, not vertex count, so a perforated plate is as dense as a flat rail.
function surfaceTable(geometry) {
  const vertices = geometry.attributes.position;
  const index = geometry.index?.array;
  const area = new Float32Array((index?.length ?? vertices.count) / 3);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  let total = 0;
  for (let i = 0; i < area.length; i++) {
    const j = i * 3;
    a.fromBufferAttribute(vertices, index ? index[j] : j);
    b.fromBufferAttribute(vertices, index ? index[j + 1] : j + 1);
    c.fromBufferAttribute(vertices, index ? index[j + 2] : j + 2);
    total += b.sub(a).cross(c.sub(a)).length() * .5;
    area[i] = total;
  }
  const edges = new THREE.EdgesGeometry(geometry,38);
  const segments = edges.attributes.position;
  const contour = [];
  for (let i=0;i<segments.count;i+=2) {
    a.fromBufferAttribute(segments,i);
    b.fromBufferAttribute(segments,i+1);
    const length = a.distanceTo(b);
    if (length>.08) contour.push({from:a.clone(),to:b.clone(),length});
  }
  edges.dispose();
  return { area, total, index, vertices, normals: geometry.attributes.normal, contour };
}

function sample(table, random, point, normal) {
  const { area, total, index, vertices, normals } = table;
  const value = random() * total;
  let lo = 0, hi = area.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (area[mid] < value) lo = mid + 1;
    else hi = mid;
  }
  const j = lo * 3, a = index ? index[j] : j;
  const b = index ? index[j + 1] : j + 1, c = index ? index[j + 2] : j + 2;
  const r = Math.sqrt(random()), u = 1 - r, v = r * random(), w = r - v;
  for (let axis = 0; axis < 3; axis++) {
    point.setComponent(axis, u * vertices.array[3*a+axis] + v * vertices.array[3*b+axis] + w * vertices.array[3*c+axis]);
    normal.setComponent(axis, u * normals.array[3*a+axis] + v * normals.array[3*b+axis] + w * normals.array[3*c+axis]);
  }
}

const vertex = `
  attribute vec3 tint;
  attribute vec3 seed;
  uniform vec2 viewport;
  uniform vec2 pointer, wake, eye;
  uniform float vortex, phase;
  uniform float pressure, clock, intro, density, pixelRatio, convergence;
  varying vec4 pigment;
  void main() {
    vec4 view = modelViewMatrix * vec4(position,1.);
    vec3 n = normalize(normalMatrix * normal);
    float facing = dot(n,normalize(-view.xyz));
    float edge = pow(max(0.,1.-abs(facing)),2.);
    float light = max(0.,dot(n,normalize(vec3(-.5,.9,.42))));
    float key = .55 + .72*light + .54*edge;
    bool contour = seed.z > 1.;
    if (contour) key = 1.23;
    float sparkle = (contour ? 0. : smoothstep(.97,1.,seed.z))*(.6+.4*sin(clock*1.5+seed.x*91.));
    float settle = smoothstep(.16,.86,intro-.14*seed.x);
    float loose = (1.-convergence)*smoothstep(.945,1.,seed.y);
    float drift = loose * loose;
    vec3 impulse = seed * 2. - 1.;
    view.xyz += (1.-settle) * (impulse * vec3(3.8,2.4,1.8) + vec3(1.,.35,0.));
    view.xy += (1.-convergence)*impulse.xy*.006;
    view.x += drift * (impulse.x*1.5 + .72 + .24*sin(view.y*2.+clock*.34));
    view.y += drift * (impulse.z*.94 + .24 + .18*sin(view.x*2.+clock*.48));
    vec4 screen = projectionMatrix * view;
    // Morph the same surface samples out of the three strokes of the N.
    float morph = smoothstep(.14,.86,intro-.14*seed.y);
    float t = fract(seed.x*3.);
    vec2 mark = seed.x < .33333 ? mix(vec2(-.92,-.72),vec2(-.4,.72),t)
      : seed.x < .66667 ? mix(vec2(-.4,.72),vec2(.4,-.72),t)
      : mix(vec2(.4,-.72),vec2(.92,.72),t);
    mark.x += (seed.y-.5)*.39;
    mark += impulse.xy * .22 * sin(3.14159*morph);
    vec2 center = -projectionMatrix[2].xy;
    vec2 emblem = center + mark*min(viewport.x*.35,viewport.y*.45)/viewport;
    screen.xy = mix(emblem*screen.w,screen.xy,morph);
    // Work in CSS pixels so both the pull and the spiral stay round on wide screens.
    float span = min(viewport.x,viewport.y);
    float k = 0.;
    float force = pressure*(1.-convergence)*morph;
    if (force > .001) {
      vec2 delta = (screen.xy/screen.w - pointer)*viewport*.5;
      vec2 trail = (screen.xy/screen.w - wake)*viewport*.5;
      float radius = clamp(.21*span,84.,188.);
      float pull = 1.-smoothstep(.04,1.,length(delta)/radius);
      float lag = 1.-smoothstep(.04,1.26,length(trail)/radius);
      // The trailing, weaker field lets go last. Near the centre, points
      // retain some angular momentum instead of collapsing into a dot.
      vec2 gravity = -delta*pull*(.36+.32*seed.y) - trail*lag*.22;
      gravity += vec2(-delta.y,delta.x)*pull*(.14+.16*seed.x);
      screen.xy += 2.*gravity*force*screen.w/viewport;
      k = (.78*pull+.22*lag)*force;
    }

    float spin = 0.;
    float haze = 0.;
    float radius = 0.;
    if (vortex > 0.) {
      // Stable seeds carry every sample along the same curved path home,
      // even if the robot underneath it is still moving.
      spin = smoothstep(.16*seed.y,.79+.21*seed.y,vortex)*morph;
      vec2 offset = (screen.xy/screen.w - eye)*viewport*.5;
      float turn = spin*(2.2+2.6*seed.y);
      float c = cos(turn), s = sin(turn);
      offset = mat2(c,s,-s,c)*offset;
      // Three narrow streams with a more diffuse halo around each one.
      float arm = 3.*seed.x;
      float across = fract(arm)*2.-1.;
      haze = seed.z*seed.z*seed.z;
      radius = sqrt(seed.y);
      float angle = phase + 2.094395*floor(arm) - 5.7*radius
                  + across*(.10+1.62*haze) + .09*sin(phase+9.*radius);
      vec2 spiral = vec2(cos(angle),sin(angle))*(.045+radius*(.94+.23*haze));
      spiral.y *= .78;
      vec2 path = mix(offset,spiral*span*.34,spin);
      screen.xy = (eye+2.*path/viewport)*screen.w;
    }
    screen.z -= (.00063 + .018 * (k + drift + 1. - settle + spin)) * screen.w;
    screen.z -= .04*(1.-morph)*screen.w;
    gl_Position = screen;
    float scale = clamp(viewport.y / 840.,.82,1.43) * clamp(10./(-view.z),.76,1.3);
    gl_PointSize = pixelRatio * density * scale * (contour ? 1.96 : 1.5+1.26*seed.x+sparkle*1.85);
    vec3 color = tint*key + vec3(.24,.23,.17)*sparkle + vec3(.14,.18,.22)*k;
    float alpha = (.72+.28*seed.z) * (1.-.62*drift) * (.16+.84*settle);
    pigment = vec4(color, contour ? .95*settle : alpha * smoothstep(-.12,.08,facing));
    pigment = mix(vec4(mix(vec3(.95,.95,.93),vec3(.62,.75,.86),seed.x),.24),pigment,morph);
    gl_PointSize *= mix(.64,1.,morph);
    if (spin > 0.) {
      float falloff = 1.-smoothstep(.68,1.,radius);
      vec3 silver = mix(vec3(1.,.98,.93),vec3(.46,.69,.97),haze);
      vec4 dust = vec4(silver*(.67+.33*key),(.62-.43*haze)*falloff);
      pigment = mix(pigment,dust,spin);
      gl_PointSize *= 1.-.44*spin;
    }
  }`;
const fragment = `
  varying vec4 pigment;
  uniform float opacity;
  void main(){
    float distanceToCentre = length(gl_PointCoord-.5);
    float a = (1.-smoothstep(.30,.5,distanceToCentre)) * pigment.a * opacity;
    if(a < .035) discard;
    gl_FragColor = vec4(pigment.rgb,a);
  }`;

export function createPortrait(renderer, objects, pivots, colors, mobile, motion) {
  const compact = mobile || navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4;
  const budget = compact ? 105000 : 238000;
  const tables = new Map(), batches = new Map();
  const instance = new THREE.Matrix4();
  let area = 0, state = 1985;
  function random() {
    state = Math.imul(1664525, state) + 1013904223 >>> 0;
    return state / 4294967296;
  }
  // Bake only the rigid transforms. Points still inherit the real wheel, jaw,
  // lift and assembly pivots, including nested instanced bolts and rollers.
  for (const mesh of objects) {
    const geo = mesh.geometry;
    if (!tables.has(geo)) tables.set(geo, surfaceTable(geo));
    const table = tables.get(geo);
    let pivot = mesh;
    while (!pivots.has(pivot)) pivot = pivot.parent;
    if (!batches.has(pivot)) batches.set(pivot, []);
    const transform = pivot.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
    for (let i = 0; i < (mesh.isInstancedMesh ? mesh.count : 1); i++) {
      const matrix = transform.clone();
      if (mesh.isInstancedMesh) {
        mesh.getMatrixAt(i,instance);
        matrix.multiply(instance);
      }
      batches.get(pivot).push({ table, matrix, material: mesh.material });
      area += table.total;
    }
  }
  const uniforms = {
    viewport: { value: new THREE.Vector2() }, pointer: { value: new THREE.Vector2(-3,0) }, wake: {value:new THREE.Vector2(-3,0)},
    pressure: { value: 0 }, pixelRatio: { value: renderer.getPixelRatio() },
    eye: {value:new THREE.Vector2()}, vortex: {value:0}, phase: {value:0},
    clock: { value: 0 }, intro: { value: 0 }, opacity: { value: 1 },
    convergence: {value:0}, density: { value: compact ? 1.14 : 1 }
  };
  const shader = new THREE.ShaderMaterial({
    uniforms, vertexShader: vertex, fragmentShader: fragment,
    transparent: true, depthWrite: true, toneMapped: false
  });
  const point = new THREE.Vector3(), normal = new THREE.Vector3();
  const clouds = [];
  const edgeStep = compact ? .033 : .018;
  for (const [pivot, surfaces] of batches) {
    let count = 0;
    for (const surface of surfaces) {
      surface.count = Math.max(2,Math.round(surface.table.total / area * budget));
      count += surface.count;
      for (const edge of surface.table.contour) count += Math.ceil(edge.length / edgeStep);
    }
    const geometry = new THREE.BufferGeometry();
    for (const name of ['position','normal','tint','seed']) {
      geometry.setAttribute(name,new THREE.BufferAttribute(new Float32Array(count*3),3));
    }
    const attrs = geometry.attributes;
    let offset = 0;
    for (const {table, matrix, material, count} of surfaces) {
      const tint = colors.get(material) ?? [.95,.83,.77];
      for (let i = 0; i < count; i++,offset++) {
        sample(table,random,point,normal);
        point.applyMatrix4(matrix);
        normal.transformDirection(matrix);
        attrs.position.setXYZ(offset,point.x,point.y,point.z);
        attrs.normal.setXYZ(offset,normal.x,normal.y,normal.z);
        const hue = random() < .045 ? [.86,.91,.96] : tint;
        attrs.tint.setXYZ(offset,...hue);
        attrs.seed.setXYZ(offset,random(),random(),random());
      }
      for (const edge of table.contour) {
        const steps = Math.ceil(edge.length / edgeStep);
        for (let j=0;j<steps;j++,offset++) {
          point.lerpVectors(edge.from,edge.to,j/steps).applyMatrix4(matrix);
          attrs.position.setXYZ(offset,point.x,point.y,point.z);
          attrs.normal.setXYZ(offset,0,1,0);
          attrs.tint.setXYZ(offset,...tint);
          attrs.seed.setXYZ(offset,random(),random()*.8,1.01);
        }
      }
    }
    const cloud = new THREE.Points(geometry,shader);
    cloud.frustumCulled = false;
    pivot.add(cloud);
    clouds.push(cloud);
  }
  const canvas = renderer.domElement;
  const cursor = new THREE.Vector2();
  const holdDuration = 380;
  let visible = true, hovering = false, hold = null, velocity = 0, elapsed = 0;
  function canHold() {
    return !motion.paused && !motion.reduced && uniforms.opacity.value > .5;
  }
  function signal(type, active) {
    const detail = {active,clientX:hold.x,clientY:hold.y,duration:holdDuration};
    canvas.dispatchEvent(new CustomEvent(type,{detail}));
  }
  function endHold() {
    if (!hold) return;
    clearTimeout(hold.timer);
    signal(hold.active ? 'portrait:vortex' : 'portrait:hold',false);
    hold = null;
  }
  function leave() {
    hovering = false;
    endHold();
  }
  function move(event) {
    if (!event.isPrimary) return;
    // Let ordinary drags reach OrbitControls. Only a stationary press wins.
    if (hold && !hold.active && Math.hypot(event.clientX-hold.x,event.clientY-hold.y)>6) endHold();
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    cursor.set(2*(event.clientX-rect.left)/rect.width-1,1-2*(event.clientY-rect.top)/rect.height);
    if (!hovering) { uniforms.pointer.value.copy(cursor); uniforms.wake.value.copy(cursor); }
    hovering = true;
  }
  canvas.addEventListener('pointermove',move);
  canvas.addEventListener('pointerdown',event=>{
    endHold();
    if (!event.isPrimary || event.button!==0) return;
    move(event);
    if (!canHold()) return;
    hold = {x:event.clientX, y:event.clientY, active:false};
    signal('portrait:hold',true);
    hold.timer = setTimeout(()=>{
      if (!canHold()) return endHold();
      signal('portrait:hold',false);
      hold.active = true;
      if (!uniforms.vortex.value) uniforms.eye.value.copy(cursor);
      signal('portrait:vortex',true);
    },holdDuration);
  });
  canvas.addEventListener('pointerup',event=>{
    if (!event.isPrimary) return;
    endHold();
    if (event.pointerType!=='mouse') hovering = false;
  });
  canvas.addEventListener('lostpointercapture',endHold);
  canvas.addEventListener('pointerleave',leave);
  canvas.addEventListener('pointercancel',leave);
  window.addEventListener('blur',leave);
  document.addEventListener('visibilitychange',leave);
  document.addEventListener('site:page',leave);
  document.addEventListener('site:motion',leave);
  return function update(delta, solid, convergence, time) {
    const stopped = motion.reduced || motion.paused;
    elapsed = stopped || solid > .2 ? 1 : Math.min(1,elapsed + delta/2.08);
    if (visible !== (solid < .999)) {
      visible = !visible;
      for (const cloud of clouds) cloud.visible = visible;
    }
    uniforms.opacity.value = 1-solid;
    if (hold && !canHold()) endHold();
    const {vortex,phase,eye,pressure} = uniforms;
    if (!visible || stopped) {
      vortex.value = phase.value = pressure.value = velocity = 0;
    }
    if (!visible) return;
    uniforms.viewport.value.set(canvas.clientWidth,canvas.clientHeight);
    uniforms.pixelRatio.value = renderer.getPixelRatio();
    uniforms.wake.value.lerp(cursor,1-Math.exp(-delta*6));
    uniforms.pointer.value.lerp(cursor,1-Math.exp(-delta*22));
    // Damped impulse, discretized at small steps even on slow displays.
    const steps = stopped ? 0 : Math.ceil(delta*120);
    for (let i=0;i<steps;i++) {
      velocity += ((Number(hovering)-pressure.value)*220 - velocity*19)*delta/steps;
      pressure.value += velocity*delta/steps;
    }
    if (hold?.active) {
      eye.value.lerp(cursor,1-Math.exp(-delta*10));
      vortex.value = Math.min(1,vortex.value+delta/1.12);
    } else {
      // Keep the eye fixed on release, even if the pointer moves away.
      vortex.value = Math.max(0,vortex.value-delta/.95);
    }
    phase.value = vortex.value ? (phase.value+delta*1.35)%(2*Math.PI) : 0;
    uniforms.clock.value = time;
    uniforms.intro.value = elapsed;
    uniforms.convergence.value = convergence;
    return THREE.MathUtils.smoothstep(elapsed,.64,1)*(1-THREE.MathUtils.smoothstep(vortex.value,0,.4));
  };
}
