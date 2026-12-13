(function(){
'use strict';
const D=document, root=D.documentElement;
root.classList.add('js');
const reduced=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
const $=(s,r)=>(r||D).querySelector(s), $$=(s,r)=>Array.from((r||D).querySelectorAll(s));
const clamp=(x,a,b)=>x<a?a:x>b?b:x, sat=x=>x<0?0:x>1?1:x, lerp=(a,b,t)=>a+(b-a)*t;
const ss=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)};
const rng=seed=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const fmt=n=>Math.round(n).toLocaleString('en-US');
const pad2=n=>(n<10?'0':'')+n;

