// A radial displacement texture bends the previous page towards the rim.
// The colour and highlight layers still work without SVG backdrop filters.
function makeOptics() {
  const size = 160;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const map = ctx.createImageData(size,size);
  for (let i=0;i<size*size;i++) {
    const x = (2*(i%size)+1)/size-1;
    const y = (2*Math.floor(i/size)+1)/size-1;
    const r = Math.hypot(x,y);
    const bend = 116*Math.exp(-((r-.88)**2)/.012) - 42*Math.exp(-((r-.7)**2)/.022);
    map.data.set([128-x*bend,128-y*bend,128,255],i*4);
  }
  ctx.putImageData(map,0,0);
  const defs = document.createElementNS('http://www.w3.org/2000/svg','svg');
  defs.style.cssText = 'position:fixed;width:0;height:0;pointer-events:none';
  defs.setAttribute('aria-hidden','true');
  defs.innerHTML = '<defs><filter id="iris-optics" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">'+
    '<feImage href="'+canvas.toDataURL()+'" result="normal" width="100%" height="100%" preserveAspectRatio="none"/>'+
    '<feDisplacementMap in="SourceGraphic" in2="normal" scale="52" xChannelSelector="R" yChannelSelector="G"/></filter></defs>';
  document.body.append(defs);
}

let lens;
let pending;
export function cancelTransition() {
  if (!pending) return;
  pending.cancel();
  pending = null;
  lens.remove();
}
export async function throughGlass(event, link, change) {
  cancelTransition();
  if (document.documentElement.dataset.motion !== 'active' || !Element.prototype.animate) {
    change();
    return;
  }
  if (!lens) {
    makeOptics();
    lens = document.createElement('div');
    lens.className = 'page-iris';
    lens.setAttribute('aria-hidden','true');
    lens.innerHTML='<div class="iris-glass"></div>';
  }
  const rect = link.getBoundingClientRect();
  const x = event.detail ? event.clientX : rect.width ? rect.left+rect.width/2 : innerWidth*.5;
  const y = event.detail ? event.clientY : rect.height ? rect.top+rect.height/2 : 40;
  const radius = Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
  const size = radius/200;
  const glass = lens.firstChild;
  glass.style.left = x+'px';
  glass.style.top = y+'px';
  document.body.append(lens);
  const scale = value => 'scale('+value+')';
  const clear = 'rgb(15 17 20 / 0)';
  const graphite = 'rgb(15 17 20)';
  const open = pending = glass.animate([
    {transform:scale(.06),opacity:.25,backgroundColor:clear},
    {transform:scale(.18+size*.08),opacity:1,backgroundColor:clear,offset:.21},
    {transform:scale(size*.62),opacity:1,backgroundColor:'rgb(15 17 20 / .29)',offset:.65},
    {transform:scale(size*1.14),opacity:1,backgroundColor:graphite}
  ],{duration:425,easing:'cubic-bezier(.49,.04,.48,.96)',fill:'forwards'});
  try {
    await open.finished;
    if (pending !== open) return;
    change();
    pending = glass.animate([
      {transform:scale(size*1.14),opacity:1,backgroundColor:graphite},
      {transform:scale(size*1.42),opacity:0,backgroundColor:clear}
    ],{duration:370,easing:'cubic-bezier(.2,.68,.23,1)',fill:'forwards'});
    open.cancel();
    await pending.finished;
    cancelTransition();
  } catch (error) {
    if (error.name !== 'AbortError') throw error;
  }
}
