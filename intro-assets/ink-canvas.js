import {waterGrid,reflection} from './water-surface.js';
import {IMPACT_TIME,dropHeight,waterCameraAt} from './water-path.js';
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
    const w=Math.max(width,height*16/9)*zoom,h=w*9/16;
    ctx.globalAlpha=alpha;
    ctx.drawImage(image,(width-w)/2,height*anchor-h*sourceY,w,h);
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
    age+=dt;last=now;
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
    if(p>=.37 && p<.84)return; // The narrative and build layers take over here.
    const t=worldProgress(p),follow=1-Math.exp(-dt*5);
    aim.x+=(target.x-aim.x)*follow;aim.y+=(target.y-aim.y)*follow;
    if((t<.2 && (t>.018 || age<IMPACT_TIME+4.2 || grid.active)) || Math.abs(aim.x-target.x)+Math.abs(aim.y-target.y)>.0001)wake();
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.globalAlpha=1;ctx.fillStyle='#f4f3ef';ctx.fillRect(0,0,width,height);
    const view=viewAt(t,width,height,aim);
    host.dataset.cameraZ=view.z.toFixed(3);
    host.dataset.progress=t.toFixed(4);
    const {dive,distance}=waterCameraAt(t),zoom=1+dive*5;
    const anchor=.674-.174*ease(0,.35,dive),water=1-ease(.155,.193,t);
    const unit=Math.min(width,height),x=width*.5,y=height*anchor;
    background(landscape,water,zoom,anchor,.674);
    waterDetail(t,dive,distance);
    background(finale,ease(.91,.96,t));
    if(age<IMPACT_TIME && p<.105){
      ctx.globalAlpha=1;ctx.fillStyle='#242420';
      ctx.beginPath();ctx.ellipse(x,y-dropHeight(age)*height*.44,unit*.012,unit*.018,0,0,tau);ctx.fill();
    }else if(!hit){
      hit=true;grid.impact();
      if(p<.105)window.dispatchEvent(new Event('moyuan:ink-impact'));
    }
    if(t<.075 && landscape.naturalWidth && (grid.active || age<IMPACT_TIME+4.2)){
      if(!paint)paint=reflection(landscape,width,height,grid);
      grid.step(dt);
      ctx.globalAlpha=1-ease(.026,.075,t);
      paint(ctx,age);
    }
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
