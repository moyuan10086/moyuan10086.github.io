// The game is driven by the recording, so slow playback expands the media
// timeline on screen but a player's tolerance stays constant in real time.
window.createScoreRhythm = function (voices, start) {
  'use strict';
  const lanes = voices.map(notes=>{
    let last = -Infinity;
    return notes.filter(note=>{
      if(note.start-last<.215) return false;
      last=note.start;
      return true;
    });
  });
  const next=lanes.map(notes=>notes.findIndex(n=>n.start>=start-.001));
  const stats={combo:0,best:0,hits:0,misses:0};
  const feedback=[null,null];
  function advance(seconds,rate) {
    let missed=false;
    lanes.forEach((notes,v)=>{
      while(notes[next[v]] && seconds-notes[next[v]].start>.13*rate) {
        next[v]++;
        stats.misses++;
        stats.combo=0;
        missed=true;
      }
    });
    return missed;
  }
  function tap(v,seconds,rate) {
    advance(seconds,rate);
    const note=lanes[v][next[v]];
    if(!note)return '';
    const delta=(seconds-note.start)/rate;
    if(delta<-.13)return '太早了';
    next[v]++;
    stats.hits++;
    stats.combo++;
    stats.best=Math.max(stats.best,stats.combo);
    feedback[v]={note,seconds};
    return Math.abs(delta)<=.06?'PERFECT':'GOOD';
  }
  return {lanes,next,stats,feedback,advance,tap};
};
