
// captions: words arrive one at a time, like film subtitles
$$('.cap h1,.cap h2').forEach(h=>{
  const txt=h.textContent.trim();h.setAttribute('aria-label',txt);h.textContent='';
  txt.split(/[ \n\t]+/).forEach((w,i)=>{const s=D.createElement('span');s.className='w';s.style.setProperty('--i',i);s.setAttribute('aria-hidden','true');s.textContent=w;h.appendChild(s);h.appendChild(D.createTextNode(' '));});
});

/* ---------- film timeline ----------
   tau runs 0..5 across the five chapters of the pinned film, then 5..6 while the end card scrolls in:
   0 head close-up, 1 x-ray and the tour of its parts, 2 camera wall, 3 release and flight, 4 city, 5 landing. */
const film=$('#film'),endEl=$('#briefing');
const CH=film.dataset.ch.split(',').map(Number),CUM=[0];CH.forEach(c=>CUM.push(CUM[CUM.length-1]+c));
const NCH=CH.length;
root.style.setProperty('--len',CUM[NCH]+1);
let tau=0,ptau=-1,endK=0;
function readFilm(){
  const s=clamp(-film.getBoundingClientRect().top/vh,0,CUM[NCH]);
  let k=0;while(k<NCH-1&&s>=CUM[k+1])k++;
  tau=k+(s-CUM[k])/CH[k];
  endK=sat((vh-endEl.getBoundingClientRect().top)/vh);
  if(endK>0)tau=NCH+endK;
}
// piecewise track over tau: flat [t0,v0,t1,v1,...], eased between keys
function TR(x,k){
  if(x<=k[0])return k[1];
  for(let i=2;i<k.length;i+=2)if(x<=k[i]){const u=(x-k[i-2])/(k[i]-k[i-2]);return k[i-1]+(k[i+1]-k[i-1])*u*u*(3-2*u);}
  return k[k.length-1];
}
const KY={
  // camera: orbit around the bird (yaw 0 = its left profile, -PI/2 = head on, PI/2 = from behind), framing and screen anchor.
  // The city chapter is one full turn around the bird, a new position every half screen or so.
  yaw:[0,-.14,.6,-.34,1,-.22,1.22,-.16,1.34,-.3,1.43,-.08,1.52,.16,1.61,.62,1.7,.1,1.79,-.22,1.92,-.3,2.2,-.5,2.5,-.62,2.95,-.74,3.42,-1.571,3.9,-1.64,
       4.22,-.55,4.3,-.5,4.42,.05,4.54,1.2,4.66,1.571,4.8,3.6,4.92,5.0,5,5.5,5.7,5.783],
  pitch:[0,.03,1,.06,1.22,.03,1.52,.1,1.61,.16,1.7,-.02,1.79,.05,2.2,.08,2.95,.13,3.42,.2,3.9,.24,4.22,.5,4.42,.1,4.54,.3,4.66,1.32,4.8,.34,4.92,.42,5,.44,5.7,.06],
  fov:[2.1,30,2.95,38,3.42,30,4,30,4.22,42,5,42,5.7,30],
  wp:[0,.8,.6,1,1,.74,1.22,.74,1.34,.72,1.43,.9,1.52,1.4,1.61,1.3,1.7,1,1.79,2.4,1.92,1.5,2.04,2.2,2.2,4.6,2.5,8.5,2.95,15,3.42,3.6,3.95,3.4,4.22,5.4,4.42,4.6,4.54,4.6,4.66,6.4,4.8,5.2,5,5.8],
  hl:[0,.82,.6,1,1,.8,1.22,.8,1.34,.78,1.43,.95,1.52,1.35,1.61,1.3,1.7,1.05,1.79,2.2,1.92,1.3,2.04,2.4,2.2,4.2,2.5,7.5,2.95,13,3.42,2.8,3.95,2.6,4.22,4.6,4.42,3.8,4.54,3.8,4.66,6,4.8,4.4,5,5],
  fx:[0,.575,.6,.52,1,.52,1.22,.52,1.34,.56,1.43,.43,1.52,0,1.61,-.62,1.7,.02,1.79,-.08,1.92,.2,2.04,-.05,2.2,-.05,2.95,.2,3.42,0],
  fy:[0,.535,.6,.49,1,.47,1.22,.47,1.34,.53,1.43,.34,1.52,-.02,1.61,-.15,1.7,-.36,1.79,.02,1.92,.2,2.04,0,2.2,-.12,2.5,-.45,2.95,-.85,3.42,.06,4.4,0],
  axp:[0,.12,.6,.05,1,.16,1.22,.16,1.34,.05,1.52,0,1.79,0,2.95,.05,3.42,0,3.98,0,4.22,.12,4.42,0,4.66,0,4.8,.05,5,-.08],
  ayp:[0,.3,.6,.32,1,.4,1.22,.4,1.34,.3,1.79,.3,1.92,.2,2.2,.24,2.95,.12,3.42,-.2,3.98,-.2,4.22,.42,4.42,.3,4.66,.2,4.8,.36,5,.42],
  axl:[0,.36,.6,.34,1,.36,1.22,.36,1.34,.3,1.52,.2,1.61,.3,1.7,.25,1.79,.4,1.92,.2,2.2,.2,2.95,.12,3.42,0,3.98,0,4.22,.16,4.42,.1,4.66,.2,4.8,.14,5,-.06],
  ayl:[0,.1,.6,.1,1,.08,1.22,.08,1.34,.14,1.52,.2,1.7,.3,1.79,.1,1.92,.05,2.2,.05,3.42,-.2,3.98,-.2,4.22,.36,4.42,.25,4.66,.1,4.8,.3,5,.36],
  // bird: pose and matter
  morph:[3.04,0,3.3,1,5.15,1,5.65,0],
  flap:[3.1,0,3.36,.5,4,.5,4.22,1,5.1,1,5.6,0],
  fsp:[3.9,3.2,4.22,9.5],
  brz:[4.1,0,4.3,.05,5.1,.05,5.6,0],
  data:[.2,0,.62,1],
  // the x-ray band opens left to right; it closes right to left in two steps, first the negative, then the cells
  w1:[1,-1.3,1.14,1.3,1.87,1.3,2,-1.3],
  w3:[1.84,1.3,1.97,-1.3],
  rad:[3.26,0,3.46,3.4,3.88,3.4,4,0],
  glow:[2.1,0,2.2,1],
  eye:[2,1,2.6,.8,3.05,.8,3.2,0,3.96,0,4.06,.75,5,.75,5.6,.9],
  eyeS:[0,.24,.6,.2,1,.18,2.2,.16,4.22,.13,5,.13,5.6,.15],
  // backgrounds
  bgView:[2.04,0,2.2,1,3,1,3.2,0],
  bgDay:[4,0,4.1,1,5.05,1,5.5,0],
  // the wall of cameras, which later tips over and becomes the city
  build:[2.06,0,2.55,1],
  tex:[2.5,0,2.85,1],
  live0:[2.86,0,2.95,1],
  dim:[3,1,3.18,.06,3.98,.06,4.08,1],
  city:[4,0,4.24,1],
  cover:[4.5,0,4.78,1.05],
  gx:[3.04,0,3.45,1.5,4,2,4.24,-3,5,9],
  gy:[3.04,-.545,3.45,-4.5,4,-6,4.24,-4.4,5,-4.4,6,-10],
  gz:[3.04,-1.9,3.45,-13,4,-16,4.24,2],
  grot:[4,0,4.24,-1.5708],
  gs:[4,1,4.24,.42],
  fogA:[2.9,1.6,3.3,.7,4,.7,4.24,1.25,4.54,1.25,4.66,2,4.8,1.25,5,1.25,5.45,.3],
  fogB:[2.9,6,3.3,2.2,4,2.2,4.24,3.3,4.54,3.3,4.66,4.4,4.8,3.3,5,3.3,5.45,1.1],
  // viewport gizmos and glitch blocks
  giz:[2.06,0,2.18,1,2.55,1,2.8,0,3.04,0,3.12,1,3.3,1,3.44,0],
  sil:[5,0,5.25,1],
  gl:[1,0,1.04,.5,1.2,0,1.84,0,1.92,.5,2.04,0,2.45,0,2.6,1,2.85,0,3.02,0,3.12,.6,3.4,0,3.9,0,3.98,.5,4.2,0]
};

