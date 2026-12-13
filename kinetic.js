function initHeading(motion) {
  const hero = document.querySelector('.hero-copy');
  const stage = hero?.closest('.scene-sticky');
  if (!stage) return;

  // Keep the original line masks and the heading's unbroken accessible name.
  const slots = [];
  for (const word of hero.querySelectorAll('h1 .line > span')) {
    word.setAttribute('aria-hidden', 'true');
    word.replaceChildren(...[...word.textContent].map(char => {
      const slot = document.createElement('span');
      const letter = document.createElement('span');
      slot.className = 'kinetic-slot';
      letter.className = 'kinetic-letter';
      letter.textContent = char;
      slot.append(letter);
      slots.push(slot);
      return slot;
    }));
  }

  let frame = 0, x, y;
  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    for (const slot of slots) slot.firstChild.removeAttribute('style');
  }
  function move() {
    frame = 0;
    if (hero.inert || motion.paused) return reset();
    // Measure the fixed slots, never the translated letters.
    const bounds = slots.map(slot => slot.getBoundingClientRect());
    bounds.forEach(({left, top, width, height}, i) => {
      const letter = slots[i].firstChild;
      const dx = (x - left - width / 2) / height;
      const dy = (y - top - height / 2) / height;
      const pull = Math.max(0, 1 - (dx * dx + dy * dy) / 1.42) ** 2;
      if (!height || pull < .005) {
        letter.removeAttribute('style');
        return;
      }
      const tx = .026 * dx * pull;
      const ty = (.105 * dy - .035) * pull;
      letter.style.transform = `translate(${tx}em,${ty}em) rotate(${2.8 * dx * pull}deg)`;
      letter.style.setProperty('--tint', `${pull * 72}%`);
    });
  }
  function track(event) {
    if (motion.paused || hero.inert) return;
    x = event.clientX;
    y = event.clientY;
    if (!frame) frame = requestAnimationFrame(move);
  }
  stage.addEventListener('pointermove', track, { passive: true });
  stage.addEventListener('pointerdown', track, { passive: true });
  stage.addEventListener('pointerleave', reset);
  stage.addEventListener('pointercancel', reset);
  window.addEventListener('blur', reset);
  document.addEventListener('site:page', reset);
  document.addEventListener('site:motion', reset);
}

