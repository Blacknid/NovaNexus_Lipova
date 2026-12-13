const handles = [
  'ms.ria13', 'rpx.andy', 'sanda_gabriela16', '_qqbianca', 'butiseacax',
  'n_alisia17', 'zzd.martin', 'ony.craciunescu', 'rpx_dennis', 'arian_artan23',
  'missdmarina', 'macarie_gabriel', 'luca.drila', 'nicolaetoth', 'iulian_lupu1235'
];

const inks = ['#f5f4f0', '#ddedff', '#e7e5f6'];
export const members = handles.map((handle, index) => {
  const parts = handle.split(/[._]+/).filter(Boolean);
  const initials = parts.length > 1 ? parts[0][0] + parts[1][0] : parts[0].slice(0, 2);
  return {
    id: index + 1,
    number: String(index + 1).padStart(2, '0'),
    handle,
    monogram: initials.toUpperCase(),
    color: inks[index % inks.length],
    url: 'https://www.instagram.com/' + handle + '/'
  };
});

export function teamLabel(ro, en) {
  return document.documentElement.lang === 'en' ? en : ro;
}

let openMember = null;
let panel, closeButton, number, monogram, title, link, opener;

function element(tag, className, parent) {
  const node = document.createElement(tag);
  node.className = className;
  parent.append(node);
  return node;
}

function updateLabels() {
  if (openMember) {
    number.textContent = teamLabel('Membru FTC', 'FTC member') + ' / ' + openMember.number;
    const instagramLabel = teamLabel('Deschide pe Instagram', 'View on Instagram');
    link.textContent = instagramLabel;
    link.setAttribute('aria-label', instagramLabel + ' · @' + openMember.handle);
  }
  closeButton.textContent = '×';
  closeButton.setAttribute('aria-label', teamLabel('Închide profilul', 'Close profile'));
}

let source, closing=false;
const tracks=[];
const still=()=>document.documentElement.dataset.motion==='paused';
const blend=(a,b,t)=>a+(b-a)*t;
function smooth(t){
  t=Math.min(1,Math.max(0,t));
  return t*t*t*(10+t*(-15+6*t));
}

// Sample a continuous arc with independent timing for lift, turn and landing.
// Keep its first pose aligned with the actual orbit, including the hover tilt.
function liftCard(card) {
  if(still() || !card?.offsetWidth || !card.dataset.orbit)return;
  const [offsetX,offsetY,yaw,roll,scale]=card.dataset.orbit.split(',').map(Number);
  const orbit=card.parentElement.getBoundingClientRect();
  const to=panel.getBoundingClientRect();
  const x=orbit.left+orbit.width/2+offsetX-to.left-to.width/2;
  const drift=parseFloat(getComputedStyle(card).translate?.split(' ')[1]) || 0;
  const y=orbit.top+orbit.height/2+offsetY+drift-to.top-to.height/2;
  const foil=card.querySelector('.foil');
  const hover=new DOMMatrix(getComputedStyle(foil).transform);
  const tiltX=Math.atan2(hover.m23,hover.m22)*180/Math.PI;
  const tiltY=Math.atan2(hover.m31,hover.m11)*180/Math.PI;
  const zoom=scale*Math.hypot(hover.m21,hover.m22,hover.m23);
  const sx=card.offsetWidth*zoom/to.width, sy=card.offsetHeight*zoom/to.height;
  const direction=x < -1 ? -1 : 1;
  const lift=Math.min(50,innerHeight*.057);
  const duration=920+Math.min(110,Math.abs(x)*.2);
  source=card;
  const face=panel.querySelector('.member-front');
  // Keep the glass disc round while the surrounding plane grows into a profile.
  const copy=foil.cloneNode(true);
  copy.style.height=to.width*card.offsetHeight/card.offsetWidth+'px';
  copy.style.transformOrigin='top center';
  copy.style.transform='scaleY('+(sx/sy)+')';
  const prism=foil.querySelector('.prism');
  copy.querySelector('.prism').style.transform=getComputedStyle(prism).transform;
  copy.style.setProperty('--facet',getComputedStyle(prism,'::before').transform);
  for(const name of ['--glint','--light-x','--light-y']){
    copy.style.setProperty(name,card.style.getPropertyValue(name));
  }
  face.replaceChildren(copy);
  card.classList.add('in-flight');
  const path=Array.from({length:61},(_,i)=>{
    const t=i/60;
    const move=smooth(t/.94);
    const turn=smooth((t-.075)/.84);
    const expand=smooth(t/.92);
    const arc=Math.sin(Math.PI*move);
    const dx=x*(1-move);
    const dy=y*(1-move)-lift*arc;
    const ry=blend(direction*180+yaw+tiltY,0,turn);
    const rz=roll*(1-move)-direction*2.7*arc;
    const rx=-tiltX*(1-smooth(t/.4))+4*arc;
    const height=blend(sy,1,expand);
    const width=height*blend(sx/sy,1,smooth((turn-.42)/.26));
    return {transform:'translate3d('+dx+'px,'+dy+'px,0) perspective(1550px) rotateY('+ry+'deg) rotateZ('+rz+'deg) rotateX('+rx+'deg) scale('+width+','+height+')'};
  });
  const play=(node,frames)=>{
    const animation=node.animate(frames,{duration,fill:'both'});
    tracks.push(animation);
    return animation;
  };
  const flight=play(panel.querySelector('.member-flip'),path);
  flight.onfinish=()=>{
    if(closing) panel.close();
    else panel.classList.add('landed');
  };
  play(panel.querySelector('.member-profile-inner'),[
    {borderRadius:'50%',offset:0},
    {borderRadius:'50%',offset:.46,easing:'cubic-bezier(.18,.75,.22,1)'},
    {borderRadius:'28px',offset:.94}
  ]);
  // Separate reveals keep the label legible once the surface turns toward us.
  [monogram,number,title,link,closeButton].forEach((node,i)=>{
    const begin=.41+i*.045;
    play(node,[
      {opacity:0,transform:'translateY(12px)',offset:0},
      {opacity:0,transform:'translateY(12px)',offset:begin,easing:'cubic-bezier(.18,.75,.22,1)'},
      {opacity:1,transform:'translateY(0)',offset:begin+.28}
    ]);
  });
  play(panel.querySelector('.member-glint'),[
    {transform:'translateX(-110%)',offset:0},
    {transform:'translateX(-110%)',offset:.44,easing:'ease-in-out'},
    {transform:'translateX(110%)',offset:1}
  ]);
}

