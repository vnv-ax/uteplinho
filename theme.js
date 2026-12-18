// Оформление «Утеплиньо»: переключатель тем, «воздушная» тема и иконки.
//  - кнопка переключения справа в шапке, выбор хранится в localStorage;
//  - линейные SVG-иконки для активностей и предметов одежды;
//  - вместо терминальной/пиксельной сцены — векторный пейзаж (landscape.js).
(function (w) {
  'use strict';

  var doc = w.document;
  var root = doc.documentElement;
  var KEY = 'uteplinho.theme';
  var current = 'terminal';
  var air = null;
  var view = null;
  var orig = null;
  var lastDesc = null;
  var lastCast = null;
  var lastStatic = false;

  function stored() {
    try { return w.localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function store(v) {
    try { w.localStorage.setItem(KEY, v); } catch (e) {}
  }
  function isAir() { return current === 'air'; }

  function applyMeta() {
    var tc = doc.querySelector('meta[name="theme-color"]');
    if (tc) tc.setAttribute('content', isAir() ? '#eef5f5' : '#050806');
    var cs = doc.querySelector('meta[name="color-scheme"]');
    if (cs) cs.setAttribute('content', isAir() ? 'light' : 'dark');
  }

  function applyToggleUI() {
    var btn = doc.getElementById('themeToggle');
    if (!btn) return;
    btn.setAttribute('aria-pressed', isAir() ? 'true' : 'false');
    var label = isAir() ? 'Включить терминальный вид' : 'Включить воздушный вид';
    btn.setAttribute('aria-label', label);
    btn.setAttribute('title', label);
  }


  // ── Линейные иконки для «воздушной» темы ──────────────────────────────────
  var SVG_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">';
  var ICON_PATHS = {
    tee: '<path d="M8 5 4.5 7.5 6 11l2.5-1.5V19h7V9.5L18 11l1.5-3.5L16 5c-1 2-7 2-8 0Z"/>',
    sleeve: '<path d="M8 5 4.3 7 2.8 12.8l3 1.1 1.7-4.3V19h9V9.6l1.7 4.3 3-1.1L19.7 7 16 5c-1 2-7 2-8 0Z"/><path d="M7.5 17h9"/>',
    sweater: '<path d="M8 5 4 7l-1.5 6 3 1 1.8-4.2V19h9.4v-9.2L18.5 14l3-1L20 7l-4-2c-1 2-7 2-8 0Z"/><path d="M8.6 5.2c.6 2 2 3 3.4 3s2.8-1 3.4-3"/><path d="M7.4 16.6h9.2M7.4 18.8h9.2"/>',
    fleece: '<path d="M8 5 4.2 7 2.8 12.8l2.9 1L7.4 9.8V19h9.2V9.8l1.7 4 2.9-1L19.8 7 16 5c-1 2-7 2-8 0Z"/><path d="M12 8v6"/><path d="M10.6 8h2.8"/><circle cx="12" cy="10.6" r=".7" fill="currentColor" stroke="none"/>',
    jacket: '<path d="M8.4 5 5 6.6 3.4 10l2.4 1.8L7.4 9.6V19h9.2V9.6l1.6 2.2L20.6 10 19 6.6 15.6 5 12 8.4 8.4 5Z"/><path d="M12 8.4V19M7.4 14.8h9.2"/>',
    rain: '<path d="M9.2 5.2C9.2 3.9 14.8 3.9 14.8 5.2"/><path d="M8 6 5.2 8.2 4 12l2.4 1 1.2-2.6V19h8.8v-8.6l1.2 2.6 2.4-1-1.2-3.8L16 6l-1 2H9L8 6Z"/><path d="M12 8v11M9 21h6M18.8 8.4v1.2M20.6 10.6v1.2"/>',
    parka: '<path d="M8.4 5.2C8.4 3.4 15.6 3.4 15.6 5.2"/><path d="M8.6 5.4 5.2 6.8 3.6 10l2.3 1.8 1.4-2.1V20h9.4v-10.3l1.4 2.1L20.4 10 18.8 6.8 15.4 5.4 12 8.2 8.6 5.4Z"/><path d="M12 8.2V20M7.3 12h9.4M7.3 15.2h9.4"/>',
    pants: '<path d="M7 4h10l-.6 16h-3.6L12 10.4 11.2 20H7.6L7 4Z"/><path d="M7 7.2h10M12 7.2v3.2"/>',
    pants2: '<path d="M6.5 4h11l-.6 16h-4.1L12 10.8 11.2 20H7.1L6.5 4Z"/><path d="M6.8 8h10.4M6.9 12h4.2M13 12h4.1M7 16h4.1M13 16h4"/>',
    shorts: '<path d="M7 5h10l-.5 9.5h-3.9L12 9.2l-.6 5.3H7.5L7 5Z"/><path d="M7 8h10M12 8v2.4"/>',
    shoe: '<path d="M3 15.2c2.2.1 4.2-.8 5.6-3.6l2.6 1.2c1.1.6 2.3 1 3.6 1.1l5.2.8c.6.1 1 .6 1 1.2V18H3v-2.8Z"/><path d="M3 18h18"/><path d="M9 11.8l2.2-2M10.8 12.8l2.2-2"/>',
    boot: '<path d="M7.2 4h5.2v9c1 1 4.2 1.4 7.8 2.4.8.2 1.3.8 1.3 1.6V19H3.5v-3c2.6-.5 3.7-1.5 3.7-3.2V4Z"/><path d="M3.5 18.2h18M7.2 7h5.2"/>',
    boot2: '<path d="M6.6 6h6.2v7.4c1 1 4.5 1.5 8 2.5.8.2 1.2.8 1.2 1.6V19H3.4v-2.8c2.7-.5 3.2-1.6 3.2-3.4V6Z"/><path d="M3.4 18.2h18.6M6.6 6c1.2-1.6 5-1.6 6.2 0M9.4 9.2v2.4M11.6 9.2v2.4"/>',
    sandal: '<path d="M4 18.2c4.5 1.6 12 1.4 16-1.2"/><path d="M6 16.4c1.4-3.4 4-5.8 7.2-7.2l3.2 3.2c-1.8 2.2-4.2 3.8-7.2 4.6"/><path d="M13.2 9.2l4 4M10.4 14.4l3.4-3.2"/>',
    sock: '<path d="M8 3.6h5.2v8.2c0 1.8.8 2.8 2.8 3.8 2.8 1.3 3 4.2.6 5.2-2.4 1-4.6-.4-6.4-2.2L6.6 15c-.7-.7-.8-1.6-.2-2.4l1.6-2V3.6Z"/><path d="M8 6.6h5.2M8.4 9h4.4"/>',
    glove: '<path d="M7.6 12.2V6.4c0-1 1.8-1 1.8 0V11V4.8c0-1 1.8-1 1.8 0V11V5.4c0-1 1.8-1 1.8 0v5.8V7c0-1 1.8-1 1.8 0v6.2c0 4-2 6.8-5 6.8-2 0-3.4-1.2-4.4-2.8l-2.4-4c-.6-1 .8-2 1.6-1.1l1.8 1.8"/>',
    mitten: '<path d="M8 11.2c0-4 1-6.2 2.4-7.4 1-.8 2.1-.2 2.1 1.2v1.4l.4-2.2c.3-1.2 1.8-1.3 2 0l.3 2.2.2-.7c.4-1.2 1.9-1 2 .2l.1 2.6c.8-.4 1.8.2 1.8 1.2v4c0 4-2.5 7-5.8 7-2.6 0-4.3-1.8-5.2-4.6l-1.6-5.2c-.4-1.3 1-2 1.8-.8l.5.8Z"/>',
    scarf: '<path d="M5 6.2c2.8 2.8 11.2 2.8 14 0l1 3.2c-3.6 2.6-12.4 2.6-16 0l1-3.2Z"/><path d="M7.2 11.4 6 20h4l1-7.6M14.4 12.2 15.4 20h4l-1.6-8.6"/><path d="M8 16.4h2.4M15.6 16.4h1.8"/>',
    beanie: '<path d="M5 15c0-6 3-10 7-10s7 4 7 10H5Z"/><path d="M4 15h16v3.4H4z"/><path d="M12 5V3.2"/><circle cx="12" cy="2.6" r="1.2"/><path d="M8.6 15v3.4M12 15v3.4M15.4 15v3.4"/>',
    earflap: '<path d="M5 13c0-5 3-8 7-8s7 3 7 8v4H5v-4Z"/><path d="M5 13 3.6 18c1 1.2 2.8.8 3.8-.2M19 13l1.4 5c-1 1.2-2.8.8-3.8-.2"/><path d="M5 12h14v2.4H5z"/><path d="M9 5.4V11M15 5.4V11"/>',
    cap: '<path d="M5 13c0-4.6 2.8-7 7-7s7 2.4 7 7H5Z"/><path d="M5 13h14c2 0 3 1 2.2 2H4c-.6-.8.1-2 1-2Z"/><path d="M12 6V4"/><path d="M12 6v7"/>',
    hat: '<path d="M7.4 13c0-4.6 1.8-7.2 4.6-7.2s4.6 2.6 4.6 7.2"/><path d="M3 14c3 2.2 15 2.2 18 0-1-.8-3-1-5-1H8c-2 0-4 .2-5 1Z"/><path d="M7.2 12h9.6M12 5.8c0-1.2 1.4-1.8 2-1"/>',
    helmet: '<path d="M4.4 15c0-5.2 3.2-9 7.6-9s7.6 3.8 7.6 9H4.4Z"/><path d="M4.4 15h15.2v2H9.4c-2.8 0-5-.6-5-2Z"/><path d="M9.2 10c1.8-1.4 3.8-1.4 5.6 0M11 15v2.2"/>',
    glasses: '<path d="M3 9.2h2M19 9.2h2"/><path d="M5 9.2c0 4 2 6.2 4.4 6.2 2.4 0 2.6-2.6 2.6-3.8 0 1.2.2 3.8 2.6 3.8C17 15.4 19 13.2 19 9.2H5Z"/><path d="M6.6 11.2c1.2-.7 2.6-.7 3.6 0M13.8 11.2c1-.7 2.4-.7 3.6 0"/>',
    cream: '<path d="M9 5h6l.5 12c.1 2-1.6 3-3.5 3s-3.6-1-3.5-3L9 5Z"/><path d="M10 5V3.4h4V5M8.6 9.4h6.8"/><path d="M12 12.2c-1 1.2-1 2.2 0 2.8 1-.6 1-1.6 0-2.8Z"/>',
    sun: '<circle cx="12" cy="12" r="3.8"/><path d="M12 3v2.4M12 18.6V21M3 12h2.4M18.6 12H21M5.6 5.6l1.7 1.7M16.7 16.7l1.7 1.7M18.4 5.6l-1.7 1.7M7.3 16.7l-1.7 1.7"/>',
    bottle: '<path d="M10 3.4h4v1.8l1 1.6V20H9V6.8l1-1.6V3.4Z"/><path d="M9 10h6M9 13.2h6M12 3.4V2"/>',
    thermos: '<path d="M9 6.4h6V20H9z"/><path d="M9.8 3.4h4.4v3H9.8z"/><path d="M15 10.2h2c1 0 1.8.8 1.8 1.8v3.4c0 1-.8 1.8-1.8 1.8h-2"/><path d="M11 10.4v5.2"/>',
    umbrella: '<path d="M3 12c1-4.8 4.8-8 9-8s8 3.2 9 8H3Z"/><path d="M12 4v14.8c0 2-2 2.8-3.6 1.8"/><path d="M12 12v-1.2M7.2 12c.2-2 .9-3.6 2-4.8M16.8 12c-.2-2-.9-3.6-2-4.8"/>',
    vestr: '<path d="M8.4 5 4.6 7.4 3.6 10l2.2 1 1.2-1.8V19h10V9.2L18.2 11l2.2-1-.9-2.6L15.6 5 12 8.6 8.4 5Z"/><path d="M12 8.6V19M7 12.4h10M7 15.4h10"/>',
    warm: '<rect x="3.6" y="10" width="6.4" height="10" rx="2.2"/><rect x="14" y="10" width="6.4" height="10" rx="2.2"/><path d="M6.8 7.4c-1.2-1.4.8-2.2 0-3.8M6.8 8.8c.9 1 .2 2-.2 2.6M17.2 7.4c-1.2-1.4.8-2.2 0-3.8M17.2 8.8c.9 1 .2 2-.2 2.6"/>',
    blanket: '<path d="M5 5.4h14v13.2H5z"/><path d="M5 9.2h14M5 14.8h14M9.2 5.4v13.2M14.8 14.8v3.8"/><path d="M8 20.4v-1.8M12 20.4v-1.8M16 20.4v-1.8"/>',
    // активности
    stroll: '<path d="M8 5.2c1.5-.9 2.8.2 2.6 2-.2 1.9-1 4-2.6 4.4-1.3.3-1.9-.8-1.8-2.3.1-1.6.5-3.2 1.8-4.1ZM7.6 14c1.3-.2 2.4.6 2.6 1.9.2 1.3-.6 2.3-2.1 2.3-1.5 0-2.4-1-2.4-2.3 0-1.1.6-1.8 1.9-1.9Z"/><path d="M15.8 7.4c1.5-.9 2.8.2 2.6 2-.2 1.9-1 4-2.6 4.4-1.3.3-1.9-.8-1.8-2.3.1-1.6.5-3.2 1.8-4.1ZM15.4 16.2c1.3-.2 2.4.6 2.6 1.9.2 1.3-.6 2.3-2.1 2.3-1.5 0-2.4-1-2.4-2.3 0-1.1.6-1.8 1.9-1.9Z"/>',
    walk: '<circle cx="13" cy="4.4" r="1.9"/><path d="M12.4 8 11 13l3 2.2.8 4.2M11 13l-3.6 4M11.4 8.4l3 2.2 2.2 1.8M11.2 9 8 10.6"/>',
    run: '<circle cx="15.2" cy="4.2" r="1.9"/><path d="M13.6 7.6 10.6 12.4M10.6 12.4l4.2 1.6-.8 4.4M10.6 12.4 7 15.6l-2.6 2M13.2 8.4 9.8 9.4 6.8 7.8M13.8 8.4l2.6 2 3 .6"/>',
    bike: '<circle cx="6" cy="16.4" r="3.8"/><circle cx="18" cy="16.4" r="3.8"/><path d="M6 16.4 9.4 9.4h5.2l3.4 7M9.4 9.4l4 7H6M14.6 9.4l-1.2 7M9.4 9.4 8.6 7.8h2.6M16.6 8.8h3"/>',
    ski: '<circle cx="14" cy="4.4" r="1.9"/><path d="M12.4 8 9 12.6l3.6 1.6M12.4 8l3.4 1.2 1.8 3M9.4 13l-2.6 5.2M12.6 14.2l1 4M4 19.4l11-1.4M6.6 21.2l12-1.8M7.6 9.2 5 18M18.2 9.4l-5.4 8.6"/>',
    sit: '<path d="M4 10h16M5 10v3.4M19 10v3.4M3.6 13.4h16.8v2H3.6zM5 15.4V20M19 15.4V20M7 7.4h10v2.6H7z"/>',
    play: '<circle cx="12" cy="13" r="5"/><path d="M12 8c1.8 1.2 2.8 3 3 5M12 8c-1.8 1.2-2.8 3-3 5M7.6 15.2c2.6-1 6.2-1 8.8 0M4.6 5.6l1.2 1.2M12 3.4v1.8M19.4 5.6l-1.2 1.2"/>',
    // навигация
    terminal: '<path d="M4 6.5 9.5 12 4 17.5M12 17.5h7"/>',
    nature: '<circle cx="9" cy="9" r="2.4"/><path d="M3.6 18.4 9.4 12l3.4 3.6 2.4-2.4 5.2 5.2"/>',
    camera: '<path d="M4 8.4h3.2l1.2-2h7.2l1.2 2H20v10.2H4z"/><circle cx="12" cy="13.2" r="3.2"/>'
  };

  function svgIcon(key) {
    return SVG_OPEN + (ICON_PATHS[key] || ICON_PATHS.tee) + '</svg>';
  }


  // ── Сопоставление названий предметов с иконками ───────────────────────────
  var AIR_NAME_ICON = {
    'шапка': 'beanie',
    'кепка': 'cap',
    'теплая шапка с ушами': 'earflap',
    'панама / шляпа от солнца': 'hat',
    'перчатки': 'glove',
    'теплые варежки': 'mitten',
    'демисезонная куртка': 'jacket',
    'ветровка': 'jacket',
    'дождевик / мембранная куртка': 'rain',
    'зимняя куртка / пуховик': 'parka',
    'флисовая кофта': 'fleece',
    'свитер / толстовка': 'sweater',
    'легкий кардиган / худи': 'sweater',
    'лонгслив': 'sleeve',
    'термобелье (верх)': 'sleeve',
    'футболка': 'tee',
    'хлопковое боди': 'tee',
    'джинсы / брюки': 'pants',
    'термобелье (низ)': 'pants',
    'теплые брюки': 'pants',
    'легкие брюки': 'pants',
    'утепленные штаны': 'pants2',
    'ветрозащитные штаны сверху': 'pants2',
    'шорты': 'shorts',
    'демисезонные ботинки': 'boot',
    'резиновые сапоги': 'boot',
    'зимние ботинки': 'boot2',
    'кроссовки': 'shoe',
    'легкая открытая обувь': 'sandal',
    'шерстяные / термоноски': 'sock',
    'снуд / бафф (можно на лицо)': 'scarf',
    'шарф': 'scarf',
    'вода (пить чаще)': 'bottle',
    'защитный крем / гигиеничка': 'cream',
    'солнцезащитные очки': 'glasses',
    'солнцезащитный крем': 'sun',
    'шлем': 'helmet',
    'плед / конверт в коляску': 'blanket',
    'термос с горячим чаем': 'thermos',
    'дождевик на коляску': 'umbrella',
    'зонт': 'umbrella',
    'светоотражатели / жилет': 'vestr',
    'химические грелки для рук': 'warm'
  };

  function normName(s) {
    s = String(s == null ? '' : s).toLowerCase();
    s = s.replace(/\u0451/g, 'е');
    s = s.replace(/\s+/g, ' ');
    return s.replace(/^\s+|\s+$/g, '');
  }

  function decorateActs() {
    var wrap = doc.getElementById('activity');
    if (!wrap) return;
    var btns = wrap.querySelectorAll('.act');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      if (b.getAttribute('data-air') === '1') continue;
      var key = b.getAttribute('data-a') || 'walk';
      if (!ICON_PATHS[key]) key = 'walk';
      var ico = doc.createElement('span');
      ico.className = 'ico-air act-ico';
      ico.setAttribute('aria-hidden', 'true');
      ico.innerHTML = svgIcon(key);
      var bEl = b.querySelector('b');
      if (bEl && bEl.nextSibling) b.insertBefore(ico, bEl.nextSibling);
      else b.appendChild(ico);
      b.setAttribute('data-air', '1');
    }
  }

  function decorateOutfit() {
    var box = doc.getElementById('outfit');
    if (!box) return;
    var items = box.querySelectorAll('.item');
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (item.getAttribute('data-air') === '1') continue;
      var nmEl = item.querySelector('.nm');
      var name = normName(nmEl ? (nmEl.textContent != null ? nmEl.textContent : nmEl.innerText) : '');
      var key = AIR_NAME_ICON[name] || 'tee';
      var pre = item.querySelector('pre.ico');
      var ico = doc.createElement('span');
      ico.className = 'ico-air item-ico';
      ico.setAttribute('aria-hidden', 'true');
      ico.innerHTML = svgIcon(key);
      if (pre && pre.parentNode === item) item.insertBefore(ico, pre);
      else if (nmEl && nmEl.parentNode === item) item.insertBefore(ico, nmEl);
      else item.insertBefore(ico, item.firstChild);
      item.setAttribute('data-air', '1');
    }
  }

  function decorateSnap() {
    var btn = doc.getElementById('snap');
    if (!btn || btn.getAttribute('data-air') === '1') return;
    var glyph = btn.querySelector('.snap-ico');
    var ico = doc.createElement('span');
    ico.className = 'ico-air snap-air';
    ico.setAttribute('aria-hidden', 'true');
    ico.innerHTML = svgIcon('camera');
    if (glyph && glyph.parentNode === btn) btn.insertBefore(ico, glyph);
    else btn.insertBefore(ico, btn.firstChild);
    btn.setAttribute('data-air', '1');
  }

  // в «воздушной» теме убираем «терминальные» маркеры из строк загрузки
  function decorateOverlay() {
    var ov = doc.getElementById('overlay');
    if (!ov) return;
    var lines = ov.querySelectorAll('.term > div');
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (isAir()) {
        if (line.getAttribute('data-air') === '1') continue;
        line.__airRaw = line.innerHTML;
        var html = line.innerHTML;
        html = html.replace(/^\s*(?:&gt;|>)\s*/, '');
        html = html.replace(/\s*✓\s*$/, '');
        line.innerHTML = html;
        line.setAttribute('data-air', '1');
      } else if (line.getAttribute('data-air') === '1') {
        if (typeof line.__airRaw === 'string') line.innerHTML = line.__airRaw;
        line.removeAttribute('data-air');
      }
    }
  }

  function observeLists() {
    if (!w.MutationObserver) return;
    try {
      var outfit = doc.getElementById('outfit');
      if (outfit) {
        new MutationObserver(function () { decorateOutfit(); })
          .observe(outfit, { childList: true, subtree: true });
      }
      var acts = doc.getElementById('activity');
      if (acts) {
        new MutationObserver(function () { decorateActs(); })
          .observe(acts, { childList: true, subtree: true });
      }
      var overlay = doc.getElementById('overlay');
      if (overlay) {
        new MutationObserver(function () { decorateOverlay(); })
          .observe(overlay, { childList: true, subtree: true });
      }
    } catch (e) {}
  }

  // ── Обёртка сцены: в «воздушной» теме рисует SatelliteView ──────────────────────
  function callOrig(name, args) {
    var fn = orig && orig[name];
    if (typeof fn !== 'function') return undefined;
    return fn.apply(view, args || []);
  }

  function ensureAir() {
    if (air) return air;
    var SV = w.__SatelliteView;
    if (!SV) return null;
    var holder = doc.getElementById('holder');
    if (!holder) return null;
    var cv = doc.getElementById('cAir');
    if (!cv) {
      cv = doc.createElement('canvas');
      cv.id = 'cAir';
      cv.setAttribute('aria-hidden', 'true');
      holder.appendChild(cv);
    }
    try { air = new SV(cv, holder); } catch (e) { air = null; }
    return air;
  }

  function syncAir() {
    if (!air) return;
    if (lastDesc == null && view && view.desc) lastDesc = view.desc;
    if (lastCast == null && view && view.cast) lastCast = view.cast;
    try { air.setDescriptor(lastDesc || {}); } catch (e) {}
    if (lastCast != null) { try { air.setCast(lastCast); } catch (e) {} }
    try { air.setStatic(!!lastStatic); } catch (e) {}
    try { air.resize(); } catch (e) {}
  }

  function enterAir() {
    if (orig) { try { callOrig('stop', []); } catch (e) {} }
    var a = ensureAir();
    if (!a) return false;
    syncAir();
    if (!isAir()) return false;
    try { a.start(); } catch (e) { return false; }
    return true;
  }

  function leaveAir() {
    if (air) { try { air.stop(); } catch (e) {} }
    if (!view || !orig) return;
    if (lastDesc != null) { try { callOrig('setDescriptor', [lastDesc]); } catch (e) {} }
    if (lastCast != null) { try { callOrig('setCast', [lastCast]); } catch (e) {} }
    try { callOrig('setStatic', [!!lastStatic]); } catch (e) {}
    try { callOrig('resize', []); } catch (e) {}
    try { callOrig('start', []); } catch (e) {}
  }

  function wrapView() {
    view = w.__app && w.__app.view;
    if (!view) return false;
    var names = ['setDescriptor', 'setCast', 'setStatic', 'resize', 'start', 'stop', 'frame', 'advance', 'snapshot'];
    orig = {};
    for (var i = 0; i < names.length; i++) orig[names[i]] = view[names[i]];

    view.setDescriptor = function (d) {
      lastDesc = d;
      if (air && isAir()) {
        var place = w.__app && w.__app.st && w.__app.st.data && w.__app.st.data.place;
        if (place && d && !d.place) {
          d = Object.assign({}, d, { place: place });
        }
        return air.setDescriptor(d);
      }
      return callOrig('setDescriptor', arguments);
    };
    view.setCast = function (c) {
      lastCast = c;
      if (air && isAir()) return air.setCast(c);
      return callOrig('setCast', arguments);
    };
    view.setStatic = function (v) {
      lastStatic = !!v;
      if (air && isAir()) return air.setStatic(v);
      return callOrig('setStatic', arguments);
    };
    view.resize = function () {
      if (air && isAir()) return air.resize();
      return callOrig('resize', arguments);
    };
    view.start = function () {
      if (isAir()) {
        var a = air || ensureAir();
        if (a) { if (!air) syncAir(); return a.start(); }
      }
      return callOrig('start', arguments);
    };
    view.stop = function () {
      if (air) { try { air.stop(); } catch (e) {} }
      return callOrig('stop', arguments);
    };
    view.frame = function (dt) {
      if (air && isAir()) return air.frame(dt);
      return callOrig('frame', arguments);
    };
    view.advance = function (t, step) {
      if (air && isAir()) return air.advance(t, step);
      return callOrig('advance', arguments);
    };
    view.snapshot = function () {
      if (air && isAir()) return air.snapshot();
      return callOrig('snapshot', arguments);
    };
    return true;
  }

  // ── Переключение темы ──────────────────────────────────────────────────────
  function setTheme(next, persist) {
    next = next === 'air' ? 'air' : 'terminal';
    var changed = next !== current;
    current = next;
    if (isAir()) root.setAttribute('data-theme', 'air');
    else root.removeAttribute('data-theme');
    applyMeta();
    applyToggleUI();
    decorateOverlay();
    if (persist) store(current);
    if (!view) return;
    if (isAir()) {
      if (changed || !air || !air.running) enterAir();
    } else if (changed) {
      leaveAir();
    }
  }

  function init() {
    var s = stored();
    current = (root.getAttribute('data-theme') === 'air' || s === 'air') ? 'air' : 'terminal';
    if (isAir()) root.setAttribute('data-theme', 'air');
    else root.removeAttribute('data-theme');
    applyMeta();
    applyToggleUI();
    decorateActs();
    decorateOutfit();
    decorateSnap();
    decorateOverlay();
    observeLists();
    wrapView();

    var btn = doc.getElementById('themeToggle');
    if (btn) {
      btn.addEventListener('click', function () {
        setTheme(isAir() ? 'terminal' : 'air', true);
      });
    }
    w.addEventListener('storage', function (e) {
      if (e && e.key === KEY) setTheme(e.newValue === 'air' ? 'air' : 'terminal', false);
    });

    if (isAir()) {
      if (!enterAir()) {
        // если сцена недоступна — возвращаемся к обычному виду
        current = 'terminal';
        root.removeAttribute('data-theme');
        applyMeta();
        applyToggleUI();
        if (view) { try { callOrig('start', []); } catch (e) {} }
      }
    }
  }

  w.__UteplinhoTheme = {
    get: function () { return current; },
    set: function (name) { setTheme(name, true); },
    air: function () { return air; }
  };

  if (doc.readyState === 'loading' && !doc.getElementById('holder')) doc.addEventListener('DOMContentLoaded', init);
  else init();
})(window);