function initSignature(motion) {
  const footer = document.querySelector('.footer');
  if (!footer) return;
  const link = document.createElement('a');
  link.className = 'kinetic-signature';
  link.href = './#top';
  const label = () => link.setAttribute('aria-label', document.documentElement.lang === 'en'
    ? 'NovaNexus, back to top' : 'NovaNexus, înapoi sus');
  label();
  document.addEventListener('site:language', label);
  const word = 'NOVANEXUS';
  const fallback = document.createElement('span');
  fallback.textContent = word;
  link.append(fallback);
  footer.before(link);

  const canvas = document.createElement('canvas');
  const plate = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const ink = plate.getContext('2d');
  if (!ctx || !ink) return;
  canvas.setAttribute('aria-hidden', 'true');
  link.append(canvas);

  // Draw the tracked type once at display resolution, then refract this surface.
  function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 2, 3072 / link.clientWidth);
    const w = Math.round(link.clientWidth * ratio);
    const h = Math.round(link.clientHeight * ratio);
    if (!w || !h) return;
    canvas.width = plate.width = w;
    canvas.height = plate.height = h;
    ink.font = '650 200px Space, sans-serif';
    const glyphs = Array.from(word, char => ink.measureText(char));
    // Optical kerning for Space Grotesk at 200px, including clearance at E/X.
    const tracking = { OV: 15, VA: 21, EX: 5 };
    const positions = [0];
    for (let i = 0; i < word.length - 1; i++) {
      const pair = word.slice(i, i + 2);
      positions.push(positions[i] + glyphs[i].width - (tracking[pair] ?? 12));
    }
    const left = glyphs[0].actualBoundingBoxLeft;
    const width = positions[word.length - 1] + glyphs.at(-1).actualBoundingBoxRight + left;
    const {actualBoundingBoxAscent: up, actualBoundingBoxDescent: down} = ink.measureText(word);
    ink.translate(w * .005, h * .14);
    ink.scale(w * .99 / width, h * .72 / (up + down));
    const metal = ink.createLinearGradient(0, 0, 0, up + down);
    metal.addColorStop(0, '#f3f5f7');
    metal.addColorStop(.52, '#bcc7d4');
    metal.addColorStop(1, '#53616f');
    ink.fillStyle = metal;
    for (let i = 0; i < word.length; i++) ink.fillText(word[i], positions[i] + left, up);
    draw(0, 0, 0);
    link.classList.add('is-painted');
  }

  function draw(x, y, power) {
    const {width: w, height: h} = canvas;
    ctx.clearRect(0, 0, w, h);
    if (power < .002) {
      ctx.drawImage(plate, 0, 0);
      return;
    }
    // Only resample the area within reach of the pointer.
    const center = w * x, radius = w * .23;
    const start = Math.max(0, Math.floor(center - radius));
    const end = Math.min(w, Math.ceil(center + radius));
    if (start > 0) ctx.drawImage(plate, 0, 0, start, h, 0, 0, start, h);
    if (end < w) ctx.drawImage(plate, end, 0, w - end, h, end, 0, w - end, h);
    for (let i = start; i < end; i++) {
      const t = (i - center) / radius;
      const lens = (1 - t * t) ** 3 * power;
      const bend = (.12 * (y - .5) + .038 * Math.sin(t * 6)) * lens;
      ctx.drawImage(plate, i, 0, 1, h, i, h * (bend - .053 * lens), 1, h * (1 + .106 * lens));
    }
    ctx.globalCompositeOperation = 'source-atop';
    const light = ctx.createRadialGradient(center, h * y, 0, center, h * y, radius);
    light.addColorStop(0, '#ffffff');
    light.addColorStop(.32, '#badfffdb');
    light.addColorStop(1, '#789cc200');
    ctx.globalAlpha = power;
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  let visible = false, firstView = true, intro = 0, frame = 0, last = 0;
  let x = 0, y = .5, power = 0, targetX = 0, targetY = .5, targetPower = 0;
  function queue() {
    if (visible && !motion.paused && !frame) frame = requestAnimationFrame(render);
  }
  function render(now) {
    frame = 0;
    const ease = 1 - Math.exp(-Math.min(now - last, 40) / 88);
    last = now;
    if (intro) {
      const progress = Math.min(1, Math.max(0, (now - intro) / 1550));
      draw(-.22 + 1.44 * progress, .46, .74 * Math.sin(Math.PI * progress));
      if (progress < 1) queue();
      else intro = 0;
      return;
    }
    x += (targetX - x) * ease;
    y += (targetY - y) * ease;
    power += (targetPower - power) * ease;
    draw(x, y, power);
    if (Math.abs(power - targetPower) + Math.abs(x - targetX) + Math.abs(y - targetY) > .001) queue();
  }
  function track(event) {
    if (motion.paused) return;
    intro = 0;
    const rect = link.getBoundingClientRect();
    targetX = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    targetY = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
    if (power < .01) { x = targetX; y = targetY; }
    targetPower = 1;
    queue();
  }
  function release() { targetPower = 0; queue(); }
  function stop() {
    cancelAnimationFrame(frame);
    frame = intro = targetPower = power = 0;
    draw(0, 0, 0);
  }
  for (const type of ['pointerenter', 'pointermove', 'pointerdown']) {
    link.addEventListener(type, track, { passive: true });
  }
  link.addEventListener('pointerleave', release);
  link.addEventListener('pointercancel', release);
  document.addEventListener('site:motion', stop);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) return stop();
    if (firstView && !motion.paused) intro = performance.now();
    firstView = false;
    queue();
  }).observe(link);
  new ResizeObserver(resize).observe(link);
  document.fonts.ready.then(resize);
}

export function initKinetic(motion) {
  initHeading(motion);
  initSignature(motion);
}
