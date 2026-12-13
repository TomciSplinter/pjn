/* ---------- viewport ---------- */
let vw=1,vh=1,P=false,lastW=0,lastH=0,resized=true;
function measure(){
  const w=window.innerWidth,h=window.innerHeight;
  if(w!==lastW||Math.abs(h-lastH)>140){lastW=w;lastH=h;root.style.setProperty('--vh',(h/100)+'px');}
  vw=w;vh=h;P=vw/vh<.85;resized=true;
}
measure();
window.addEventListener('resize',measure);

/* ---------- dot-matrix type ---------- */
const GLY={};
(function(){
  const src={
    A:'.###. #...# #...# ##### #...# #...# #...#',B:'####. #...# #...# ####. #...# #...# ####.',
    C:'.###. #...# #.... #.... #.... #...# .###.',D:'####. #...# #...# #...# #...# #...# ####.',
    E:'##### #.... #.... ####. #.... #.... #####',F:'##### #.... #.... ####. #.... #.... #....',
    G:'.###. #...# #.... #.### #...# #...# .###.',H:'#...# #...# #...# ##### #...# #...# #...#',
    I:'.###. ..#.. ..#.. ..#.. ..#.. ..#.. .###.',J:'..### ...#. ...#. ...#. ...#. #..#. .##..',
    K:'#...# #..#. #.#.. ##... #.#.. #..#. #...#',L:'#.... #.... #.... #.... #.... #.... #####',
    M:'#...# ##.## #.#.# #.#.# #...# #...# #...#',N:'#...# ##..# #.#.# #..## #...# #...# #...#',
    O:'.###. #...# #...# #...# #...# #...# .###.',P:'####. #...# #...# ####. #.... #.... #....',
    Q:'.###. #...# #...# #...# #.#.# #..#. .##.#',R:'####. #...# #...# ####. #.#.. #..#. #...#',
    S:'.#### #.... #.... .###. ....# ....# ####.',T:'##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..',
    U:'#...# #...# #...# #...# #...# #...# .###.',V:'#...# #...# #...# #...# #...# .#.#. ..#..',
    W:'#...# #...# #...# #.#.# #.#.# ##.## #...#',X:'#...# #...# .#.#. ..#.. .#.#. #...# #...#',
    Y:'#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..',Z:'##### ....# ...#. ..#.. .#... #.... #####',
    '0':'.###. #...# #..## #.#.# ##..# #...# .###.','1':'..#.. .##.. ..#.. ..#.. ..#.. ..#.. .###.',
    '2':'.###. #...# ....# ...#. ..#.. .#... #####','3':'##### ...#. ..#.. ...#. ....# #...# .###.',
    '4':'...#. ..##. .#.#. #..#. ##### ...#. ...#.','5':'##### #.... ####. ....# ....# #...# .###.',
    '6':'..##. .#... #.... ####. #...# #...# .###.','7':'##### ....# ...#. ..#.. .#... .#... .#...',
    '8':'.###. #...# #...# .###. #...# #...# .###.','9':'.###. #...# #...# .#### ....# ...#. .##..',
    '$':'..#.. .#### #.#.. .###. ..#.# ####. ..#..','-':'..... ..... ..... ##### ..... ..... .....',
    '.':'..... ..... ..... ..... ..... .##.. .##..','/':'..... ....# ...#. ..#.. .#... #.... .....',
    '_':'..... ..... ..... ..... ..... ..... #####',':':'..... .##.. .##.. ..... .##.. .##.. .....',
    '>':'#.... .#... ..#.. ...#. ..#.. .#... #....'
  };
  for(const k in src)GLY[k]=src[k].replace(/ /g,'');
  GLY[' ']='.'.repeat(35);
})();

