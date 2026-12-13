import { parts } from './robot-detail.js';
import { slugs } from './pages.js';

export const stacked = matchMedia('(max-width: 1024px) and (orientation: portrait)');
export const systems = ['chassis','wheels','electronics','lift','gripper','intake'];
export const lastChapter = systems.length + 2;
export const clamp = value => Math.min(1,Math.max(0,value));
export function smooth(start,end,value) {
  const x = clamp((value-start)/(end-start));
  return x*x*(3-2*x);
}

export function createJourney(motion) {
  const journey = document.querySelector('.robot-journey');
  const stage = journey.querySelector('.scene-sticky');
  const hero = stage.querySelector('.hero-copy');
  const sheet = stage.querySelector('.engineering-copy');
  const leader = stage.querySelector('.leader');
  const trace = leader.querySelector('path');
  const markers = leader.querySelectorAll('circle');
  const steps = stage.querySelector('.chapter-steps');
  const count = stage.querySelector('.chapter-count');
  const indexText = value => String(value).padStart(2,'0');
  stage.querySelector('.chapter-total').textContent = indexText(lastChapter+1);
  let current = -1;
  let startX = 0, startY = 0;
  let locale = '';
  let previous = -1, paused = null;
  function span() {
    return Math.max(1,journey.offsetHeight - stage.offsetHeight);
  }
  // A changed viewport height also changes the length of the pinned sequence.
  // Keep the exact fraction across a phone rotation, without trapping later sections.
  let previousSpan = 0, fraction = -1;
  document.addEventListener('site:page',()=>{ previousSpan = 0; });
  function progress() {
    revealTitle();
    const length = span();
    if (previousSpan && length !== previousSpan && fraction > 0 && fraction <= 1) {
      window.scrollTo({top:journey.offsetTop + fraction*length, behavior:'instant'});
    }
    previousSpan = length;
    fraction = -journey.getBoundingClientRect().top / length;
    return clamp(fraction)*lastChapter;
  }
  function goTo(index,instant=false) {
    const top = journey.offsetTop + index/lastChapter * span();
    window.scrollTo({top,behavior: instant || motion.paused || motion.reduced ? 'instant' : 'smooth'});
  }
  const nav = Array.from({length:lastChapter+1},(_,i)=>{
    const step = document.createElement('button');
    step.type = 'button';
    step.addEventListener('click',()=>goTo(i));
    steps.append(step);
    return step;
  });
  for (const button of stage.querySelectorAll('[data-explore]')) {
    button.addEventListener('click',()=>goTo(Math.max(1,current+1)));
  }
  function measure() {
    const bounds = sheet.getBoundingClientRect();
    const title = sheet.querySelector('h2').getBoundingClientRect();
    const small = stacked.matches;
    startX = small ? bounds.left + 12 : bounds.right + 4;
    const origin = stage.getBoundingClientRect().top;
    startY = (small ? bounds.bottom+5 : title.top+title.height*.55)-origin;
  }
  const observer = new ResizeObserver(measure);
  observer.observe(stage);
  observer.observe(sheet);
  function chapter(index,lang) {
    const en = lang === 'en';
    const intro = en ? 'The complete robot' : 'Robotul complet';
    const end = en ? 'Our team' : 'Echipa noastră';
    const labels = ['NovaNexus',intro,...systems.map(key=>parts[key][lang][0]),end];
    current = index;
    locale = lang;
    count.textContent = indexText(index+1);
    nav.forEach((button,i)=>{
      button.setAttribute('aria-label',labels[i]);
      button.title = labels[i];
      button.setAttribute('aria-pressed',String(i===index));
      button.classList.toggle('past',i<index);
    });
    const key = systems[index-2];
    const closing = index === lastChapter;
    let title = intro;
    let spec = en ? 'Six integrated systems' : 'Șase sisteme integrate';
    let body = en ? 'Follow the build from the chassis to the gripper. Select a part for a closer look.' :
      'Urmărește construcția de la șasiu până la clește. Selectează o piesă pentru a o vedea de aproape.';
    let caption = en ? 'Assembly' : 'Ansamblu';
    if (key) {
      [title,spec,body] = parts[key][lang];
      caption = (en ? 'System ' : 'Sistem ') + indexText(index-1) + ' / 06';
    } else if (closing) {
      caption = 'NovaNexus · Lipova';
      title = en ? 'One robot. 15 people.' : 'Un robot. 15 oameni.';
      body = '';
      spec = '';
    }
    const link = sheet.querySelector('a');
    link.href = closing ? '?pagina=echipa' : '?pagina=robot'+(key?'&piesa='+slugs[key]:'');
    const diagram = stage.querySelector('#robot-canvas').dataset.ready === 'diagram';
    const action = diagram ? (en?'Component details':'Detalii tehnice') : (en?'Explore in 3D':'Explorează în 3D');
    link.hidden = closing;
    link.textContent = closing ? '' : action;
    sheet.querySelector('.eyebrow').textContent = caption;
    sheet.querySelector('h2').textContent = title;
    sheet.querySelector('strong').textContent = spec;
    sheet.querySelector('.description').textContent = body;
    measure();
    if (index && !motion.paused && !motion.reduced) {
      sheet.getAnimations().forEach(animation=>animation.cancel());
      sheet.animate([{translate:'0 10px',filter:'blur(5px)'},{translate:'0 0',filter:'blur(0px)'}],
        {duration:420,easing:'cubic-bezier(.16,.76,.22,1)'});
    }
  }
  function revealTitle() {
    const visible = scrollY <= 2;
    if (hero.inert === !visible && hero.style.opacity) return;
    hero.inert = !visible;
    hero.style.opacity = visible ? 1 : 0;
    hero.style.translate = visible ? '0 0' : '0 -24px';
  }
  function update(position) {
    const index = Math.round(position);
    const lang = document.documentElement.lang;
    const still = motion.reduced || motion.paused;
    if (position === previous && locale === lang && still === paused) return;
    previous = position;
    paused = still;
    if (index !== current || locale !== lang) chapter(index,lang);
    revealTitle();
    const alpha = !index ? 0 : still ? 1 : 1-smooth(.36,.5,Math.abs(position-index))*.36;
    sheet.style.opacity = alpha;
    sheet.inert = !index;
    leader.style.opacity = systems[index-2] ? alpha : 0;
    stage.style.setProperty('--technical', String(smooth(.12,.62,position)));
  }
  function project(x,y) {
    const small = stacked.matches;
    const elbow = small ? startY+18 : startX + Math.max(8,Math.abs(x-startX)*.27);
    trace.setAttribute('d',small ? 'M'+startX+' '+startY+'V'+elbow+'L'+x+' '+y :
      'M'+startX+' '+startY+'H'+elbow+'L'+x+' '+y);
    for(const circle of markers) {
      circle.setAttribute('cx',x);
      circle.setAttribute('cy',y);
    }
  }
  return { update, project, seek: position => goTo(position,true), refresh() { locale = ""; }, progress };
}
