// The silent loop and its fallback photograph share a 16:9 composition.
window.createScoreScene = function (frame, video, audio) {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let preview = true;
  video.muted = true;

  function sync() {
    if (document.hidden || reduced.matches || (!preview && (audio.paused || audio.seeking))) {
      video.pause();
      return;
    }
    if (!video.hasAttribute('src')) video.src = video.dataset.src;
    video.playbackRate = audio.playbackRate;
    video.play().catch(() => {}); // Autoplay restrictions leave the still visible.
  }
  video.addEventListener('playing', () => video.classList.add('visible'));
  video.addEventListener('error', () => video.classList.remove('visible'));
  audio.addEventListener('play', () => { preview = false; sync(); });
  for (const event of ['pause','playing','seeking','seeked','ratechange','ended']) {
    audio.addEventListener(event,sync);
  }
  audio.addEventListener('waiting', () => video.pause());
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  sync();

  function resize(w,h) {
    const portrait = w/h < 1.06;
    const mobile = portrait && w<768;
    const scale = Math.max(w/2720, Math.min((mobile ? .65 : portrait ? .76 : 1)*h/1530, w/1080));
    const x = portrait ? Math.max(w-2720*scale, w*.58-2010*scale)
      : Math.min(0, Math.max(w-2720*scale, w*.731-1990*scale));
    const y = (h-1530*scale)*(h>1530*scale ? 1 : .74) - (mobile ? 65 : 0);
    Object.assign(frame.style,{width:2720*scale+'px',height:1530*scale+'px',left:x+'px',top:y+'px'});
  }
  return { resize };
};