function Dots(host,opt){
  this.host=host;this.o=Object.assign({maxPitch:12,cursor:false,pad:4},opt||{});
  this.layers=['l-far','l-glow','l-core'].map(n=>{const c=D.createElement('canvas');c.className=n;host.appendChild(c);return c;});
  this.ctx=this.layers.map(c=>c.getContext('2d'));
  this.lines=[''];this.total=0;this.key='';
}
Dots.prototype.set=function(lines){this.lines=lines;this.total=lines.reduce((a,l)=>a+l.length,0);this.fit();};
Dots.prototype.fit=function(){
  const o=this.o,avail=(this.host.parentNode.clientWidth||320)-(o.inset||0);
  let cols=1;for(const l of this.lines)cols=Math.max(cols,l.length*6-1+(o.cursor?6:0));
  const rows=this.lines.length*7+(this.lines.length-1)*4;
  const pitch=clamp(avail/(cols+o.pad*2),1.5,o.maxPitch);
  const dpr=Math.min(window.devicePixelRatio||1,2);
  const w=Math.round((cols+o.pad*2)*pitch),h=Math.round((rows+o.pad*2)*pitch);
  this.p=pitch;this.dpr=dpr;
  this.host.style.width=w+'px';this.host.style.height=h+'px';this.host.style.setProperty('--p',pitch+'px');
  for(const c of this.layers){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);}
  this.key='';
};
Dots.prototype.draw=function(n,cursorOn,seed){
  const key=n+'/'+(cursorOn?1:0)+'/'+(seed||0);if(key===this.key)return;this.key=key;
  const p=this.p*this.dpr,pad=this.o.pad*p,d=p*.72,off=(p-d)/2;
  const [g2,g,c]=this.ctx;
  for(const x of this.ctx)x.clearRect(0,0,this.layers[0].width,this.layers[0].height);
  g2.fillStyle='#3f74ff';g.fillStyle='#86b2ff';c.fillStyle='#f4f8ff';
  const R=seed?rng(seed):null;
  let cnt=0,curC=0,curL=0;
  outer:for(let li=0;li<this.lines.length;li++){
    const line=this.lines[li];
    for(let ci=0;ci<line.length;ci++){
      if(cnt>=n)break outer;
      const gl=GLY[line[ci]]||GLY[' '];
      for(let r=0;r<7;r++)for(let k=0;k<5;k++)if(gl.charCodeAt(r*5+k)===35){
        if(R&&R()<.05)continue;
        const X=pad+(ci*6+k)*p,Y=pad+(li*11+r)*p;
        g2.fillRect(X,Y,p,p);g.fillRect(X,Y,p,p);c.fillRect(X+off,Y+off,d,d);
      }
      cnt++;curC=ci+1;curL=li;
    }
  }
  if(cursorOn){
    if(n>0&&n<this.total&&curC===this.lines[curL].length&&curL<this.lines.length-1){curL++;curC=0;}
    const X=pad+curC*6*p,Y=pad+curL*11*p;
    g2.fillRect(X,Y,5*p,7*p);g.fillRect(X,Y,5*p,7*p);c.fillRect(X+off,Y+off,5*p-off*2,7*p-off*2);
  }
};

/* ---------- small text effects ---------- */
const SCR='ABCDEFGHJKLMNPRSTUVXZ0123456789<>/#';
let started=false;
function scramble(el,text){
  if(el._t===text)return;el._t=text;
  if(reduced||!started){el.textContent=text;return;}
  const t0=performance.now(),dur=240+text.length*16;cancelAnimationFrame(el._r);
  (function step(now){
    const k=(now-t0)/dur;if(k>=1){el.textContent=text;return;}
    const n=Math.floor(k*text.length);let s=text.slice(0,n);
    for(let i=n;i<text.length;i++)s+=text[i]===' '?' ':SCR[(Math.random()*SCR.length)|0];
    el.textContent=s;el._r=requestAnimationFrame(step);
  })(t0);
}
function setText(el,text){if(el._t!==text){el._t=text;el.textContent=text;}}
function typeInto(el,text,cps){
  el.textContent='';if(reduced){el.textContent=text;return;}
  let i=0;const id=setInterval(()=>{i++;el.textContent=text.slice(0,i);if(i>=text.length)clearInterval(id);},1000/(cps||38));
}

