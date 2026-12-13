
/* ---------- shaders ---------- */
// The bird exists three ways at once and the scroll decides which you see where:
//   feathered skin (the opening) | data cells (cubes) | x-ray skin (ink on paper, or glowing on night)
const HASH=`
float h1(vec2 p){vec3 r=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));r+=dot(r,r.yzx+33.33);return fract((r.x+r.y)*r.z);}
float h3(vec3 p){vec3 r=fract(p*vec3(.1031,.1030,.0973));r+=dot(r,r.yzx+33.33);return fract((r.x+r.y)*r.z);}
`;
const CELLS_VS=HASH+`
attribute vec3 aA;attribute vec3 aB;attribute vec3 aNA;attribute vec3 aNB;attribute vec4 aR;attribute vec2 aK;
uniform float uT,uPh,uMorph,uData,uVis,uS,uFlap,uScan,uScanAmt,uW1,uW2,uRad,uPale;
uniform vec3 uEyeP,uOrg;
varying vec3 vC;varying vec3 vP;varying vec3 vN;varying vec2 vL;
void main(){
  float part=aK.x,flag=aK.y;
  float isWing=step(2.5,part)*step(part,4.5);
  float m=smoothstep(aR.x*.4,aR.x*.4+.6,uMorph);
  vec3 pB=aB;
  float sgn=pB.z<0.?-1.:1.;
  float span=max(abs(pB.z)-.16,0.);
  float ang=(sin(uPh)*.62+.1)*uFlap*smoothstep(0.,.25,span)*(.4+.6*span)*isWing;
  float cs=cos(ang),sn=sin(ang),y0=pB.y-.08;
  pB=vec3(pB.x,.08+y0*cs+span*sn,sgn*(min(abs(pB.z),.16)+span*cs-y0*sn));
  vec3 p=mix(aA,pB,m);
  p+=(aR.yzw-.5)*sin(m*3.14159)*vec3(1.1,.8,1.1);
  vec3 sN=normalize(mix(aNA,aNB,m)+1e-5);
  float show=mix(mod(flag,2.),step(1.5,flag),m);
  float ap=smoothstep(aR.y*.75,aR.y*.75+.25,uVis);
  vec4 cc=projectionMatrix*modelViewMatrix*vec4(p,1.);
  float nx=cc.x/cc.w,rd=length(p-vec3(0.,.04,0.));
  float xr=max(step(uW2,nx)*step(nx,uW1),step(rd,uRad));
  float e1=(nx-uW1)/.035,e3=(rd-uRad)/.07;
  float edge=exp(-e1*e1)+exp(-e3*e3)*step(.02,uRad);
  // the data spreads outward from the eye, one cell at a time
  vec3 q=floor((aA-uOrg)/uS);
  float dfront=uData*1.22-(distance(aA,uEyeP)*.5+(h3(q)-.5)*.1+.07);
  float dv=smoothstep(0.,.045,dfront);
  float front=exp(-dfront*dfront/.002)*step(.002,uData)*step(uData,.998);
  vec3 fN=normalize(normalMatrix*normal),sV=normalize(normalMatrix*sN),L=normalize(vec3(-.4,.75,.55));
  float lf=max(dot(fN,L),0.),ls=clamp(dot(sV,L)*.5+.5,0.,1.);
  float tone=ls*.72+lf*.22+(aR.z-.5)*.5;
  vec3 dat=mix(vec3(.02,.07,.42),vec3(.10,.27,1.),smoothstep(.12,.52,tone));
  dat=mix(dat,vec3(.42,.62,1.),smoothstep(.6,.96,tone));
  dat*=.8+.32*lf;
  dat=mix(dat,mix(vec3(.5,.64,.95),vec3(.97,.985,1.),clamp(tone+.3,0.,1.)),uPale);
  float bx=(p.x-uScan)/.05;
  vC=dat+vec3(.9,.95,1.)*(front+edge*.8)+vec3(.7,.82,1.)*exp(-bx*bx)*uScanAmt;
  vL=vec2(step(.92,fract(aR.w*7.31+floor(uT*2.2+aR.x*9.)*.618)),floor(fract(aR.w*13.7+floor(uT*.6+aR.x*4.)*.37)*15.99));
  float sc=.86*dv*(1.-xr)*show*ap*uS;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p+position*sc,1.);
  vP=position;vN=normal;
}`;
const CELLS_FS=`
varying vec3 vC;varying vec3 vP;varying vec3 vN;varying vec2 vL;
uniform sampler2D uGly;
void main(){
  vec3 a=abs(vP)*2.,w=1.-abs(vN);
  float e=max(a.x*w.x,max(a.y*w.y,a.z*w.z));
  vec3 c=vC*(1.-.42*smoothstep(.7,1.,e));
  vec2 fuv=vP.xy*abs(vN.z)+vP.zy*abs(vN.x)+vP.xz*abs(vN.y)+.5;
  fuv.x=mix(fuv.x,1.-fuv.x,step(vN.z,-.5)+step(.5,vN.x));   // so the characters read the right way round from outside
  float g=texture2D(uGly,(vec2(mod(vL.y,8.),floor(vL.y/8.))+clamp(fuv,.03,.97))/vec2(8.,2.)).r;
  c=mix(c,c*1.5+vec3(.04,.08,.2),g*.8);
  c=mix(c,vec3(.95,.97,1.),max(g,.35)*vL.x);
  gl_FragColor=vec4(c,1.);
}`;
// smooth skin: one vertex stage for both looks (the flying skin also beats its wings)
const SKIN_VS=`
attribute float aP;
uniform float uPh,uFlap;
varying vec3 vPos;varying vec3 vNo;varying vec3 vNf;varying vec3 vV;varying float vPart;
void main(){
  vec3 p=position,n=normal;
#ifdef FLY
  float isWing=step(2.5,aP)*step(aP,4.5);
  float sgn=p.z<0.?-1.:1.,span=max(abs(p.z)-.16,0.);
  float ang=(sin(uPh)*.62+.1)*uFlap*smoothstep(0.,.25,span)*(.4+.6*span)*isWing;
  float cs=cos(ang),sn=sin(ang),y0=p.y-.08,nz=sgn*n.z;
  p=vec3(p.x,.08+y0*cs+span*sn,sgn*(min(abs(p.z),.16)+span*cs-y0*sn));
  n=vec3(n.x,n.y*cs+nz*sn,sgn*(nz*cs-n.y*sn));
#endif
  vec4 mv=modelViewMatrix*vec4(p,1.);
  vPos=position;vNo=normal;vNf=n;vV=-mv.xyz;vPart=aP;gl_Position=projectionMatrix*mv;
}`;
// how the feathers lie
const FEATHER=HASH+`
uniform mat3 normalMatrix;
varying vec3 vPos;varying vec3 vNo;varying vec3 vNf;varying vec3 vV;varying float vPart;
#ifdef FLY
// in flight: rays round the body, rows along the wing feathers. x along a stroke, y its random, z the stroke itself
vec3 strokes(vec3 p,vec3 n){
  float w=smoothstep(.16,.3,abs(p.z));
  vec3 F=normalize(mix(vec3(-1.,0.,0.),vec3(-.35,0.,p.z<0.?-1.:1.),w));
  vec3 B1=normalize(vec3(-F.y,F.x,1e-4)),B2=cross(F,B1);
  vec2 c=vec2(dot(p,B1),dot(p,B2))/.027,ci=floor(c),e=abs(fract(c)-.5)*2.;
  float u=dot(p,F)/.5+h1(ci)*7.;
  float wing=max(smoothstep(.6,1.,e.x)*abs(dot(n,B2)),smoothstep(.6,1.,e.y)*abs(dot(n,B1)));
  float l=atan(p.y-.01,p.z)*10.186,ub=p.x/.3+h1(vec2(floor(l),5.))*7.;
  return vec3(mix(fract(ub),fract(u),w),mix(h1(vec2(floor(l),floor(ub))),h1(ci+floor(u)*.37),w),mix(smoothstep(.55,1.,abs(fract(l)-.5)*2.),wing,w));
}
#else
// standing: feather coordinates wrap round the hood and round the body.
// x runs along the flow in feather lengths (short on the crown, long at the tail), y round the bird in feather widths
vec2 featherUV(vec3 p,out vec3 d){
  if(p.y+(p.x-.3)*.5>.2){
    d=vec3(-.772,-.636,0.);vec3 q=p-vec3(.68,.56,0.);float s=dot(q,d);vec3 r=q-d*s;
    return vec2(28.4*(1.-exp(-1.6*max(s,-.2))),atan(r.z,dot(r,vec3(.636,-.772,0.)))*5.7296);
  }
  d=vec3(-.936,-.352,0.);vec3 q=p-vec3(.45,.165,0.);float s=dot(q,d);vec3 r=q-d*s;
  return vec2(14.9*(1.-exp(-1.34*max(s,-.3))),atan(r.z,dot(r,vec3(.352,-.936,0.)))*7.0028);
}
// overlapping feathers on two interleaved grids; the one further upstream lies on top.
// x: along the feather, y: across it (-.5...5), z: distance to its tip edge, w: shadow of the feather in front
vec4 scales(vec2 uv,out vec2 id){
  float ta=fract(uv.x),tb=fract(uv.x+.5),va=fract(uv.y+.5)-.5,vb=fract(uv.y)-.5;
  float ea=1.-2.*va*va-ta,eb=1.-2.*vb*vb-tb;
  bool A=ea>0.&&(ta>tb||eb<=0.);
  id=A?vec2(floor(uv.x),floor(uv.y+.5)):vec2(floor(uv.x+.5)+.5,floor(uv.y)+.5);
  float eo=A?eb:ea,up=A?step(ta,tb):step(tb,ta);
  return vec4(A?ta:tb,A?va:vb,A?ea:eb,up*step(eo,0.)*exp(eo*9.));
}
#endif
`;
const REAL_FS=FEATHER+`
uniform float uData,uS,uW1,uW2,uScan,uScanAmt,uVis;uniform vec3 uEyeP,uOrg;uniform vec2 uRes;
void main(){
  float ndc=gl_FragCoord.x/uRes.x*2.-1.;
  if(ndc>uW2&&ndc<uW1)discard;
  vec3 q=floor((vPos-uOrg)/uS);
  float dfront=uData*1.22-(distance((q+.5)*uS+uOrg,uEyeP)*.5+(h3(q)-.5)*.1+.07);
  if(dfront>0.||h3(q+7.3)>uVis*1.02)discard;
  vec3 No=normalize(vNo),V=normalize(vV),Ns=normalize(normalMatrix*No);
  float nvs=max(dot(Ns,V),0.);
  float beak=step(5.5,vPart),legs=smoothstep(-.27,-.31,vPos.y),bare=max(beak,legs);
  vec3 d;vec2 uv=featherUV(vPos,d),id;vec4 sc=scales(uv,id);
  float fw=fwidth(uv.y),rnd=h1(id),rnd2=h1(id+19.7);
  // feather tips break the outline
  if(bare<.5&&nvs<.06+.24*rnd*rnd)discard;
  vec3 F=normalize(d-No*dot(d,No)+1e-4),Tl=cross(No,F);
  float fine=1.-smoothstep(.05,.14,fw);
  float tipE=smoothstep(.16,0.,sc.z),shaft=(1.-smoothstep(0.,.06,abs(sc.y)))*fine,barb=(.5+.5*sin(sc.y*26.+rnd*6.))*fine;
  // each feather is a small curved facet, lifted at the tip
  vec3 Nb=normalize(No+(F*(sc.x-.62)*.5+Tl*sc.y*.7+(vec3(rnd,rnd2,fract(rnd*7.3))-.5)*.14)*(1.-bare));
  vec3 N=normalize(normalMatrix*Nb);
  float nv=max(dot(N,V),0.);
  // slate body with two dark wing bars, darker hood, the green and violet sheen on the neck, pale cere, coral legs
  float hs=vPos.y+(vPos.x-.3)*.5,hood=smoothstep(.14,.3,hs);
  vec3 alb=mix(vec3(.42,.46,.54),vec3(.23,.27,.35),hood)*(.80+.40*rnd);
  float bar=vPos.x+.45*vPos.y,bars=(smoothstep(-.49,-.47,bar)-smoothstep(-.39,-.37,bar)+smoothstep(-.31,-.29,bar)-smoothstep(-.21,-.19,bar))*step(.12,abs(vPos.z));
  alb*=1.-.6*bars;
  float nk=hood*smoothstep(.12,.24,vPos.y)*(1.-smoothstep(.41,.5,vPos.y));
  vec3 iri=mix(vec3(.08,.52,.36),vec3(.52,.22,.68),clamp(smoothstep(.40,.24,vPos.y)+.45*sin(nv*6.+rnd*1.6),0.,1.));
  alb=mix(alb,iri*(.6+.8*nv),nk*.85);
  float cere=1.-smoothstep(.03,.052,length((vPos-vec3(.688,.578,0.))*vec3(1.,1.25,1.)));
  alb=mix(alb,vec3(.74,.74,.70),cere*(1.-beak));
  alb=mix(alb,vec3(.09,.09,.11),beak);
  alb=mix(alb,vec3(.62,.25,.22),legs);
  vec3 Lk=normalize(vec3(-.25,.85,-.46)),Lf=normalize(vec3(-.6,-.15,.78));
  float top=max(dot(N,Lk),0.),fill=max(dot(N,Lf)*.5+.5,0.);
  float occ=mix(1.,(1.-.62*sc.w)*(.74+.2*barb+.22*shaft),1.-bare);
  float rim=pow(1.-nvs,3.)*smoothstep(-.3,.5,dot(Ns,Lk));
  float spec=pow(max(dot(reflect(-Lk,N),V),0.),34.)*beak;
  vec3 col=alb*occ*(vec3(.030,.040,.066)+vec3(1.,.95,.86)*top*1.5+vec3(.40,.54,.90)*fill*fill*.44)
          +vec3(.90,.94,1.)*(rim*(1.+1.3*tipE*(1.-bare))*(1.-.5*sc.w*(1.-bare))*(1.-.55*beak)+spec*.9);
  float fe=dfront/.02,bx=(vPos.x-uScan)/.05;
  col+=vec3(.55,.72,1.)*exp(-fe*fe)*.7*step(.002,uData)+vec3(.5,.62,.8)*exp(-bx*bx)*uScanAmt*.4;
  gl_FragColor=vec4(col,1.);
}`;
const XRAY_FS=FEATHER+`
uniform float uW1,uW2,uW3,uRad,uGlow,uActive;uniform vec3 uInk;uniform vec2 uRes;
void main(){
  vec3 No=normalize(vNo),N=normalize(normalMatrix*normalize(vNf)),V=normalize(vV);
  float f=1.-abs(dot(N,V));
  float inner=step(9.5,vPart),dev=step(19.5,vPart),hot=dev*step(abs(vPart-20.-uActive),.5);
#ifdef FLY
  float rd=length(vPos-vec3(0.,.04,0.));
  if(rd>uRad)discard;
  float eg=(rd-uRad)/.07,edge=exp(-eg*eg)*step(.02,uRad)*step(uRad,3.),glow=uGlow;
  float hd=exp(-vPos.z*vPos.z/.11),fill=.04+.8*hd,bare=max(step(5.5,vPart),step(4.5,vPart)*step(vPart,5.5)),skin=1.-bare;
  vec3 st=strokes(vPos,No);
  float hair=st.z*step(.1,st.x)*skin,tip=0.,rnd=st.y;
#else
  float ndc=gl_FragCoord.x/uRes.x*2.-1.;
  if(ndc<=uW2||ndc>=uW1)discard;
  float e1=(ndc-uW1)/.02,e2=(ndc-uW3)/.02,edge=exp(-e1*e1)+exp(-e2*e2),glow=max(uGlow,step(uW3,ndc));
  float hd=smoothstep(.37,.47,vPos.y),fill=.26+.5*hd,bare=max(step(5.5,vPart),smoothstep(-.27,-.31,vPos.y))*(1.-inner),skin=(1.-bare)*(1.-inner);
  // three pen lines to a feather, broken where one feather ends and the next begins; a short arc at each tip
  vec3 d;vec2 uv=featherUV(vPos,d),id;vec4 sc=scales(uv,id);
  float l=uv.y*3.,fw=fwidth(l),fv=abs(fract(l+.5)-.5)*2.,rnd=h1(id);
  float hair=smoothstep(.6-fw,.92,fv)*step(.16,fract(uv.x*.5+h1(vec2(floor(l+.5),3.))))*(1.-smoothstep(.3,.75,fw))*skin;
  float tip=smoothstep(.09,0.,sc.z)*(1.-smoothstep(.1,.3,fw))*skin;
#endif
  float a=.03+.44*pow(f,1.7)+hair*(.24+.30*f)*(.55+.9*rnd)+tip*.07+hd*(.30+.12*rnd)*skin;
  a=mix(a,.13+.52*pow(f,1.3),bare);
  a=mix(a,.22+.56*pow(f,1.1),inner);
  a=mix(a,.32+.5*f,dev);
  vec3 ink=mix(uInk,uInk*.55,inner);
  ink=mix(ink,vec3(1.,.34,.12),hot);a=mix(a,.3+.55*pow(f,1.2),hot);
  a=min(a+edge*.5,1.);
  // the negative: hot core, blue fringe
  vec3 glo=vec3(.08,.26,1.)*(.10+1.2*pow(f,1.3)+hair*1.1+tip*.5)+vec3(.82,.90,1.)*(pow(1.-f,2.5)*fill+inner*.32+hair*.4+edge*.6);
  glo=mix(glo,vec3(1.,.5,.25)*1.25,hot);
  gl_FragColor=vec4(mix(ink*a,glo,glow),a*(1.-glow));
}`;
// The wall: one box per camera. The same boxes later lie down and grow into the city.
const WALL_VS=`
attribute vec4 aG;attribute vec4 aH;
uniform float uBuild,uTex,uCity,uCover,uLive0,uPull,uDim;
uniform vec2 uFog,uFogR,uBird;
varying vec3 vC;varying vec2 vUv;varying vec4 vS;varying vec3 vE;varying vec3 vLp;
void main(){
  float seed=aG.z,sel=aH.w;
  float ap=smoothstep(aH.y,aH.y+.1,uBuild*1.12);
  vec3 dim=mix(vec3(1.72,1.48,1.6),vec3(1.6,1.6,aH.x),uCity);
  vec3 lp=position*dim;lp.z+=dim.z*.5;lp*=ap;
  lp.z+=sel*uPull*(1.-uCity);
  vec3 wp=vec3(aG.x*2.,aG.y*2.-.74*(1.-uCity),0.)+lp;
  vec4 mv=modelViewMatrix*vec4(wp,1.);
  gl_Position=projectionMatrix*mv;
  vec3 wn=normalize(mat3(modelMatrix)*normal);
  float l=.55+.45*clamp(dot(wn,normalize(vec3(-.45,.8,.4)))*.5+.5,0.,1.);
  float tw=smoothstep(aH.y,aH.y+.06,uTex*1.16);
  float tf=(uTex*1.16-aH.y-.03)/.03;
  float tfront=exp(-tf*tf)*step(.002,uTex)*step(uTex,.998);
  float cov=smoothstep(aH.z-.012,aH.z+.012,uCover);
  float cf=(uCover-aH.z)/.022;
  float cfront=exp(-cf*cf)*step(.002,uCover)*step(uCover,1.04);
  float live=max(max(aG.w,cov),sel*uLive0);
  vec3 house=mix(mix(vec3(.80,.81,.79),vec3(.87,.84,.77),tw),vec3(.955,.95,.935),uCity);
  house=mix(house,vec3(.07,.2,.86),cov*uCity);
  vec3 c=house*l;
  c=mix(c,vec3(1.),max(cfront*uCity,tfront*(1.-uCity))*.85);
  vC=c*uDim;vUv=position.xy+.5;
  vS=vec4(step(.5,normal.z),seed,live,tw);
  vE=vec3(sel*(1.-uCity),max(smoothstep(uFog.x,uFog.y,-mv.z),smoothstep(uFogR.x,uFogR.y,length(wp.xy-uBird))),cov);
  vLp=position;
}`;
const WALL_FS=`
varying vec3 vC;varying vec2 vUv;varying vec4 vS;varying vec3 vE;varying vec3 vLp;
uniform sampler2D uAtlas;uniform float uT,uCity,uDim,uW1,uW2,uSil;uniform vec2 uRes;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
  float ndc=gl_FragCoord.x/uRes.x*2.-1.;
  if(ndc>uW2&&ndc<uW1)discard;
  // CRT face: bezel, chin, screen. In the city the same face is the roof.
  float mx=mix(.085,0.,uCity),my=mix(.09,0.,uCity),chin=mix(.12,0.,uCity);
  vec2 s=vec2((vUv.x-mx)/(1.-2.*mx),(vUv.y-my-chin)/(1.-2.*my-chin));
  float inS=step(0.,s.x)*step(s.x,1.)*step(0.,s.y)*step(s.y,1.)*vS.x;
  float n=hash(floor(s*vec2(44.,32.))+floor(uT*13.)*vec2(7.,13.)+vS.y*91.);
  vec3 st=vec3(.2+.62*n);
  float box=step(.08,s.x)*step(s.x,.92)*step(.27,s.y)*step(s.y,.75);
  float lab=texture2D(uAtlas,vec2(clamp((s.x-.12)/.76,0.,1.)*.5,clamp((s.y-.33)/.36,0.,1.))).r*box;
  st=mix(st,vec3(.05),box*.8);st=mix(st,vec3(.97),lab);
  vec3 lv=mix(vec3(.05,.15,.7),vec3(.13,.32,1.),clamp(s.y,0.,1.));
  float fxc=fract(s.x*10.);
  float hgt=hash(vec2(floor(s.x*10.),vS.y*37.+floor(uT*1.3+vS.y*5.)));
  float bar=step(.14,fxc)*step(fxc,.84)*step(.1,s.y)*step(s.y,.14+.5*hgt);
  lv=mix(lv,vec3(.7,.84,1.),bar);
  float lb=step(.07,s.x)*step(s.x,.5)*step(.76,s.y)*step(s.y,.93);
  float lab2=texture2D(uAtlas,vec2(.5+clamp((s.x-.07)/.43,0.,1.)*.5,clamp((s.y-.76)/.17,0.,1.))).r*lb;
  lv=mix(lv,vec3(1.),lab2);
  vec3 scr=mix(st,lv,vS.z)*(.92+.08*sin(s.y*90.))*(.4+.6*uDim);
  vec3 face=mix(vC*.6,scr,vS.w);
  vec2 a=abs(vUv-.5)*2.;
  vec3 roof=mix(vC,mix(vec3(.16,.36,1.)*uDim,vec3(1.),(1.-step(.2,max(a.x,a.y)))*(1.-uSil)),vE.z);
  vec3 c=mix(vC,mix(mix(vC,face,inS),roof,uCity),vS.x);
  vec3 a3=abs(vLp)*2.;
  float eg=step(1.5,step(.9,a3.x)+step(.9,a3.y)+step(.9,a3.z));
  c=mix(c,vec3(1.,.42,.1),vE.x*eg);
  // haze: fade to transparent so the page behind shows through; at the end the city stays on as a dark skyline
  float k=1.-vE.y;
  gl_FragColor=vec4(c*k,k+vE.y*.34*uSil);
}`;
const PLANE_VS=`
uniform vec2 uFog,uFogR,uBird,uOff;varying float vFog;varying vec2 vXY;
void main(){
  vec4 mv=modelViewMatrix*vec4(position,1.);vXY=position.xy+uOff;
  vFog=max(smoothstep(uFog.x,uFog.y,-mv.z),smoothstep(uFogR.x,uFogR.y,length(vXY-uBird)));
  gl_Position=projectionMatrix*mv;
}`;
const PLANE_FS=`
varying float vFog;varying vec2 vXY;
uniform float uBuild,uTex,uCity,uDim,uW1,uW2,uMaxD,uSil;uniform vec2 uRes;
void main(){
  float ndc=gl_FragCoord.x/uRes.x*2.-1.;
  if(ndc>uW2&&ndc<uW1)discard;
  float o=length(vXY*.5)/uMaxD*.9;
  if(o>uBuild*1.12)discard;
  float tw=smoothstep(o,o+.06,uTex*1.16);
  vec3 c=mix(mix(vec3(.60,.61,.59),vec3(1.,.985,.95),tw),vec3(.80,.795,.775),uCity)*uDim;
  float k=1.-vFog;
  gl_FragColor=vec4(c*k,k+vFog*.34*uSil);
}`;

