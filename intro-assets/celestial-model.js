import * as THREE from './three.module.min.js';
import {ease} from './story-state.js';

const tau=Math.PI*2,segments=180;
export const radius=.46;
export function generator(seed) {
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}

// Closed, bevelled bronze bands. Keep the four cross-section corners in order
// so the software projection can shade the faces without a GPU context.
function band(name,r,w,d,rx,ry,rz,graduations) {
  const profile=[[r-w,-d],[r,-d],[r,d],[r-w,d]],vertices=[],faces=[];
  for(let i=0;i<segments;i++){
    const a=tau*i/segments;
    for(let j=0;j<4;j++){
      const [rho,z]=profile[j];
      vertices.push(Math.cos(a)*rho,Math.sin(a)*rho,z);
      const k=i*4,l=((i+1)%segments)*4,t=(j+1)%4;
      faces.push(k+j,l+j,l+t,k+j,l+t,k+t);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0xcaa674,metalness:.83,roughness:.32}));
  mesh.name=name;
  mesh.rotation.set(rx,ry,rz,'ZXY');
  mesh.userData={r,w,d,graduations,segments};
  return mesh;
}

export function instrument() {
  const root=new THREE.Group();
  root.name='Moyuan';
  const bands=[
    band('Meridian',1.17,.040,.018,.32,.24,-.23,180),
    band('Hour circle',1.104,.018,.012,.28,1.12,-.18,0),
    band('Ecliptic',1.05,.057,.024,1.24,.27,.33,180),
    band('Equator',.967,.024,.014,1.14,-.09,-.25,90),
    band('Solstice',.90,.024,.011,-.66,.78,-.82,0),
    band('Orbit',.765,.009,.007,.39,-.37,.32,0)
  ];
  root.add(...bands);
  const orb=new THREE.Mesh(new THREE.SphereGeometry(radius,64,40),
    new THREE.MeshStandardMaterial({color:0x18293f,metalness:.4,roughness:.3}));
  orb.name='Ink drop';
  root.add(orb);
  const camera=new THREE.PerspectiveCamera(38,1,.01,200);
  const scene=new THREE.Scene();
  scene.add(root,camera);
  function pose(t,time,w,h,pointer) {
    const reveal=ease(.142,.168,t),away=ease(.175,.203,t);
    const unit=Math.min(w,h),portrait=w<=700 && h>w;
    const focal=h/(2*Math.tan(camera.fov*Math.PI/360));
    const grow=ease(.068,.136,t);
    const opening=unit*(portrait?.38:.43)*(.018+.982*grow);
    const start=radius*Math.hypot(1,focal/opening);
    const middle=focal/(unit*(portrait?.355:.308));
    const distance=start*Math.pow(middle/start,reveal)*Math.pow(18,away);
    camera.aspect=w/h;
    camera.position.z=distance;
    camera.updateProjectionMatrix();
    root.rotation.set(.11*Math.sin(time*.12)+pointer.y*.32,.2+(reveal-.5)*.8+pointer.x*.35+away*.95,
      -.14+reveal*.21+Math.sin(time*.11)*.03);
    bands[1].rotation.y=1.12+time*.032+away;
    bands[2].rotation.z=.42-reveal*.12+Math.sin(time*.2)*.12;
    bands[4].rotation.y=.78-time*.027;
    bands[5].rotation.x=.39+time*.048;
    scene.updateMatrixWorld(true);
    const x=w*(portrait?.5:.5+grow*.212-reveal*.057)+unit*pointer.x*.024;
    const y=h*(portrait?.5-grow*.11:.5-reveal*.03)+unit*pointer.y*.02;
    return {x,y,unit,focal,distance,apparentRadius:focal*radius/Math.sqrt(distance*distance-radius*radius),
      reveal,away,portrait};
  }
  return {scene,bands,orb,camera,pose,dispose(){
    for(const obj of [...bands,orb]){obj.geometry.dispose();obj.material.dispose();}
  }};
}

// A logarithmic spiral with four arms, a central bulge and a diffuse disk.
// Coordinates are local to the galaxy. The camera projects their finite depth.
export function galaxy(count) {
  const random=generator(7501),positions=new Float32Array(count*3),heat=new Float32Array(count);
  const normal=()=>random()+random()+random()-1.5;
  for(let i=0;i<count;i++){
    const core=i<count*.09,arm=i%3;
    const r=Math.pow(random(),core?1.2:.82)*(core?.32:1.05);
    const a=arm*tau/3+Math.log(r+.09)*3.4+normal()*(.21+r*.16);
    const spread=(core?.12:.018+r*.044)*normal();
    const x=Math.cos(a)*r+spread,y=Math.sin(a)*r+normal()*.052,z=normal()*(core?.17:.029+r*.018);
    positions.set([x,y,z],i*3);
    heat[i]=random();
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(positions,3));
  geo.setAttribute('heat',new THREE.BufferAttribute(heat,1));
  const stars=new THREE.Points(geo,new THREE.PointsMaterial({color:0xdcd4c2,size:.001}));
  stars.name='Spiral';
  return stars;
}
