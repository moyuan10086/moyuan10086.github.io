/* Progressive enhancements; editorial content is build-time HTML. */
(() => {
  'use strict';
  if (window.__moyuanHomeInstalled) return;
  window.__moyuanHomeInstalled = true;
  let dispose = () => {};
  function init() {
    dispose();
    const root = document.querySelector('.home-shell');
    if (!root) return;
    const controller = new AbortController();
    const {signal} = controller;
    const subtitle = root.querySelector('.hero-subtitle');
    let typingTimer;
    if (subtitle && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const phrases = [subtitle.dataset.text, '网络安全 · 密码学 · CTF · AI', '记录 · 探索 · 构建'];
      let phrase = 0, count = phrases[0].length, deleting = true;
      const type = () => {
        if (signal.aborted) return;
        subtitle.classList.add('is-typing');
        count += deleting ? -1 : 1;
        const phraseText=window.MoyuanI18n?window.MoyuanI18n.t(phrases[phrase]):phrases[phrase];
        subtitle.textContent = phraseText.slice(0, Math.max(0,count));
        let delay = deleting ? 45 : 100;
        if (count <= 0) { phrase = (phrase + 1) % phrases.length; deleting = false; delay = 300; }
        if (!deleting && count >= phraseText.length) { deleting = true; delay = 2600; subtitle.classList.remove('is-typing'); }
        typingTimer = setTimeout(type,delay);
      };
      typingTimer = setTimeout(type,2600);
    }
    let request;
    const on = (el, event, fn) => el && el.addEventListener(event, fn, {signal});
    const form = root.querySelector('#history-form');
    const status = root.querySelector('#history-status');
    const events = root.querySelector('#history-events');
    const date = new Date();
    form.elements.month.value = date.getMonth() + 1;
    form.elements.day.value = date.getDate();
    async function history(today) {
      if (request) request.abort();
      request = new AbortController();
      const current = request;
      const timeout = setTimeout(() => current.abort(), 8000);
      form.querySelectorAll('button').forEach(b => b.disabled = true);
      status.textContent = '正在查询历史事件…';
      events.replaceChildren();
      try {
        const suffix = today ? '/today' : '?month=' + form.elements.month.value + '&day=' + form.elements.day.value;
        const response = await fetch('https://uapis.cn/api/v1/history/programmer' + suffix, {signal:current.signal});
        if (!response.ok) throw new Error('History unavailable');
        const result = await response.json();
        const data = result.data || result;
        status.textContent = data.events?.length ? '程序员历史 · ' + (data.date || '') : '这一天暂时没有收录的事件。';
        (data.events || []).slice(0,5).forEach(item => {
          const li = document.createElement('li');
          const title = document.createElement('strong');
          title.textContent = (item.year ? item.year + ' · ' : '') + (item.title || '历史事件');
          const p = document.createElement('p');
          p.textContent = item.description || '';
          li.append(title,p); events.append(li);
        });
      } catch (_) {
        if (!signal.aborted && request === current) status.textContent = '历史事件暂时无法加载，请点击“今天”或“查询”重试。';
      } finally {
        clearTimeout(timeout);
        if (request === current) form.querySelectorAll('button').forEach(b => b.disabled = false);
      }
    }
    const historyDetails = root.querySelector('#history-directory');
    let historyLoaded = false;
    on(historyDetails,'toggle',() => { if (historyDetails.open && !historyLoaded) { historyLoaded = true; history(true); } });
    on(form,'submit', e => { e.preventDefault(); if (form.reportValidity()) history(false); });
    on(root.querySelector('#history-today'),'click',() => history(true));
    const newsDetails = root.querySelector('#news-directory');
    const news = root.querySelector('#daily-news');
    const newsStatus = root.querySelector('#news-status');
    const retry = root.querySelector('#news-retry');
    const feeds = [
      'https://cdn.jsdelivr.net/gh/vikiboss/60s-static-host@main/static/60s/',
      'https://cdn.jsdmirror.com/gh/vikiboss/60s-static-host@main/static/60s/'
    ];
    const edition = offset => new Date(Date.now() + (8 - 24 * offset) * 3600000).toISOString().slice(0, 10);
    let activeNews, loadedDate;
    async function loadNews() {
      const today = edition(0);
      if (!newsDetails.open || activeNews || loadedDate === today || signal.aborted) return;
      retry.hidden = true;
      newsStatus.textContent = '正在加载每日新闻…';
      news.replaceChildren();
      for (const date of [today, edition(1)]) {
        for (const base of feeds) {
          activeNews = new AbortController();
          const timeout = setTimeout(() => activeNews.abort(), 3500);
          try {
            const response = await fetch(base + date + '.json', {
              signal: activeNews.signal, credentials: 'omit', referrerPolicy: 'no-referrer'
            });
            if (!response.ok) continue;
            const data = await response.json();
            if (signal.aborted || activeNews.signal.aborted) return;
            if (data.date !== date || !Array.isArray(data.news)) continue;
            const items = data.news.filter(item => typeof item === 'string' && item.trim()).slice(0, 15);
            if (!items.length) continue;
            for (const item of items) {
              const li = document.createElement('li');
              li.textContent = item.trim();
              news.append(li);
            }
            loadedDate = date;
            newsStatus.textContent = date;
            if (date !== today) {
              const label = document.createElement('span');
              label.textContent = '今日版暂不可用，显示上一期。';
              newsStatus.append(' · ', label);
              retry.hidden = false;
            }
            return;
          } catch (_) {
            if (signal.aborted) return;
          } finally {
            clearTimeout(timeout);
            activeNews = null;
          }
        }
      }
      newsStatus.textContent = '每日新闻暂时无法加载。';
      retry.hidden = false;
    }
    on(newsDetails, 'toggle', loadNews);
    on(retry, 'click', loadNews);
    if (newsDetails.open) loadNews();
    dispose = () => { controller.abort(); clearTimeout(typingTimer); request?.abort(); activeNews?.abort(); };
  }
  document.addEventListener('pjax:send', () => dispose());
  document.addEventListener('pjax:complete', init);
  window.addEventListener('pagehide', () => dispose());
  window.addEventListener('pageshow', e => { if (e.persisted) init(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true}); else init();
})();