/* ---------- what the x-ray finds: a few bones, and five parts that are not bird ---------- */
function anatomy(T){
  const pos=[],nor=[],prt=[],idx=[];
  const M=new T.Matrix4(),Q0=new T.Quaternion(),Q=new T.Quaternion(),S=new T.Vector3(),V=new T.Vector3(),Yv=new T.Vector3(0,1,0),Zv=new T.Vector3(0,0,1),Dv=new T.Vector3();
  const put=(g,part,x,y,z,quat,sx,sy,sz)=>{
    M.compose(V.set(x,y,z),quat||Q0,S.set(sx||1,sy||1,sz||1));g.applyMatrix4(M);
    const p=g.attributes.position.array,n=g.attributes.normal.array,ix=g.index.array,base=pos.length/3;
    for(let i=0;i<p.length;i++){pos.push(p[i]);nor.push(n[i]);}
    for(let i=0;i<p.length/3;i++)prt.push(part);
    for(let i=0;i<ix.length;i++)idx.push(base+ix[i]);
    g.dispose();
  };
  const rod=(a,b,r0,r1,part,seg)=>{
    Dv.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const L=Dv.length();
    put(new T.CylinderGeometry(r1,r0,L,seg||7,1),part,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,Q.setFromUnitVectors(Yv,Dv.normalize()));
  };
  const ball=(c,r,part,sx,sy,sz)=>put(new T.SphereGeometry(r,10,7),part,c[0],c[1],c[2],null,sx,sy,sz);
  const hoop=(c,R,r,ax,part)=>put(new T.TorusGeometry(R,r,5,22),part,c[0],c[1],c[2],Q.setFromUnitVectors(Zv,Dv.set(ax[0],ax[1],ax[2]).normalize()));
  const slab=(c,sx,sy,sz,rz,part)=>put(new T.BoxGeometry(sx,sy,sz),part,c[0],c[1],c[2],Q.setFromAxisAngle(Zv,rz||0));
  const wire=(pts,r,part)=>put(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(p[0],p[1],p[2]))),pts.length*6,r,5,false),part,0,0,0);
  const B=10,W=11;
  // skull, jaw, the chain of vertebrae down the back of the neck
  ball([.548,.538,0],1,B,.104,.092,.084);
  rod([.63,.55,0],[.838,.484,0],.02,.004,B);
  rod([.60,.50,0],[.80,.486,0],.011,.003,B);
  const neck=new T.CatmullRomCurve3([[.462,.452],[.385,.352],[.30,.262],[.21,.222],[.13,.214]].map(p=>new T.Vector3(p[0],p[1],0)));
  for(let i=0;i<11;i++){
    const u=i/10,p=neck.getPoint(u),tg=neck.getTangent(u),r=.016+.008*u;
    put(new T.SphereGeometry(r,9,6),B,p.x,p.y,0,Q.setFromUnitVectors(Yv,tg),1,.55,1);
    rod([p.x,p.y,0],[p.x+tg.y*r*2.5,p.y-tg.x*r*2.5,0],r*.4,r*.2,B,5);
  }
  for(let i=0;i<8;i++){const u=i/7,x=lerp(.06,-.40,u),y=lerp(.198,.02,u);ball([x,y,0],.017,B);rod([x,y,0],[x-.012,y+.034,0],.006,.003,B,5);}
  ball([-.47,-.02,0],.02,B,1.5,.8,1);
  // ribs, keel, tail quills
  for(let i=0;i<6;i++){const k=.19-.08*i;hoop([-.02+.936*k,.352*k,0],.156-.009*i,.006,[.936,.352,0],B);}
  slab([.15,-.125,0],.36,.085,.012,.36,B);
  for(let i=-2;i<=2;i++)rod([-.50,-.065,i*.008],[-1.0,-.283,i*.02],.005,.003,B,5);
  for(const s of [-1,1]){
    hoop([.592,.572,s*.068],.04,.006,[0,0,1],B);
    ball([.60,.50,s*.05],.012,B);
    // folded wing, leg, toes
    rod([.17,.12,s*.185],[-.13,.03,s*.205],.013,.011,B,6);
    rod([-.13,.03,s*.205],[.13,.03,s*.215],.010,.009,B,6);
    rod([.13,.03,s*.215],[-.34,-.05,s*.195],.008,.004,B,6);
    rod([-.10,-.10,s*.08],[-.015,-.21,s*.088],.013,.011,B,6);
    rod([-.015,-.21,s*.088],[-.012,-.295,s*.09],.011,.009,B,6);
    rod([-.012,-.295,s*.09],[.03,-.505,s*.095],.009,.008,B,6);
    for(const tp of [[.18,.095],[.155,.165],[.155,.03],[-.06,.095]])rod([.03,-.512,s*.095],[tp[0],-.526,s*tp[1]],.006,.004,B,5);
    wire([[-.03,-.09,s*.04],[-.05,-.16,s*.075],[-.02,-.24,s*.088],[-.012,-.31,s*.09]],.0045,W);
  }
  wire([[.545,.555,0],[.49,.47,.03],[.42,.33,.05],[.30,.17,.04],[.13,.03,0]],.0055,W);
  wire([[-.12,-.075,0],[-.26,-.08,0],[-.37,-.05,0]],.0055,W);
  // 21 optic: one barrel through the skull, a lens on each side
  rod([.592,.574,-.085],[.592,.574,.085],.03,.03,21,12);
  for(const s of [-1,1]){ball([.592,.574,s*.082],.034,21,1,1,.55);hoop([.592,.574,s*.1],.03,.0055,[0,0,1],21);}
  // 22 acoustic: six capsules on a collar round the neck
  {const c=[.425,.33],ax=[.535,.845],u=[-.845,.535],R=.118;
    hoop([c[0],c[1],0],R,.0045,[ax[0],ax[1],0],22);
    for(let k=0;k<6;k++){const th=(k+.5)/6*6.2831853,x=c[0]+u[0]*Math.cos(th)*R,y=c[1]+u[1]*Math.cos(th)*R,z=Math.sin(th)*R;
      rod([x-ax[0]*.028,y-ax[1]*.028,z],[x+ax[0]*.028,y+ax[1]*.028,z],.014,.014,22,7);}}
  // 23 core: three cells and a board
  {const A=[.936,.352],N=[-.352,.936],c=[0,-.03];
    for(const z of [-.074,0,.074])rod([c[0]-A[0]*.125,c[1]-A[1]*.125,z],[c[0]+A[0]*.125,c[1]+A[1]*.125,z],.035,.035,23,10);
    slab([c[0]+N[0]*.052,c[1]+N[1]*.052,0],.27,.012,.2,.36,23);
    for(const o of [-.08,0,.08])slab([c[0]+A[0]*o+N[0]*.064,c[1]+A[1]*o+N[1]*.064,.03],.04,.012,.05,.36,23);}
  // 24 uplink: an aerial laid along the tail
  slab([-.40,-.035,0],.09,.05,.08,.39,24);
  rod([-.44,-.05,0],[-.985,-.277,0],.008,.004,24,6);
  for(let k=0;k<5;k++){const u=.22+.17*k,x=lerp(-.44,-.985,u),y=lerp(-.05,-.277,u),hw=lerp(.07,.03,u);rod([x,y,-hw],[x,y,hw],.004,.004,24,5);}
  // 25 power: charging coils round both legs, contact pads under the feet
  for(const s of [-1,1]){
    for(let k=0;k<4;k++){const u=.16+.2*k;hoop([lerp(-.012,.03,u),lerp(-.295,-.505,u),s*lerp(.09,.095,u)],.034,.0065,[.2,-.98,0],25);}
    put(new T.CylinderGeometry(.06,.06,.008,12),25,.055,-.541,s*.095);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
  g.setAttribute('aP',new T.Float32BufferAttribute(prt,1));g.setIndex(idx);
  return g;
}