function dismiss() {
  if(closing || !panel.open)return;
  if(!tracks.length || still()){panel.close();return;}
  closing=true;
  panel.classList.remove('landed');
  panel.classList.add('returning');
  for(const animation of tracks){
    animation.playbackRate=-1.28;
    animation.play();
  }
}

export function openMemberProfile(member, trigger, card=trigger) {
  if (panel.open) return;
  openMember = member;
  opener = trigger;
  title.textContent = '@' + member.handle;
  monogram.textContent = member.monogram;
  panel.style.setProperty('--member-color', member.color);
  link.href = member.url;
  updateLabels();
  panel.showModal();
  panel.querySelector('.member-profile-inner').scrollTop=0;
  liftCard(card);
  closeButton.focus({preventScroll:true});
}

export function initTeamProfiles() {
  if (panel) return;
  panel = element('dialog', 'member-profile', document.body);
  panel.setAttribute('aria-labelledby', 'member-profile-title');
  const rotor=element('div','member-flip',panel);
  const front=element('div','member-front',rotor);
  front.setAttribute('aria-hidden','true');
  const content = element('div', 'member-profile-inner', rotor);
  closeButton = element('button', 'member-close', content);
  closeButton.type = 'button';
  closeButton.addEventListener('click', dismiss);
  const identity = element('div', 'member-identity', content);
  identity.setAttribute('aria-hidden', 'true');
  element('i','prism',identity);
  monogram = element('span', 'member-monogram', identity);
  element('span','member-glint',identity);
  number = element('p', 'member-number', content);
  title = element('h2', 'member-handle', content);
  title.id = 'member-profile-title';
  link = element('a', 'member-instagram', content);
  link.rel = 'noopener noreferrer';
  panel.addEventListener('click', event => {
    if (event.target === panel) dismiss();
  });
  document.addEventListener('site:page', () => panel.close());
  panel.addEventListener('cancel',event=>{event.preventDefault();dismiss();});
  panel.addEventListener('close', () => {
    for(const animation of tracks.splice(0))animation.cancel();
    closing=false;
    source?.classList.remove('in-flight');
    source=null;
    panel.classList.remove('returning','landed');
    openMember = null;
    if (opener?.isConnected) opener.focus({preventScroll:true});
  });
  document.addEventListener('site:language', updateLabels);
  updateLabels();
}
