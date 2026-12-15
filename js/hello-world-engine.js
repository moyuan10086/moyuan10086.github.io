(function () {
  'use strict';

  var stage = document.getElementById('hw-stage');
  var canvas = document.getElementById('hw-canvas');
  var audioEl = document.getElementById('hw-audio');
  if (!stage || !canvas || !audioEl) return;

  var ctx = canvas.getContext('2d');
  var elIndex = document.getElementById('hw-index');
  var elCenter = document.getElementById('hw-center');
  var elEn = document.getElementById('hw-en');
  var elZh = document.getElementById('hw-zh');
  var elGreeting = document.getElementById('hw-greeting');
  var elNum = document.getElementById('hw-num');
  var elLine = document.getElementById('hw-line');
  var elPlayBtn = document.getElementById('hw-play-btn');
  var elPrevBtn = document.getElementById('hw-prev-btn');
  var elNextBtn = document.getElementById('hw-next-btn');
  var elProgress = document.getElementById('hw-progress');
  var elTimeCur = document.getElementById('hw-time-cur');
  var elTimeTot = document.getElementById('hw-time-tot');
  const elCountry = stage.querySelector('.hw-country');
  var elMp3Btn = document.getElementById('hw-mp3-btn');
  var elMp3Input = document.getElementById('hw-mp3-input');

  // Phrase and greeting onsets in seconds, measured from the bundled recording.
  var STOPS = [
    { t: 0.46, call: 2.07, en: 'USA', zh: '美国', greet: 'Hello!', line: 'In the USA, we say “Hello!”', pin: [446,626] },
    { t: 2.71, call: 4.27, en: 'France', zh: '法国', greet: 'Bonjour!', line: 'In France, we say “Bonjour!”', pin: [1299,516] },
    { t: 5.24, call: 6.93, en: 'Japan', zh: '日本', greet: 'Konnichiwa!', line: 'In Japan, we say “Konnichiwa!”', pin: [2291,620] },
    { t: 7.76, call: 9.3, en: 'Germany', zh: '德国', greet: 'Hallo!', line: 'In Germany, we say “Hallo!”', pin: [1378,518] },
    { t: 10.58, call: 12.02, en: 'Thailand', zh: '泰国', greet: 'Sawasdee!', line: 'In Thailand, we say “Sawasdee!”', pin: [2028,734] },
    { t: 13.09, call: 14.39, en: 'Brazil', zh: '巴西', greet: 'Olá!', line: 'In Brazil, we say “Olá!”', pin: [980,1023] },
    { t: 15.65, call: 17.05, en: 'China', zh: '中国', greet: 'Nǐ hǎo!', line: 'In China, we say “Nǐ hǎo!”', pin: [2104,567] },
    { t: 18.35, call: 19.77, en: 'Italy', zh: '意大利', greet: 'Ciao!', line: 'In Italy, we say “Ciao!”', pin: [1425,554] },
    { t: 20.7, call: 22.3, en: 'India', zh: '印度', greet: 'Namaste!', line: 'In India, we say “Namaste!”', pin: [1847,704] },
    { t: 23.23, call: 24.82, en: 'Vietnam', zh: '越南', greet: 'Xin chào!', line: 'In Vietnam, we say “Xin chào!”', pin: [2100,689] },
    { t: 25.66, call: 27.03, en: 'Spain', zh: '西班牙', greet: '¡Hola!', line: 'In Spain, we say “¡Hola!”', pin: [1241,594] },
    { t: 28.18, call: 29.88, en: 'South Korea', zh: '韩国', greet: 'Annyeong!', line: 'In South Korea, we say “Annyeong!”', pin: [2200,601] },
    { t: 30.81, call: 32.39, en: 'Russia', zh: '俄罗斯', greet: 'Privet!', line: 'In Russia, we say “Privet!”', pin: [1567,456] },
    { t: 33.31, call: 34.93, en: 'Indonesia', zh: '印度尼西亚', greet: 'Halo!', line: 'In Indonesia, we say “Halo!”', pin: [2068,886] },
    { t: 35.87, call: 37.45, en: 'Greece', zh: '希腊', greet: 'Yassas!', line: 'In Greece, we say “Yassas!”', pin: [1472,569] },
    { t: 38.36, call: 40.29, en: 'Mexico', zh: '墨西哥', greet: '¡Hola!', line: 'In Mexico, we say “¡Hola!”', pin: [651,746] }
  ];

  // Pin coordinates in the visible 2720 × 1250 area of the illustrated atlas.
  var TOTAL_DURATION = 46.0;

  function stopIndexAt(t) {
    var idx = 0;
    for (var i = 0; i < STOPS.length; i++) {
      if (t >= STOPS[i].t) idx = i;
      else break;
    }
    return idx;
  }

  var state = {
    w: 1, h: 1, dpr: 1,
    time: 0, duration: TOTAL_DURATION, activeIdx: 0
  };

  function formatTime(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  }

  const landscape=document.getElementById('hw-landscape');
  const caption=document.getElementById('hw-place');
  const credits=document.getElementById('hw-sources');
  const places=[...credits.querySelectorAll('li a:first-child')];
  document.getElementById('hw-credits').onclick=()=>credits.showModal();

  // Preload the next two stops. A late response can never replace the current one.
  const images=[];
  function prepare(i) {
    if (i>=STOPS.length || images[i]) return;
    const img=images[i]=new Image();
    img.decoding='async';
    img.alt='';
    img.onload=()=>{
      if(i===state.activeIdx)img.classList.add('current');
    };
    img.src='/hello-world/places/'+String(i+1).padStart(2,'0')+'.jpg';
    landscape.append(img);
  }
  function showPlace(idx){
    prepare(idx);
    images.forEach((img,i)=>img.classList.toggle('current',i===idx && img.naturalWidth>0));
    caption.textContent=places[idx].textContent;
    prepare(idx+1);
    if(!navigator.connection?.saveData)prepare(idx+2);
  }

  function updateStopUI(idx) {
    stage.dataset.endpoint=idx>=14?'west':'';
    showPlace(idx);
    state.activeIdx=idx;
    const stop=STOPS[idx];
    const num=String(idx+1).padStart(2,'0');
    elIndex.textContent=num+' / '+STOPS.length;
    elEn.textContent=stop.en;
    elZh.textContent=stop.zh;
    elGreeting.textContent=stop.greet;
    elNum.textContent=num;
    const answer=document.createElement('span');
    answer.textContent='“'+stop.greet+'”';
    elLine.replaceChildren(stop.line.split('“')[0],answer);

  }

  const journey=window.musicTimeline(elProgress,audioEl,STOPS);
  function updateProgressUI() {
    journey.update(state.time,state.duration);
    const cur=formatTime(state.time), total=formatTime(state.duration);
    if(elTimeCur.textContent!==cur)elTimeCur.textContent=cur;
    if(elTimeTot.textContent!==total)elTimeTot.textContent=total;
  }

  // The recording is in 4/4 at 95 BPM. Live frequency bands supply dynamics
  // independently of the clock and also work with a local replacement track.
  const beat = 60 / 95;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const spectrum = document.getElementById('hw-spectrum');
  const bars = spectrum.getContext('2d');
  const clamp = x => Math.max(0, Math.min(1, x));
  const hit = (age, decay) => age < 0 ? 0 : Math.exp(-age / decay);
  let audioContext, analyser, bins, localUrl, previousLevel = 0, lastHit = -2;
  let points = [], dirty = true;

  function connectSound() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!audioContext) {
      try {
        audioContext = new AC();
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 2048;
        analyser.smoothingTimeConstant = .58;
        analyser.minDecibels = -86;
        analyser.maxDecibels = -16;
        bins = new Uint8Array(analyser.frequencyBinCount);
        const source = audioContext.createMediaElementSource(audioEl);
        source.connect(audioContext.destination);
        source.connect(analyser);
      } catch {
        analyser = null;
      }
    }
    if (audioContext?.state === 'suspended') audioContext.resume().catch(()=>{});
  }

  function readSound(t) {
    let level = 0;
    if (analyser) {
      analyser.getByteFrequencyData(bins);
      for (let i=2; i<66; i++) level += bins[i] / (64 * 255);
      if (level - previousLevel > .044 && t-lastHit > .16) lastHit = t;
      previousLevel = level;
    }
    // On the bundled recording align to actual transients around the beat grid.
    const phase = (t-.178) / beat;
    const age = localUrl ? t-lastHit : t<.178 || t>43.28 ? 2 : (phase-Math.floor(phase))*beat;
    const pulse = Math.max(hit(age,.145), .75*hit(t-lastHit,.095));
    return {age, pulse, energy: clamp(level*1.7)};
  }

  function drawSpectrum(sound) {
    const w=spectrum.width, h=spectrum.height;
    bars.clearRect(0,0,w,h);
    if (!bins || reduced.matches) return;
    // A pair of mirrored, logarithmically spaced fans beside the sung word.
    const n=32, end=Math.min(bins.length-1,Math.round(9500*analyser.fftSize/audioContext.sampleRate));
    for(let i=0; i<n; i++){
      const p=i/n;
      const lo=Math.floor(2*Math.pow(end/2,p));
      const hi=Math.max(lo+1,Math.floor(2*Math.pow(end/2,p+1/n)));
      let peak=0;
      for(let j=lo;j<hi;j++) peak=Math.max(peak,bins[j]);
      const len=2+h*.94*Math.pow(peak/255,2.1)*Math.pow(1-p,.58);
      const x=w*(.158-p*.153);
      bars.fillStyle='rgba('+(i<8?'156,57,25':'38,103,90')+','+(.88-.6*p)+')';
      for(const side of [x,w-x]) bars.fillRect(side-w*.0016,(h-len)/2,w*.0032,len);
    }
  }

  function glow(x,y,r,color) {
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color+'af');g.addColorStop(.32,color+'55');g.addColorStop(1,color+'00');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  function circle(x,y,r,color) {
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
  }

  function flight(a,b,fraction,pulse,active) {
    const peak=Math.max(state.h*.065,Math.min(a.y,b.y)-Math.min(state.h*.125,Math.hypot(a.x-b.x,a.y-b.y)*.32));
    const at=q=>[a.x+(b.x-a.x)*q, (1-q)**2*a.y+2*(1-q)*q*peak+q*q*b.y];
    const head=at(fraction);
    ctx.beginPath();
    ctx.moveTo(a.x,a.y);
    ctx.quadraticCurveTo(a.x+(b.x-a.x)*fraction/2,a.y+(peak-a.y)*fraction,...head);
    ctx.setLineDash(active ? [6,4] : [3,6]);
    ctx.strokeStyle=active?'#8d381a':'#68371991';
    ctx.lineWidth=active?2.2:1.45;ctx.stroke();ctx.setLineDash([]);
    if(!active)return;
    for(let i=20;i>0;i--){
      const u=fraction-i*.013;
      if(u<0)continue;
      ctx.beginPath();ctx.moveTo(...at(u));ctx.lineTo(...at(u+.014));
      ctx.strokeStyle=i<7?'#b94820':'#884020';
      ctx.globalAlpha=1-i/21;ctx.lineWidth=(1-i/21)*(3+2*pulse);
      ctx.stroke();
    }
    ctx.globalAlpha=1;
    glow(...head,21+pulse*11,'#ffd078');
    const prev=at(fraction-.01);
    ctx.save();ctx.translate(...head);ctx.rotate(Math.atan2(head[1]-prev[1],head[0]-prev[0]));
    const scale=(state.w<700 ? .7 : 1)*(1+.14*pulse);
    ctx.scale(scale,scale);ctx.lineJoin='round';ctx.lineWidth=1.5;
    ctx.fillStyle='#fff6d5';ctx.strokeStyle='#623721';
    ctx.beginPath();ctx.moveTo(15,0);ctx.lineTo(-12,10);ctx.lineTo(-7,0);ctx.lineTo(-12,-10);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.moveTo(-7,0);ctx.lineTo(15,0);ctx.lineTo(-9,5);ctx.closePath();ctx.fillStyle='#d28847';ctx.fill();ctx.stroke();
    ctx.restore();
  }

  function arrival(point,age,sound) {
    const {x,y}=point, compact=state.w<700;
    const unit = compact ? .56 : 1;
    const burst=hit(age,.25);
    const power=sound.pulse+burst;
    glow(x,y,unit*(39+38*power+22*sound.energy),'#df7927');
    glow(x,y,unit*(18+28*burst),'#ffd580');
    circle(x,y,unit*(9+3*power),'#ffffe4');
    circle(x,y,unit*(6.5+3*power),'#b13316');
    ctx.lineWidth=2.1;
    ctx.beginPath();ctx.arc(x,y,unit*(10+6*power),0,Math.PI*2);
    ctx.strokeStyle='#77341c';ctx.stroke();
    if(sound.age>=0 && sound.age<beat){
      const p=sound.age/beat;
      ctx.globalAlpha=1-p;
      ctx.beginPath();ctx.arc(x,y,unit*(15+54*Math.sqrt(p)),0,Math.PI*2);
      ctx.strokeStyle='#ba5422';ctx.stroke();ctx.globalAlpha=1;
    }
    if(age>=0 && age<.84){
      const q=age/.84;
      ctx.globalAlpha=(1-q)**1.4;
      for(let i=0;i<32;i++){
        const theta=i*2.4;
        const radius=unit*(15+(48+83*(i%7)/7)*(2*q-q*q));
        circle(x+radius*Math.cos(theta),y+radius*Math.sin(theta)+26*q*q,1+i%3*.6,i%2?'#aa4b15':'#336055');
      }
      ctx.globalAlpha=1;
    }
  }
  function render() {
    requestAnimationFrame(render);
    const t = audioEl.currentTime || 0;
    if (!dirty && state.time===t) return;
    dirty=false;
    state.time=t;
    const idx=stopIndexAt(t);
    if(idx!==state.activeIdx) updateStopUI(idx);
    updateProgressUI();
    const stop=STOPS[idx], next=STOPS[idx+1];
    const sound = reduced.matches ? {pulse:0,energy:0,age:2} : readSound(t);
    const arrived=t-stop.t, sung=t-stop.call;
    const age=reduced.matches ? 2 : sung<0 ? arrived : sung;
    const point=points[idx];
    ctx.setTransform(state.dpr,0,0,state.dpr,0,0);
    ctx.clearRect(0,0,state.w,state.h);

    for(let i=1;i<=idx;i++)flight(points[i-1],points[i],1,0,false);
    if(next && !reduced.matches){
      const departure=Math.max(stop.t+.22,next.t-1.92);
      const f=clamp((t-departure)/(next.t-departure));
      if(f>0)flight(point,points[idx+1],f*f*(3-2*f),sound.pulse,true);
    }
    for(let i=0;i<idx;i++) circle(points[i].x,points[i].y,2.7,'#70381d');
    arrival(point,age,sound);
    // The country lands first, the answer lights up on the sung syllable.
    const emphasis=reduced.matches ? 0 : hit(sung,.24);
    const rise=reduced.matches ? 0 : hit(arrived,.16);
    elCountry.style.transform='translateY('+(-10*rise)+'px)';
    elGreeting.style.transform='scale('+(1+.032*sound.pulse+.085*emphasis)+')';
    elGreeting.style.opacity=sung>=0 || !t || reduced.matches ? '1' : '.72';
    elLine.classList.toggle('answered',sung>=0);
    const stride=reduced.matches ? 0 : (1-Math.cos(t*Math.PI/beat))*(-24);
    stage.style.setProperty('--stride',stride.toFixed(1)+'deg');
    stage.style.setProperty('--step-y',(-3*sound.pulse).toFixed(2)+'px');
    drawSpectrum(sound);
  }

  function syncPlay() {
    const playing=!audioEl.paused && !audioEl.ended;
    elPlayBtn.innerHTML=playing?'<i class="fas fa-pause"></i>':'<i class="fas fa-play"></i>';
    elPlayBtn.setAttribute('aria-label',playing?'暂停':'播放');
    dirty=true;
  }

  function togglePlay(forceState) {
    const next=typeof forceState==='boolean'?forceState:audioEl.paused;
    if(!next) { audioEl.pause(); return; }
    connectSound();
    audioEl.play().catch(syncPlay);
  }

  function jumpToStop(idx) {
    idx=(idx+STOPS.length)%STOPS.length;
    audioEl.currentTime=STOPS[idx].t+.02;
  }

  function resize() {
    state.w=Math.max(1,canvas.clientWidth);
    state.h=Math.max(1,canvas.clientHeight);
    state.dpr=Math.min(window.devicePixelRatio||1,2);
    canvas.width=Math.round(state.w*state.dpr);
    canvas.height=Math.round(state.h*state.dpr);
    spectrum.width=1200;
    spectrum.height=108;
    points=STOPS.map(({pin})=>({x:state.w*pin[0]/2720,y:state.h*pin[1]/1250}));
    dirty=true;
  }

  elPlayBtn.addEventListener('click',()=>togglePlay());
  canvas.addEventListener('click',()=>togglePlay());
  elPrevBtn.addEventListener('click',()=>jumpToStop(state.activeIdx-1));
  elNextBtn.addEventListener('click',()=>jumpToStop(state.activeIdx+1));
  for (const name of ['play','pause','ended','error'])audioEl.addEventListener(name,syncPlay);
  audioEl.addEventListener('seeking',()=>{
    lastHit=-2; previousLevel=0;dirty=true;
  });
  audioEl.addEventListener('loadedmetadata',()=>{
    if(Number.isFinite(audioEl.duration) && audioEl.duration>0)state.duration=audioEl.duration;
    dirty=true;
  });
  reduced.addEventListener('change',()=>{dirty=true;});
  elMp3Btn.addEventListener('click',()=>elMp3Input.click());
  elMp3Input.addEventListener('change',()=>{
    const file=elMp3Input.files[0];
    if(!file)return;
    if(localUrl)URL.revokeObjectURL(localUrl);
    localUrl=URL.createObjectURL(file);
    audioEl.src=localUrl;
    elMp3Btn.textContent='已导入音频 ✓';
    elMp3Btn.classList.add('is-on');
    togglePlay(true);
  });

  new ResizeObserver(resize).observe(canvas);
  resize();
  updateStopUI(0);
  requestAnimationFrame(render);
})();