/* ---------- three.js stage ---------- */
let G=null,tBoot=0;
function initGL(){
  if(!window.THREE)throw new Error('three.js did not load');
  const T=THREE,canvas=$('#gl');
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.setClearColor(0x000000,0);
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(30,vw/vh,.1,600);
  const ia=(arr,n)=>new T.InstancedBufferAttribute(arr,n);
  const boxG=new T.BoxGeometry(1,1,1);
  const glyphs=(w,h,draw)=>{
    const c=D.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');
    x.fillStyle='#000';x.fillRect(0,0,w,h);x.fillStyle='#fff';
    draw((word,ox,oy,px)=>{for(let i=0;i<word.length;i++){const g=GLY[word[i]]||GLY[' '];for(let r=0;r<7;r++)for(let k=0;k<5;k++)if(g.charCodeAt(r*5+k)===35)x.fillRect(ox+(i*6+k)*px,oy+r*px,px,px);}});
    return new T.CanvasTexture(c);
  };

  // the bird: data cells, feathered skin, x-ray skin with its insides, and the x-ray skin in flight
  const pitch=Math.min(vw,vh)<560?.026:.021;
  const data=buildBird(pitch);
  const geo=new T.InstancedBufferGeometry();
  geo.setIndex(boxG.index);geo.setAttribute('position',boxG.attributes.position);geo.setAttribute('normal',boxG.attributes.normal);
  [['aA',3],['aB',3],['aNA',3],['aNB',3],['aR',4],['aK',2]].forEach(a=>geo.setAttribute(a[0],ia(data[a[0]],a[1])));
  geo.instanceCount=data.N;
  const gly=glyphs(128,32,w=>{'0123456789ACEFKX'.split('').forEach((ch,i)=>w(ch,(i%8)*16+3,((i/8)|0)*16+1,2));});
  gly.magFilter=T.NearestFilter;
  const res=new T.Vector2(1,1);
  const U={uT:{value:0},uPh:{value:0},uMorph:{value:0},uData:{value:0},uVis:{value:1},uS:{value:pitch},uFlap:{value:0},uActive:{value:0},
    uScan:{value:-9},uScanAmt:{value:0},uW1:{value:-9},uW2:{value:-1.3},uW3:{value:9},uRad:{value:0},uGlow:{value:0},uPale:{value:0},
    uEyeP:{value:new T.Vector3(.592,.574,-.1)},uOrg:{value:new T.Vector3(data.org[0],data.org[1],data.org[2])},uInk:{value:new T.Color(.10,.15,.62)},uGly:{value:gly},uRes:{value:res}};
  const skinGeo=m=>{const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(m.pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(m.nor,3));
    g.setAttribute('aP',new T.Float32BufferAttribute(m.part,1));g.setIndex(m.idx);return g;};
  const xmat=defs=>new T.ShaderMaterial({uniforms:U,vertexShader:SKIN_VS,fragmentShader:XRAY_FS,defines:defs,extensions:{derivatives:true},transparent:true,depthWrite:false,side:T.DoubleSide,premultipliedAlpha:true});
  const gA=skinGeo(data.meshA),matA=xmat({});
  const cells=new T.Mesh(geo,new T.ShaderMaterial({uniforms:U,vertexShader:CELLS_VS,fragmentShader:CELLS_FS}));
  const real=new T.Mesh(gA,new T.ShaderMaterial({uniforms:U,vertexShader:SKIN_VS,fragmentShader:REAL_FS,extensions:{derivatives:true}}));
  const xrayA=new T.Mesh(gA,matA),inner=new T.Mesh(anatomy(T),matA),xrayB=new T.Mesh(skinGeo(data.meshB),xmat({FLY:1}));
  xrayA.renderOrder=1;inner.renderOrder=2;xrayB.renderOrder=1;
  const bird=new T.Group();
  [cells,real,xrayA,inner,xrayB].forEach(m=>{m.frustumCulled=false;bird.add(m);});
  scene.add(bird);
  // eye glare
  const ec=D.createElement('canvas');ec.width=ec.height=128;const ex=ec.getContext('2d'),gr=ex.createRadialGradient(64,64,0,64,64,64);
  gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.2,'rgba(255,255,255,1)');gr.addColorStop(.3,'rgba(236,243,255,.86)');gr.addColorStop(.46,'rgba(170,200,255,.34)');gr.addColorStop(.7,'rgba(120,165,255,.1)');gr.addColorStop(1,'rgba(120,165,255,0)');
  ex.fillStyle=gr;ex.fillRect(0,0,128,128);
  const eyeTex=new T.CanvasTexture(ec);
  const eyes=[0,1].map(()=>new T.Sprite(new T.SpriteMaterial({map:eyeTex,blending:T.AdditiveBlending,depthWrite:false,depthTest:false,transparent:true})));
  eyes.forEach(e=>{e.material.color.setScalar(1.8);e.renderOrder=5;bird.add(e);});
  const halo=new T.Sprite(new T.SpriteMaterial({map:eyeTex,blending:T.AdditiveBlending,depthWrite:false,depthTest:false,transparent:true,color:0x5f8dff}));
  halo.position.set(.1,.05,0);halo.scale.set(2.3,2.3,1);halo.renderOrder=0;halo.visible=false;bird.add(halo);

  // the wall of cameras / the city. Grid coordinates are relative to the one the bird stands on.
  const GX=64,GY=56,C0=32,R0=24,n=GX*GY,aG=new Float32Array(n*4),aH=new Float32Array(n*4),R=rng(21);
  const hash=(i,j)=>{let h=(Math.imul(i,374761393)+Math.imul(j,668265263))|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296;};
  const noise=(x,z)=>{const xi=Math.floor(x),zi=Math.floor(z),fx=x-xi,fz=z-zi,u=fx*fx*(3-2*fx),v=fz*fz*(3-2*fz);return lerp(lerp(hash(xi,zi),hash(xi+1,zi),u),lerp(hash(xi,zi+1),hash(xi+1,zi+1),u),v);};
  const maxD=37.2;
  let k=0;
  for(let i=0;i<GX;i++)for(let j=0;j<GY;j++){
    const gx=i-C0,gy=j-R0,sel=gx===0&&gy===0?1:0;
    const nn=noise(gx*.2+10,gy*.2+10)*.62+noise(gx*.55+40,gy*.55+40)*.38;
    let h=.5+6.6*Math.pow(nn,2.3)+R()*.5;if(R()<.07)h=.12;if(sel)h=2.4;
    aG.set([gx,gy,.01+R()*.99,sel?0:(R()<.2?1:0)],k*4);
    aH.set([h,sel?-1:sat(.02+Math.hypot(gx,gy)/maxD*.88+R()*.05),sat(.03+(gy+R0)/GY*.84+R()*.07),sel],k*4);k++;
  }
  const wgeo=new T.InstancedBufferGeometry();
  wgeo.setIndex(boxG.index);wgeo.setAttribute('position',boxG.attributes.position);wgeo.setAttribute('normal',boxG.attributes.normal);
  wgeo.setAttribute('aG',ia(aG,4));wgeo.setAttribute('aH',ia(aH,4));wgeo.instanceCount=n;
  const atlas=glyphs(256,64,w=>{w('DARK',6,14,5);w('LIVE',134,14,5);});
  const pcx=GX-1-2*C0,pcy=GY-1-2*R0-.74;
  const WU={uT:{value:0},uBuild:{value:0},uTex:{value:0},uCity:{value:0},uCover:{value:0},uLive0:{value:0},uPull:{value:1.1},uDim:{value:1},
    uFog:{value:new T.Vector2(30,90)},uFogR:{value:new T.Vector2(400,800)},uBird:{value:new T.Vector2(0,0)},uSil:{value:0},uAtlas:{value:atlas},
    uW1:{value:-9},uW2:{value:-1.3},uRes:{value:res},uMaxD:{value:maxD},uOff:{value:new T.Vector2(pcx,pcy+.74)}};
  const blocks=new T.Mesh(wgeo,new T.ShaderMaterial({uniforms:WU,vertexShader:WALL_VS,fragmentShader:WALL_FS}));blocks.frustumCulled=false;
  const plane=new T.Mesh(new T.PlaneGeometry(GX*2+2,GY*2+2),new T.ShaderMaterial({uniforms:WU,vertexShader:PLANE_VS,fragmentShader:PLANE_FS}));
  plane.position.set(pcx,pcy,-.02);plane.frustumCulled=false;
  const wall=new T.Group();wall.add(plane);wall.add(blocks);wall.visible=false;scene.add(wall);

  // viewport gizmos: what the scene looks like before it is finished
  const lines=(pts,color)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
    const l=new T.LineSegments(g,new T.LineBasicMaterial({color,transparent:true,opacity:0,depthWrite:false}));l.frustumCulled=false;return l;};
  const gp=[];for(let i=-16;i<=16;i++)gp.push(i*2,0,-32,i*2,0,32,-32,0,i*2,32,0,i*2);
  const grid=lines(gp,0x6c6c68);grid.position.y=-2.6;
  const axX=lines([-70,0,0,70,0,0],0xe5484d),axZ=lines([0,0,-70,0,0,70],0x5c9a3c);axX.position.y=axZ.position.y=-2.59;
  const cross=lines([-1.7,0,0,1.7,0,0,0,-1.7,0,0,1.7,0,0,0,-1.7,0,0,1.7],0xd9a900);
  const cg=[],cb=[[-.5,-.32,1.3],[.5,-.32,1.3],[.5,.32,1.3],[-.5,.32,1.3]];
  for(let i=0;i<4;i++)cg.push(0,0,0,cb[i][0],cb[i][1],cb[i][2],cb[i][0],cb[i][1],cb[i][2],cb[(i+1)%4][0],cb[(i+1)%4][1],cb[(i+1)%4][2]);
  cg.push(-.2,.38,1.3,.2,.38,1.3,.2,.38,1.3,0,.62,1.3,0,.62,1.3,-.2,.38,1.3);
  const camG=lines(cg,0xf08a24);camG.position.set(-2.9,.7,2.5);camG.lookAt(0,.1,0);
  const giz=[grid,axX,axZ,cross,camG];giz.forEach(g=>{g.visible=false;scene.add(g);});

  // build every shader program now, so nothing stalls the first time a new look scrolls into view
  renderer.compile(scene,cam);
  G={T,renderer,scene,cam,bird,cells,real,xrayA,inner,xrayB,halo,U,WU,eyes,wall,giz,cams:n,v:new T.Vector3(),v2:new T.Vector3(),v3:new T.Vector3(),sz:res};
}
function bootGL(){
  try{initGL();resized=true;tBoot=performance.now()/1000;}
  catch(err){root.classList.add('nogl');G=null;}
}

