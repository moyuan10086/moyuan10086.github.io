const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
export const IMPACT_TIME=1.35;
// Continue along the viewing ray after crossing the fixed impact point.
export function waterCameraAt(progress){
  const dive=smooth(.025,.19,progress),angle=.21+.72*smooth(0,.84,dive);
  const distance=3.7*(1-dive)-.25*dive;
  const forward=[0,-Math.sin(angle),-Math.cos(angle)];
  return {origin:forward.map(v=>-v*distance),forward,dive,distance};
}
export function dropHeight(opening){return .96*(1-Math.min(1,Math.max(0,opening/IMPACT_TIME))**2);}
// In the landscape the centre of the printed rings is at (661,485) of 1280×720.
export const ringX=661/1280;
export const dropProfile=[[0,0],[.019,.005],[.031,.019],[.034,.036],[.028,.054],[.014,.077],[.004,.098],[0,.11]];
export function dropPose(age,dive){
  const elapsed=age-IMPACT_TIME;
  const squeeze=smooth(0,.105,elapsed);
  // Anchor the bottom pole to the surface throughout compression. Once the
  // camera starts descending, fade out before it can pass the falling drop.
  const opacity=1-smooth(.002,.055,dive);
  return {
    elapsed,opacity,
    lift:dropHeight(age),
    width:1+squeeze*.68,
    height:(1-.13*smooth(.7,1.35,age))*(1-squeeze),
    alpha:opacity*(1-smooth(.024,.105,elapsed)),
    pool:smooth(0,.065,elapsed)*(1-smooth(.2,1.65,elapsed))*opacity
  };
}