const ranged=$$('[data-range]').map(el=>{const r=el.dataset.range.split(',').map(Number);return{el,a:r[0],b:r[1],on:null};});
const mkEls=$$('.mk'),gEls=$$('#glitch i');
const hudDivs=$$('#hud>div'),hud=$('#hud'),hudState=$('#hudState'),hudSub=$('#hudSub'),hudK1=$('#hudK1'),hudV1=$('#hudV1'),hudK2=$('#hudK2'),hudV2=$('#hudV2'),hudCode=$('#hudCode'),hudCode2=$('#hudCode2'),hudClock=$('#hudClock'),hudMatter=$('#hudMatter');
const flashEl=$('#flash'),sweepEl=$('#sweep'),covPct=$('#covPct');
const fxEl=$('#fx'),ring=$('#ring'),tls=$$('#fx line'),tags=$$('.tag'),wl1=$('#wl1'),wl2=$('#wl2');
const bgDay=$('#bgDay'),bgView=$('#bgView'),bgPaper=$('#bgPaper');
const cardEl=$('#card');
if(window.matchMedia&&matchMedia('(pointer:coarse)').matches)$('#hint').textContent='Swipe sideways to turn the bird';
let flashV=0;
const par={x:0,y:0,tx:0,ty:0};
window.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&!root.classList.contains('drag')){par.tx=(e.clientX/vw)*2-1;par.ty=(e.clientY/vh)*2-1;}},{passive:true});
function flash(v){if(reduced)return;flashV=Math.max(flashV,v==null?1:v);}

const cmd=new Dots($('#cmd'),{maxPitch:10,cursor:true,pad:4,inset:36});
const logo=new Dots($('#logo'),{maxPitch:9.5,cursor:false,pad:4});
function fitDots(){
  cmd.set(vw<760?['$ PJN-01','RELEASE --ALL']:['$ PJN-01 RELEASE --ALL']);
  logo.set(['PJN-01']);logo.draw(10,false,0);
}