/* ---------- stage state ---------- */
const TRACKS=['yaw','pitch','fov','fx','fy','morph','flap','fsp','brz','data','w1','w3','rad','glow','eye','eyeS','bgView','bgDay','build','tex','live0','dim','city','cover','gx','gy','gz','grot','gs','fogA','fogB','giz','gl','sil'];
const KEYS=TRACKS.concat(['W','ax','ay','vis']);
const cur={},tgt={};KEYS.forEach(k=>{cur[k]=0;tgt[k]=0;});
let snap=true,active=1;
const rel={t0:0,done:0};
const fly={t0:0,on:false,land:false};

function stateAt(x,t){
  const T=tgt,asp=vw/vh;
  for(const k of TRACKS)T[k]=TR(x,KY[k]);
  T.W=P?TR(x,KY.wp):TR(x,KY.hl)*asp;
  T.ax=TR(x,P?KY.axp:KY.axl);T.ay=TR(x,P?KY.ayp:KY.ayl);
  T.vis=1;
  T.yaw+=Math.sin(t*.4)*.015;
  // before the scroll begins, the eye now and then gives away a few cells of what is underneath
  if(x<.19&&!reduced){const p=(t%5.4)/5.4;if(p>.9)T.data=Math.max(T.data,.12*Math.sin((p-.9)*31.416));}
  if(x>=NCH){
    // landing: hand the framing over to the end card
    const r=cardEl.getBoundingClientRect(),L=clamp(Math.min(vw*.3,vh*.2),84,190),k=ss(.1,.8,endK);
    T.fx=lerp(T.fx,.03,k);T.fy=lerp(T.fy,-.545,k);T.W=lerp(T.W,1.9*vw/L,k);
    T.ax=lerp(T.ax,((r.right-Math.min(r.width*.2,96))/vw)*2-1,k);T.ay=lerp(T.ay,1-(r.top/vh)*2,k);
    if(fly.on){
      const q=(t-fly.t0)/1.7;
      if(q<1){T.morph=1;T.flap=1;const e=q*q;T.ax+=-1.3*e;T.ay+=1.5*e;T.W*=1-.55*e;T.yaw-=.5*e;}
      else if(q<1.9){T.vis=0;T.morph=1;}
      else{fly.on=false;fly.land=true;}
    }
  }
}

