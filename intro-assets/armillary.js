import {Matrix4,Vector3} from './three.module.min.js';
import {ease,skyState} from './story-state.js?v=20261212-studio';
import {studyCamera,studyAssets,drawStudy,drawGlass} from './study.js?v=20261212-studio';
import {instrument,galaxy,generator} from './celestial-model.js?v=20261212-studio';

// The same Three.js meshes are projected into a transparent canvas on all
// devices, so entering this passage never needs a second WebGL context.
const tau=Math.PI*2;
function surface(n){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=n;
  return canvas;
}
function glow(ctx,x,y,r,color,amount) {
  if(r<.1||amount<=0)return;
  const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
  gradient.addColorStop(0,color);gradient.addColorStop(1,color+'00');
  ctx.globalAlpha=Math.min(1,amount);ctx.fillStyle=gradient;
  ctx.fillRect(x-r,y-r,2*r,2*r);
}
function flare(ctx,x,y,size,power) {
  ctx.save();ctx.globalCompositeOperation='lighter';
  glow(ctx,x,y,size*3,'#d6a469',power*.22);
  glow(ctx,x,y,size*.58,'#ffe9bb',power*.88);
  ctx.translate(x,y);
  ctx.globalAlpha=power;ctx.fillStyle='#fff8d8';
  ctx.beginPath();ctx.moveTo(0,-size);
  for(let i=0;i<4;i++){ctx.quadraticCurveTo(0,0,size,0);ctx.rotate(Math.PI/2);}
  ctx.fill();ctx.restore();
}

// Sample a sphere's surface normals once. Low-frequency turbulence carries
// finer veins, with a blue limb, a warm grazing light and a dark terminator.
function* makeOrb(n) {
  const img=surface(n),ctx=img.getContext('2d'),data=ctx.createImageData(n,n),px=data.data;
  const rand=generator(1964),table=Float32Array.from({length:65536},rand);
  function noise(x,y){
    const ix=Math.floor(x),iy=Math.floor(y),i=(ix+iy*256)&65535;
    let u=x-ix,v=y-iy;
    u=u*u*(3-2*u);v=v*v*(3-2*v);
    return ((1-u)*table[i]+u*table[(i+1)&65535])*(1-v)+
      ((1-u)*table[(i+256)&65535]+u*table[(i+257)&65535])*v;
  }
  function clouds(x,y) {
    let f=0,a=.52;
    for(let j=0;j<6;j++){
      f+=a*noise(x,y);
      const next=x*1.68-y*1.16+43;
      y=x*1.16+y*1.68+17;x=next;a*=.5;
    }
    return f;
  }
  for(let j=0;j<n;j++) {
    if(j%4===0)yield;
    for(let i=0;i<n;i++) {
    const x=(i+.5)*2/n-1,y=(j+.5)*2/n-1,r=x*x+y*y;
    if(r>=1)continue;
    const z=Math.sqrt(1-r),u=x*2.2+z*.9,v=y*3.6-z*.5;
    const swirl=clouds(u,v)*2.5, mist=clouds(u+swirl*1.15,v+swirl*.48);
    const f=clouds(u*4+mist*3.9+swirl*2,v*3+swirl*2-mist*2);
    const light=.43*x-.86*y+.18*z;
    const sun=Math.pow(Math.max(0,light),1.65),rim=(1-z)**4;
    const ink=(.18+f*.63+mist*.35)*(.1+.9*sun);
    const white=ease(.45,.78,f*.65+mist*.45)*(.12+sun*.88);
    const metal=Math.pow(Math.max(0,1-Math.abs(mist+.33*f-.8)*65),3)*.78;
    const border=rim*(.16+.94*sun),shine=(1-z)**1.8*sun*sun;
    const warm=(metal*(.17+sun*.86)+shine*1.9);
    const k=(j*n+i)*4;
    px[k]=3+ink*44+white*137+border*125+warm*224;
    px[k+1]=5+ink*86+white*135+border*186+warm*155;
    px[k+2]=10+ink*140+white*126+border*254+warm*77;
    px[k+3]=Math.min(255,(1-r)*n*86);
    }
  }
  ctx.putImageData(data,0,0);
  return img;
}

const tmp=new Vector3(),matrix=new Matrix4();
function point(world,x,y,z) {
  tmp.set(x,y,z).applyMatrix4(world);
  return [tmp.x,tmp.y,tmp.z];
}

