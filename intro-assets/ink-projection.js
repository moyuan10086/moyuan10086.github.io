import {ease,cameraAt} from './story-state.js';
import {curvature,fieldAt} from './ink-depth.js';

// Same 43° lens and off-axis look-at as spatial-scene. Reuse the projected
// coordinates for the particle pass to avoid allocating per point.
export function viewAt(t,width,height,aim) {
  const c=cameraAt(t,width/height), focal=height/(2*Math.tan(43*Math.PI/360));
  const x=c.x+aim.x*.075,y=c.y+aim.y*.045,z=c.z;
  const dx=x-c.x*.48,dy=y-c.y*.5,dz=z-c.targetZ;
  const h=Math.hypot(dx,dz),d=Math.hypot(h,dy);
  const rightX=dz/h,rightZ=-dx/h,upX=-dx*dy/(h*d),upY=h/d,upZ=-dz*dy/(h*d);
  return {
    z, width, height, px:0, py:0, depth:0,
    project(a,b,c) {
      a-=x;b-=y;c-=z;
      this.depth=-(a*dx+b*dy+c*dz)/d;
      const k=focal/this.depth;
      this.px=width*.5+(a*rightX+c*rightZ)*k;
      this.py=height*.5-(a*upX+b*upY+c*upZ)*k;
    }
  };
}

export function drawInkPoints(ctx,view,t,field,dpr) {
  const {i,m,pointOpacity}=fieldAt(t);
  if(!field || pointOpacity<.002)return;
  const {seed,arrays}=field,a=arrays[i],b=arrays[i+1],stretch=Math.sin(m*Math.PI)*.16;
  const pixel=1/dpr;
  // The mist scatters light in front of the cloud, fading as the wing resolves.
  const opacity=pointOpacity*(.38+.48*ease(.22,.33,t));
  ctx.fillStyle='#111';
  let golden=false;
  for(let j=0,s=0;j<seed.length;j++,s+=3){
    const n=seed[j];
    view.project(a[s]+(b[s]-a[s])*m,a[s+1]+(b[s+1]-a[s+1])*m,
      a[s+2]+(b[s+2]-a[s+2])*m+stretch*Math.sin(n*83));
    const {px,py,depth}=view;
    if(depth<.025 || px<0 || px>view.width || py<0 || py>view.height)continue;
    const n2=n*n,n4=n2*n2;
    const size=Math.max(pixel,Math.min(20*pixel,(1+n4*n4*3)/Math.max(.24,depth)));
    if(golden!==(n>.982)){
      golden=!golden;
      ctx.fillStyle=golden?'#9e753f':'#111';
    }
    ctx.globalAlpha=opacity*(.97-.72*ease(1.2,4,depth));
    if(size<2.1*pixel)ctx.fillRect(px-size*.3,py-size*.3,size*.6,size*.6);
    else {ctx.beginPath();ctx.arc(px,py,size*.34,0,2*Math.PI);ctx.fill();}
  }
}

// Evaluate the ink mask once, using the source artwork on the same origin.
let birdMask;
export function inkTexture(image,feather) {
  if(!feather && birdMask && image.src===birdMask.source)return birdMask.texture;
  const texture=document.createElement('canvas');
  const w=texture.width=image.naturalWidth,h=texture.height=image.naturalHeight;
  const pen=texture.getContext('2d');
  pen.drawImage(image,0,0);
  const pixels=pen.getImageData(0,0,w,h),p=pixels.data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4;
    if(feather){
      p[i+3]*=ease(.04,.4,1-(p[i]+p[i+1]+p[i+2])/765);
    }else{
      const edge=ease(0,.045,Math.min(x/w,1-x/w,y/h,1-y/h));
      p[i+3]*=edge*ease(.14,.68,1-Math.min(p[i],p[i+1],p[i+2])/255);
      p[i]*=.85;p[i+1]*=.85;p[i+2]*=.85;
    }
  }
  pen.putImageData(pixels,0,0);
  if(!feather)birdMask={source:image.src,texture};
  return texture;
}

// Project a curved, textured surface. Each triangle is an affine patch in
// screen space, with half a pixel of overlap to avoid hairline seams.
function patch(ctx,texture,a,b,c,x,y,w,h) {
  const ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-a[0],vy=c[1]-a[1];
  const overlap=.6/Math.max(1,Math.min(Math.hypot(ux,uy),Math.hypot(vx,vy)));
  ctx.save();
  ctx.transform(ux/w,uy/w,vx/h,vy/h,a[0],a[1]);
  ctx.beginPath();
  ctx.moveTo(-w*overlap,-h*overlap);
  ctx.lineTo(w*(1+2*overlap),-h*overlap);
  ctx.lineTo(-w*overlap,h*(1+2*overlap));
  ctx.closePath();ctx.clip();
  const left=Math.min(x,x+w)-1,top=Math.min(y,y+h)-1;
  const width=Math.abs(w)+2,height=Math.abs(h)+2;
  ctx.drawImage(texture,left,top,width,height,left-x,top-y,width,height);
  ctx.restore();
}

export function drawSurface(ctx,view,texture,pose,feather=false) {
  if(!texture || pose.opacity<.002)return;
  const cols=feather?4:16,rows=9;
  const w=texture.width/cols,h=texture.height/rows;
  const {rx,ry,rz,scale}=pose,cx=Math.cos(rx),sx=Math.sin(rx),cy=Math.cos(ry),sy=Math.sin(ry),cz=Math.cos(rz),sz=Math.sin(rz);
  ctx.globalAlpha=pose.opacity;
  ctx.imageSmoothingQuality='medium';
  let last;
  for(let j=0;j<=rows;j++){
    const row=[];
    for(let i=0;i<=cols;i++){
      const x=(i/cols-.5)*(feather?.48:1.778),y=(.5-j/rows)*(feather?.72:1);
      const z=feather?Math.sin(y*5)*.06:curvature(x,y);
      const u=x*cz-y*sz,v=x*sz+y*cz,k=z*cy-u*sy;
      view.project(pose.x+scale*(u*cy+z*sy),pose.y+scale*(v*cx-k*sx),pose.z+scale*(k*cx+v*sx));
      row.push([view.px,view.py]);
      if(!i||!j)continue;
      const a=last[i-1],b=last[i],c=row[i-1],d=row[i];
      if(Math.max(a[0],b[0],c[0],d[0])<0||Math.min(a[0],b[0],c[0],d[0])>view.width ||
         Math.max(a[1],b[1],c[1],d[1])<0||Math.min(a[1],b[1],c[1],d[1])>view.height)continue;
      patch(ctx,texture,a,b,c,(i-1)*w,(j-1)*h,w,h);
      patch(ctx,texture,d,c,b,i*w,j*h,-w,-h);
    }
    last=row;
  }
}
