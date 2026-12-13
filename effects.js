import { liquidRail, createAurora } from './interactions.js';
import { members, openMemberProfile } from './team.js';
import { smooth } from './journey.js';

// A shared convex lens. The steep lip bends light more than the centre,
// with slightly different optical travel for each colour of the backdrop.
function installPrism(deck){
  if(!window.SVGFEDisplacementMapElement || !CSS.supports('backdrop-filter','url(#disc-prism)'))return;
  const map=document.createElement('canvas');
  const size=map.width=map.height=192;
  const ctx=map.getContext('2d');
  const normals=ctx.createImageData(size,size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=(2*x+1)/size-1,v=(2*y+1)/size-1;
    const radius=Math.min(1,Math.hypot(u,v));
    const lip=Math.exp(-((radius-.92)**2)/.006);
    const bend=29+92*lip;
    normals.data.set([128-u*bend,128-v*bend,128,255],4*(x+y*size));
  }
  ctx.putImageData(normals,0,0);
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('width','0');
  svg.setAttribute('height','0');
  svg.setAttribute('aria-hidden','true');
  svg.style.position='absolute';
  svg.innerHTML=`<defs><filter id="disc-prism" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feImage href="${map.toDataURL()}" width="100%" height="100%" preserveAspectRatio="none" result="normal"/>
    <feDisplacementMap in="SourceGraphic" in2="normal" xChannelSelector="R" yChannelSelector="G" scale="56"/>
    <feColorMatrix values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="red"/>
    <feDisplacementMap in="SourceGraphic" in2="normal" xChannelSelector="R" yChannelSelector="G" scale="63"/>
    <feColorMatrix values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="green"/>
    <feDisplacementMap in="SourceGraphic" in2="normal" xChannelSelector="R" yChannelSelector="G" scale="70"/>
    <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="blue"/>
    <feBlend in="red" in2="green" mode="screen"/>
    <feBlend in2="blue" mode="screen"/>
  </filter></defs>`;
  document.body.append(svg);
  deck.style.setProperty('--disc-lens','url(#disc-prism)');
}

