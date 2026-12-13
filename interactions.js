// Smooth coarse wheel steps while preserving touch, trackpad and browser zoom.
export function smoothWheel(motion){
  let frame=0, target=0, position=0, last=0, written=0;
  function cancel(){
    cancelAnimationFrame(frame);
    frame=0;
  }
  function advance(now){
    if(motion.paused || Math.abs(scrollY-written)>1){cancel();return;}
    const dt=Math.max(1,Math.min(50,now-last));
    last=now;
    position+=(target-position)*(1-Math.exp(-dt/76));
    const done=Math.abs(target-position)<.65;
    window.scrollTo({top:done?target:position,behavior:'instant'});
    written=scrollY;
    frame=done?0:requestAnimationFrame(advance);
  }
  function wheel(e){
    if(!e.cancelable || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey ||
       e.deltaX || !e.deltaY || motion.paused || document.documentElement.dataset.page!=='home' ||
       (!e.deltaMode && Math.abs(e.deltaY)<48) ||
       e.target.closest('dialog,textarea,select,.section-menu,.robot-toolbar,[contenteditable]')){
      cancel();return;
    }
    const max=document.documentElement.scrollHeight-innerHeight;
    if(max<=0)return;
    const dy=e.deltaY*(e.deltaMode===1?22:e.deltaMode===2?innerHeight:1);
    if(!frame || (target-position)*dy<0 || Math.abs(scrollY-written)>1){
      target=position=written=scrollY;
      last=performance.now();
    }
    target=Math.min(max,Math.max(0,target+dy));
    e.preventDefault();
    if(!frame)frame=requestAnimationFrame(advance);
  }
  window.addEventListener('wheel',wheel,{passive:false});
  for(const type of ['pointerdown','keydown','touchstart','resize','hashchange','popstate','blur'])
    window.addEventListener(type,cancel,{passive:true,capture:true});
  for(const type of ['site:page','site:motion','visibilitychange','click'])
    document.addEventListener(type,cancel,true);
}

// The displacement vectors follow the normal of a rounded glass edge.
// Only the background passes through the filter, leaving navigation text sharp.
function glassFilter(vertical){
  const w=vertical?220:92,h=40;
  const map=document.createElement('canvas');
  map.width=w;map.height=h;
  const ctx=map.getContext('2d'), pixels=ctx.createImageData(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const dx=x+.5-Math.max(h/2,Math.min(w-h/2,x+.5));
    const dy=y+.5-h/2;
    const length=Math.hypot(dx,dy)||1;
    const edge=Math.min(1,length/(h/2));
    const strength=108*edge**3;
    pixels.data.set([128-dx/length*strength,128-dy/length*strength,128,255],4*(y*w+x));
  }
  ctx.putImageData(pixels,0,0);
  const id=vertical?'menu-glass':'nav-glass';
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('width','0');svg.setAttribute('height','0');
  svg.style.position='absolute';
  svg.setAttribute('aria-hidden','true');
  svg.innerHTML='<defs><filter id="'+id+'" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">'+
    '<feImage href="'+map.toDataURL()+'" width="100%" height="100%" preserveAspectRatio="none" result="normal"/>'+
    '<feDisplacementMap in="SourceGraphic" in2="normal" scale="16" xChannelSelector="R" yChannelSelector="G"/></filter></defs>';
  document.body.append(svg);
  return 'url(#'+id+')';
}

// One moving surface per navigation rail, including the vertical menu.
export function liquidRail(rail, motion) {
  const vertical = rail.classList.contains('section-menu');
  const lens=document.createElement('i');
  lens.className='liquid-lens';
  lens.setAttribute('aria-hidden','true');
  if(window.SVGFEDisplacementMapElement && CSS.supports('backdrop-filter','url(#glass)')){
    lens.style.backdropFilter=glassFilter(vertical)+' blur(1.2px) saturate(165%)';
  }
  rail.prepend(lens);
  const links=[...rail.querySelectorAll('a')];
  let tracking=false, frame=0, target=null, current=null, last=0;
  function animate(now){
    frame=0;
    if(!target)return;
    const k=motion.paused ? 1 : 1-Math.exp(-Math.min(now-last,60)*.022);
    last=now;
    let distance=0;
    for(const key of ['x','y','w','h']){
      current[key]+=(target[key]-current[key])*k;
      distance+=Math.abs(target[key]-current[key]);
    }
    const stretch=Math.min(.35,distance*.002);
    lens.style.width=current.w+'px';
    lens.style.height=current.h+'px';
    lens.style.transform='translate3d('+(current.x-current.w/2)+'px,'+(current.y-current.h/2)+'px,0) scale('+
      (vertical?1-stretch*.4:1+stretch)+','+(vertical?1+stretch:1-stretch*.4)+')';
    if(distance>.08)frame=requestAnimationFrame(animate);
  }
  function place(link,event){
    lens.hidden=!link;
    if(!link)return;
    const w=link.offsetWidth,h=link.offsetHeight;
    let x=link.offsetLeft+w/2,y=link.offsetTop+h/2;
    if(!event){
      lens.style.setProperty('--gx','36%');
      lens.style.setProperty('--gy','10%');
    }
    if(event){
      const rect=rail.getBoundingClientRect();
      const px=event.clientX-rect.left-rail.clientLeft+rail.scrollLeft;
      const py=event.clientY-rect.top-rail.clientTop+rail.scrollTop;
      lens.style.setProperty('--gy',Math.max(0,Math.min(100,50+100*(py-y)/h))+'%');
      lens.style.setProperty('--gx',Math.min(95,Math.max(5,50+100*(px-x)/w))+'%');
      if(!motion.paused){
        if(vertical)y=Math.max(h/2+6,Math.min(rail.scrollHeight-h/2-6,py));
        else x=Math.max(w/2+4,Math.min(rail.clientWidth-w/2-4,px));
      }
    }
    target={x,y,w,h};
    if(!current)current={...target};
    if(!frame)frame=requestAnimationFrame(animate);
  }
  function reset(){
    if(!tracking)place(rail.querySelector('a:focus-visible') || rail.querySelector('[aria-current]'));
  }
  rail.addEventListener('pointermove',event=>{
    if(event.pointerType==='touch')return;
    tracking=true;
    const axis=vertical?'y':'x';
    const point=vertical?event.clientY:event.clientX;
    let closest,minimum=Infinity;
    for(const a of links){
      const r=a.getBoundingClientRect();
      const d=Math.abs(point-r[axis]-(vertical?r.height:r.width)/2);
      if(d<minimum){minimum=d;closest=a;}
    }
    place(closest,event);
  });
  rail.addEventListener('pointerleave',()=>{tracking=false;reset();});
  rail.addEventListener('focusin',event=>place(event.target));
  rail.addEventListener('focusout',()=>requestAnimationFrame(reset));
  new ResizeObserver(reset).observe(rail);
  new MutationObserver(reset).observe(rail,{attributes:true,subtree:true,attributeFilter:['aria-current'],characterData:true});
  reset();
}


