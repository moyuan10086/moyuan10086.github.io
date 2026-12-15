// Shared seek surface. Previewing a position never starts playback.
window.musicTimeline = function (track, audio, stops) {
  'use strict';
  stops = stops || [];
  const format = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  const tip = document.createElement('span');
  tip.className = 'music-preview';
  tip.setAttribute('aria-hidden','true');
  const ticks = stops.map(() => {
    const tick = document.createElement('i');
    tick.setAttribute('aria-hidden','true');
    track.append(tick);
    return tick;
  });
  track.append(tip);
  let duration = 0, position = 0;

  function update(t, total) {
    if (total !== duration) {
      duration = total;
      ticks.forEach((tick,i) => {
        tick.hidden = !total || stops[i].t >= total;
        if (!tick.hidden) tick.style.left = 100 * stops[i].t / total + '%';
      });
    }
    position = duration ? Math.min(100, 100 * t / duration) : 0;
    track.style.setProperty('--played', position + '%');
    const percent = String(Math.round(position));
    if (track.getAttribute('aria-valuenow') !== percent) track.setAttribute('aria-valuenow',percent);
    const label = format(t) + ' / ' + format(total);
    if(track.getAttribute('aria-valuetext') !== label) track.setAttribute('aria-valuetext',label);
    ticks.forEach((tick,i) => tick.classList.toggle('passed',stops[i].t<=t));
  }
  function preview(e) {
    if(!duration)return;
    const box=track.getBoundingClientRect();
    const ratio=Math.min(1,Math.max(0,(e.clientX-box.left)/box.width));
    const t=ratio*duration;
    const place=stops.filter(stop=>stop.t<=t).pop() || stops[0];
    tip.textContent=(place?place.zh+'  ':'')+format(t);
    const pad=place?58:30;
    const offset=place ? (ratio>.5 ? -80 : 80) : 0;
    tip.style.left=Math.max(pad,Math.min(box.width-pad,box.width*ratio+offset))+'px';
    track.classList.add('previewing');
    if(track.hasPointerCapture(e.pointerId) && Number.isFinite(audio.duration)) audio.currentTime=t;
  }
  track.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0)return;
    track.setPointerCapture(e.pointerId);
    preview(e);
  });
  track.addEventListener('pointermove',preview);
  for(const event of ['pointerleave','lostpointercapture','pointercancel']){
    track.addEventListener(event,()=>track.classList.remove('previewing'));
  }
  track.addEventListener('keydown',e=>{
    if(!Number.isFinite(audio.duration))return;
    const step=stops.length?2:5;
    const times={ArrowLeft:audio.currentTime-step,ArrowRight:audio.currentTime+step,Home:0,End:duration};
    if(!Object.hasOwn(times,e.key))return;
    e.preventDefault();
    audio.currentTime=Math.max(0,Math.min(duration,times[e.key]));
  });
  return {update};
};
