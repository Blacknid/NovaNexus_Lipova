import { initKinetic } from './kinetic.js';
import { initCinema, velocityBlur } from './cinema.js';
import { smoothWheel } from './interactions.js';
import { initEffects } from './effects.js';
import { createJourney } from './journey.js';
import { initTeamProfiles } from './team.js';

const preference = matchMedia('(prefers-reduced-motion: reduce)');
const motion = {reduced:preference.matches,paused:preference.matches};
const motionButton=document.querySelector('.motion-toggle');
function setMotion(){
  document.documentElement.dataset.motion=motion.paused?'paused':'active';
  motionButton.setAttribute('aria-pressed',String(motion.paused));
  const english=document.documentElement.lang==='en';
  motionButton.title=english
    ? (motion.paused?'Resume automatic animations':'Pause automatic animations')
    : (motion.paused?'Reia animațiile automate':'Pauză pentru animațiile automate');
  motionButton.setAttribute('aria-label',motionButton.title);
  motionButton.querySelector('.motion-label').textContent=english
    ? (motion.paused?'Resume motion':'Pause motion')
    : (motion.paused?'Reia animațiile':'Pauză animații');
  motionButton.querySelector('.motion-icon').textContent=motion.paused?'▷':'Ⅱ';
  document.dispatchEvent(new Event('site:motion'));
}
motionButton.addEventListener('click',()=>{
  motion.paused = !motion.paused;
  motion.reduced = motion.paused && preference.matches;
  setMotion();
});
preference.addEventListener('change',event=>{motion.reduced=event.matches;motion.paused=event.matches;setMotion();});
setMotion();
smoothWheel(motion);
document.documentElement.classList.add('js-ready');
const revealObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{
  if(entry.isIntersecting){entry.target.classList.add('in-view');revealObserver.unobserve(entry.target);}
}),{threshold:.12});
function observeText(){
  for(const node of document.querySelectorAll('.reveal,.club-section h2,.club-section h3,.crew-heading,.component-sheet h1')){
    if(node.classList.contains('in-view'))continue;
    node.classList.add('reveal');
    revealObserver.observe(node);
  }
}
observeText();
document.addEventListener('site:language',observeText);
const journey = createJourney(motion);
const header = document.querySelector('.header');
const progressBar = document.querySelector('.scroll-progress');
const navigation = [...header.querySelectorAll('.nav a')];
function highlightSection() {
  const marker = Math.max(100, innerHeight*.28);
  const section = ['contact','parteneri','jurnal','sezon','atelier','echipa','galerie'].find(id =>
    document.getElementById(id)?.getBoundingClientRect().top <= marker);
  for (const link of navigation) {
    const active = (section === 'echipa' || section === 'galerie') ? link.search === '?pagina=echipa'
      : link.hash === '#' + (section || 'top');
    if (active && !link.hasAttribute('aria-current')) link.setAttribute('aria-current','location');
    if (!active && link.hasAttribute('aria-current')) link.removeAttribute('aria-current');
  }
}
let robot = null, scrollQueued = false;
function updateScroll() {
  scrollQueued = false;
  const total = document.documentElement.scrollHeight - innerHeight;
  progressBar.style.transform = 'scaleX(' + (total > 0 ? scrollY/total : 0) + ')';
  header.classList.toggle('scrolled',scrollY > 25);
  if (document.documentElement.dataset.page !== 'home') return;
  const position = journey.progress();
  highlightSection();
  if (robot) robot.setProgress(position);
  else journey.update(position);
}
const toolbox = document.querySelector('.toolbox');
document.addEventListener('pointerdown', event=>{
  if (!toolbox.contains(event.target)) toolbox.open = false;
});
document.addEventListener('keydown', event=>{
  if (event.key === 'Escape' && toolbox.open) {
    toolbox.open = false;
    toolbox.querySelector('summary').focus();
  }
});
document.addEventListener('site:page',()=>{toolbox.open=false;});
addEventListener('scroll',()=>{if(!scrollQueued){scrollQueued=true;requestAnimationFrame(updateScroll);}},{passive:true});
addEventListener('resize',updateScroll,{passive:true});
document.querySelectorAll('.magnetic').forEach(button=>{
  button.addEventListener('pointermove',event=>{
    if(motion.paused||event.pointerType!=='mouse')return;
    const rect=button.getBoundingClientRect();
    button.style.transform='translate('+(event.clientX-rect.left-rect.width/2)*.1+'px,'+(event.clientY-rect.top-rect.height/2)*.15+'px)';
  });
  button.addEventListener('pointerleave',()=>{button.style.transform='';});
});
document.querySelector('#year').textContent=new Date().getFullYear();
document.addEventListener('site:language',()=>{
  setMotion();
  updateScroll();
});
initTeamProfiles();
initEffects(motion);
initKinetic(motion);
velocityBlur(motion);
updateScroll();
document.addEventListener('site:page',updateScroll);

function firstAppearance(target,initialize){
  const observer=new IntersectionObserver(entries=>{
    if(!entries.some(entry=>entry.isIntersecting))return;
    observer.disconnect();
    initialize();
  },{rootMargin:'180px'});
  observer.observe(target);
}
firstAppearance(document.querySelector('#robot-canvas'),async ()=>{
  try {
    const { initRobot } = await import('./robot.js');
    robot = initRobot(motion,journey);
    if (!robot) {
      const { initDiagram } = await import('./diagram.js');
      robot = initDiagram(journey);
    }
    initCinema(motion,journey,!!robot.renderer);
    updateScroll();
  }
  catch(error){
    console.error('Robot scene unavailable:',error);
    document.querySelector('.scene-fallback').hidden=false;
    document.querySelector('.scene-loading')?.remove();
    document.querySelector('#robot-canvas').dataset.ready='failed';
    document.querySelector('.view-switch').hidden=true;
  }
});
