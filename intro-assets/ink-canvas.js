import {waterGrid,reflection} from './water-surface.js?v=20261212-contact';
import {IMPACT_TIME,dropPose,ringX,waterCameraAt} from './water-path.js?v=20261212-contact';
import {ease,pulse,worldProgress} from './story-state.js?v=20261212-studio';
import {inkField,fieldSize,birdPose,featherPose} from './ink-depth.js';
import {viewAt,drawInkPoints,inkTexture,drawSurface} from './ink-projection.js';

// Keep scroll, pointer ripples and the audio cue usable after a GPU reset.
export function mountInkCanvas(host,getProgress){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Canvas unavailable');
  host.replaceChildren(canvas);
  host.dataset.mode='canvas';
  const controls=new AbortController(),signal=controls.signal;
  const on=(target,event,fn)=>target.addEventListener(event,fn,{signal});
  const compact=matchMedia('(max-width:700px)').matches;
  const count=fieldSize(compact),aim={x:0,y:0},target={x:0,y:0};
  let width,height,dpr,frame=0,age=0,last=0,hit=false,grid,paint;
  let field,bird,feather;
  const tau=2*Math.PI;
  function load(path,ready){
    const img=new Image();
    img.onload=()=>{if(!signal.aborted){ready?.(img);wake();}};
    img.src=path;
    return img;
  }
  const landscape=load('/intro-assets/water-landscape-v2.png');
  const finale=load('/intro-assets/finale-landscape-v2.png');
  load('/images/home-ink-phoenix.png',img=>{bird=inkTexture(img,false);});
  load('/intro-assets/feather-isolated-v2.png',img=>{feather=inkTexture(img,true);});
  const get=async path=>{
    const result=await fetch(path,{signal});
    if(!result.ok)throw Error(path);
    return result.json();
  };
  Promise.all([get('/intro-assets/evolution-samples.json'),get('/intro-assets/brand-logo-samples.json')])
    .then(([samples,logo])=>{
      if(signal.aborted)return;
      field=inkField(count,samples,logo);
      host.dataset.particles=String(count);
      wake();
    }).catch(()=>{if(!signal.aborted)host.dataset.assetError='true';});
  function resize(){
    width=Math.max(1,host.clientWidth);height=Math.max(1,host.clientHeight);
    dpr=Math.min(devicePixelRatio,1.25,Math.sqrt(2400000/(width*height)));
    grid=waterGrid(width/height,compact);paint=null;
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    canvas.style.width='100%';canvas.style.height='100%';wake();
  }
  const ro=new ResizeObserver(resize);ro.observe(host);resize();
  function background(image,alpha,zoom=1,anchor=.5,sourceY=.5){
    if(!image.naturalWidth||alpha<=0)return;
    const cx=image===landscape?ringX:.5;
    const w=Math.max(width/(2*(1-cx)),height*16/9)*zoom,h=w*9/16;
    ctx.globalAlpha=alpha;
    ctx.drawImage(image,width*.5-w*cx,height*anchor-h*sourceY,w,h);
  }
  function openingDrop(x,y,pose){
    const {lift,elapsed,alpha,pool,opacity}=pose;
    if(!opacity||elapsed>1.65)return;
    ctx.save();
    ctx.translate(x,y);
    const r=Math.max(7,Math.min(width*.023,height*.0145));
    // Soften the painted rings until the travelling wave reaches them.
    const span=Math.max(width/(2*(1-ringX)),height*16/9)*.17;
    ctx.save();
    ctx.scale(span,span*.23);
    const mist=ctx.createRadialGradient(0,0,0,0,0,1);
    mist.addColorStop(0,'#f2f2f2');mist.addColorStop(.54,'#f1f1f1ef');mist.addColorStop(1,'#efefef00');
    ctx.fillStyle=mist;ctx.globalAlpha=opacity*(1-ease(0,.74,elapsed));
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
    const contact=alpha*(1-ease(0,.28,lift));
    if(pool||contact){
      ctx.save();
      const spread=r*(1.45+Math.sqrt(Math.max(0,elapsed))*6);
      ctx.scale(spread,spread*.21);
      const ink=ctx.createRadialGradient(0,0,0,0,0,1);
      ink.addColorStop(0,'#141718');ink.addColorStop(.43,'#303436aa');ink.addColorStop(1,'#38383600');
      ctx.fillStyle=ink;ctx.globalAlpha=.82*pool+.46*contact;
      ctx.fillRect(-1,-1,2,2);
      ctx.restore();
    }
    if(alpha>0){
      ctx.translate(0,-lift*height*.44);
      ctx.scale(r*pose.width,r*pose.height);
      ctx.globalAlpha=alpha;
      ctx.beginPath();
      ctx.moveTo(0,-3.28);
      ctx.bezierCurveTo(-.1,-2.36,-1,-1.91,-1,-1.02);
      ctx.bezierCurveTo(-1,-.4,-.55,0,0,0);
      ctx.bezierCurveTo(.55,0,1,-.4,1,-1.02);
      ctx.bezierCurveTo(1,-1.91,.1,-2.36,0,-3.28);
      const body=ctx.createRadialGradient(-.27,-1.32,.04,0,-1.1,1.23);
      for(const [p,c] of [[0,'#43494b'],[.46,'#181b1c'],[.7,'#0b0d0e'],[.88,'#505553'],[1,'#171919']])body.addColorStop(p,c);
      ctx.fillStyle=body;ctx.fill();
      ctx.fillStyle='#ffffffea';ctx.beginPath();
      ctx.ellipse(-.44,-1.57,.117,.36,.46,0,tau);ctx.fill();
      ctx.fillStyle='#dce4e3b0';ctx.beginPath();
      ctx.ellipse(.54,-.47,.06,.245,.73,0,tau);ctx.fill();
    }
    ctx.restore();
  }
  // The near-water pass uses moving contour lines as the lens approaches
  // the impact point. Fade them as the camera breaks through the surface.
  function waterDetail(t,dive,distance){
    const detail=ease(3.1,1.25,distance)*(1-ease(.155,.193,t));
    if(detail<=0)return;
    ctx.fillStyle='#e9ebe8';ctx.globalAlpha=detail*.9;ctx.fillRect(0,0,width,height);
    const spacing=height*.1/Math.max(.29,distance);
    ctx.strokeStyle='#676a66';
    for(let i=-Math.ceil(width/spacing);i<=Math.ceil(width/spacing);i++){
      const phase=i*.6+age*.22;
      ctx.lineWidth=Math.max(1,spacing*(.028+.022*Math.cos(phase)));
      ctx.globalAlpha=detail*(.16+.08*Math.sin(phase));
      ctx.beginPath();
      for(let y=0;y<=height+8;y+=8){
        const v=y/height,depth=.62+v*.74;
        const wave=Math.sin(v*21+phase)+Math.cos(v*6+age*.15)*.8+Math.sin(49*v+i)*.18;
        const x=width*.5+spacing*(i*depth+wave*.33+dive*.24);
        ctx.lineTo(x,y);
      }
      ctx.stroke();
    }
  }
  function mist(t){
    const opacity=pulse(.105,.19,.29,.38,t);
    if(!opacity)return;
    ctx.fillStyle='#eaeae6';ctx.globalAlpha=opacity*.6;ctx.fillRect(0,0,width,height);
    for(let i=0;i<7;i++){
      const x=width*(.5+Math.sin(i*3+age*.03)*.48)+width*aim.x*.025;
      const y=height*(.5+Math.cos(i*2+age*.02)*.5);
      const gradient=ctx.createRadialGradient(x,y,0,x,y,height*.6);
      gradient.addColorStop(0,'#afb4ae');gradient.addColorStop(1,'#afb4ae00');
      ctx.fillStyle=gradient;ctx.globalAlpha=opacity*.14;ctx.fillRect(0,0,width,height);
    }
  }
  function wake(){if(!frame&&!signal.aborted&&!document.hidden)frame=requestAnimationFrame(draw);}
  function draw(now){
    frame=0;
    if(document.hidden||signal.aborted)return;
    const p=getProgress();
    if(host.closest('.sky-cover'))return;
    if(now-last<32){wake();return;}
    const dt=last?Math.min((now-last)/1000,.1):0;
    if(landscape.naturalWidth)age+=age<IMPACT_TIME+.12?Math.min(.04,dt):dt;
    last=now;
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
    if(p>=.37 && p<.84)return; // The narrative and build layers take over here.
    const t=worldProgress(p),follow=1-Math.exp(-dt*5);
    if(!landscape.naturalWidth && t<.018)return;
    aim.x+=(target.x-aim.x)*follow;aim.y+=(target.y-aim.y)*follow;
    if((t<.2 && (t>.018 || age<IMPACT_TIME+4.2 || grid.active)) || Math.abs(aim.x-target.x)+Math.abs(aim.y-target.y)>.0001)wake();
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.globalAlpha=1;ctx.fillStyle='#f4f3ef';ctx.fillRect(0,0,width,height);
    const view=viewAt(t,width,height,aim);
    host.dataset.cameraZ=view.z.toFixed(3);
    host.dataset.progress=t.toFixed(4);
    const {dive,distance}=waterCameraAt(t),zoom=1+dive*5;
    const anchor=.674-.174*ease(0,.35,dive),water=1-ease(.155,.193,t);
    const x=width*.5,y=height*anchor;
    background(landscape,water,zoom,anchor,.674);
    waterDetail(t,dive,distance);
    background(finale,ease(.91,.96,t));
    const pose=dropPose(age,dive);
    if(!hit && (pose.elapsed>=0 || !pose.opacity)){
      hit=true;
      if(pose.opacity){
        grid.impact();
        window.dispatchEvent(new Event('moyuan:ink-impact'));
      }
    }
    if(t<.075 && landscape.naturalWidth && (grid.active || age<IMPACT_TIME+4.2)){
      if(!paint)paint=reflection(landscape,width,height,grid);
      grid.step(dt);
      ctx.globalAlpha=1-ease(.025,.045,t);
      paint(ctx,age);
    }
    // Composite the airborne ink ABOVE the refracted lake, down to first contact.
    if(landscape.naturalWidth && (!hit || pose.elapsed>=0))openingDrop(x,y,pose);
    mist(t);
    drawInkPoints(ctx,view,t,field,dpr);
    drawSurface(ctx,view,bird,birdPose(t,compact));
    for(let j=2;j>=0;j--)drawSurface(ctx,view,feather,featherPose(t,j,view.z),true);
  }
  on(host.closest('.my-stage'),'pointerleave',()=>{target.x=target.y=0;wake();});
  function move(e){
    if(e.target.closest('button,a'))return;
    const box=host.getBoundingClientRect();
    target.x=(e.clientX-box.left)/box.width-.5;
    target.y=.5-(e.clientY-box.top)/box.height;
    wake();
    if(getProgress()<.055)grid.touch(target.x+.5,.5-target.y,e.timeStamp,e.type==='pointerdown');
  }
  on(host.closest('.my-stage'),'pointermove',move);
  on(host.closest('.my-stage'),'pointerdown',move);
  on(window,'moyuan:replay',()=>{age=0;last=0;hit=false;grid.reset();wake();});
  on(window,'moyuan:intro-progress',wake);
  on(document,'visibilitychange',wake);on(window,'pageshow',wake);
  on(window,'pagehide',event=>{
    if(!event.persisted){controls.abort();cancelAnimationFrame(frame);ro.disconnect();}
  });
  wake();
}