/* ---------- turning the model by hand ----------
   Dragging adds to the film's own camera angle; scrolling on eases the view back to the film. */
const orb={yaw:0,pitch:0,on:false,id:null,x:0,y:0,touch:false};
function orbEnd(e){
  if(!orb.on||(e&&e.pointerId!==orb.id))return;
  orb.on=false;root.classList.remove('drag');
  orb.yaw=((orb.yaw+Math.PI)%6.2831853+6.2831853)%6.2831853-Math.PI;
}
window.addEventListener('pointerdown',e=>{
  if(!G||orb.on||e.button>0||e.isPrimary===false)return;
  const el=e.target;
  if(!(el===endEl||(el.closest&&el.closest('#film')))||(el.closest&&el.closest('a,button')))return;
  orb.on=true;orb.id=e.pointerId;orb.x=e.clientX;orb.y=e.clientY;orb.touch=e.pointerType==='touch';
  if(!orb.touch){root.classList.add('drag');try{(el===endEl?endEl:film).setPointerCapture(e.pointerId);}catch(err){}}
});
window.addEventListener('pointermove',e=>{
  if(!orb.on||e.pointerId!==orb.id)return;
  if(!orb.touch&&e.buttons===0){orbEnd(e);return;}
  const k=4.7/Math.max(vw,600),dx=e.clientX-orb.x,dy=e.clientY-orb.y;orb.x=e.clientX;orb.y=e.clientY;
  orb.yaw-=dx*k;if(!orb.touch)orb.pitch+=dy*k;
});
window.addEventListener('pointerup',orbEnd);window.addEventListener('pointercancel',orbEnd);
window.addEventListener('blur',()=>orbEnd());

