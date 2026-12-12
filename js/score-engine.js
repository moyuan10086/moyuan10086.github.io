(function () {
  'use strict';
  const el = name => document.getElementById('score-' + name);
  const stage = el('stage'), canvas = el('canvas'), audio = el('audio');
  if (!stage || !canvas || !audio || !window.MOYUAN_SCORES) return;
  const ctx = canvas.getContext('2d');
  const scene = window.createScoreScene(el('dusk'),el('scene'),audio);
  const buttons = [...stage.querySelectorAll('[data-piece]')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const state = { piece:null, voices:[], tilted:true, staff:true, enabled:[true,true], rate:1 };
  const colors = ['#c5b5ff','#ffae62'];
  const paper = '#fff0ce';
  let w,h,dpr,dragging=false;
  let game=null;
  const surface={};
  const glowDots=colors.map(color=>{
    const dot=document.createElement('canvas');
    dot.width=dot.height=128;
    const pen=dot.getContext('2d');
    const paint=pen.createRadialGradient(64,64,0,64,64,64);
    for(const [at,fill] of [[0,'#fffdf5'],[.132,'#fffdf5'],[.15,color],[.33,color],[.35,color+'8a'],[1,color+'00']]){
      paint.addColorStop(at,fill);
    }
    pen.fillStyle=paint;pen.fillRect(0,0,128,128);
    return dot;
  });

  function resize() {
    w=stage.clientWidth; h=stage.clientHeight;
    // Only allocate pixels for the rotated staves and the halo around them.
    const portrait=w/h<1.06, width=portrait?w*.89:w*.445;
    const scale=Math.min(width/590,h/(portrait?1060:690));
    const rotation=portrait?-.135:-.244;
    const cw=Math.ceil(width+84*scale);
    const ch=Math.ceil(width*Math.abs(Math.sin(rotation))+280*scale);
    const x=portrait?w*.50:w*.259, y=portrait?h*.347:h*.531;
    Object.assign(surface,{rotation,scale,span:width/scale,cw,ch});
    Object.assign(canvas.style,{width:cw+'px',height:ch+'px',left:x-cw/2+'px',top:y-ch/2+'px'});
    dpr=Math.min(2,devicePixelRatio||1,Math.sqrt(1600000/(cw*ch)));
    canvas.width=Math.ceil(cw*dpr);canvas.height=Math.ceil(ch*dpr);
    scene.resize(w,h);
  }

  // Coordinates on one continuous grand staff. Avoid page jumps at bar lines.
  function staffVoice(list,bass) {
    const notes=list.map(([pitch,beat,duration,start,seconds])=>{
      const step=Number(pitch.at(-1))*7+'CDEFGAB'.indexOf(pitch[0])-(bass?18:30);
      return {beat,duration,start,seconds,step,sharp:pitch.includes('#'),
        midi:(Number(pitch.at(-1))+1)*12+[0,2,4,5,7,9,11]['CDEFGAB'.indexOf(pitch[0])]+Number(pitch.includes('#')),
        y:(bass?146:42)-step*5.25};
    });
    // Pair stems once so a pair cannot flip when its neighbour scrolls out.
    for(let i=0;i+1<notes.length;i++){
      const n=notes[i],next=notes[i+1];
      if(n.duration<.68 && next.duration<.68 && next.beat-n.beat<.61 &&
        Math.floor(n.beat/4)===Math.floor(next.beat/4) && Math.abs(next.step-n.step)<=5){
        const direction=n.step+next.step>=8?1:-1;
        const y=(direction>0?Math.max(n.y,next.y):Math.min(n.y,next.y))+direction*29;
        n.beam={direction,y,width:(next.beat-n.beat)*77};
        next.beam={direction,y};
        i++;
      }
    }
    return notes;
  }
  function currentIndex(notes,time) {
    let lo=0,hi=notes.length;
    while(lo<hi) {
      const mid=(lo+hi)>>1;
      if(notes[mid].start<=time)lo=mid+1;
      else hi=mid;
    }
    return lo-1;
  }
  function line(x,y,u,v,width=1.2) {
    ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
  }
  function glyph(note,x,bass,active,beam) {
    const {y,step,sharp}=note;
    const base=bass?146:42;
    ctx.strokeStyle=ctx.fillStyle=active? '#fffdf2':paper;
    for(let n=-2;n>=step;n-=2)line(x-10,base-n*5.25,x+10,base-n*5.25);
    for(let n=10;n<=step;n+=2)line(x-10,base-n*5.25,x+10,base-n*5.25);
    if (sharp) {ctx.font='16px Georgia,serif';ctx.fillText('♯',x-16,y+5);}
    ctx.beginPath();ctx.ellipse(x,y,7,4.5,-.43,0,Math.PI*2);ctx.fill();
    const direction=beam ? beam.direction : step>=4?1:-1;
    const stem=x-direction*6;
    line(stem,y,stem,beam?beam.y:y+direction*30,1.55);
    if(beam && beam.width)line(stem,beam.y,stem+beam.width,beam.y,4);
    if(!beam && note.duration<.68) {
      ctx.beginPath();ctx.moveTo(stem,y+direction*30);
      ctx.quadraticCurveTo(stem+12,y+direction*23,stem+9,y+direction*15);ctx.stroke();
    }
  }
  function orb(notes,idx,seconds,xAt,color) {
    const n=notes[idx],next=notes[idx+1];
    if(!n)return;
    const age=seconds-n.start;
    const moving=next && next.start-n.start<.86 && !reduced.matches;
    if(!moving && age>n.seconds)return;
    const t=moving?age/(next.start-n.start):0;
    const from=xAt(n.beat),dx=moving?xAt(next.beat)-from:0,dy=moving?next.y-n.y:0;
    const height=Math.min(27,10+Math.abs(dx)*.18);
    const yAt=q=>n.y+dy*q*q*(3-2*q)-4*q*(1-q)*height;
    const x=from+dx*t,y=yAt(t);
    ctx.save();
    ctx.strokeStyle=color;
    for(let i=0;i<10;i++){
      const q=t-i*.04;
      if(q<.04)break;
      ctx.globalAlpha=.68-i*.064;
      line(from+dx*q,yAt(q),from+dx*(q-.04),yAt(q-.04),3-i*.23);
    }
    ctx.globalAlpha=1;
    const r=22+9*Math.exp(-age*14);
    const g=ctx.createRadialGradient(x,y,1,x,y,r);
    g.addColorStop(0,'#ffffff');g.addColorStop(.21,color);g.addColorStop(.55,color+'70');g.addColorStop(1,color+'00');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fill();
    ctx.restore();
  }
  function judgment(x,seconds) {
    ctx.save();
    const gold='#ffe8b8';
    ctx.shadowColor=gold;
    ctx.shadowBlur=12;
    ctx.strokeStyle=gold;
    line(x,-15,x,161,2);
    for(const y of [-15,161]) {
      ctx.fillStyle=gold;
      ctx.beginPath();ctx.moveTo(x-5,y);ctx.lineTo(x,y-7);ctx.lineTo(x+5,y);ctx.lineTo(x,y+7);ctx.fill();
    }
    game.feedback.forEach((hit,v)=>{
      if(!hit)return;
      const t=(seconds-hit.seconds)/(.38*state.rate);
      if(t<0 || t>=1)return;
      ctx.globalAlpha=1-t;
      ctx.strokeStyle=ctx.shadowColor=ctx.fillStyle=colors[v];
      const y=hit.note.y;
      ctx.beginPath();ctx.arc(x,y,9+24*t,0,Math.PI*2);ctx.stroke();
      if(!reduced.matches)for(let i=0;i<9;i++){
        const angle=i*2.4,dist=10+(25+i)*t;
        ctx.beginPath();ctx.arc(x+Math.cos(angle)*dist,y+Math.sin(angle)*dist,2.3*(1-t),0,Math.PI*2);ctx.fill();
      }
    });
    ctx.restore();
  }
  function drawStaff(seconds,indices) {
    const {rotation,scale,span,cw,ch}=surface;
    ctx.save();
    ctx.translate(cw/2,ch/2);
    if(state.tilted)ctx.rotate(rotation);
    ctx.scale(scale,scale);
    ctx.translate(-span/2,-73);
    const lastEvent=state.piece.events.at(-1);
    const beat=state.piece.beatAt(Math.min(seconds,lastEvent[0]+.4));
    const target=span*.28;
    const leftBeat=game?beat-(target-66)/77:Math.max(0,beat-2.45);
    const xAt=b=>66+(b-leftBeat)*77;
    const lines=ctx.createLinearGradient(0,0,span,0);
    lines.addColorStop(0,'#fff0c992');lines.addColorStop(.58,'#fff0c9ca');lines.addColorStop(1,'#ffedbf80');
    ctx.strokeStyle=ctx.fillStyle=lines;
    for(let j=0;j<5;j++) {
      line(0,j*10.5,span,j*10.5,1.55);
      line(0,104+j*10.5,span,104+j*10.5,1.55);
    }
    line(0,0,0,146,1.7);line(span,0,span,146,1.7);
    ctx.beginPath();ctx.moveTo(-4,0);ctx.bezierCurveTo(-18,25,3,64,-15,73);
    ctx.bezierCurveTo(3,82,-18,121,-4,146);ctx.stroke();
    ctx.font='55px "Segoe UI Symbol","Apple Symbols",serif';ctx.fillText('𝄞',5,39);
    ctx.font='42px "Segoe UI Symbol","Apple Symbols",serif';ctx.fillText('𝄢',8,136);
    ctx.beginPath();ctx.rect(43,-52,span-43,260);ctx.clip();
    for(let bar=Math.ceil(leftBeat/4);bar*4<leftBeat+span/77;bar++) {
      const x=xAt(bar*4)-(game?0:15);
      if(bar>0)line(x,0,x,146,1.5);
    }
    const voices=game?game.lanes:state.voices;
    voices.forEach((notes,v)=>{
      if(game) {
        const start=Math.max(0,game.next[v]);
        for(let j=start;j<notes.length;j++) {
          const n=notes[j],x=xAt(n.beat);
          if(x>span+16)break;
          const proximity=Math.max(0,1-Math.abs(n.start-seconds)/(.32*state.rate));
          ctx.save();
          ctx.globalAlpha=Math.min(1,Math.max(0,(span+16-x)/38));
          const r=30+7*proximity;
          ctx.drawImage(glowDots[v],x-r,n.y-r,2*r,2*r);
          ctx.restore();
        }
        return;
      }
      const idx=indices[v];
      for(let j=Math.max(0,idx-24);j<notes.length;j++) {
        const n=notes[j],x=xAt(n.beat);
        if(x<39)continue;
        if(x>span+16)break;
        const active=idx===j && seconds<n.start+n.seconds;
        ctx.globalAlpha=(state.enabled[v]?(active?1:.79):.22)*Math.min(1,(x-38)/22,(span+16-x)/50);
        glyph(n,x,v,active,n.beam);
      }
      ctx.globalAlpha=1;
      if(state.enabled[v])orb(notes,idx,seconds,xAt,colors[v]);
    });
    if(game)judgment(target,seconds);
    ctx.restore();
  }

  function format(sec) {
    const t=Math.floor(sec||0);
    return Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
  }
  let lastProgress=-1;
  function updateTime(seconds) {
    if(!dragging && seconds>lastProgress && seconds-lastProgress<.066 && !audio.paused)return;
    lastProgress=seconds;
    const dur=Number.isFinite(audio.duration)?audio.duration:0;
    const pct=dur?Math.min(100,seconds/dur*100):0;
    el('progress-fill').style.width=pct+'%';
    el('progress-thumb').style.left=pct+'%';
    const percent=String(Math.round(pct));
    if(progress.getAttribute('aria-valuenow')!==percent)progress.setAttribute('aria-valuenow',percent);
    const time=format(seconds),total=dur?format(dur):'--:--';
    if(el('time-cur').textContent!==time)el('time-cur').textContent=time;
    if(el('time-tot').textContent!==total)el('time-tot').textContent=total;
  }
  function render(now) {
    requestAnimationFrame(render);
    if(document.hidden)return;
    // The media element is the sole clock, including after seeks and rate changes.
    const seconds=audio.currentTime||0;
    if(game && !audio.paused && !audio.seeking && game.advance(seconds,state.rate)) {
      el('result').textContent='MISS · 最高 '+game.stats.best+' 连击';
    }
    if(state.last===seconds)return;
    state.last=seconds;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,surface.cw,surface.ch);
    if(state.staff || game)drawStaff(seconds,game?null:state.voices.map(notes=>currentIndex(notes,seconds)));
    updateTime(seconds);
  }

  function play() {
    audio.playbackRate=state.rate;
    audio.play().catch(error=>{if(error.name!=='AbortError')el('time-tot').textContent='音源暂不可用';});
  }
  function loadPiece(id,autoPlay) {
    const piece=state.piece=window.MOYUAN_SCORES[id];
    state.voices=[staffVoice(piece.treble,false),staffVoice(piece.bass,true)];
    if(game)resetGame(0);
    state.last=null;
    const index=buttons.findIndex(b=>b.dataset.piece===id);
    el('kicker').textContent='PIANO STUDY / 0'+(index+1)+'—03';
    el('title').textContent=['La La Land','Another Day of Sun','Hanabi'][index];
    el('subtitle').textContent=['A little light between the notes.','A little sun on every key.','Fireworks across a summer sky.'][index];
    el('film-title').textContent=piece.title;
    el('film-subtitle').textContent=piece.subtitle;
    stage.dataset.piece=id;
    stage.classList.remove('introducing');
    void stage.offsetWidth;
    if(!game)stage.classList.add('introducing');
    buttons.forEach(b=>{
      const active=b.dataset.piece===id;
      b.classList.toggle('is-active',active);b.setAttribute('aria-selected',active);
    });
    audio.pause();audio.src=piece.audioUrl;audio.load();
    if(autoPlay)play();
  }
  function toggle(){if(audio.paused)play();else audio.pause();}
  function resetGame(seconds) {
    game=window.createScoreRhythm(state.voices,seconds);
    el('result').textContent='音符到线时按下';
    state.last=null;
  }
  el('rhythm').onclick=()=>{
    stage.classList.remove('introducing');
    if(game)game=null;
    else resetGame(audio.ended?0:audio.currentTime);
    stage.classList.toggle('play-along',!!game);
    el('rhythm').textContent=game?'退出跟弹':'节奏跟弹';
    el('rhythm').setAttribute('aria-pressed',!!game);
    state.last=null;
    if(game && audio.paused)play();
  };
  audio.addEventListener('seeking',()=>{if(game)resetGame(audio.currentTime);});
  audio.addEventListener('ended',()=>{
    if(game)el('result').textContent='命中 '+game.stats.hits+' · 最高 '+game.stats.best+' 连击';
  });
  const pads=[el('high'),el('low')];
  function tap(v) {
    if(!game || audio.seeking)return;
    if(audio.paused){play();return;}
    if(audio.readyState<2)return;
    const result=game.tap(v,audio.currentTime,state.rate);
    if(!result)return;
    el('result').textContent=result+' · '+game.stats.combo+' 连击';
    const pad=pads[v];
    pad.classList.add('lit');
    clearTimeout(pad.release);
    pad.release=setTimeout(()=>pad.classList.remove('lit'),110);
    state.last=null;
  }
  pads.forEach((pad,v)=>{
    pad.onpointerdown=e=>{if(e.button===0)tap(v);};
    pad.onclick=e=>{if(e.detail===0)tap(v);};
  });
  function icon(){
    el('play-btn').innerHTML='<i class="fas fa-'+(audio.paused?'play':'pause')+'"></i>';
    el('play-btn').setAttribute('aria-label',audio.paused?'播放':'暂停');
  }
  audio.addEventListener('play',icon);
  audio.addEventListener('pause',icon);
  for(const name of ['loadedmetadata','durationchange','seeked','ended'])audio.addEventListener(name,()=>state.last=null);
  stage.addEventListener('click',e=>{
    if(!e.target.closest('button,input,.score-hud,.score-piece-bar'))toggle();
  });
  el('play-btn').addEventListener('click',toggle);
  el('restart-btn').onclick=()=>{audio.currentTime=0;play();};
  buttons.forEach(b=>b.onclick=()=>loadPiece(b.dataset.piece,true));
  el('speed-btn').onclick=()=>{
    state.rate=state.rate===1 ? 1.25 : state.rate===1.25 ? .75 : 1;
    audio.playbackRate=state.rate;
    el('speed-btn').textContent=state.rate.toFixed(state.rate===1?1:2)+'x';
  };
  function volume(){audio.volume=Number(el('volume').value)/100;}
  el('volume').oninput=volume;volume();
  ['treble','bass'].forEach((name,i)=>{
    const button=el('toggle-'+name);
    button.onclick=()=>{
      state.enabled[i]=!state.enabled[i];
      button.classList.toggle('is-on',state.enabled[i]);
      button.setAttribute('aria-pressed',state.enabled[i]);
      state.last=null;
    };
  });
  el('toggle-tilt').onclick=()=>{
    state.tilted=!state.tilted;
    el('toggle-tilt').textContent=state.tilted?'斜角视角':'正视视角';
    state.last=null;
  };
  el('toggle-staff').onclick=()=>{
    state.staff=!state.staff;
    el('toggle-staff').textContent=state.staff?'隐藏乐谱':'显示乐谱';
    el('toggle-staff').setAttribute('aria-pressed',state.staff);
    state.last=null;
  };
  const progress=el('progress');
  function scrub(e) {
    if (!Number.isFinite(audio.duration))return;
    const r=progress.getBoundingClientRect();
    audio.currentTime=audio.duration*Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));
  }
  progress.onpointerdown=e=>{dragging=true;progress.setPointerCapture(e.pointerId);scrub(e);};
  progress.onpointermove=e=>{if(dragging)scrub(e);};
  progress.onlostpointercapture=()=>dragging=false;
  progress.onkeydown=e=>{
    if(['ArrowLeft','ArrowRight'].includes(e.key)&&Number.isFinite(audio.duration)){
      e.preventDefault();
      audio.currentTime=Math.min(audio.duration,Math.max(0,audio.currentTime+(e.key==='ArrowLeft'?-5:5)));
    }
  };
  window.addEventListener('keydown',e=>{
    if(game && !e.ctrlKey && !e.altKey && !e.metaKey && (e.code==='KeyF'||e.code==='KeyJ')){
      e.preventDefault();
      if(!e.repeat)tap(e.code==='KeyF'?0:1);
      return;
    }
    if(e.code==='Space'&&!/INPUT|TEXTAREA|BUTTON/.test(document.activeElement.tagName)){e.preventDefault();toggle();}
  });
  new ResizeObserver(()=>{resize();state.last=null;}).observe(stage);
  resize();loadPiece('lalapiano',false);
  requestAnimationFrame(render);
})();
