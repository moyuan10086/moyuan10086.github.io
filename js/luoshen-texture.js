/* Classical prose in the two margins. CSS moves a pair of identical runs. */
(() => {
  'use strict';
  if (window.__moyuanLuoshen) { window.__moyuanLuoshen.refresh(); return; }
  const passages = [
    ['洛神賦',
    '黃初三年余朝京師還濟洛川古人有言斯水之神名曰宓妃感宋玉對楚王神女之事遂作斯賦其辭曰',
    '余從京域言歸東藩背伊闕越轘轅經通谷陵景山日既西傾車殆馬煩爾乃稅駕乎蘅皋秣駟乎芝田',
    '於是精移神駭忽焉思散俯則未察仰以殊觀睹一麗人於巖之畔乃援御者而告之曰爾有覿於彼者乎',
    '其形也翩若驚鴻婉若游龍榮曜秋菊華茂春松髣髴兮若輕雲之蔽月飄颻兮若流風之回雪',
    '遠而望之皎若太陽升朝霞迫而察之灼若芙蕖出淥波穠纖得衷修短合度肩若削成腰如約素',
    '延頸秀項皓質呈露芳澤無加鉛華弗御雲髻峨峨修眉聯娟丹脣外朗皓齒內鮮明眸善睞靨輔承權',
    '瑰姿豔逸儀靜體閑柔情綽態媚於語言奇服曠世骨像應圖披羅衣之璀粲兮珥瑤碧之華琚',
    '踐遠遊之文履曳霧綃之輕裾微幽蘭之芳藹兮步踟躕於山隅於是忽焉縱體以遨以嬉',
    '凌波微步羅襪生塵動無常則若危若安進止難期若往若還轉眄流精光潤玉顏含辭未吐氣若幽蘭',
    '屏翳收風川后靜波馮夷鳴鼓女媧清歌騰文魚以警乘鳴玉鸞以偕逝六龍儼其齊首載雲車之容裔'
    ],
    ['蘭亭集序',
      '永和九年歲在癸丑暮春之初會于會稽山陰之蘭亭修禊事也群賢畢至少長咸集',
      '此地有崇山峻嶺茂林修竹又有清流激湍映帶左右引以為流觴曲水列坐其次',
      '雖無絲竹管弦之盛一觴一詠亦足以暢敘幽情是日也天朗氣清惠風和暢',
      '仰觀宇宙之大俯察品類之盛所以遊目騁懷足以極視聽之娛信可樂也'
    ],
    ['滕王閣序',
      '落霞與孤鶩齊飛秋水共長天一色漁舟唱晚響窮彭蠡之濱雁陣驚寒聲斷衡陽之浦',
      '潦水盡而寒潭清煙光凝而暮山紫儼驂騑於上路訪風景於崇阿',
      '層巒聳翠上出重霄飛閣流丹下臨無地鶴汀鳧渚窮島嶼之縈迴桂殿蘭宮即岡巒之體勢',
      '披繡闥俯雕甍山原曠其盈視川澤紆其駭矚閭閻撲地鐘鳴鼎食之家舸艦彌津青雀黃龍之舳'
    ],
    ['前赤壁賦',
      '壬戌之秋七月既望蘇子與客泛舟遊於赤壁之下清風徐來水波不興舉酒屬客誦明月之詩歌窈窕之章',
      '少焉月出於東山之上徘徊於斗牛之間白露橫江水光接天縱一葦之所如凌萬頃之茫然',
      '浩浩乎如馮虛御風而不知其所止飄飄乎如遺世獨立羽化而登仙',
      '惟江上之清風與山間之明月耳得之而為聲目遇之而成色取之無禁用之不竭是造物者之無盡藏也'
    ]
  ];
  const root = document.createElement('div');
  root.id = 'luoshen-texture';
  root.hidden = true;
  root.setAttribute('aria-hidden', 'true');
  root.setAttribute('inert', '');
  // Repeatable irregularity: navigation never reshuffles the whole composition.
  const noise = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  function buildColumn(i, sideIndex) {
      const column = document.createElement('div');
      const seed = i + sideIndex * 37 + 1;
      const depth = noise(seed + 4);
      // Reuse a small set of glyph sizes instead of rasterising hundreds of sizes.
      const size = [11, 13, 15, 17, 19][Math.min(4, Math.floor(depth * 5))];
      column.className = `luoshen-column${i % 4 === 1 ? ' luoshen-column--cursive' : ''}`;
      column.style.cssText = `--x:${1 + i * 7 + (noise(seed) - .5) * 3}%;--size:${size}px;--top:${-80 - noise(seed + 2) * 280}px;--duration:${(76 + (1 - depth) * 100 + noise(seed + 3) * 32).toFixed(2)}s;--delay:-${(noise(seed + 8) * 150).toFixed(2)}s;--ink:${(.21 + depth * .23).toFixed(3)};--z:${(-260 + depth * 290).toFixed(1)}px;--tilt:${((noise(seed + 5) - .5) * 5).toFixed(2)}deg;--yaw:${((noise(seed + 6) - .5) * 14).toFixed(2)}deg;`;
      // Offset the opposite bank; never splice two authors into one column.
      const [title,...lines] = passages[(i + sideIndex * 2) % passages.length];
      const start = (Math.floor(i / passages.length) + (title==='洛神賦' ? 3 : 0)) % lines.length;
      const roll = lines.slice(start).concat(lines.slice(0,start)).join('');
      const text = roll.slice(0,70);
      column.setAttribute('data-work', title);
      const scroll = document.createElement('div');
      scroll.className = 'luoshen-scroll';
      // Identical halves make the downward loop seamless at any viewport height.
      for (let copy = 0; copy < 2; copy++) {
        const run = document.createElement('div');
        run.className = 'luoshen-run';
        for (let j = 0; j < text.length;) {
          const part = seed * 101 + j;
          const length = 3 + Math.floor(noise(part) * 7);
          const fragment = document.createElement('span');
          fragment.className = `luoshen-fragment${noise(part + 1) < .24 ? ' luoshen-fragment--outline' : ''}${noise(part + 2) > .88 ? ' luoshen-fragment--champagne' : ''}`;
          fragment.style.cssText = `--trace:${(.58 + noise(part + 3) * .42).toFixed(3)};--scale:${[.9, 1, 1.1][Math.floor(noise(part + 4) * 3)]};--tracking:${(.04 + noise(part + 5) * .34).toFixed(3)}em;--gap:${(4 + noise(part + 6) ** 3 * 35).toFixed(1)}px;--offset:${Math.round((noise(part + 7) - .5) * 4)}px;--lean:${Math.round((noise(part + 8) - .5) * 2)}deg;`;
          fragment.textContent = text.slice(j, j + length);
          run.appendChild(fragment);
          j += length;
        }
        scroll.appendChild(run);
      }
      column.appendChild(scroll);
      return column;
  }
  const sides = ['left', 'right'].map(side => {
    const field = document.createElement('div');
    field.className = `luoshen-field luoshen-field--${side}`;
    root.appendChild(field);
    return field;
  });
  document.body.appendChild(root);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let timer, layoutFrame = 0, buildFrame = 0;
  const desiredCounts = [0, 0];
  const eligible = () => !document.body.classList.contains('my-landing-only') &&
    !/^\/(?:portfolio|games|music)(?:\/|$)/.test(location.pathname);
  function position(column, index, count) {
    column.hidden = index >= count;
    if (!column.hidden) column.style.setProperty('--x', `${(index + .5) / count * 100 + (noise(index + 1) - .5) * 2}%`);
  }
  function queueBuild() {
    if (buildFrame || root.hidden || document.hidden || typeof requestAnimationFrame !== 'function') return;
    if (!sides.some((field, i) => field.children.length < desiredCounts[i])) return;
    buildFrame = requestAnimationFrame(() => {
      buildFrame = 0;
      if (root.hidden || document.hidden) return;
      // Spread initial text shaping and rasterisation across frames, one lane at a time.
      const sideIndex = sides.findIndex((field, i) => field.children.length < desiredCounts[i]);
      if (sideIndex < 0) return;
      const field = sides[sideIndex], index = field.children.length;
      const column = buildColumn(index, sideIndex);
      position(column, index, desiredCounts[sideIndex]);
      field.appendChild(column);
      queueBuild();
    });
  }
  let lastWidths='';
  function layout() {
    const content = document.querySelector('.home-section .section-heading') || document.querySelector('.home-section') || document.querySelector('.about-page') || document.querySelector('#content-inner');
    const rect = content?.getBoundingClientRect();
    // Skip lane writes on vertical scroll; a cover can still move independently.
    const widths=[innerWidth,rect?.left,rect?.right].join('/');
    if (widths===lastWidths) { queueBuild(); return; }
    lastWidths=widths;
    // Entire reading column stays clear, even when it is wider or off-centre.
    sides[0].style.width = `${Math.max(0, Math.min(460, (rect?.left ?? 0) - 28))}px`;
    sides[1].style.width = `${Math.max(0, Math.min(460, innerWidth - (rect?.right ?? innerWidth) - 28))}px`;
    // Small desktop margins should hold a few distinct strokes, never 14 overlaps.
    for (const [sideIndex, field] of sides.entries()) {
      const width = parseFloat(field.style.width);
      const count = width < 28 ? 0 : Math.min(14, Math.max(1, Math.floor(width / 20)));
      desiredCounts[sideIndex] = count;
      // Only create columns that can actually be seen; the cover loads no fonts.
      if (typeof requestAnimationFrame !== 'function') {
        while (field.children.length < count) field.appendChild(buildColumn(field.children.length, sideIndex));
      }
      [...field.children].forEach((column, index) => {
        position(column, index, count);
      });
    }
    queueBuild();
  }
  function refresh() {
    root.hidden = !eligible() || motion.matches || innerWidth <= 760;
    if (!root.hidden) {
      let top = 82;
      for (const cover of document.querySelectorAll('#page-header, .home-hero-fullscreen')) {
        const rect = cover.getBoundingClientRect();
        if (rect.width > innerWidth * .8 && rect.height > 100) top = Math.max(top, rect.bottom);
      }
      root.style.top = `${top}px`;
      root.hidden = top >= innerHeight - 32;
    }
    root.classList.toggle('is-paused', root.hidden || document.hidden || !!document.querySelector('[data-spiral-toggle][aria-pressed="true"]'));
    if (!root.hidden) layout();
  }
  function scheduleLayout() {
    if (!layoutFrame) layoutFrame = requestAnimationFrame(() => { layoutFrame = 0; refresh(); });
  }
  function pause() { root.classList.add('is-paused'); }
  document.addEventListener('pjax:send', () => { pause(); root.hidden = true; });
  document.addEventListener('pjax:complete', refresh);
  document.addEventListener('visibilitychange', refresh);
  document.addEventListener('click', e => { if (e.target.closest('[data-spiral-toggle]')) setTimeout(refresh, 0); });
  addEventListener('pageshow', refresh);
  addEventListener('scroll', scheduleLayout, {passive: true});
  addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(refresh, 150); });
  motion.addEventListener('change', refresh);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(scheduleLayout).observe(document.body);
  window.__moyuanLuoshen = { refresh, pause };
  refresh();
})();