/* ---------- frame ---------- */
let pale=0,last=0,scanT=3,scanK=-1,blinkT=0,codeT=0,clockT=0,clock=86381,sweepK=-1,glT=0,glOn=false,chapter=-1;
function px(el,x,y){el.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px)';}
function op(el,v){v=v<.004?0:v;if(el._o!==v){el._o=v;el.style.opacity=v;}}
function cls(el,name,on){const key='_c'+name;if(el[key]!==on){el[key]=on;el.classList.toggle(name,on);}}
function scr(v){return[(v.x*.5+.5)*vw,(-v.y*.5+.5)*vh];}
function project(p){return scr(G.v.set(p[0],p[1],p[2]).applyMatrix4(G.bird.matrixWorld).project(G.cam));}
function projectW(p){return scr(G.v.set(p[0],p[1],p[2]).applyMatrix4(G.wall.matrixWorld).project(G.cam));}
// a label joined to a point on the model; returns where the label sits across the screen (-1..1)
function placeTag(tag,line,a,dx,dy,taken){
  const w=tag.offsetWidth,h=tag.offsetHeight,x=clamp(a[0]+dx-(dx<0?w:0),8,vw-w-8);
  let y=clamp(a[1]+dy-(dy<0?h:0),58,vh-58-h);
  if(taken){for(const r of taken)if(x<r[0]+r[2]+6&&x+w+6>r[0]&&y<r[1]+r[3]+5&&y+h+5>r[1])y=r[1]+r[3]+6;taken.push([x,y,w,h]);}
  line.setAttribute('x1',a[0]);line.setAttribute('y1',a[1]);
  line.setAttribute('x2',clamp(a[0],x,x+w));line.setAttribute('y2',clamp(a[1],y,y+h));
  px(tag,x,y);return(x+w*.5)/vw*2-1;
}
const NAMES=[['Watching','sector 12'],['Inspecting','unit CL-7'],['Auditing','camera network'],['Ready','all sectors'],['Covering','metro grid'],['Standing by','all sectors']];
const SEEN=['Face 0.97 match','Plate KXR-2291','Audio 2 voices'];
function frame(now){
  requestAnimationFrame(frame);
  const t=now/1000,dt=Math.min(.05,Math.max(.001,t-last));last=t;
  if(resized){
    resized=false;snap=true;fitDots();
    if(G){G.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));G.renderer.setSize(vw,vh,false);G.renderer.getDrawingBufferSize(G.sz);G.cam.aspect=vw/vh;}
  }
  readFilm();
  const x=tau,ch=Math.min(NCH,Math.floor(x)),moved=ptau<0?0:Math.abs(x-ptau);
  if(ptau>=0)for(const m of [1,3])if((ptau-m)*(x-m)<0)flash(.8);
  // release: the command types itself, then the flock answers
  if(x>=3&&x<4){
    if(!rel.t0)rel.t0=t;
    const total=cmd.total,n=reduced?total:Math.min(total,Math.max(Math.floor(Math.max(0,t-rel.t0-.9)/.06),Math.floor(sat((x-3.14)/.16)*total)));
    if(n>=total&&!rel.done){rel.done=t;if(ptau>=0)flash(.5);}
    cmd.draw(n,n<total?true:Math.floor(t*2.4)%2===0,(!reduced&&n>=total&&Math.random()<.04)?1+((t*60)|0):0);
  }else if(rel.t0&&(x<2.98||x>4.02)){rel.t0=0;rel.done=0;}
  cls(cmd.host,'on',x>=3.12&&x<3.97);
  if(x>NCH+.3&&!reduced)logo.draw(10,false,Math.random()<.014?1+((t*60)|0):0);
  ptau=x;

  stateAt(x,t);
  if(fly.land){fly.land=false;for(const k of KEYS)cur[k]=tgt[k];cur.vis=0;}
  const a=snap?1:1-Math.exp(-dt*9),aEnd=snap?1:lerp(a,1,ss(.55,.85,endK));
  for(const k of KEYS)cur[k]+=(tgt[k]-cur[k])*(k==='ax'||k==='ay'||k==='W'?aEnd:a);
  snap=false;

  // captions; the x-ray tour steps through the five parts as you scroll
  for(const r of ranged){const on=x>=r.a&&x<=r.b;if(on!==r.on){r.on=on;r.el.classList.toggle('on',on);}}
  active=x<1.3?1:x<1.74?1+Math.min(4,Math.floor((x-1.3)/.088)):0;

  // backgrounds: night underneath, day and viewport grey fade over it, the paper is wiped across
  op(bgDay,cur.bgDay);op(bgView,cur.bgView);
  const pr=Math.min(cur.w1,cur.w3),bR=clamp((1-(pr*.5+.5))*100,0,100),band=bR<99.9;
  if(bgPaper._b!==band){bgPaper._b=band;bgPaper.style.display=band?'block':'none';}
  if(band){const cp='inset(0 '+bR.toFixed(2)+'% 0 0)';if(bgPaper._cp!==cp){bgPaper._cp=cp;bgPaper.style.clipPath=cp;bgPaper.style.webkitClipPath=cp;}}
  [[wl1,cur.w1],[wl2,cur.w3]].forEach(w=>{const on=w[1]>-.999&&w[1]<.999;op(w[0],on?1:0);if(on)px(w[0],(w[1]*.5+.5)*vw,0);});
  const lightBase=cur.bgView>.5||cur.bgDay>.5,onPaper=v=>v<pr,inX=v=>v<cur.w1;
  const lightL=lightBase||onPaper(-.86),lightR=lightBase||onPaper(.86),covered=!!G&&x>4.4&&x<5.1&&cur.cover>.2;
  cls(hudDivs[0],'ink',lightL);cls(hudDivs[1],'ink',lightR);cls(hudDivs[2],'ink',lightL&&!covered);cls(hudDivs[3],'ink',lightR&&!covered);
  cls(hud,'blink',t<blinkT);cls(sweepEl,'ink',lightBase);
  cls(hud,'boxed',!!G&&((x>2.5&&cur.dim>.5&&x<3.3)||(x>4.05&&x<4.24)||(x>4.2&&x<5.3&&cur.cover>.08)));cls(hud,'plate',x>5.5);cls(hud,'sheet',x>.98&&x<2.02);
  cls(fxEl,'ink',lightBase||onPaper(-.2));

  // corner readouts
  if(ch!==chapter){chapter=ch;scramble(hudState,NAMES[ch][0]);scramble(hudSub,NAMES[ch][1]);}
  if(ch===3&&rel.done)scramble(hudState,'Releasing');
  if(ch===0){setText(hudK1,'Units');setText(hudV1,'412,906');setText(hudK2,'Airborne');setText(hudV2,(61.2+Math.sin(t*.7)*.3).toFixed(1)+'%');}
  else if(ch===1){setText(hudK1,'Part');setText(hudV1,pad2(active||5)+'/05');setText(hudK2,'Scan');setText(hudV2,pad2(Math.round(sat((x-1)/.76)*99))+'%');}
  else if(ch===2){const nc=G?G.cams:3584;setText(hudK1,'Cameras');setText(hudV1,fmt(nc*Math.min(1,cur.build*1.004)));setText(hudK2,'Dark');setText(hudV2,(78.4*sat(cur.tex)-(cur.live0>.5?.1:0)).toFixed(1)+'%');}
  else if(ch===3){setText(hudK1,'Flock');setText(hudV1,'412,906');setText(hudK2,'Ack');setText(hudV2,rel.done?fmt(412906*(1-Math.pow(1-sat((t-rel.done)/1.3),3))):'0');}
  else if(ch===4){const c=sat(cur.cover);setText(hudK1,'Ledges');setText(hudV1,fmt(26122*c)+'/26,201');setText(hudK2,'Coverage');setText(hudV2,(99.7*c).toFixed(1)+'%');setText(covPct,(99.7*c).toFixed(1)+'%');}
  else{setText(hudK1,'Units');setText(hudV1,'412,906');setText(hudK2,'Status');setText(hudV2,'Nominal');}
  scramble(hudMatter,inX(0)?(onPaper(0)?'X-ray':'Negative'):cur.rad>1?'Glow':cur.data<.5?'Feather':(ch===2&&cur.build>.05&&cur.tex<.5?'Clay':'Data'));
  if(t>clockT){clockT=t+1;clock=clock>0?clock-1:86399;setText(hudClock,pad2((clock/3600)|0)+':'+pad2(((clock/60)|0)%60)+':'+pad2(clock%60));}
  if(t>codeT){
    codeT=t+2.6;const h=((Math.random()*65535)|0).toString(16).toUpperCase().padStart(4,'0');
    scramble(hudCode,'CL7-'+h+' HDG '+String((Math.random()*360)|0).padStart(3,'0'));
    scramble(hudCode2,' ALT '+String(20+((Math.random()*60)|0)).padStart(3,'0')+' SIG -'+(48+((Math.random()*30)|0)));
  }

  // flashes, sweeps, glitch blocks
  if(flashV>.004){flashV*=Math.exp(-dt*6.5);op(flashEl,flashV);}else if(flashEl._o)op(flashEl,0);
  if(!reduced){
    if(t>scanT){scanT=t+5+Math.random()*4;scanK=0;sweepK=0;blinkT=t+.09;}
    if(scanK>=0){scanK+=dt/1.1;if(scanK>1)scanK=-1;}
    if(sweepK>=0){sweepK+=dt/.9;if(sweepK>1){sweepK=-1;op(sweepEl,0);}else{op(sweepEl,.5*Math.sin(sweepK*Math.PI));px(sweepEl,0,sweepK*vh);}}
    if(cur.gl>.03&&G){
      glOn=true;
      if(t>glT){glT=t+.07;gEls.forEach(e=>{
        if(Math.random()<.45){const w=24+Math.random()*vw*.3,h=16+Math.random()*vh*.15;e.style.width=w.toFixed(0)+'px';e.style.height=h.toFixed(0)+'px';px(e,Math.random()*(vw-w),Math.random()*(vh-h));}
        op(e,Math.random()<cur.gl*.75?.3+Math.random()*.5:0);});}
    }else if(glOn){glOn=false;gEls.forEach(e=>op(e,0));}
  }

  if(!G)return;
  const U=G.U,WU=G.WU,bird=G.bird,cam=G.cam,asp=vw/vh;
  const boot=t-tBoot,bootV=reduced?1:sat(boot/1.1);
  U.uT.value=t;WU.uT.value=t;U.uPh.value=(U.uPh.value+dt*cur.fsp)%6.2831853;
  U.uMorph.value=cur.morph;U.uData.value=cur.data;U.uVis.value=cur.vis*bootV;U.uFlap.value=cur.flap;U.uActive.value=active;
  U.uW1.value=WU.uW1.value=cur.w1;U.uW3.value=cur.w3;U.uRad.value=cur.rad;U.uGlow.value=cur.glow;
  U.uScan.value=scanK>=0?lerp(-1.35,1.2,scanK):-9;U.uScanAmt.value=scanK>=0?1:0;
  const perched=cur.morph<.002,bandOpen=cur.w1>-1.2;
  G.cells.visible=!(cur.w1>1.2||cur.rad>3.2);
  G.real.visible=perched&&cur.data<.999&&cur.w1<1.2;
  G.xrayA.visible=G.inner.visible=perched&&bandOpen;
  G.xrayB.visible=cur.rad>.01;
  const ho=.5*sat(cur.rad/2.4);G.halo.visible=ho>.01;G.halo.material.opacity=ho;

  // bird stays at the origin; the camera orbits it and the wall moves around it
  bird.position.set(0,Math.sin(t*1.7)*.04*cur.morph,0);
  bird.rotation.set(0,Math.PI+Math.sin(t*.45)*.02*(1-cur.morph),cur.brz+Math.sin(t*1.3)*.03*cur.flap);
  bird.updateMatrixWorld(true);
  const pk=1-Math.exp(-dt*4);par.x+=(par.tx-par.x)*pk;par.y+=(par.ty-par.y)*pk;
  // the hand-turned offset fades as the film moves on, and never takes the camera behind the wall or under the city
  if(!orb.on&&moved>0){const k=Math.exp(-moved*14);orb.yaw*=k;orb.pitch*=k;}
  if(x>2.06&&x<3.05)orb.yaw=clamp(orb.yaw,-1.38-cur.yaw,1.38-cur.yaw);
  orb.pitch=clamp(orb.pitch,(x>2.06&&x<5.5?.03:-1.4)-cur.pitch,1.45-cur.pitch);
  const pf=reduced?0:1,yaw=cur.yaw+orb.yaw+par.x*.09*pf,pitch=clamp(cur.pitch+orb.pitch-par.y*.04*pf,-1.45,1.45);
  const tg=G.v2.set(cur.fx,cur.fy,0).applyMatrix4(bird.matrixWorld);
  const th=Math.tan(cur.fov*Math.PI/360),dist=cur.W/(2*th*asp),H=2*th*dist,W=H*asp;
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  cam.fov=cur.fov;cam.updateProjectionMatrix();
  cam.position.set(tg.x+sy*cp*dist,tg.y+sp*dist,tg.z+cy*cp*dist);cam.up.set(0,1,0);cam.lookAt(tg);
  const sx=-cur.ax*W/2,su=-cur.ay*H/2;
  cam.position.x+=cy*sx-sy*sp*su;cam.position.y+=cp*su;cam.position.z+=-sy*sx-cy*sp*su;
  cam.updateMatrixWorld(true);
  // seen from above against covered rooftops the bird turns pale, so it never sits blue on blue
  const elev=Math.asin(clamp(-G.v.copy(bird.position).sub(cam.position).normalize().y,-1,1));
  pale+=(ss(.38,.56,elev)*ss(.3,.5,cur.cover)*(x>4.2&&x<5.3?1:0)-pale)*a;U.uPale.value=pale;

  // wall / city
  const wall=G.wall;
  wall.visible=cur.build>.003&&!(x>NCH+.75);
  wall.position.set(cur.gx,cur.gy,cur.gz);wall.rotation.x=cur.grot;wall.scale.setScalar(cur.gs);wall.updateMatrixWorld(true);
  WU.uBuild.value=cur.build;WU.uTex.value=cur.tex;WU.uLive0.value=cur.live0;WU.uDim.value=cur.dim;WU.uCity.value=cur.city;WU.uCover.value=cur.cover;
  WU.uFog.value.set(dist*cur.fogA,dist*cur.fogB);
  wall.worldToLocal(G.v.set(0,0,0));WU.uBird.value.set(G.v.x,G.v.y);
  WU.uFogR.value.set(lerp(400,17,cur.city),lerp(800,35,cur.city));
  WU.uSil.value=cur.sil;
  const go=cur.giz*(reduced?.6:(.85+.15*Math.sin(t*30)));
  G.giz.forEach((g,i)=>{const o=go*(i===0?.45:.9);g.visible=o>.01;g.material.opacity=o;});

  // eyes
  const bootK=reduced?1:(boot<1.0?0:boot<1.12?1:boot<1.24?.1:boot<1.4?.8:boot<1.47?.3:1);
  const eo=cur.eye*bootK*sat(cur.vis*2-.6)*(reduced?1:(.92+.08*Math.sin(t*9)));
  const es=cur.eyeS*(1+.3*sat(1-Math.abs(cur.data-.12)*8)*(x<1?1:0));
  G.eyes.forEach((e,i)=>{
    const s=i?1:-1;e.position.set(lerp(.592,.737,cur.morph),lerp(.574,.125,cur.morph),s*.105);e.scale.set(es,es,1);
    const w=G.v.copy(e.position).applyMatrix4(bird.matrixWorld),n=G.v2.set(0,0,s).transformDirection(bird.matrixWorld);
    const face=sat(n.dot(G.v3.copy(cam.position).sub(w).normalize())*2.4+.1);
    const o=eo*face*(inX(w.project(cam).x)?0:1);
    e.material.opacity=o;e.visible=o>.01;
  });

  // overlays tied to the model
  const mo=ss(1.28,1.32,x)*(1-ss(1.8,1.84,x));
  for(let i=0;i<5;i++){const el=mkEls[i];if(mo>0){const p=project(ANCHOR[i]);px(el,p[0],p[1]);cls(el,'on',active===i+1);}op(el,mo);}
  const o=[0,0,0];let ro=0;
  if(x<1.3){
    // what the eye is taking in: three readings, each joined to the lens
    const e=project([.592,.574,-.105]),out=1-ss(1.23,1.27,x);
    const off=P?[[-.40*vw,-.2*vh],[-.5*vw,-.105*vh],[-.42*vw,.115*vh]]:[[-.27*vw,-Math.max(.25*vh,112)],[-.35*vw,-Math.max(.085*vh,46)],[-.29*vw,Math.max(.075*vh,34)]];
    for(let i=0,taken=[];i<3;i++){
      o[i]=ss(.44+.07*i,.5+.07*i,x)*out;
      if(o[i]>0){setText(tags[i],SEEN[i]);cls(tags[i],'ink',onPaper(placeTag(tags[i],tls[i],e,off[i][0],off[i][1],taken)));}
    }
  }else if(x>2.2&&x<3.1){
    o[0]=ss(2.32,2.42,x)*(1-ss(3,3.06,x));
    if(o[0]>0){setText(tags[0],cur.live0>.5?'CAM 0417 live':'CAM 0417 dark 212 d');placeTag(tags[0],tls[0],projectW([-.86,0,2.7]),-30,-52);cls(tags[0],'ink',lightBase);}
  }else if(x>3.3&&x<4.1){
    // wing tips, bent the same way the shader bends them
    const fa=(Math.sin(U.uPh.value)*.62+.1)*cur.flap*1.162,ty=.08+.14*Math.cos(fa)+1.27*Math.sin(fa),tz=.16+1.27*Math.cos(fa)-.14*Math.sin(fa);
    const c=project([0,.06,0]),a1=project([-.32,ty,-tz]),a2=project([-.32,ty,tz]);
    ring.setAttribute('cx',c[0]);ring.setAttribute('cy',c[1]);ring.setAttribute('r',clamp(Math.hypot(a1[0]-a2[0],a1[1]-a2[1])*.31,56,vh*.3));
    ro=.6*ss(3.46,3.54,x)*(1-ss(3.84,3.9,x));o[0]=o[1]=ss(3.5,3.58,x)*(1-ss(3.82,3.88,x));
    if(o[0]>0){setText(tags[0],'CL7-0417');setText(tags[1],'Airborne');const l=a1[0]<a2[0]?a1:a2,r=a1[0]<a2[0]?a2:a1;placeTag(tags[0],tls[0],l,-10,vh<520?44:-56);placeTag(tags[1],tls[1],r,10,48);cls(tags[0],'ink',false);cls(tags[1],'ink',false);}
  }
  op(ring,ro);for(let i=0;i<3;i++){op(tags[i],o[i]);op(tls[i],o[i]*.7);}

  G.renderer.render(G.scene,cam);
}

