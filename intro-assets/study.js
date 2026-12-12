import {ease,clamp,worldProgress} from './story-state.js?v=20261212-studio';
import {birdPose} from './ink-depth.js';
import {inkTexture,drawSurface,viewAt} from './ink-projection.js';
import {PerspectiveCamera,Vector3,SphereGeometry,Mesh,MeshPhysicalMaterial} from './three.module.min.js';

// Coordinates on the 2048 x 1152 set. The front edge of the table is
// closer to the lens than the wall. Calibrate both to the same wide shot.
const paper={x:588,y:138,w:884,h:411};
const glass={x:1162,y:873,r:76};
const mix=(a,b,t)=>a+(b-a)*t;
const logMix=(a,b,t)=>a*Math.pow(b/a,t);
const cover=(w,h)=>Math.max(w/2048,h/1152);
const projected=new Vector3();

export function studyCamera() {
  const camera=new PerspectiveCamera(38,1,.01,30000);
  const sphere=new Mesh(new SphereGeometry(1,64,40),
    new MeshPhysicalMaterial({transmission:1,ior:1.51,roughness:.025}));
  sphere.name='Glass marble';
  const wallZ=-2450,deskZ=-1660;
  const tan=Math.tan(camera.fov*Math.PI/360);
  function shot(t,w,h,aim={x:0,y:0}){
    const portrait=w/h<.88;
    const wide=portrait?Math.min(h/1152,w/815):Math.min(cover(w,h),h/930);
    const centerX=portrait?1060:1024,centerY=portrait?Math.max(585,Math.min(720,1152-h/(2*wide)+280)):566;
    const reveal=ease(.018,.076,t)*(1-ease(.222,.258,t));
    const focus=ease(.077,.134,t)*(1-ease(.189,.219,t));
    const macro=ease(.077,.105,t)*(1-ease(.203,.219,t));
    const wallClose=Math.max(w/paper.w,h/paper.h)*1.017;
    const wallScale=logMix(wallClose,wide,reveal);
    const focal=h/(2*tan),initialRadius=wide*glass.r;
    // A dolly first approaches the desk, then passes the sphere's front
    // surface. The projected radius follows the tangent to its silhouette.
    const near=Math.hypot(w,h)*.64;
    const radius=logMix(initialRadius,near,focus);
    const physical=initialRadius*(-deskZ)/Math.hypot(focal,initialRadius);
    const distance=physical*Math.hypot(1,focal/radius);
    const advance=(-deskZ)-distance;
    const depth=clamp(focus*2);
    const zoom=wallScale/wide;
    const wideX=w*.5+(glass.x-centerX)*wide;
    const wideY=h*.5+(glass.y-centerY)*wide;
    const cx=mix(wideX,w*(portrait?.5:.585),macro),cy=mix(wideY,h*(portrait?.43:.51),macro);
    const parallax=aim.x*Math.min(w,h)*.017*reveal*(1-focus);
    const x=mix(cx,w*.5,ease(.55,1,focus))+parallax;
    const y=mix(cy,h*.5,ease(.55,1,focus))+aim.y*8*reveal*(1-focus);
    camera.aspect=w/h;
    camera.position.z=-advance;
    camera.position.x=(wideX-w*.5)*(-deskZ)/focal-(x-w*.5)*distance/focal;
    camera.position.y=(h*.5-wideY)*(-deskZ)/focal-(h*.5-y)*distance/focal;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    sphere.position.set((wideX-w*.5)*(-deskZ)/focal,(h*.5-wideY)*(-deskZ)/focal,deskZ);
    sphere.scale.setScalar(physical);
    const sphereCenter=projected.copy(sphere.position).project(camera);
    const bx=(sphereCenter.x+1)*w/2,by=(1-sphereCenter.y)*h/2;
    const k=wide*(-wallZ)/(-wallZ-advance);
    const sx=w*.5-mix(paper.x+paper.w*.5,centerX,reveal)*wallScale+parallax*.3;
    const sy=h*.5-mix(paper.y+paper.h*.5,centerY,reveal)*wallScale;
    const wallX=mix(sx,x-glass.x*k,depth),wallY=mix(sy,y+radius-(glass.y+glass.r)*k,depth);
    const scale=mix(wallScale,k,depth);
    return {wallX,wallY,scale,focus,reveal,
      x:mix(sx+glass.x*wallScale,bx,depth),y:mix(sy+glass.y*wallScale,by,depth),
      r:radius*zoom,lens:ease(.37,.98,focus),macro,portrait,aim,wallClose};
  }
  return {shot,sphere,camera,dispose(){sphere.geometry.dispose();sphere.material.dispose();}};
}

