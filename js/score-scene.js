// The silent loop and its fallback photograph share a 16:9 composition.
window.createScoreScene = function (frame, video, audio) {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  let hd = innerWidth >= 1200 && !connection?.saveData &&
    !['slow-2g','2g','3g'].includes(connection?.effectiveType);
  let preview = true;
  video.muted = true;

  function sync() {
    if (document.hidden || reduced.matches || (!preview && (audio.paused || audio.seeking))) {
      video.pause();
      return;
    }
    if (!video.hasAttribute('src')) video.src = hd ? video.dataset.hd : video.dataset.src;
    video.playbackRate = audio.playbackRate;
    if (video.paused) video.play().catch(() => {}); // Autoplay restrictions leave the still visible.
  }
  function fallback() {
    video.classList.remove('visible');
    if (!hd) return;
    hd = false;
    const position = video.currentTime;
    video.src = video.dataset.src;
    if (position > 0) video.currentTime = position;
    sync();
  }
  video.addEventListener('playing', () => video.classList.add('visible'));
  video.addEventListener('error', fallback);
  // Allow startup to settle. Switch only for sustained decoder overload.
  let sample;
  video.addEventListener('timeupdate', () => {
    if (!hd || !video.getVideoPlaybackQuality || document.hidden || video.paused) return;
    const q = video.getVideoPlaybackQuality();
    // Ignore the initial load and compositor warm-up, especially on cold visits.
    if (q.totalVideoFrames < 90 || !sample) {
      sample = q;
      return;
    }
    const count = q.totalVideoFrames - sample.totalVideoFrames;
    if (count < 150) return;
    if (q.droppedVideoFrames - sample.droppedVideoFrames > count * .08) fallback();
    sample = q;
  });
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
