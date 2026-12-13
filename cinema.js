import { clamp, smooth, lastChapter } from './journey.js';

// Each cut has a travelling camera, then a short mechanical demonstration.
// Driving the real scroll position means the user resumes at the same shot.
export function initCinema(motion, journey, webgl) {
  const panel = document.querySelector('.tour');
  const play = panel.querySelector('.tour-play');
  const stop = panel.querySelector('.tour-stop');
  const label = play.querySelector('span');
  const track = panel.querySelector('.tour-track');
  const stage = document.querySelector('.scene-sticky');
  const tour = motion.tour = { active:false, playing:false, time:0, shot:0, travel:0 };
  const beat = 4.25, move = 1.65, lead = .8;
  const duration = lead + (lastChapter-1)*beat + move + 1.6;
  let request = 0, last = 0, start = 0;
  function paint() {
    const en = document.documentElement.lang === 'en';
    const name = en ? 'Cinematic tour' : 'Tur cinematic';
    const action = tour.playing ? (en ? 'Pause' : 'Pauză') : (en ? 'Resume' : 'Continuă');
    panel.hidden = motion.paused || motion.reduced;
    panel.classList.toggle('playing',tour.playing);
    panel.classList.toggle('running',tour.active);
    stop.hidden = !tour.active;
    label.textContent = tour.active ? action : name;
    play.title = tour.active ? action+' · '+name : name;
    play.setAttribute('aria-label',play.title);
    stop.title = en ? 'Exit tour (Esc)' : 'Închide turul (Esc)';
    stop.setAttribute('aria-label',stop.title);
  }
  function finish() {
    if (!tour.active) return;
    cancelAnimationFrame(request);
    tour.active = tour.playing = false;
    track.style.strokeDashoffset = 1;
    paint();
  }
  function advance(now) {
    if (!tour.playing) return;
    tour.time += Math.max(0,Math.min(.12,(now-last)/1000));
    last = now;
    const t = Math.max(0,tour.time-lead);
    const step = Math.min(lastChapter-1,Math.floor(t/beat));
    const local = t - step*beat;
    const position = step + smooth(0,move,local);
    tour.shot = step+1;
    tour.travel = smooth(move-.1,move+1,local)*(1-smooth(beat-1.42,beat-.12,local));
    journey.seek(position);
    track.style.strokeDashoffset = 1-clamp((tour.time-start)/(duration-start));
    if (tour.time < duration) request = requestAnimationFrame(advance);
    else finish();
  }
  play.addEventListener('click',()=>{
    if (!tour.active) {
      const current = journey.progress();
      // Start partway through if a visitor has already been exploring.
      const index = current >= lastChapter-.5 ? 0 : Math.floor(current);
      const mix = index === 0 && current >= lastChapter-.5 ? 0 : current-index;
      const inverse = .5-Math.sin(Math.asin(1-2*mix)/3);
      start = index || mix ? lead + index*beat + inverse*move : 0;
      tour.time = start;
      tour.active = true;
      document.dispatchEvent(new Event('tour:start'));
    }
    tour.playing = !tour.playing;
    if (tour.playing) {
      last = performance.now();
      request = requestAnimationFrame(advance);
    } else cancelAnimationFrame(request);
    paint();
  });
  stop.addEventListener('click',()=>{ finish(); play.focus({preventScroll:true}); });
  window.addEventListener('wheel',finish,{passive:true,capture:true});
  window.addEventListener('touchmove',finish,{passive:true,capture:true});
  document.addEventListener('pointerdown',event=>{
    if (!panel.contains(event.target) && !event.target.closest('.header-tools')) finish();
  },true);
  stage.addEventListener('click',event=>{ if (!panel.contains(event.target)) finish(); },true);
  window.addEventListener('keydown',event=>{
    if (!tour.active) return;
    if (event.key === 'Escape') {
      finish();
      play.focus({preventScroll:true});
    } else if (['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' '].includes(event.key)
      && !event.target.closest('button,summary,a')) finish();
  });
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden && tour.playing) {
      cancelAnimationFrame(request);
      tour.playing = false;
      paint();
    }
  });
  document.addEventListener('site:page',finish);
  document.addEventListener('site:motion',()=>{
    if (motion.paused || motion.reduced) finish();
    paint();
  });
  paint();
  if (webgl) initHold(stage);
}

function initHold(stage) {
  const host = stage.querySelector('#robot-canvas');
  const canvas = host.querySelector('canvas');
  const ring = document.createElement('div');
  ring.className = 'hold-ring';
  ring.setAttribute('aria-hidden','true');
  ring.innerHTML = '<svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="23" pathLength="1"/></svg>';
  host.append(ring);
  canvas.addEventListener('portrait:hold',({detail})=>{
    if (detail.active) {
      const bounds = host.getBoundingClientRect();
      ring.style.left = (detail.clientX-bounds.left)+'px';
      ring.style.top = (detail.clientY-bounds.top)+'px';
      ring.style.setProperty('--hold',detail.duration+'ms');
    }
    ring.classList.toggle('holding',detail.active);
  });
  canvas.addEventListener('portrait:vortex',({detail})=>ring.classList.toggle('burst',detail.active));
}

// Only moving artwork is softened. Labels, navigation and inputs stay sharp.
// Apply filters to visible surfaces only, and release the layer once at rest.
export function velocityBlur(motion) {
  const visible = new Set();
  const observer = new IntersectionObserver(entries=>{
    for (const {target,isIntersecting} of entries) {
      if (isIntersecting) visible.add(target);
      else {
        visible.delete(target);
        target.style.removeProperty('--speed-blur');
      }
    }
  });
  const targets = '.robot-canvas,.helix,.process-graphic,.kinetic-signature,.club-section h2,.hero-copy h1';
  function watch() {
    for (const el of visible) if (!el.isConnected) visible.delete(el);
    document.querySelectorAll(targets).forEach(el=>observer.observe(el));
  }
  watch();
  document.addEventListener('site:language',watch);
  let frame=0, y=scrollY, previous=0, amount=0;
  function draw(now) {
    const elapsed = Math.max(8,now-previous);
    const dy = Math.abs(scrollY-y);
    previous=now;
    y=scrollY;
    const speed = dy > innerHeight*.75 ? 0 : dy/Math.min(32,elapsed);
    const goal = 2.85*smooth(.28,3.8,speed);
    amount += (goal-amount)*(1-Math.exp(-elapsed/(amount<goal ? 24 : 63)));
    if (amount < .04) amount=0;
    for (const el of visible) {
      if (amount) el.style.setProperty('--speed-blur','blur('+amount.toFixed(2)+'px)');
      else el.style.removeProperty('--speed-blur');
    }
    frame = amount ? requestAnimationFrame(draw) : 0;
  }
  function clear() {
    cancelAnimationFrame(frame);
    frame=previous=amount=0;
    y=scrollY;
    visible.forEach(el=>el.style.removeProperty('--speed-blur'));
  }
  document.addEventListener('site:page',clear);
  document.addEventListener('site:motion',clear);
  window.addEventListener('scroll',()=>{
    if (motion.reduced || motion.paused || motion.tour?.active) { y=scrollY; return; }
    if (!frame) {
      previous=performance.now()-16;
      frame=requestAnimationFrame(draw);
    }
  },{passive:true});
}
