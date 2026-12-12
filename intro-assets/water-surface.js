import {ringX} from './water-path.js?v=20261212-contact';
// A damped height field in the water plane. Compress the distant shoreline,
// absorb reflections at the viewport boundary and resample pointer strokes.
export const shoreline=.515;
export function waterGrid(aspect,compact=false){
  const width=compact?156:306;
  const height=Math.min(300,Math.max(78,Math.round(width*.82/aspect)));
  let surface=new Float32Array(width*height),previous=surface.slice(),acc=0;
  const damping=surface.slice();
  let last,rest=0;
  const row=y=>{
    const v=Math.min(1,Math.max(0,(y-shoreline)/(1-shoreline)));
    return (height-1)*(1.48*v-.48*v*v);
  };
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const edge=Math.min(x,y,width-x-1,height-y-1);
    damping[y*width+x]=.974-.32*Math.max(0,1-edge/10)**2;
  }
  function disturbance(x,y,amount,r){
    const reach=Math.ceil(2.6*r);
    for(let i=Math.max(1,Math.floor(y)-reach);i<=Math.min(height-2,y+reach);i++){
      for(let j=Math.max(1,Math.floor(x)-reach);j<=Math.min(width-2,x+reach);j++){
        const q=((i-y)**2+(j-x)**2)/(r*r);
        // Volume-neutral impulse with a raised lip around the depression.
        surface[i*width+j]+=amount*(q-1)*Math.exp(-q);
      }
    }
    rest=3.6;
  }
  function touch(u,v,stamp,press=false){
    if(v<shoreline || v>1 || u<0 || u>1){last=null;return;}
    const x=u*(width-1),y=row(v);
    const continuous=!press && last && stamp-last.stamp<95;
    const dx=continuous?x-last.x:0,dy=continuous?y-last.y:0;
    const distance=Math.hypot(dx,dy);
    if(continuous && distance<.52)return;
    const steps=Math.min(14,Math.max(1,Math.ceil(distance/1.7)));
    const force=press?2.2:continuous?Math.min(.76,.18+distance*.11):.58;
    for(let i=1;i<=steps;i++)disturbance(x-dx*(1-i/steps),y-dy*(1-i/steps),force,press?3.4:2.35);
    last={x,y,stamp};
  }
  function step(dt){
    if(rest<=0)return;
    rest-=dt;
    acc+=Math.min(.08,dt);
    // Fixed substeps keep speed independent of display refresh. The 2D
    // Laplacian coefficient must stay below 0.5 for stability.
    while(acc>=1/85){
      acc-=1/85;
      for(let y=1;y<height-1;y++)for(let i=y*width+1,end=i+width-2;i<end;i++){
        const laplace=surface[i-1]+surface[i+1]+surface[i-width]+surface[i+width]-4*surface[i];
        previous[i]=surface[i]+(surface[i]-previous[i]+.42*laplace)*damping[i];
      }
      const swap=surface;surface=previous;previous=swap;
    }
    if(rest<=0)reset();
  }
  function reset(){surface.fill(0);previous.fill(0);last=null;rest=acc=0;}
  function normals(bytes){
    for(let y=1;y<height-1;y++)for(let i=y*width+1,end=i+width-2;i<end;i++){
      bytes[i*4]=128+(surface[i-1]-surface[i+1])*89;
      bytes[i*4+1]=128+(surface[i-width]-surface[i+width])*89;
    }
  }
  return {width,height,row,touch,step,reset,normals,get surface(){return surface;},
    get active(){return rest>0;},impact(){disturbance((width-1)*.5,row(.674),2.2,3.1);}};
}

// Refract the actual reflection, with subpixel sampling. Only read the
// original artwork once per size, never the previous frame's distorted pixels.
export function reflection(image,w,h,grid){
  const pane=document.createElement('canvas');
  const width=pane.width=Math.min(1024,Math.round(w),Math.round(Math.sqrt(315000*w/h/(1-shoreline)))),height=pane.height=Math.round(width*h/w*(1-shoreline));
  const offset=h*shoreline;
  const pen=pane.getContext('2d',{willReadFrequently:true});
  const cover=Math.max(w/(2*(1-ringX)),h*16/9),ch=cover*9/16;
  pen.drawImage(image,(w*.5-cover*ringX)*width/w,((h-ch)*.674-offset)*height/(h-offset),cover*width/w,ch*height/(h-offset));
  const source=pen.getImageData(0,0,width,height).data;
  const output=pen.createImageData(width,height),dest=output.data;
  const gw=grid.width,gh=grid.height;
  const dx=new Float32Array(gw*gh),dy=dx.slice();
  const xs=Float32Array.from({length:width},(_,j)=>1+(gw-3.001)*j/width);
  const ys=Float32Array.from({length:height},(_,j)=>Math.min(gh-2.001,grid.row(shoreline+(1-shoreline)*j/height)));
  return function paint(ctx,age){
    const field=grid.surface;
    for(let i=gw+1;i<field.length-gw-1;i++){
      dx[i]=field[i-1]-field[i+1];
      dy[i]=field[i-gw]-field[i+gw];
    }
    for(let y=0;y<height;y++){
      const gy=ys[y],row=Math.floor(gy)*gw,fy=gy-Math.floor(gy);
      const v=y/height,amount=Math.min(1,v*14)*(.5+v*.75);
      const wind=(Math.sin(y*.29+age*1.33)+Math.sin(y*.17-age*1.08))*.43;
      for(let x=0;x<width;x++){
        const gx=xs[x],j=gx|0,fx=gx-j,i=row+j;
        const a=(1-fx)*(1-fy),b=fx*(1-fy),c=(1-fx)*fy,d=fx*fy;
        const u=amount*(a*dx[i]+b*dx[i+1]+c*dx[i+gw]+d*dx[i+gw+1]);
        const n=amount*(a*dy[i]+b*dy[i+1]+c*dy[i+gw]+d*dy[i+gw+1]);
        const sx=Math.min(width-1.01,Math.max(0,x+u*width*.018));
        const sy=Math.min(height-1.01,Math.max(0,y+amount*wind+n*height*.084));
        const left=sx|0,top=sy|0,lx=sx-left,ly=sy-top;
        const pos=4*(top*width+left),dst=4*(y*width+x);
        const shine=Math.max(-42,Math.min(48,11*u+52*n+16*n*n));
        for(let k=0;k<3;k++){
          const src=pos+k,below=src+4*width;
          dest[dst+k]=(1-ly)*((1-lx)*source[src]+lx*source[src+4])+ly*((1-lx)*source[below]+lx*source[below+4])+shine;
        }
        dest[dst+3]=255;
      }
    }
    pen.putImageData(output,0,0);
    ctx.drawImage(pane,0,offset,w,h-offset);
  };
}
