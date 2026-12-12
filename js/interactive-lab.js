(() => {
  'use strict';
  if (window.__moyuanLabInstalled) return;
  window.__moyuanLabInstalled = true;
  let dispose = () => {};

  function init() {
    dispose();
    const hero = document.querySelector('.home-hero-fullscreen');
    if (!hero) return;

    const controller = new AbortController();
    const { signal } = controller;
    const on = (node, event, fn) => node.addEventListener(event, fn, { signal });

    const open = document.querySelector('#shell-open');
    const interact = document.querySelector('#star-interact');
    const host = hero.querySelector('.starfield');

    // Vendor Marquee
    const vendors = document.querySelector('.ai-vendors');
    if (vendors) {
      if (!vendors.parentElement.classList.contains('vendor-marquee')) {
        const frame = document.createElement('div');
        frame.className = 'vendor-marquee';
        vendors.before(frame);
        frame.append(vendors);
      }
      vendors.querySelectorAll('[data-vendor-clone]').forEach(e => e.remove());
      [...vendors.children].forEach(el => {
        const clone = el.cloneNode(true);
        clone.dataset.vendorClone = 'true';
        clone.tabIndex = -1;
        clone.setAttribute('aria-hidden', 'true');
        vendors.append(clone);
      });
    }

    // AI Character Marquee & Selection
    const viewport = document.querySelector('.ai-character-grid');
    if (viewport && !viewport.parentElement.classList.contains('ai-marquee')) {
      const frame = document.createElement('div');
      frame.className = 'ai-marquee';
      viewport.before(frame);
      frame.append(viewport);
    }
    viewport?.querySelectorAll('[data-ai-clone]').forEach(e => e.remove());
    const originals = viewport ? [...viewport.children] : [];
    originals.forEach(el => {
      const clone = el.cloneNode(true);
      clone.dataset.aiClone = 'true';
      clone.tabIndex = -1;
      clone.setAttribute('aria-hidden', 'true');
      viewport.append(clone);
    });

    document.querySelectorAll('.ai-character').forEach(button => on(button, 'click', () => {
      document.querySelectorAll('.ai-character').forEach(other => {
        const selected = other === button;
        other.classList.toggle('is-selected', selected);
        other.setAttribute('aria-pressed', String(selected));
      });
      const desc = document.querySelector('#ai-description');
      if (desc) desc.textContent = button.querySelector('strong').textContent + ' · ' + button.dataset.description;
    }));

    // Full-body / Chibi / Meme portrait style toggle
    document.querySelectorAll('.ai-mode-btn').forEach(btn => on(btn, 'click', () => {
      const mode = btn.dataset.aiMode || 'full';
      document.querySelectorAll('.ai-mode-btn').forEach(other => {
        const active = other === btn;
        other.classList.toggle('is-active', active);
        other.setAttribute('aria-pressed', String(active));
      });
      document.querySelectorAll('.ai-character .ai-portrait').forEach(img => {
        const nextSrc = mode === 'chibi'
          ? (img.dataset.chibi || img.dataset.full)
          : mode === 'meme'
            ? (img.dataset.meme || img.dataset.chibi || img.dataset.full)
            : img.dataset.full;
        if (nextSrc && img.getAttribute('src') !== nextSrc) img.setAttribute('src', nextSrc);
        img.classList.toggle('is-chibi', mode !== 'full');
      });
    }));

    let stars = null;
    let generation = 0;
    let mountController;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');

    const exitInteraction = () => {
      hero.classList.remove('star-interacting');
      if (interact) {
        interact.setAttribute('aria-pressed', 'false');
        interact.setAttribute('aria-label', '探索星场');
        interact.textContent = '✦ 探索星场';
      }
      if (host) {
        host.removeAttribute('tabindex');
        host.setAttribute('aria-hidden', 'true');
      }
    };

    const unavailable = () => {
      exitInteraction();
      if (interact) interact.hidden = true;
    };

    on(hero, 'starfield-unavailable', () => start(true));
    const terminal = document.querySelector('#security-terminal');
    if (terminal) on(terminal, 'close', () => stars?.pause(false));

    if (interact && host) {
      on(interact, 'click', async () => {
        // Reduced motion keeps the page still and allows explicit exploration.
        if (!stars && reduced.matches) await start(true, true);
        if (!stars || signal.aborted) return;
        const active = interact.getAttribute('aria-pressed') !== 'true';
        if (!active) {
          exitInteraction();
          return;
        }
        hero.classList.add('star-interacting');
        interact.setAttribute('aria-pressed', 'true');
        interact.textContent = '✕ 退出星场';
        interact.setAttribute('aria-label', '退出星场');
        host.removeAttribute('aria-hidden');
        host.setAttribute('tabindex', '0');
        host.setAttribute('role', 'application');
        host.setAttribute('aria-label', '滚轮、双指或加减键缩放，拖动或方向键旋转，双击或按 0 复位，Escape 退出');
        host.focus({preventScroll:true});
      });
      on(hero, 'keydown', e => {
        if (e.key === 'Escape' && hero.classList.contains('star-interacting')) {
          exitInteraction();
          interact.focus();
        }
      });
    }

    // Launch Kali Desktop
    if (open) {
      on(open, 'click', () => {
        exitInteraction();
        if (window.__kaliDesktop) {
          window.__kaliDesktop.openDesktop();
          if (terminal?.open) stars?.pause(true);
        }
      });
    }

    const start = async (lite=false, manual=false) => {
      if (signal.aborted || reduced.matches !== manual || !host) return;
      const id=++generation;
      mountController?.abort();
      stars?.dispose();
      stars=null;
      host.hidden=false;
      host.replaceChildren();
      mountController=new AbortController();
      if(interact){interact.hidden=false;interact.disabled=true;}
      try {
        const module = lite ? await import('/js/starfield-lite.js?v=20261212-flow') : await import('/js/starfield.js?v=20261212-flow');
        if (signal.aborted || reduced.matches !== manual || id!==generation) return;
        stars=module.mountStarfield(host,hero,mountController.signal,manual);
        host.dataset.mode=lite?'canvas':'webgl';
        if (interact) interact.disabled=false;
        if (terminal?.open) stars.pause(true);
      } catch (_) {
        if(signal.aborted || id!==generation)return;
        if(!lite) return start(true);
        unavailable();
      }
    };
    if (!reduced.matches) start();

    on(reduced, 'change', () => {
      if (reduced.matches) {
        generation++;
        mountController?.abort();
        stars?.dispose();
        stars = null;
        host?.replaceChildren();
        exitInteraction();
        if (interact) interact.disabled=false;
      } else {
        if (interact) interact.hidden = false;
        start();
      }
    });

    dispose = () => {
      controller.abort();
      mountController?.abort();
      stars?.dispose();
      viewport?.querySelectorAll('[data-ai-clone]').forEach(e => e.remove());
      vendors?.querySelectorAll('[data-vendor-clone]').forEach(e => e.remove());
      if (window.__kaliDesktop) window.__kaliDesktop.exitDesktop();
    };
  }

  document.addEventListener('pjax:send', () => dispose());
  document.addEventListener('pjax:complete', init);
  window.addEventListener('pagehide', () => dispose());
  window.addEventListener('pageshow', e => { if (e.persisted) init(); });
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
