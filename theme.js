// Оформление «ПО_ПОГОДЕ»: переключатель тем, «воздушная» тема и иконки.
//  - кнопка переключения справа в шапке, выбор хранится в localStorage;
//  - значки активностей (SVG) и картинки предметов одежды (icons/);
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
    if (tc) tc.setAttribute('content', isAir() ? '#d7e7f7' : '#050806');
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
  // Значки активностей и камеры: Tabler Icons (MIT, outline).
  var ICON_PATHS = {
    terminal: "<path d=\"M5 7l5 5l-5 5\"/> <path d=\"M12 19h7\"/>",
    nature: "<path d=\"M3 20h18l-6.921 -14.612a2.3 2.3 0 0 0 -4.158 0l-6.921 14.612z\"/> <path d=\"M7.5 11l2 2.5l2.5 -2.5l2 3l2.5 -2\"/>",
    camera: "<path d=\"M5 7h1a2 2 0 0 0 2 -2a1 1 0 0 1 1 -1h6a1 1 0 0 1 1 1a2 2 0 0 0 2 2h1a2 2 0 0 1 2 2v9a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-9a2 2 0 0 1 2 -2\"/> <path d=\"M9 13a3 3 0 1 0 6 0a3 3 0 0 0 -6 0\"/>",
    tee: "<path d=\"M15 4l6 2v5h-3v8a1 1 0 0 1 -1 1h-10a1 1 0 0 1 -1 -1v-8h-3v-5l6 -2a3 3 0 0 0 6 0\"/>",
    stroll: "<path d=\"M11 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\"/> <path d=\"M7 21l3 -4\"/> <path d=\"M16 21l-2 -4l-3 -3l1 -6\"/> <path d=\"M6 12l2 -3l4 -1l3 3l3 1\"/>",
    walk: "<path d=\"M11.007 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\"/> <path d=\"M4 17l5 1l.75 -1.5\"/> <path d=\"M15 21v-4l-4 -3l1 -6\"/> <path d=\"M7 12v-3l5 -1l3 3l3 1\"/>",
    run: "<path d=\"M14.007 5a2 2 0 1 0 4 0a2 2 0 0 0 -4 0\"/> <path d=\"M7 17l5 1l.75 -1.5\"/> <path d=\"M18 21v-4l-4 -3l1 -6\"/> <path d=\"M10 12v-3l5 -1l3 3l3 1\"/> <path d=\"M10 5h-4\"/> <path d=\"M6 10h-4\"/>",
    bike: "<path d=\"M2 18a3 3 0 1 0 6 0a3 3 0 0 0 -6 0\"/> <path d=\"M16 18a3 3 0 1 0 6 0a3 3 0 0 0 -6 0\"/> <path d=\"M12 19v-4l-3 -3l5 -4l2 3h3\"/> <path d=\"M13.007 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\"/>",
    ski: "<path d=\"M17 17.5l-5 -4.5v-6l5 4\"/> <path d=\"M7 17.5l5 -4.5\"/> <path d=\"M15.103 21.58l6.762 -14.502a2 2 0 0 0 -.968 -2.657\"/> <path d=\"M8.897 21.58l-6.762 -14.503a2 2 0 0 1 .968 -2.657\"/> <path d=\"M7 11l5 -4\"/> <path d=\"M10.007 4a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\"/>",
    sit: "<path d=\"M4 5h16M4 8h16M4 11h16\"/> <path d=\"M3 14h18v2H3z\"/> <path d=\"M6 16v4M18 16v4\"/>",
    play: "<path d=\"M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0\"/> <path d=\"M12 7l4.76 3.45l-1.76 5.55h-6l-1.76 -5.55l4.76 -3.45\"/> <path d=\"M12 7v-4m3 13l2.5 3m-.74 -8.55l3.74 -1.45m-11.44 7.05l-2.56 2.95m.74 -8.55l-3.74 -1.45\"/>"
  };

  function svgIcon(key) {
    return SVG_OPEN + (ICON_PATHS[key] || ICON_PATHS.tee) + '</svg>';
  }


  // ── Картинки одежды: название предмета → файл в icons/ ────────────────────
  var ICON_DIR = 'icons/';
  var ICON_VER = '?v=1';
  var ADULT_PIC = {
    'футболка': 'tee',
    'хлопковое боди': 'body',
    'лонгслив': 'longsleeve',
    'термобелье (верх)': 'thermal',
    'свитер / толстовка': 'sweater',
    'легкий кардиган / худи': 'cardigan',
    'флисовая кофта': 'fleece',
    'ветровка': 'windbreaker',
    'дождевик / мембранная куртка': 'raincoat',
    'демисезонная куртка': 'jacket',
    'зимняя куртка / пуховик': 'parka',
    'шорты': 'shorts',
    'легкие брюки': 'trousers_light',
    'джинсы / брюки': 'jeans',
    'теплые брюки': 'trousers',
    'термобелье (низ)': 'thermal_legs',
    'утепленные штаны': 'insulated',
    'ветрозащитные штаны сверху': 'overpants',
    'легкая открытая обувь': 'sandals',
    'кроссовки': 'sneakers',
    'демисезонные ботинки': 'boots',
    'резиновые сапоги': 'rainboots',
    'зимние ботинки': 'winterboots',
    'шерстяные / термоноски': 'socks_wool',
    'панама / шляпа от солнца': 'panama',
    'кепка': 'cap',
    'шапка': 'beanie',
    'теплая шапка с ушами': 'earflap',
    'шарф': 'scarf',
    'снуд / бафф (можно на лицо)': 'buff',
    'перчатки': 'gloves',
    'теплые варежки': 'mittens',
    'зонт': 'umbrella',
    'солнцезащитные очки': 'sunglasses',
    'солнцезащитный крем': 'sunscreen',
    'светоотражатели / жилет': 'reflective',
    'шлем': 'helmet',
    'химические грелки для рук': 'hand_warmers',
    'термос с горячим чаем': 'thermos',
    'защитный крем / гигиеничка': 'face_cream',
    'вода (пить чаще)': 'water',
    'плед / конверт в коляску': 'blanket',
    'дождевик на коляску': 'rain_cover'
  };
  // детские названия → детские картинки (icons/kid-*.png); чего нет в детском
  // наборе (носки, аксессуары, шорты), берётся из взрослого
  var KID_PIC = {
    'шапочка': 'beanie',
    'шапка с завязками': 'earflap',
    'тонкие перчатки': 'gloves',
    'варежки': 'mittens',
    'шарфик': 'scarf',
    'снуд (прикрыть шею и подбородок)': 'buff',
    'зимняя куртка / комбинезон': 'parka',
    'дождевик': 'raincoat',
    'резиновые сапожки': 'rainboots',
    'теплые ботиночки': 'winterboots',
    'ботиночки': 'boots',
    'кроссовки': 'sneakers',
    'теплая кофта': 'sweater',
    'термокофта': 'thermal',
    'термоколготки / лосины': 'thermal_legs',
    'утепленные штанишки': 'insulated_navy',
    'зимние штаны-комбинезон': 'overpants',
    'кофточка': 'cardigan',
    'куртка': 'jacket',
    'ветровка': 'windbreaker',
    'футболка': 'tee',
    'кофточка с длинным рукавом': 'longsleeve',
    'флисовая кофта': 'fleece',
    'штанишки': 'trousers_khaki',
    'теплые штанишки': 'insulated_blue',
    'панамка': 'panama'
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
    if (!box || !isAir()) return; // в терминале картинки не грузим
    // пояснение «на один слой больше» есть только в детской выдаче
    var kid = !!box.querySelector('.rule');
    var items = box.querySelectorAll('.item');
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (item.getAttribute('data-air') === '1') continue;
      var nmEl = item.querySelector('.nm');
      var name = normName(nmEl ? (nmEl.textContent != null ? nmEl.textContent : nmEl.innerText) : '');
      var file = kid && KID_PIC[name] ? 'kid-' + KID_PIC[name] : ADULT_PIC[name];
      var ico = doc.createElement('span');
      ico.className = 'ico-air item-ico';
      ico.setAttribute('aria-hidden', 'true');
      if (file) {
        var img = doc.createElement('img');
        img.alt = '';
        img.width = 64;
        img.height = 64;
        img.decoding = 'async';
        img.src = ICON_DIR + file + '.png' + ICON_VER;
        ico.appendChild(img);
      } else {
        ico.innerHTML = svgIcon('tee');
      }
      var pre = item.querySelector('pre.ico');
      if (pre && pre.parentNode === item) item.insertBefore(ico, pre);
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
      var head = doc.getElementById('headline');
      if (head) {
        new MutationObserver(function () { stripHeadline(); })
          .observe(head, { childList: true, subtree: true, characterData: true });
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

  // ── Тексты блоков: в светлой теме — свои подписи ────────────────────────
  function applyAltText() {
    var els = doc.querySelectorAll('[data-alt]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.__termText == null) el.__termText = el.textContent;
      var next = isAir() ? el.getAttribute('data-alt') : el.__termText;
      if (el.textContent !== next) el.textContent = next;
    }
  }

  // ── Убираем «ВАМ: » / «РЕБЁНКУ: » из заголовка в светлой теме ───────────
  function stripHeadline() {
    var el = doc.getElementById('headline');
    if (!el || !isAir()) return;
    var walker = doc.createTreeWalker(el, 4, null, false);
    var n;
    while ((n = walker.nextNode())) {
      var v = n.nodeValue;
      var nv = v.replace(/^\s*(ВАМ|РЕБЁНКУ):\s*/, '');
      if (nv !== v) n.nodeValue = nv;
    }
  }

  function observeHeadline() {
    var el = doc.getElementById('headline');
    if (!el || !w.MutationObserver) return;
    try {
      new MutationObserver(function () { stripHeadline(); })
        .observe(el, { childList: true, subtree: true, characterData: true });
    } catch (e) {}
  }

  // ── Клик по карте в «воздушной» теме — открыть это место на Яндекс.Картах ──
  function mapCoords() {
    var st = w.__app && w.__app.st;
    var place = st && st.data && st.data.place;
    var lat = place && place.lat, lon = place && place.lon;
    if ((lat == null || lon == null) && lastDesc) {
      lat = lastDesc.lat; lon = lastDesc.lon;
      if ((lat == null || lon == null) && lastDesc.place) {
        lat = lastDesc.place.lat; lon = lastDesc.place.lon;
      }
    }
    lat = Number(lat); lon = Number(lon);
    if (!isFinite(lat) || !isFinite(lon)) return null;
    if (Math.abs(lat) < 0.00001 && Math.abs(lon) < 0.00001) return null;
    return { lat: lat, lon: lon };
  }

  function yandexMapUrl(c) {
    var ll = c.lon.toFixed(5) + '%2C' + c.lat.toFixed(5);
    return 'https://yandex.ru/maps/?ll=' + ll + '&z=13&pt=' + ll + '%2Cpm2rdm';
  }

  function bindMapClick() {
    var stage = doc.getElementById('stage');
    if (!stage || stage.__mapClick) return;
    stage.__mapClick = true;
    stage.addEventListener('click', function (e) {
      if (!isAir()) return;
      var t = e.target;
      if (t && t.closest && t.closest('button,a,input,.overlay')) return;
      var c = mapCoords();
      if (!c) return;
      var url = yandexMapUrl(c);
      try {
        var opened = w.open(url, '_blank', 'noopener,noreferrer');
        if (opened) opened.opener = null;
      } catch (err) {
        try { w.location.href = url; } catch (e2) {}
      }
    });
  }

  // ── Переключение темы ──────────────────────────────────────────────────
  function setTheme(next, persist) {
    next = next === 'air' ? 'air' : 'terminal';
    var changed = next !== current;
    current = next;
    if (isAir()) root.setAttribute('data-theme', 'air');
    else root.removeAttribute('data-theme');
    applyMeta();
    applyToggleUI();
    applyAltText();
    decorateOutfit();
    decorateOverlay();
    stripHeadline();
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
    applyAltText();
    observeHeadline();
    stripHeadline();
    observeLists();
    wrapView();
    bindMapClick();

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
    air: function () { return air; },
    desc: function () { return lastDesc; }
  };

  if (doc.readyState === 'loading' && !doc.getElementById('holder')) doc.addEventListener('DOMContentLoaded', init);
  else init();
})(window);

