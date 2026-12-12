// Scene coordinates refer to the supplied 2720 × 1530 photograph.
window.createScoreScene = function (image, canvas) {
  'use strict';
  const c = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const lights = [[1968,431],[1994,383],[2094,271],[2176,206],[2208,130],[2332,127],
    [2404,200],[2499,280],[2606,202],[2665,220],[2018,883],[2329,1009],
    [2574,1148],[2599,1314],[2519,1414],[1586,1381],[1381,1447],[626,1076],[441,1020],[904,990]];
  const notes = [[2156,846],[2090,773],[2165,718],[1671,686],[1569,756],[1410,612],[1366,478],[1492,368],[1712,251]];
  let scale, x, y, dpr, last = -1;

  function resize(w,h,ratio) {
    dpr = ratio;
    canvas.width = Math.round(w*dpr);
    canvas.height = Math.round(h*dpr);
    // Keep the pianist's hands inside the frame in portrait orientation.
    const portrait=w/h < 1.06;
    scale = Math.max(w/2720, Math.min((portrait ? .76 : 1)*h/1530, w/1080));
    x = Math.min(0, Math.max(w-2720*scale, w*.731-1990*scale));
    if(portrait) x = Math.max(w-2720*scale, w*.58-2010*scale);
    y = (h-1530*scale)*(h>1530*scale ? 1 : .74);
    image.style.cssText = 'width:'+2720*scale+'px!important;height:'+1530*scale+
      'px!important;left:'+x+'px;top:'+y+'px';
    last = -1;
  }

  function glow(x,y,r,amount) {
    const g = c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'#fffbe1');
    g.addColorStop(.2,'#ffda8f99');
    g.addColorStop(1,'#ffb54c00');
    c.globalAlpha = amount;
    c.fillStyle = g;
    c.fillRect(x-r,y-r,r*2,r*2);
  }

  // Two independent wrist pivots. The source regions extend into the dark
  // keybed to occlude the resting fingertips as the hand lifts.
  function playHand(bass, lift) {
    const px = bass ? 1977 : 1847, py = bass ? 1150 : 1194;
    const shape = bass
      ? 'M1964 1107 Q2110 1128 2185 1128 L2243 1171 L2244 1196 L2176 1191 L2091 1200 L1964 1174Z'
      : 'M1843 1138 Q2020 1184 2114 1181 L2209 1181 Q2266 1190 2282 1247 L2255 1268 L2099 1257 L1843 1242Z';
    c.save();
    c.translate(px,py);
    c.rotate(-lift * (bass ? .027 : .023));
    c.translate(-px,-py);
    c.clip(new Path2D(shape));
    c.drawImage(image,1830,1100,470,180,1830,1100,470,180);
    c.restore();
  }

  function draw(now, time, voices, playing) {
    if (!image.naturalWidth || now-last < 32 && last >= 0) return;
    last = now;
    c.setTransform(1,0,0,1,0,0);
    c.clearRect(0,0,canvas.width,canvas.height);
    c.setTransform(scale*dpr,0,0,scale*dpr,x*dpr,y*dpr);
    const clock = reduced.matches ? 0 : now/1000;
    const attacks = voices.map(note => note && playing ? Math.exp(-Math.max(0,time-note.start)*9) : 0);
    const sounding = playing && voices.some(note => note && time<note.start+Math.max(.7,note.seconds));
    if (sounding && !reduced.matches) {
      playHand(true, (1-attacks[1])*(.77+.19*Math.cos(time*5)));
      playHand(false, (1-attacks[0])*(.8+.18*Math.sin(time*6)));
    }
    c.globalCompositeOperation = 'lighter';
    lights.forEach(([a,b],i) => glow(a,b,26+i%4*6,.29+.21*Math.sin(clock*1.7+i*4)));
    notes.forEach(([a,b],i) => {
      const phase = clock*2.8-i*.82;
      glow(a,b,50,.17+.14*Math.cos(phase)+attacks[i%2]*.3);
      glow(a+12*Math.sin(phase),b-27*Math.cos(phase*.7),8,.5+.4*Math.sin(phase));
    });
    if (!reduced.matches) {
      for (let i=0;i<42;i++) {
        const f=(clock*.055+i*.618)%1;
        const a=1300+1360*((i*.38197)%1)+24*Math.sin(f*6.28+i);
        const b=1480-f*525-160*Math.sin(i*13);
        glow(a,b,5+i%8,.78*Math.sin(f*Math.PI)**2);
      }
    }
    attacks.forEach((value,i) => {
      if (value<.015) return;
      // Project a narrow key reflection along the photographed keybed.
      const v = (i ? 1185 : 1248) + (voices[i].midi%6-2)*6;
      const u = 2235+(v-1185)*1.16;
      c.globalAlpha=value*.56;
      c.fillStyle='#ffdca0';
      c.beginPath();
      c.moveTo(u,v);c.lineTo(u+42,v+1);c.lineTo(u+49,v+6);c.lineTo(u+6,v+5);c.fill();
      glow(u,v,42,.8*value);
    });
    c.globalAlpha=1;
    c.globalCompositeOperation='source-over';
  }
  return { resize, draw };
};
