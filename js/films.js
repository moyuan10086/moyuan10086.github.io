(() => {
  const room = document.querySelector('.film-room')
  if (!room) return
  const player = room.querySelector('video')
  const error = room.querySelector('[role="status"]')
  const clips = [...room.querySelectorAll('[data-clip]')]
  function select (button, play) {
    error.hidden = true
    for (const item of clips) item.setAttribute('aria-pressed', String(item === button))
    if (player.getAttribute('src') !== button.dataset.clip || player.error) player.src = button.dataset.clip
    if (play) player.play().catch(() => { /* Native controls remain available. */ })
  }
  for (const button of clips) button.addEventListener('click', () => select(button, true))
  player.addEventListener('error', () => { error.hidden = false })
  player.addEventListener('ended', () => {
    const next = clips[clips.findIndex(b => b.getAttribute('aria-pressed') === 'true') + 1]
    if (next && !matchMedia('(prefers-reduced-motion: reduce)').matches) select(next, true)
  })
  document.addEventListener('visibilitychange', () => { if (document.hidden) player.pause() })
  window.addEventListener('pagehide', () => player.pause())
  player.volume = 0.22
  select(clips[0], false)
})()