// Depth-sort short sections rather than entire rings. Their front and back
// arcs interleave each other and are occluded by the central sphere.
function drawBands(ctx,model,pose,front,time){
  const {distance,focal,reveal,away}=pose;
  const alpha=ease(.07,.58,reveal)*(1-ease(.58,1,away));
  if(alpha<=.001)return;
  const faces=[],ticks=[],studs=[];
  for(const [idx,mesh] of model.bands.entries()){
    const {segments,r,w,d,graduations}=mesh.userData;
    const a=mesh.geometry.attributes.position.array;
    const world=mesh.matrixWorld;
    const vertices=[];
    for(let i=0;i<a.length;i+=3){
      const v=point(world,a[i],a[i+1],a[i+2]),k=focal/(distance-v[2]);
      vertices.push([v[0]*k,-v[1]*k,v[2]]);
    }
    const normal=tmp.set(0,0,1).transformDirection(world).clone();
    for(let i=0;i<segments;i++){
      const j=i*4,next=(i+1)%segments*4;
      const v=vertices[j+2],u=vertices[j+3],b=vertices[next+2],c=vertices[next+3];
      if((v[2]>=0)!==front)continue;
      const angle=tau*i/segments;
      const n=tmp.set(Math.cos(angle),Math.sin(angle),0).transformDirection(world);
      const lit=.35+.25*n.y+.22*n.x+.16*Math.cos(3*angle+idx+time*.28);
      const spec=Math.max(0,Math.cos(5*angle+idx+time*.16))**24;
      const strength=(front?1:.59)*Math.min(1,.23+lit+spec*.54);
      const offset=normal.z>0?0:-2;
      faces.push([v[2],vertices[j+3+offset],vertices[j+2+offset],vertices[next+2+offset],vertices[next+3+offset],strength,idx]);
      const outer=n.z>r/distance;
      faces.push([v[2]-.005,vertices[j+(outer?1:0)],vertices[j+(outer?2:3)],
        vertices[next+(outer?2:3)],vertices[next+(outer?1:0)],strength*.5,idx]);
      if(graduations && i%(segments/graduations)===0){
        const len=i%15===0?.94:i%5===0?.72:.36;
        ticks.push([v[0],v[1],v[0]+(u[0]-v[0])*len,v[1]+(u[1]-v[1])*len]);
      }
      if(idx<4 && i%45===0){
        const dot=point(world,(r-w*.5)*Math.cos(angle),(r-w*.5)*Math.sin(angle),d);
        const k=focal/(distance-dot[2]);
        studs.push([dot[0]*k,-dot[1]*k,k*(idx===0?.032:.024),idx]);
      }
    }
  }
  ctx.save();ctx.globalAlpha=alpha;
  faces.sort((a,b)=>a[0]-b[0]);
  for(const [,a,b,c,d,s,idx] of faces){
    const tint=idx===1||idx===3? [177,187,200] : [244,195,130];
    ctx.fillStyle='rgb('+Math.round(tint[0]*s)+','+Math.round(tint[1]*s)+','+Math.round(tint[2]*s)+')';
    ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.lineTo(d[0],d[1]);ctx.closePath();
    ctx.fill();ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.55;ctx.stroke();
    ctx.beginPath();ctx.moveTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.strokeStyle='#fff3d699';ctx.lineWidth=.6;ctx.stroke();
  }
  ctx.beginPath();
  for(const [x,y,u,v] of ticks){ctx.moveTo(x,y);ctx.lineTo(u,v);}
  ctx.strokeStyle='#2b2119c4';ctx.lineWidth=.85;ctx.stroke();
  for(const [x,y,r,i] of studs){
    const fill=ctx.createRadialGradient(x+r*.33,y-r*.42,0,x,y,r);
    fill.addColorStop(0,'#fffdee');fill.addColorStop(.3,'#e2b985');fill.addColorStop(.8,'#48311f');fill.addColorStop(1,'#dab47a');
    ctx.fillStyle=fill;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
    if(i===0 && front)flare(ctx,x,y,r*1.9,alpha*.6);
  }
  ctx.restore();
}