export async function studyAssets(){
  const [room,water,bird]=await Promise.all(['/intro-assets/scholar-study.webp','/intro-assets/water-landscape-v2.png','/images/home-ink-phoenix.png'].map(async file=>{
    const image=new Image();image.src=file;await image.decode();return image;
  }));
  return {room,water,bird:inkTexture(bird,false)};
}

function shade(ctx,w,h,amount){
  if(amount<=0)return;
  const vignette=ctx.createRadialGradient(w*.52,h*.42,h*.14,w*.52,h*.42,Math.hypot(w,h)*.61);
  vignette.addColorStop(0,'#100c0600');vignette.addColorStop(1,'#100905dc');
  ctx.globalAlpha=amount;ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h);
}

// Place the existing ink paintings in the hanging silk mount. The second
// painting is revealed only after the camera has returned from the marble.
export function drawStudy(ctx,images,shot,t,w,h) {
  const {wallX,wallY,scale,x,y,r,focus,lens,reveal}=shot;
  ctx.save();ctx.globalAlpha=1;
  ctx.fillStyle='#18130f';ctx.fillRect(0,0,w,h);
  ctx.translate(wallX,wallY);ctx.scale(scale,scale);
  if(wallY>0){
    const extra=wallY/scale;
    // A strip of bare plaster above the hanging cord, with the ceiling in shadow.
    ctx.drawImage(images.room,638,15,160,32,0,-extra,2048,extra+1);
    const shade=ctx.createLinearGradient(0,-extra,0,16);
    shade.addColorStop(0,'#1a120cf0');shade.addColorStop(1,'#1a120c00');
    ctx.fillStyle=shade;ctx.fillRect(0,-extra,2048,extra+1);
  }
  if(wallY+1152*scale<h)ctx.drawImage(images.room,0,1108,2048,44,0,1151,2048,(h-wallY)/scale-1150);
  ctx.drawImage(images.room,0,0,2048,1152);
  ctx.restore();
  const left=wallX+paper.x*scale,top=wallY+paper.y*scale;
  const pw=paper.w*scale,ph=paper.h*scale;
  if(top+ph>0){
    ctx.save();ctx.beginPath();ctx.rect(left,top,pw,ph);ctx.clip();
    if(t<.16){
      // At the first frame the source and waterline match the live lake.
      const size=mix(Math.max(w,h*16/9)/shot.wallClose,paper.w,ease(0,.16,reveal))*scale;
      const height=size*9/16;
      const u=left+(pw-size)/2,v=top+(ph-height)*.5-.174*(height-h)*(1-reveal);
      ctx.globalCompositeOperation='multiply';
      ctx.drawImage(images.water,u,v,size,height);
      ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1-reveal*.94;
      ctx.drawImage(images.water,u,v,size,height);
    }else{
      ctx.fillStyle='#f4f3ef';ctx.globalAlpha=1-reveal;
      ctx.fillRect(left,top,pw,ph);
      const flight=ease(.225,.254,t);
      // Keep the same wing on both sides of the paper. Its curved surface
      // gradually takes on the live ink camera's perspective.
      if(flight===0){
        ctx.globalAlpha=.94;
        ctx.drawImage(images.bird,left,top+(ph-pw/1.778)/2,pw,pw/1.778);
      }else{
        const time=worldProgress(t);
        const camera=viewAt(time,w,h,{x:shot.aim.x,y:-shot.aim.y});
        const view={width:w,height:h,project(a,b,c){
          camera.project(a,b,c);
          this.px=mix(left+pw*(.5+a/1.778),camera.px,flight);
          this.py=mix(top+ph*.5-b*pw/1.778,camera.py,flight);
        }};
        drawSurface(ctx,view,images.bird,{...birdPose(time,w<=700),opacity:.94});
      }
    }
    ctx.restore();
  }
  shade(ctx,w,h,reveal);
  if(focus>.06){
    ctx.globalAlpha=clamp(focus*.9);
    ctx.fillStyle='#0d0d10';ctx.fillRect(0,0,w,h);
  }
  if(r<Math.max(w,h)){
    ctx.save();ctx.translate(x,y+r*.98);ctx.scale(r,r);
    ctx.globalAlpha=1-lens;
    for(const [offset,width,height,color] of [[.86,2.15,.25,'#160d07c4'],[.06,.84,.137,'#080603ed']]){
      ctx.save();ctx.translate(offset,0);ctx.scale(width,height);
      const shadow=ctx.createRadialGradient(0,0,0,0,0,1);
      shadow.addColorStop(0,color);shadow.addColorStop(1,'#10070000');
      ctx.fillStyle=shadow;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
    ctx.translate(.92,.02);ctx.scale(1,.15);
    const caustic=ctx.createRadialGradient(0,0,.03,0,0,.68);
    caustic.addColorStop(0,'#fff4cdcc');caustic.addColorStop(.38,'#ffc86980');caustic.addColorStop(1,'#e5a55200');
    ctx.fillStyle=caustic;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  ctx.globalAlpha=1;
}

// Fresnel reflection and the bright lattice window on the convex surface.
// Draw at unit radius to preserve highlights during the move to macro scale.
export function drawGlass(ctx,{x,y,r,lens}){
  const power=1-lens;
  if(power<=0)return;
  ctx.save();ctx.translate(x,y);ctx.scale(r,r);
  ctx.beginPath();ctx.arc(0,0,1,0,2*Math.PI);ctx.clip();
  const edge=ctx.createRadialGradient(0,0,.08,0,0,1);
  edge.addColorStop(0,'#a1c8e10a');edge.addColorStop(.68,'#9bcfff16');
  edge.addColorStop(.85,'#6c9dd44a');edge.addColorStop(.929,'#fce5bb85');
  edge.addColorStop(.964,'#1d160bd4');edge.addColorStop(1,'#fff3d69c');
  ctx.globalAlpha=power;ctx.fillStyle=edge;ctx.fillRect(-1,-1,2,2);
  ctx.save();ctx.translate(-.49,-.55);ctx.rotate(-.76);
  // Distorted windowpanes remain aligned with the light source.
  for(let i=-2;i<=2;i++)for(let j=0;j<3;j++){
    const u=i*.155,v=j*.078+u*u*.7;
    ctx.globalAlpha=power*(.77-.14*Math.abs(i)-.10*j);
    ctx.fillStyle='#fff6dc';ctx.beginPath();ctx.moveTo(u,v);
    ctx.lineTo(u+.131,v+(u+.06)*.18);
    ctx.lineTo(u+.15,v+(u+.06)*.18+.062);ctx.lineTo(u+.017,v+.062);
    ctx.closePath();ctx.fill();
  }
  ctx.restore();
  const rim=ctx.createRadialGradient(.27,.98,.08,.27,.98,.77);
  rim.addColorStop(0,'#ffedbaea');rim.addColorStop(.42,'#f6bc6e43');rim.addColorStop(1,'#f7ae4500');
  ctx.globalAlpha=power;ctx.fillStyle=rim;ctx.fillRect(-1,-1,2,2);
  ctx.strokeStyle='#faf2dedb';ctx.lineWidth=.012;ctx.beginPath();ctx.arc(0,0,.973,3.24,4.94);ctx.stroke();
  ctx.strokeStyle='#f5f9fe8c';ctx.beginPath();ctx.arc(-.05,-.04,.93,.17,1.16);ctx.stroke();
  ctx.restore();
}
