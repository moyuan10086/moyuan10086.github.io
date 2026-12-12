import {createView, starfieldModel, tilt, fov, cameraDistance} from './starfield-model.js';

// Bake the fragment shader's halo and core into a small reusable sprite table.
function lightSprite(t){
  const dot=document.createElement('canvas');
  dot.width=dot.height=32;
  const pen=dot.getContext('2d'),pixels=pen.createImageData(32,32);
  const color=[.42+.58*t,.72+.05*t,1-.1*t];
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){
    const d2=((x-15.5)**2+(y-15.5)**2)/256;
    if(d2>1)continue;
    const offset=(y*32+x)*4,core=Math.exp(-24*d2);
    for(let j=0;j<3;j++)pixels.data[offset+j]=255*(color[j]+core*.3);
    pixels.data[offset+3]=255*(Math.exp(-3*d2)*.55+core*.45);
  }
  pen.putImageData(pixels,0,0);
  return dot;
}
export function mountStarfield(host,hero,signal,manual=false){
  const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Canvas unavailable');
  host.replaceChildren(canvas);
  const controls=new AbortController();
  const on=(node,name,fn)=>node.addEventListener(name,fn,{signal:controls.signal});
  let width,height,raf=0,visible=true,paused=false,last=0,time=0;
  const view=createView(host,hero,controls.signal);
  let ry=0,rx=0;
  const compact=matchMedia('(max-width: 767px)').matches;
  const {seeds,data,samples,count}=starfieldModel(compact);
  const lights=Array.from({length:16},(_,i)=>lightSprite(i/15));
  const cz=Math.cos(tilt),sz=Math.sin(tilt);
  let explore=0,pulse=0;
  const resize=()=>{
    width=host.clientWidth;height=host.clientHeight;
    const dpr=Math.min(1.25,devicePixelRatio||1);
    canvas.width=Math.max(1,Math.round(width*dpr));canvas.height=Math.max(1,Math.round(height*dpr));
    ctx.setTransform(dpr,0,0,dpr,0,0);
    if(manual)resume();
  };
  const ro=new ResizeObserver(resize);ro.observe(host);resize();
  function draw(now){
    raf=0;
    if(paused||!visible||document.hidden||controls.signal.aborted)return;
    if(!manual)raf=requestAnimationFrame(draw);
    const active=hero.classList.contains('star-interacting');
    if(!manual && now-last<(active?30:55))return;
    const dt=manual ? Infinity : Math.min(.08,(now-last)/1000);last=now;
    if(!manual)time+=dt;
    view.tick(dt,active);
    if(!width || !height || (manual && !active))return;
    const follow=1-Math.pow(.95,60*dt);
    rx+=(view.pitch-rx)*follow;
    ry+=(view.yaw+Math.sin(time*.16)*.18-ry)*follow;
    explore+=((active?1:0)-explore)*(1-Math.pow(.92,60*dt));
    pulse*=1-follow;
    const scroll=manual?0:Math.max(0,Math.min(1,-hero.getBoundingClientRect().top/Math.max(1,hero.offsetHeight)));
    const scale=1+scroll*.75+pulse*.12, alpha=(1-scroll*.65)*(.7+.8*explore);
    const cx=Math.cos(rx),sx=Math.sin(rx),cy=Math.cos(ry),sy=Math.sin(ry);
    const focal=height/(2*Math.tan(fov*Math.PI/360)),distance=cameraDistance(width/height)/view.zoom;
    ctx.clearRect(0,0,width,height);
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    // Match the GPU's vertex displacement, XYZ Euler rotation and perspective.
    for(let n=0;n<count*4;n+=4){
      const a=seeds[n],b=seeds[n+1],c=seeds[n+2],d=seeds[n+3];
      const p=Math.floor(((a+time*.025)%1)*samples)*4;
      const angle=b*6.28318+time*.1,spread=.12+c*c*c*.95;
      const x=(data[p]+Math.cos(angle)*spread)*scale;
      const y=(data[p+1]+Math.sin(angle)*spread)*scale+Math.sin(a*30+time*.25)*.06;
      const z=(data[p+2]+(d-.5)*1.8)*scale;
      const x1=cz*x-sz*y,y1=sz*x+cz*y,z2=cy*z-sy*x1;
      const depth=distance-sx*y1-cx*z2;
      if(depth<=.1)continue;
      const size=Math.min(20,(2+d*4)*10/Math.max(1,depth));
      const px=width/2+focal*(cy*x1+sy*z)/depth-size/2;
      const py=height/2-focal*(cx*y1-sx*z2)/depth-size/2;
      if(px < -size || px>width || py < -size || py>height)continue;
      ctx.globalAlpha=Math.min(1,(.5+c*.5)*alpha);
      ctx.drawImage(lights[Math.round(b*15)],px,py,size,size);
    }
    ctx.restore();
  }
  function resume(){if(!raf&&!paused&&visible&&!document.hidden&&!controls.signal.aborted)raf=requestAnimationFrame(draw);}
  const io=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;resume();});
  io.observe(hero);
  on(document,'visibilitychange',resume);
  if(manual){
    for(const name of ['wheel','pointermove','keydown','dblclick'])on(host,name,resume);
  }
  function dispose(){
    controls.abort();cancelAnimationFrame(raf);io.disconnect();ro.disconnect();canvas.remove();
  }
  signal.addEventListener('abort',dispose,{once:true});
  resume();
  return {dispose,pulse(){pulse=1;},pause(value){paused=value;resume();}};
}
