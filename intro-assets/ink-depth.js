import {clamp,ease,pulse,topology} from './story-state.js';

// Both renderers follow the same sampled ink paths, including the transition
// into three dots and the mark at the end of the prologue.
const stops=[0,.22,.32,.41,.51,.60,.70,.78,.86,.89,.94,1];
export const fieldSize=compact=>compact?6000:12000;
export const curvature=(x,y)=>Math.sin(x*4)*.13+Math.cos(y*7)*.04;

export function inkField(count, data, logo) {
  let state=127;
  const rand=()=>{state=(state*1664525+1013904223)>>>0;return state/4294967296;};
  const seed=new Float32Array(count);
  const [cloud,bird,disperse,stream,network,security,mark,threeDots]=
    Array.from({length:8},()=>new Float32Array(count*3));
  for(let i=0;i<count;i++) {
    seed[i]=rand();
    const s=i*3,x=data.stages[0][s]*1.778,y=data.stages[0][s+1];
    bird.set([x,y,curvature(x,y)+(rand()-.5)*.055],s);
    cloud.set([(rand()-.5)*3.2,(rand()-.5)*2.1,-1.5+rand()*2.3],s);
    disperse.set([data.stages[2][s]*2.4,data.stages[2][s+1]*1.4,(rand()-.5)*1.7],s);
    const lane=i%3,u=(i/count-.5)*2.5,spread=Math.sin(clamp((u+.1)/.9)*Math.PI);
    stream.set([u,Math.sin(u*1.8)*.16+(lane-1)*.23*spread,-.65+lane*.18],s);
    const index=i%topology.length,v=topology[index].p,a=rand()*Math.PI*2,r=rand()*.06;
    const dx=Math.cos(a)*r,dy=Math.sin(a)*r;
    network.set([v[0]+(index%3-1)*.12+dx,v[1]+.1+dy,v[2]-.22+(rand()-.5)*.1],s);
    security.set([v[0]+dx,v[1]+dy,v[2]+(rand()-.5)*.1],s);
    mark.set([logo.points[s]*.35,logo.points[s+1]*.35,0],s);
  }
  for(let j=0;j<count;j++)threeDots.set([(j%3-1)*.18+(rand()-.5)*.018,(rand()-.5)*.018,0],j*3);
  return {seed, arrays:[cloud,cloud,bird,bird,disperse,stream,network,security,security,threeDots,mark,mark]};
}
export function fieldAt(t) {
  let i=0;
  while(i<stops.length-2 && t>stops[i+1])i++;
  return {i,m:ease(stops[i],stops[i+1],t),
    pointOpacity:ease(.13,.26,t)*(1-ease(.95,.985,t))*(1-.94*pulse(.62,.70,.87,.90,t))};
}
export function birdPose(t,compact) {
  const end=ease(.935,.975,t);
  return {
    opacity:pulse(.26,.31,.415,.48,t)*.94+end*.78,
    x:end*(compact?.34:.57),y:end*(compact?.19:.015),z:0,
    scale:1-end*.43,rx:0,ry:Math.sin(t*18)*.025*(1-end),rz:0
  };
}
export function featherPose(t,j,cameraZ) {
  const f=clamp((t-.25-j*.022)/.28);
  return {
    opacity:pulse(.29+j*.02,.36+j*.02,.49+j*.014,.55+j*.014,t)*.9,
    x:-.48+f*.78+(j-1)*.30,y:.2-Math.sin(f*Math.PI)*.18+j*.07,
    z:Math.min(cameraZ-.65,-.5+f*.55-j*.25),
    scale:j===0?1.25:.7,rx:f*.3,ry:j*.15,rz:f*1.1-.8
  };
}
