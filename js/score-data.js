(function (root) {
  'use strict';

  // Absolute seconds from the same recordings used by the player. Only the
  // spacing of the printed notes follows the beat grid, never their timing.
  function buildPiece(id, audioId, title, subtitle) {
    var events = root.MOYUAN_SCORE_CHARTS[id];
    var grid = root.MOYUAN_SCORE_BEATS[id];
    function beatAt(seconds) {
      var lo = 0, hi = grid.length - 1;
      while (hi - lo > 1) {
        var mid = (lo + hi) >> 1;
        if (grid[mid] <= seconds) lo = mid;
        else hi = mid;
      }
      return lo + (seconds - grid[lo]) / (grid[hi] - grid[lo]);
    }
    var piece = {
      id: id, title: title, subtitle: subtitle,
      audioUrl: 'https://musicapi.haitangw.net/music/kw.php?type=mp3&id=' + audioId + '&level=standard',
      timeSig: [4, 4], events: events, beatAt: beatAt,
      bars: Math.floor(beatAt(events[events.length - 1][0]) / 4) + 1,
      treble: [], bass: []
    };
    var names = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
    events.forEach(function (event) {
      var start = event[0], midi = event[2];
      var pitch = names[midi % 12] + (Math.floor(midi / 12) - 1);
      var beat = beatAt(start);
      var duration = beatAt(start + event[1]) - beat;
      var voice = event[3] ? piece.bass : piece.treble;
      voice.push([pitch, beat, duration, start, event[1]]);
    });
    return piece;
  }

  root.MOYUAN_SCORES = {
    lalapiano: buildPiece('lalapiano', 661543717, 'LA LA LAND', '爱乐之城'),
    anotherday: buildPiece('anotherday', 282827254, 'ANOTHER DAY OF SUN', '又是阳光灿烂的一天'),
    hanabi: buildPiece('hanabi', 274620435, 'HANABI', '打上花火')
  };
})(window);