// Project stellar populations from a tilted volume. Small and distant
// stars form a continuous disk, near stars have a separate luminous core.
function drawGalaxy(ctx,stars,pose,t,time) {
  const {unit,portrait}=pose;
  const alpha=ease(.176,.198,t);
  if(alpha<.001)return;
  const dive=ease(.197,.241,t),pull=ease(.174,.201,t);
  const distance=2.9-1.47*(1-pull)-1.87*dive;
  const size=unit*(portrait?1.29:1.79);
  stars.rotation.set(1.06+.18*(1-pull)-dive*.6,.17,-.60+time*.012,'ZXY');
  stars.updateMatrixWorld();
  const m=matrix.copy(stars.matrixWorld).elements;
  const {position,heat}=stars.geometry.attributes;
  const a=position.array;
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  const core=size/distance;
  ctx.save();ctx.rotate(-.58);ctx.scale(1,.52);
  glow(ctx,0,0,core*.96,'#2c5278',alpha*.54);
  glow(ctx,0,0,core*.62,'#7d6652',alpha*.44);
  glow(ctx,0,0,core*.37,'#f9c997',alpha*.48);
  glow(ctx,0,0,core*.18,'#ffe5c2',alpha*.72);
  ctx.restore();
  const shine=[],stride=unit<300?5:unit<470?2:1;
  for(let i=0,j=0;i<position.count;i+=stride,j+=3*stride){
    const x=a[j],y=a[j+1],z=a[j+2];
    const depth=distance-(m[2]*x+m[6]*y+m[10]*z);
    if(depth<.02)continue;
    const k=size/depth;
    let px=(m[0]*x+m[4]*y+m[8]*z)*k,py=(m[1]*x+m[5]*y+m[9]*z)*k;
    const h=heat.array[i],r=x*x+y*y;
    const s=Math.max(.54,k*.00135)*(1.08+h*h);
    if(h>.996)shine.push([px,py,s,h]);
    ctx.globalAlpha=Math.min(1,alpha*(.09+.32*h)*(1-.76*Math.min(1,r)));
    ctx.fillStyle=r<.06?'#fff1d5':h>.79?'#ffcf9c':h>.5?'#adcbff':'#f2f2ff';
    ctx.fillRect(px,py,s,s);
  }
  for(const [x,y,s,h] of shine){
    glow(ctx,x,y,s*6,h>.998?'#83befe':'#ffc697',alpha*.33);
    glow(ctx,x,y,s*1.9,'#fff9ec',alpha*.7);
  }
  glow(ctx,0,0,core*.066,'#fffbec',alpha*.85);
  flare(ctx,0,0,core*.09,alpha*.7);
  ctx.restore();
}