// Paint a continuous ribbon field separately from the interactive card layout.
export function createAurora(stage,ctx,motion) {
  const canvas=ctx.canvas;
  let visible=false, frame=0, last=0, phase=0, background;
  let x=.5,y=.52,tx=x,ty=y,energy=0,until=0;
  function start(){
    if(visible && !document.hidden && background && !frame)frame=requestAnimationFrame(draw);
  }
  function follow(e){
    if(motion.paused)return;
    const rect=stage.getBoundingClientRect();
    tx=(e.clientX-rect.left)/rect.width;
    ty=(e.clientY-rect.top)/rect.height;
    until=performance.now()+650;
    start();
  }
  stage.addEventListener('pointermove',follow);
  stage.addEventListener('pointerdown',follow);
  stage.addEventListener('pointerleave',()=>{until=0;});
  document.addEventListener('visibilitychange',start);
  document.addEventListener('site:motion',start);

  function resize(width,height){
    const scale=Math.min(1.3,devicePixelRatio,1400/width,1100/height);
    const w=canvas.width=Math.round(width*scale),h=canvas.height=Math.round(height*scale);
    background=document.createElement('canvas');
    background.width=w;
    background.height=h;
    const g=background.getContext('2d');
    const base=g.createLinearGradient(0,0,0,h);
    ['#0e0f11','#131518','#191d22','#131518','#0e0f11'].forEach((c,i)=>base.addColorStop(i/4,c));
    g.fillStyle=base;
    g.fillRect(0,0,w,h);
    for(let i=1;i<w*.3;i++){
      g.fillStyle=i%6?'#d0d5da32':'#c7d7e855';
      g.fillRect((i*.618034%1)*w,(i*.1234+i*i*.07871)%1*h,i%9?1:1.6,1.3);
    }
    start();
  }

  function draw(now){
    frame=0;
    if(!visible || document.hidden)return;
    if(!motion.paused && now-last<30){start();return;}
    const dt=Math.min(.06,(now-last)/1000);
    last=now;
    const still=motion.paused;
    if(!still)phase+=dt*.46;
    const ease=1-Math.exp(-dt*5);
    x+=(tx-x)*ease;
    y+=(ty-y)*ease;
    energy=still?0:energy+((now<until?1:0)-energy)*ease;
    const w=canvas.width,h=canvas.height;
    ctx.globalCompositeOperation='source-over';
    ctx.drawImage(background,0,0);
    ctx.globalCompositeOperation='lighter';
    for(let layer=0;layer<3;layer++){
      const path=new Path2D();
      const direction=layer===1?-1:1;
      const t=phase*direction+layer*2.15;
      const color=['78,100,124','87,105,125','100,106,112'][layer];
      for(let i=-38;i<=158;i++){
        const u=i/120;
        const distance=u-x;
        const influence=energy*Math.exp(-distance*distance*13);
        const wave=.47+layer*.048+.136*Math.sin(5.4*u+t)+.052*Math.sin(9*u-t*.8);
        const v=wave+(y-wave)*influence*.64+.042*influence*Math.sin(16*distance-phase*4);
        path.lineTo(u*w,v*h);
      }
      for(const [size,a] of [[.32,.014],[.24,.018],[.17,.022],[.12,.025],[.08,.031],[.053,.038],[.031,.045],[.017,.06],[.007,.085],[.002,.17]]){
        ctx.lineWidth=Math.max(1,size*h);
        ctx.strokeStyle='rgba('+color+','+(a*(layer===2 ? .18 : .48))+')';
        ctx.stroke(path);
      }
    }
    if(energy>.01){
      const glow=ctx.createRadialGradient(x*w,y*h,0,x*w,y*h,.48*h);
      glow.addColorStop(0,'rgba(159,177,196,'+energy*.26+')');
      glow.addColorStop(.36,'rgba(73,94,115,'+energy*.24+')');
      glow.addColorStop(1,'rgba(73,94,115,0)');
      ctx.fillStyle=glow;
      ctx.fillRect(0,0,w,h);
    }
    if(!still)start();
  }
  return {resize,visible(value){visible=value;start();}};
}
