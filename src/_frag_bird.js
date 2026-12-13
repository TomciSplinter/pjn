/* ---------- the bird, as signed distance fields ----------
   One shape per pose. Each is sampled once on a grid; the grid gives both the smooth skin
   (surface nets) and the data cells (one cube per surface cell), so the two always line up. */
let PART=0;
// primitives are built once so each sample costs a handful of multiplies and one or two square roots
const E=(cx,cy,cz,rx,ry,rz,rot)=>{
  const c=Math.cos(rot||0),s=Math.sin(rot||0),ax=1/(rx*rx),ay=1/(ry*ry),az=1/(rz*rz),m=Math.min(rx,ry,rz);
  return(x,y,z)=>{x-=cx;y-=cy;z-=cz;const X=x*c+y*s,Y=y*c-x*s,a=X*X*ax,b=Y*Y*ay,d=z*z*az,k0=Math.sqrt(a+b+d),k1=Math.sqrt(a*ax+b*ay+d*az);return k1<1e-9?-m:k0*(k0-1)/k1;};
};
const C=(ax,ay,az,bx,by,bz,ra,rb)=>{
  const dx=bx-ax,dy=by-ay,dz=bz-az,il=1/(dx*dx+dy*dy+dz*dz),dr=rb-ra;
  return(x,y,z)=>{const px=x-ax,py=y-ay,pz=z-az;let h=(px*dx+py*dy+pz*dz)*il;h=h<0?0:h>1?1:h;const ex=px-dx*h,ey=py-dy*h,ez=pz-dz*h;return Math.sqrt(ex*ex+ey*ey+ez*ez)-(ra+dr*h);};
};
const smin=(a,b,k)=>{let h=.5+.5*(b-a)/k;h=h<0?0:h>1?1:h;return b+(a-b)*h-k*h*(1-h);};
// parts: 0 body, 1 head and neck, 2 tail, 3/4 wings, 5 legs (6, the beak, is modelled on its own below)
function pick(body,head,tail,wing,legs,z){
  let p=0,m=body;if(head<m){m=head;p=1;}if(tail<m){m=tail;p=2;}if(wing<m){m=wing;p=z<0?3:4;}if(legs<m){m=legs;p=5;}
  PART=p;
  let d=smin(smin(body,head,.08),tail,.05);
  if(wing<d)d=wing;if(legs<d)d=legs;
  return d;
}
// standing: a rock pigeon in profile, beak toward +x
const SP={
  core:E(-.02,0,0,.50,.252,.232,.36),breast:E(.24,.005,0,.262,.248,.212),vent:E(-.40,-.13,0,.22,.095,.125,.36),
  head:E(.555,.535,0,.128,.114,.104),brow:E(.607,.548,0,.082,.082,.076),neck:C(.30,.12,0,.49,.42,0,.175,.112),
  beak:C(.655,.535,0,.845,.488,0,.04,.018),cere:E(.682,.572,0,.043,.03,.04),
  tail:E(-.74,-.19,0,.30,.036,.12,.34),wing:E(-.13,.05,.196,.47,.188,.066,.30),tip:C(-.40,-.03,.18,-.80,-.19,.085,.056,.022),
  thigh:E(-.02,-.215,.088,.085,.09,.068),shin:C(-.01,-.28,.09,.03,-.50,.095,.027,.023),
  t1:C(.03,-.512,.095,.185,-.524,.095,.022,.017),t2:C(.03,-.512,.095,.16,-.524,.165,.021,.016),
  t3:C(.03,-.512,.095,.16,-.524,.03,.021,.016),t4:C(.03,-.512,.095,-.065,-.524,.095,.021,.016)
};
function sdPerch(x,y,z){
  const az=z<0?-z:z;
  const body=smin(smin(SP.core(x,y,z),SP.breast(x,y,z),.10),SP.vent(x,y,z),.08);
  const head=smin(smin(smin(SP.head(x,y,z),SP.brow(x,y,z),.04),SP.cere(x,y,z),.025),SP.neck(x,y,z),.09);
  const wing=smin(SP.wing(x,y,az),SP.tip(x,y,az),.05);
  let legs=SP.thigh(x,y,az),l;
  if(y<-.2){l=SP.shin(x,y,az);if(l<legs)legs=l;l=SP.t1(x,y,az);if(l<legs)legs=l;l=SP.t2(x,y,az);if(l<legs)legs=l;l=SP.t3(x,y,az);if(l<legs)legs=l;l=SP.t4(x,y,az);if(l<legs)legs=l;}
  return pick(body,head,SP.tail(x,y,z),wing,legs,z);
}
// flying: neck out, tail fanned, wings spread along z
const SF={
  core:E(0,0,0,.54,.205,.20,.03),breast:E(.22,-.015,0,.26,.205,.195),
  head:E(.70,.085,0,.128,.114,.104),brow:E(.752,.095,0,.082,.082,.076),neck:C(.36,.02,0,.62,.07,0,.16,.11),
  beak:C(.80,.08,0,.99,.045,0,.04,.018),cere:E(.827,.115,0,.043,.03,.04),legs:C(-.16,-.16,.08,-.46,-.17,.08,.036,.026)
};
function sdFly(x,y,z){
  const az=z<0?-z:z;
  const body=smin(SF.core(x,y,z),SF.breast(x,y,z),.10);
  const head=smin(smin(smin(SF.head(x,y,z),SF.brow(x,y,z),.04),SF.cere(x,y,z),.025),SF.neck(x,y,z),.09);
  // tail: a wedge that opens toward the back, scalloped at the end
  let u=(-.42-x)/.66;u=u<0?0:u>1?1:u;
  const tail=Math.max(Math.abs(y-.01+.03*u)-.03,az-.09-.25*u,x+.40,-1.09+.035*Math.cos(az*42)-x);
  let t=(az-.14)/1.30;t=t<0?0:t>1?1:t;
  const xc=.10-.42*t*t,yc=.07+.22*t-.07*t*t,th=.05-.023*t;
  let ch=.40-.28*Math.pow(t,1.6);
  if(x<xc)ch*=1+(.09+.3*ss(.55,1,t))*Math.cos(az*44)*ss(.18,.5,t);
  const qx=(x-xc)/ch,qy=(y-yc)/th;
  const wing=Math.max((Math.sqrt(qx*qx+qy*qy)-1)*(ch<th?ch:th),az-1.44,.12-az);
  return pick(body,head,tail,wing,SF.legs(x,y,az),z);
}
// sample a shape on a grid of nodes, exactly near the surface and coarsely elsewhere; mirrored in z
function makeField(sdf,b,h){
  const x0=Math.round(b[0]/h)*h,y0=Math.round(b[2]/h)*h;
  const nx=Math.round((b[1]-x0)/h)+1,ny=Math.round((b[3]-y0)/h)+1,kc=Math.round(b[4]/h),nz=2*kc+1;
  const d=new Float32Array(nx*ny*nz),B=4,near=[],R=h*B*.866*1.8;
  for(let bk=kc;bk<nz-1;bk+=B)for(let bj=0;bj<ny-1;bj+=B)for(let bi=0;bi<nx-1;bi+=B){
    const i1=Math.min(bi+B,nx-1),j1=Math.min(bj+B,ny-1),k1=Math.min(bk+B,nz-1);
    const dc=sdf(x0+(bi+i1)*.5*h,y0+(bj+j1)*.5*h,((bk+k1)*.5-kc)*h);
    if(Math.abs(dc)<R)near.push(bi,bj,bk,i1,j1,k1);
    else for(let k=bk;k<=k1;k++)for(let j=bj;j<=j1;j++)for(let i=bi;i<=i1;i++)d[i+nx*(j+ny*k)]=dc;
  }
  const done=new Uint8Array(nx*ny*nz);
  for(let n=0;n<near.length;n+=6)
    for(let k=near[n+2];k<=near[n+5];k++)for(let j=near[n+1];j<=near[n+4];j++)for(let i=near[n];i<=near[n+3];i++){
      const q=i+nx*(j+ny*k);if(!done[q]){done[q]=1;d[q]=sdf(x0+i*h,y0+j*h,(k-kc)*h);}
    }
  for(let k=0;k<kc;k++)d.copyWithin(nx*ny*k,nx*ny*(2*kc-k),nx*ny*(2*kc-k+1));
  return{nx,ny,nz,kc,d,h,x0,y0,z0:-kc*h};
}
// smooth skin: surface nets, one vertex per cell the surface passes through
function fieldMesh(f,sdf){
  const{nx,ny,nz,d,h,x0,y0,z0}=f,cx=nx-1,cy=ny-1,cz=nz-1,sxy=nx*ny;
  const vid=new Int32Array(cx*cy*cz).fill(-1),pos=[],nor=[],part=[],idx=[],v=new Float32Array(8);
  const E=[0,1,2,3,4,5,6,7,0,2,1,3,4,6,5,7,0,4,1,5,2,6,3,7];
  for(let k=0;k<cz;k++)for(let j=0;j<cy;j++)for(let i=0;i<cx;i++){
    const q=i+nx*(j+ny*k);let mask=0;
    for(let m=0;m<8;m++){const val=d[q+(m&1)+((m>>1)&1)*nx+((m>>2)&1)*sxy];v[m]=val;if(val<0)mask|=1<<m;}
    if(mask===0||mask===255)continue;
    let px=0,py=0,pz=0,n=0;
    for(let e=0;e<24;e+=2){
      const a=E[e],c=E[e+1],va=v[a],vc=v[c];if((va<0)===(vc<0))continue;
      const t=va/(va-vc);
      px+=(a&1)+((c&1)-(a&1))*t;py+=((a>>1)&1)+(((c>>1)&1)-((a>>1)&1))*t;pz+=((a>>2)&1)+(((c>>2)&1)-((a>>2)&1))*t;n++;
    }
    const X=x0+(i+px/n)*h,Y=y0+(j+py/n)*h,Z=z0+(k+pz/n)*h;
    const gx=v[1]+v[3]+v[5]+v[7]-v[0]-v[2]-v[4]-v[6],gy=v[2]+v[3]+v[6]+v[7]-v[0]-v[1]-v[4]-v[5],gz=v[4]+v[5]+v[6]+v[7]-v[0]-v[1]-v[2]-v[3],gl=Math.sqrt(gx*gx+gy*gy+gz*gz)||1;
    vid[i+cx*(j+cy*k)]=pos.length/3;
    const e=h*.3,dx=sdf(X+e,Y,Z),dy=sdf(X,Y+e,Z),dz=sdf(X,Y,Z+e),d0=sdf(X,Y,Z);
    let ax=dx-d0,ay=dy-d0,az=dz-d0,al=Math.sqrt(ax*ax+ay*ay+az*az);
    if(al<1e-7||ax*gx+ay*gy+az*gz<0){ax=gx;ay=gy;az=gz;al=gl;}
    pos.push(X,Y,Z);nor.push(ax/al,ay/al,az/al);part.push(PART);
    // quads around the three grid edges leaving this cell's low corner
    const c0=i+cx*(j+cy*k),in0=v[0]<0;
    const quad=(a,b2,c2)=>{const A=vid[c0],Bq=vid[c0-a],C=vid[c0-a-b2],Dq=vid[c0-b2];if(Bq<0||C<0||Dq<0)return;
      if(c2)idx.push(A,Bq,C,A,C,Dq);else idx.push(A,C,Bq,A,Dq,C);};
    if((v[1]<0)!==in0&&j>0&&k>0)quad(cx,cx*cy,in0);
    if((v[2]<0)!==in0&&i>0&&k>0)quad(cx*cy,1,in0);
    if((v[4]<0)!==in0&&i>0&&j>0)quad(1,cx,in0);
  }
  return{pos,nor,part,idx};
}
// data cells: one cube for every grid cell on the surface (the beak is added from its own shape)
function fieldVoxels(f,sdf,beak){
  const{nx,ny,nz,d,h,x0,y0,z0}=f,cx=nx-1,cy=ny-1,cz=nz-1,sxy=nx*ny,occ=new Uint8Array(cx*cy*cz);
  const sum=q=>d[q]+d[q+1]+d[q+nx]+d[q+nx+1]+d[q+sxy]+d[q+sxy+1]+d[q+sxy+nx]+d[q+sxy+nx+1];
  for(let k=0;k<cz;k++)for(let j=0;j<cy;j++)for(let i=0;i<cx;i++){
    if(sum(i+nx*(j+ny*k))<0)occ[i+cx*(j+cy*k)]=1;
    else if(beak(x0+(i+.5)*h,y0+(j+.5)*h,z0+(k+.5)*h)<h*.12)occ[i+cx*(j+cy*k)]=2;
  }
  const at=(i,j,k)=>i>=0&&j>=0&&k>=0&&i<cx&&j<cy&&k<cz&&occ[i+cx*(j+cy*k)];
  const out=[];
  for(let k=0;k<cz;k++)for(let j=0;j<cy;j++)for(let i=0;i<cx;i++){
    const o=occ[i+cx*(j+cy*k)];if(!o)continue;
    if(at(i-1,j,k)&&at(i+1,j,k)&&at(i,j-1,k)&&at(i,j+1,k)&&at(i,j,k-1)&&at(i,j,k+1))continue;
    const q=i+nx*(j+ny*k),x=x0+(i+.5)*h,y=y0+(j+.5)*h,z=z0+(k+.5)*h;
    let gx,gy,gz,part;
    if(o===2){const b0=beak(x,y,z);gx=beak(x+h,y,z)-b0;gy=beak(x,y+h,z)-b0;gz=beak(x,y,z+h)-b0;part=1;}
    else{
      gx=d[q+1]+d[q+nx+1]+d[q+sxy+1]+d[q+sxy+nx+1]-d[q]-d[q+nx]-d[q+sxy]-d[q+sxy+nx];
      gy=d[q+nx]+d[q+nx+1]+d[q+sxy+nx]+d[q+sxy+nx+1]-d[q]-d[q+1]-d[q+sxy]-d[q+sxy+1];
      gz=d[q+sxy]+d[q+sxy+1]+d[q+sxy+nx]+d[q+sxy+nx+1]-d[q]-d[q+1]-d[q+nx]-d[q+nx+1];
      sdf(x,y,z);part=PART;
    }
    const gl=Math.sqrt(gx*gx+gy*gy+gz*gz)||1;
    out.push({x,y,z,nx:gx/gl,ny:gy/gl,nz:gz/gl,part});
  }
  return out;
}
// pair the cells of the two poses part by part, so wings fold into wings and heads into heads
function pairPoses(A,B){
  const kA=[v=>v.x,v=>v.x,v=>-v.x,v=>-v.x,v=>-v.x,v=>-v.y];
  const kB=[v=>v.x,v=>v.x,v=>-v.x,v=>Math.abs(v.z),v=>Math.abs(v.z),v=>-v.x];
  const inst=[];
  for(let p=0;p<6;p++){
    const a=A.filter(v=>v.part===p).sort((u,v)=>kA[p](u)-kA[p](v));
    const b=B.filter(v=>v.part===p).sort((u,v)=>kB[p](u)-kB[p](v));
    const n=Math.max(a.length,b.length);if(!n)continue;
    for(let j=0;j<n;j++){
      const ia=a.length?Math.floor(j*a.length/n):-1,ib=b.length?Math.floor(j*b.length/n):-1;
      const fa=ia>=0&&(j===0||Math.floor((j-1)*a.length/n)!==ia)?1:0;
      const fb=ib>=0&&(j===0||Math.floor((j-1)*b.length/n)!==ib)?1:0;
      inst.push({a:a[ia]||b[ib],b:b[ib]||a[ia],flag:fa+2*fb,part:p});
    }
  }
  return inst;
}
// the beak of the smooth skin: two tapering tubes, too fine for the grid to carry
function sweep(o,n,m,cen,rad,part){
  const base=o.pos.length/3;
  for(let i=0;i<=n;i++){
    const t=i/n,c=cen(t),c1=cen(Math.max(0,t-.02)),c2=cen(Math.min(1,t+.02)),r=rad(t);
    let tx=c2[0]-c1[0],ty=c2[1]-c1[1];const tl=Math.sqrt(tx*tx+ty*ty)||1;tx/=tl;ty/=tl;
    for(let j=0;j<m;j++){
      const a=j/m*6.2831853,ca=Math.cos(a),sa=Math.sin(a);
      o.pos.push(c[0]-ty*ca*r[0],c[1]+tx*ca*r[0],sa*r[1]);
      const nx=-ty*ca/r[0],ny=tx*ca/r[0],nz=sa/r[1],nl=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;
      o.nor.push(nx/nl,ny/nl,nz/nl);o.part.push(part);
    }
  }
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=base+i*m+j,b=base+i*m+(j+1)%m;o.idx.push(a,b,a+m,b,b+m,a+m);}
}
function addBeak(o,ox,oy){
  // upper half, with the small hook at the tip; then the lower half
  sweep(o,14,14,t=>[ox+.628+.225*t,oy+.548-.052*t-.016*t*t*t*t],t=>[.004+.031*Math.pow(1-t,.9),.006+.036*Math.pow(1-t,.8)],6);
  sweep(o,10,12,t=>[ox+.628+.185*t,oy+.516-.030*t],t=>[.003+.015*Math.pow(1-t,.8),.005+.031*Math.pow(1-t,.8)],6);
  return o;
}
// where the five installed parts sit, for the numbered markers
const ANCHOR=[[.592,.574,-.1],[.425,.33,-.11],[0,-.03,-.14],[-.74,-.175,0],[.01,-.40,-.095]];
function buildBird(h){
  const fA=makeField(sdPerch,[-1.14,.92,-.62,.72,.34],h),fB=makeField(sdFly,[-1.20,1.08,-.34,.44,1.52],h);
  const inst=pairPoses(fieldVoxels(fA,sdPerch,SP.beak),fieldVoxels(fB,sdFly,SF.beak)),N=inst.length,R=rng(7);
  const aA=new Float32Array(N*3),aB=new Float32Array(N*3),aNA=new Float32Array(N*3),aNB=new Float32Array(N*3),aR=new Float32Array(N*4),aK=new Float32Array(N*2);
  inst.forEach((v,i)=>{
    const a=v.a,b=v.b;
    aA.set([a.x,a.y,a.z],i*3);aB.set([b.x,b.y,b.z],i*3);aNA.set([a.nx,a.ny,a.nz],i*3);aNB.set([b.nx,b.ny,b.nz],i*3);
    let tone=.5+(R()-.5)*.7;
    if(v.part===3||v.part===4){const u=a.x+.45*a.y;if((u>-.47&&u<-.39)||(u>-.29&&u<-.21))tone-=.34;}   // wing bars
    if(v.part===1&&a.y>.24&&a.y<.40&&a.x<.52)tone+=.3;                                                  // neck sheen
    if(v.part===2&&a.x<-.93)tone-=.3;                                                                    // tail band
    aR.set([R(),R(),sat(tone),R()],i*4);aK.set([v.part,v.flag],i*2);
  });
  return{N,aA,aB,aNA,aNB,aR,aK,meshA:addBeak(fieldMesh(fA,sdPerch),0,0),meshB:addBeak(fieldMesh(fB,sdFly),.145,-.45),org:[fA.x0,fA.y0,fA.z0]};
}