/* ---------- end card ---------- */
$('.go').addEventListener('click',e=>{e.preventDefault();flash(1);endEl.scrollIntoView();$('#req').focus({preventScroll:true});});
$('#ca').addEventListener('click',function(){
  const t=$('#caT').textContent,s=$('#caS'),ok=()=>{s.textContent='Copied';clearTimeout(s._t);s._t=setTimeout(()=>{s.textContent='Copy';},1800);};
  const old=()=>{try{const a=D.createElement('textarea');a.value=t;a.setAttribute('readonly','');a.style.cssText='position:fixed;left:0;top:0;opacity:0';D.body.appendChild(a);a.select();const r=D.execCommand('copy');a.remove();if(r)ok();else throw 0;}catch(e){const r=D.createRange();r.selectNodeContents($('#caT'));const g=getSelection();g.removeAllRanges();g.addRange(r);s.textContent='Selected';}};
  try{navigator.clipboard.writeText(t).then(ok,old);}catch(e){old();}
});
$('#req').addEventListener('click',function(){
  this.disabled=true;
  const msg='Request logged. A unit is on its way to your window.';
  typeInto($('#reply'),msg);$('#replySr').textContent=msg;
  if(!reduced){fly.on=true;fly.t0=performance.now()/1000;flash(.35);}
  setTimeout(()=>{this.disabled=false;},5200);
});

fitDots();
requestAnimationFrame(now=>{started=true;frame(now);setTimeout(bootGL,40);});
})();