export async function mountSky(host,getProgress,marble){
  const canvas=host.querySelector('canvas'),ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)throw Error('Sky needs a 2D context');
  const model=instrument(),compact=matchMedia('(max-width:700px)').matches;
  const stars=galaxy(compact?13500:27500);
  const images=await studyAssets(),study=studyCamera();
  const controls=new AbortController(),{signal}=controls;
  const on=(el,type,fn)=>el.addEventListener(type,fn,{signal,passive:true});
  const aim={x:0,y:0},pointer={x:0,y:0};
  const random=generator(921);
  const dust=Array.from({length:compact?420:1250},()=>[random()-.5,random()-.5,random(),random()]);
  let w=0,h=0,dpr,raf=0,last=0,age=0,orb=null;
  let hitAt;
  // Generate the procedural surface in short slices. A quick first pass
  // lets visitors zoom before its high-resolution texture is ready.
  let texture=makeOrb(128),coarse=true,timer;
  function prepare(){
    if(signal.aborted)return;
    const deadline=performance.now()+5;
    do {
      const part=texture.next();
      if(part.done){
        orb=part.value;
        wake();
        if(!coarse)return;
        coarse=false;texture=makeOrb(compact?512:896);
      }
    }while(performance.now()<deadline);
    timer=setTimeout(prepare,6);
  }
  prepare();
  function wake(){
    if(raf || document.hidden || signal.aborted || host.hidden)return;
    raf=requestAnimationFrame(render);
  }
  function render(now){
    raf=0;
    const t=getProgress();
    if(signal.aborted || document.hidden || host.hidden || !skyState(t).opacity)return;
    if(now-last<30){wake();return;}
    const dt=Math.min(.06,(now-last)/1000);last=now;age+=dt;
    if(host.clientWidth!==w || host.clientHeight!==h){
      w=host.clientWidth;h=host.clientHeight;hitAt=undefined;
      dpr=Math.min(1.5,devicePixelRatio,Math.sqrt(2600000/(w*h)));
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    }
    if(!w||!h)return;
    const lerp=1-Math.exp(-dt*6);
    pointer.x+=(aim.x-pointer.x)*lerp;pointer.y+=(aim.y-pointer.y)*lerp;
    // Keep the click target still while the painted glass follows the pointer.
    // At a fixed scroll position only the canvas needs to be repainted.
    if(!marble.hidden && hitAt!==t){
      const hit=study.shot(t,w,h);
      const diameter=Math.max(44,Math.ceil(2*hit.r+Math.min(w,h)*.018+8));
      marble.style.transform='translate3d('+Math.round(hit.x-diameter/2)+'px,'+Math.round(hit.y-diameter/2)+'px,0)';
      marble.style.width=marble.style.height=diameter+'px';
      hitAt=t;
    }
    const shot=study.shot(t,w,h,pointer);
    const {x,y,r,lens}=shot;
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.globalAlpha=1;
    if(lens<1)drawStudy(ctx,images,shot,t,w,h);
    host.dataset.scale=String(skyState(t).index);
    if(x+r<0 || x-r>w || y+r<0 || y-r>h){
      if(Math.abs(aim.x-pointer.x)+Math.abs(aim.y-pointer.y)>.001)wake();
      return;
    }
    wake();
    // The glass bounds the very same view we fly through. As the rim
    // leaves the screen the framing eases into the viewport's aspect ratio.
    const sw=r*2*(1-lens)+w*lens,sh=r*2*(1-lens)+h*lens;
    ctx.save();
    if(lens<1){
      ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.clip();
      ctx.translate(x-sw/2,y-sh/2);
    }
    const inside=.136+ease(.112,.159,t)*.034+ease(.163,.188,t)*.035;
    universe(inside,sw,sh,lens);
    ctx.restore();
    drawGlass(ctx,shot);
  }
  function universe(t,w,h,lens){
    const pose=model.pose(t,age,w,h,pointer);
    pose.x=w*(.5+.035*pointer.x);
    pose.y=h*(.5+.025*pointer.y);
    pose.apparentRadius*=.42+.58*lens;
    const {x,y,unit,apparentRadius:r,reveal,away,distance}=pose;
    ctx.globalAlpha=1;
    ctx.fillStyle='#030508';ctx.fillRect(0,0,w,h);
    glow(ctx,x,y,unit,'#1c3248',.32);
    const travel=ease(.118,.18,t)*.54+ease(.184,.221,t)*.38;
    for(const [a,b,z,s] of dust){
      const depth=.18+(z+travel)%1;
      const u=x+(a*w*1.8+pointer.x*24)/depth,v=y+(b*h*1.45+pointer.y*12)/depth;
      if(u<0||u>w||v<0||v>h)continue;
      const size=(.45+s*s*.7)/depth;
      ctx.globalAlpha=(.18+.52*s)*ease(.18,.38,depth)*(1-ease(1,1.18,depth));
      ctx.fillStyle=s>.92?'#f9d0a4':'#b8cced';
      ctx.fillRect(u,v,size,size);
      if(s>.977)glow(ctx,u,v,6*size,'#87bbef',.35*s);
    }
    ctx.save();ctx.translate(x,y);
    drawGalaxy(ctx,stars,pose,t,age);
    const opacity=1-ease(.56,.96,away);
    if(opacity>.001){
      glow(ctx,0,0,1.56*r,'#458ee0',opacity*.28);
      drawBands(ctx,model,pose,false,age);
      ctx.save();ctx.rotate(-.16+reveal*.5+age*.013);
      ctx.globalAlpha=opacity;
      if(orb)ctx.drawImage(orb,-r,-r,2*r,2*r);
      flare(ctx,r*.448,-r*.892,r*.115,opacity*.83);
      ctx.restore();
      drawBands(ctx,model,pose,true,age);
    }
    ctx.restore();
    host.dataset.distance=distance.toFixed(3);
  }
  on(host.parentElement,'pointermove',e=>{
    if(!host.hidden){aim.x=e.clientX/innerWidth-.5;aim.y=e.clientY/innerHeight-.5;wake();}
  });
  on(host.parentElement,'pointerleave',()=>{aim.x=aim.y=0;wake();});
  on(window,'moyuan:intro-progress',wake);on(document,'visibilitychange',wake);on(window,'pageshow',wake);
  on(window,'pagehide',event=>{
    if(event.persisted)return;
    controls.abort();cancelAnimationFrame(raf);
    clearTimeout(timer);
    study.dispose();model.dispose();stars.geometry.dispose();stars.material.dispose();
  });
  wake();
}
