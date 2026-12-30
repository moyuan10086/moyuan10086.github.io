(() => {
  'use strict'
  // Extend Butterfly's index and keep its parser, marking and pagination.
  if (typeof LocalSearch !== 'undefined') {
    const original = LocalSearch.prototype.getResultItems
    LocalSearch.prototype.getResultItems = function (keywords) {
      const query = keywords.join(' ').toLowerCase()
      const rank = title => {
        const key = title.toLowerCase().replace(/[-\s]+/g, ' ')
        return key === query ? 3 : key.startsWith(query) ? 2 : key.includes(query) ? 1 : 0
      }
      const results = []
      for (const post of this.datas) {
        const en = window.MoyuanPostTitles?.[post.title]
        const alias = en && en.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
        const title = alias && (rank(alias) > rank(post.title) ||
          (!rank(post.title) && keywords.some(k => alias.toLowerCase().includes(k)))) ? alias : post.title
        const context = Object.create(this)
        context.datas = [{ ...post, title }]
        const [hit] = original.call(context, keywords)
        if (!hit) continue
        hit.id = results.length
        hit.includedCount += rank(title) * (keywords.length + 1)
        results.push(hit)
      }
      return results
    }
    window.addEventListener('search:loaded', () => {
      const input = document.querySelector('.local-search-input input')
      if (input?.value) input.dispatchEvent(new Event('input'))
    })
  }

  // Keep the source visible if the external math renderer is unavailable.
  document.addEventListener('error', event => {
    if (event.target.id !== 'MathJax-script') return
    document.querySelectorAll('#article-container script[type^="math/tex"]').forEach(node => {
      const code = document.createElement('code')
      code.className = 'math-fallback'
      code.textContent = node.textContent.trim()
      node.replaceWith(code)
    })
  }, true)

  function init () {
    const page = document.querySelector('#content-inner')
    if (!page) return
    page.classList.toggle('writing-tools', !!page.querySelector('.home-shell,#recent-posts,.tag-cloud-list,.film-room,#archive,#category,#tag,.category-lists'))
    const series = page.querySelector('.series-index')
    if (series && !series.dataset.bound) {
      series.dataset.bound = 'true'
      series.addEventListener('toggle', () => window.dispatchEvent(new Event('resize')))
    }
    const toc = document.getElementById('card-toc')
    const toggle = document.getElementById('mobile-toc-button')
    if (toc && toggle && !toc.dataset.bound) {
      toc.dataset.bound = 'true'
      toggle.setAttribute('aria-controls', toc.id)
      const sync = () => {
        toggle.setAttribute('aria-expanded', String(toc.classList.contains('open')))
        const current = toc.querySelector('.toc-link.active')
        const old = toc.querySelector('[aria-current]')
        if (current !== old) {
          old?.removeAttribute('aria-current')
          current?.setAttribute('aria-current', 'location')
        }
      }
      new MutationObserver(sync).observe(toc, { attributes:true, attributeFilter:['class'], subtree:true })
      sync()
    }
    const filter = page.querySelector('.tag-filter')
    if (!filter || !filter.hidden) return
    filter.hidden = false
    const input = filter.querySelector('input')
    const button = filter.querySelector('button')
    const tags = [...page.querySelectorAll('.tag-cloud-list a')]
    let all = !tags.some(a => Number(a.dataset.count) > 1)
    function update () {
      const query = input.value.trim().toLowerCase()
      let count = 0
      for (const tag of tags) {
        tag.hidden = query ? !tag.firstChild.textContent.toLowerCase().includes(query) : !all && Number(tag.dataset.count) < 2
        if (!tag.hidden) count++
      }
      filter.querySelector('[role=status]').hidden = count > 0
      button.hidden = !!query
      button.textContent = all ? '常用标签' : '全部标签'
    }
    input.addEventListener('input', update)
    button.addEventListener('click', () => { all = !all; update() })
    update()
  }
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return
    const toc = document.querySelector('#card-toc.open')
    if (toc) {
      toc.classList.remove('open')
      document.getElementById('mobile-toc-button')?.focus()
    }
  })
  document.addEventListener('pjax:complete', init)
  init()
})()