export function initEffects(motion) {
  const header = document.querySelector('.header');
  header.querySelectorAll('nav').forEach(nav=>liquidRail(nav,motion));
  header.addEventListener('pointermove',event=>{
    const lens = event.target.closest('button,summary');
    if (!lens || motion.paused) return;
    const rect=lens.getBoundingClientRect();
    const u=(event.clientX-rect.left)/rect.width;
    lens.style.setProperty('--gx',100*u+'%');
    lens.style.setProperty('--gy',100*(event.clientY-rect.top)/rect.height+'%');
    lens.style.setProperty('--tilt',(u-.5)*24+'deg');
  });
  const scene=document.querySelector('.sky');
  const stage=scene.querySelector('.sky-stage');
  const deck=scene.querySelector('.spiral');
  deck.inert=true;
  const helix=scene.querySelector('.helix');
  const counter=scene.querySelector('output');
  const [prev,next]=scene.querySelectorAll('.crew-controls button');
  const canvas=scene.querySelector('canvas');
  const ctx=canvas.getContext('2d');
  const aurora=createAurora(stage,ctx,motion);
  const jump=scene.querySelector('.crew-jump');
  jump.onclick=()=>openMemberProfile(members[wrap(Math.round(index))],jump,cards[wrap(Math.round(index))]);
  const n=members.length;
  let index=0, angle=0, automatic=0, lastShown=-1;
  let drag=null, moved=false, active=false, frameId=0, previousTime=0, prismReady=false;
  let width=0,height=0;
  const cards=members.map(member=>{
    const card=document.createElement('button');
    card.type='button';
    card.className='orbit-card';
    card.style.setProperty('--dye',member.color);
    card.style.setProperty('--phase',(-member.id*2.7%6.4)+'s');
    card.innerHTML='<span class="foil" aria-hidden="true"><i class="prism"></i><small>NN / '+member.number+'</small><b>'+member.monogram+'</b><span>@'+member.handle+'</span></span>';
    card.setAttribute('aria-label','@'+member.handle);
    card.addEventListener('click',event=>{
      if (!moved || event.detail===0) openMemberProfile(member,card);
    });
    card.setAttribute('aria-haspopup','dialog');
    function resetTilt(){
      if(!card.classList.contains('lit'))return;
      card.style.removeProperty('--rx');
      card.style.removeProperty('--ry');
      card.style.removeProperty('--glint');
      card.style.removeProperty('--light-x');
      card.style.removeProperty('--light-y');
      card.classList.remove('lit');
    }
    function tilt(e){
      if(motion.paused || (drag && moved))return resetTilt();
      const bounds=card.getBoundingClientRect();
      const x=Math.min(1,Math.max(0,(e.clientX-bounds.left)/bounds.width));
      const y=Math.min(1,Math.max(0,(e.clientY-bounds.top)/bounds.height));
      card.style.setProperty('--rx',(0.5-y)*32+'deg');
      card.style.setProperty('--ry',(x-0.5)*38+'deg');
      card.style.setProperty('--light-x',100*x+'%');
      card.style.setProperty('--light-y',100*y+'%');
      card.style.setProperty('--glint',((x-.5)*95-(y-.5)*48)+'deg');
      card.classList.add('lit');
    }
    card.addEventListener('pointermove',tilt);
    card.addEventListener('pointerdown',tilt);
    for(const type of ['pointerleave','pointercancel','lostpointercapture'])card.addEventListener(type,resetTilt);
    document.addEventListener('site:motion',resetTilt);
    helix.append(card);
    return card;
  });
  const wrap=value=>((value%n)+n)%n;
  function request() {
    if(active && !frameId) frameId=requestAnimationFrame(render);
  }
  function shift(step) {
    index=Math.round(index)+step;
    request();
  }
  prev.onclick=()=>shift(-1);
  next.onclick=()=>shift(1);
  deck.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();
    shift(event.key==='ArrowRight'?1:-1);
    if(helix.contains(event.target)) cards[wrap(Math.round(index))].focus({preventScroll:true});
  });
  helix.addEventListener('pointerdown',event=>{
    if(!event.isPrimary || event.button!==0)return;
    moved=false;
    drag={id:event.pointerId,x:event.clientX,from:index};
  });
  helix.addEventListener('pointermove',event=>{
    if(event.pointerId!==drag?.id)return;
    const distance=drag.x-event.clientX;
    if(!moved && Math.abs(distance)<6)return;
    moved=true;
    helix.setPointerCapture(event.pointerId);
    index=drag.from+distance/Math.min(190,width*.31);
    request();
  });
  function release(event){
    if(event.pointerId!==drag?.id)return;
    drag=null;
    shift(0);
  }
  window.addEventListener('pointerup',release);
  window.addEventListener('pointercancel',release);

  function backdrop(){
    width=stage.clientWidth;
    height=stage.clientHeight;
    if(!width || !height)return;
    aurora.resize(width,height);
    request();
  }
  function render(now){
    frameId=0;
    if(!active || !width || !height)return;
    const dt=Math.min(.06,(now-previousTime)/1000);
    previousTime=now;
    const stopped=motion.paused;
    const solo=document.documentElement.dataset.page==='echipa';
    const p=solo ? 1 : -scene.getBoundingClientRect().top/height;
    canvas.style.opacity=stopped?1:smooth(-.86,.22,p);
    const shown=stopped?1:smooth(.13,.75,p);
    deck.style.opacity=shown;
    deck.inert=shown<.55;
    if(shown && !prismReady){
      installPrism(deck);
      prismReady=true;
    }
    const turn=stopped || solo ? 0:smooth(.63,1.55,p)*3;
    if(!drag && !stopped) index+=Math.round(turn)-automatic;
    automatic=Math.round(turn);
    angle+=(index-angle)*(stopped || drag?1:1-Math.exp(-dt*9));
    if(Math.abs(index-angle)<.001)angle=index;
    const selected=wrap(Math.round(index));
    if(lastShown!==selected){
      cards.forEach((card,i)=>{card.tabIndex=i===selected?0:-1;});
      counter.textContent=members[selected].number+' / '+n;
      lastShown=selected;
    }
    const mobile=width<=760;
    const radius=Math.min(width*(mobile ? .84 : .49),height*.96);
    const centre=wrap(Math.round(angle));
    cards.forEach((card,i)=>{
      const offset=wrap(i-angle+n/2)-n/2;
      card.toggleAttribute('data-centre',i===centre);
      if(Math.abs(offset)>4.69){
        card.style.visibility='hidden';
        return;
      }
      const theta=offset*.49+(1-shown)*1.5;
      const z=Math.cos(theta);
      const depth=.64+.36*z;
      const x=radius*Math.sin(theta)*(.9+.1*z);
      const y=height*(offset*.044+Math.sin(theta)*.01);
      card.style.visibility='visible';
      card.style.zIndex=Math.round(depth*100);
      card.style.opacity=i===centre?1:depth*(1-smooth(1.5,4.7,Math.abs(offset)));
      card.style.setProperty('--bearing',Math.round(24*offset+i*31)+'deg');
      card.dataset.orbit=[x,y,-Math.sin(theta)*48,Math.sin(theta)*9,depth*(.72+.28*shown)].join(',');
      card.style.transform='translate(-50%,-50%) translate3d('+x+'px,'+y+'px,0) perspective(850px) rotateY('+(-Math.sin(theta)*48)+'deg) rotateZ('+Math.sin(theta)*9+'deg) scale('+depth*(.72+.28*shown)+')';
    });
    if(Math.abs(index-angle)>.001)request();
  }
  new ResizeObserver(backdrop).observe(stage);
  new IntersectionObserver(([entry])=>{
    active=entry.isIntersecting;
    deck.classList.toggle('is-visible',active);
    aurora.visible(active);
    if(active)request();
  }).observe(scene);
  document.addEventListener('site:page',()=>{
    if(document.documentElement.dataset.page==='echipa'){
      index=angle=automatic=0;
    }
    request();
  });
  addEventListener('scroll',request,{passive:true});
  let lastPause=motion.paused;
  document.addEventListener('site:motion',()=>{
    if(lastPause===motion.paused)return;
    lastPause=motion.paused;
    if(active && document.documentElement.dataset.page==='home' && deck.style.opacity > .5){
      const offset=motion.paused ? 0 : stage.clientHeight*1.1;
      window.scrollTo({top:scene.offsetTop+offset,behavior:'instant'});
      automatic=motion.paused ? 0 : Math.round(smooth(.63,1.55,1.1)*3);
    }
    request();
  });
}
