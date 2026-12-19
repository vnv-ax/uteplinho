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
    if (tc) tc.setAttribute('content', isAir() ? '#fafafa' : '#050806');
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
  // Иконки: Tabler Icons (MIT), адаптированы под общий контур 24×24; несколько самодельных форм.
  var ICON_PATHS = {
    pants: "<path d=\"M7 3h10l1 18h-4l-1-9-1 9H6L7 3z\"/><path d=\"M7 6h10\"/>",
    pants2: "<path d=\"M7 3h10l1 18h-4l-1-9-1 9H6L7 3z\"/><path d=\"M7 6h10\"/><path d=\"M7.6 14h3.2M13.2 14h3.2\"/>",
    shorts: "<path d=\"M7 3h10l1 11h-5l-1-5-1 5H6L7 3z\"/><path d=\"M7 6h10\"/>",
    boot: "<path d=\"M7 3h6v11l3 2v3H7z\"/><path d=\"M7 7h6\"/><path d=\"M7 19h9\"/>",
    boot2: "<path d=\"M6 3h7v12l4 2v3H5v-3l2-2V3z\"/><path d=\"M6 8h7\"/><path d=\"M5 20h12\"/>",
    glove: "<path d=\"M8 21v-8l-2-3 2-1 2 3V4a1 1 0 0 1 2 0v7V3a1 1 0 0 1 2 0v8V4a1 1 0 0 1 2 0v7l2-3 2 1-2 3v9z\"/><path d=\"M8 15h8\"/>",
    mitten: "<path d=\"M8 21h8a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2V6a3 3 0 0 0-6 0v4H8a3 3 0 0 0-3 3v6a2 2 0 0 0 3 2z\"/><path d=\"M8 15h8\"/>",
    scarf: "<path d=\"M5 5c3 3 11 3 14 0l1 3c-4 3-12 3-16 0z\"/><path d=\"M9 8v11h4V8\"/><path d=\"M13 14h4v4h-4\"/>",
    beanie: "<path d=\"M5 13a7 7 0 0 1 14 0z\"/><path d=\"M4 13h16v5H4z\"/><path d=\"M12 6V4\"/>",
    earflap: "<path d=\"M5 13a7 7 0 0 1 14 0z\"/><path d=\"M4 13h16v4H4z\"/><path d=\"M6 17v4M18 17v4M9 17v3M15 17v3\"/>",
    cap: "<path d=\"M5 13a7 7 0 0 1 14 0z\"/><path d=\"M3 13h18c1 0 1 2-1 2H5c-2 0-2-2-2-2z\"/><path d=\"M12 6v7\"/>",
    hat: "<path d=\"M7 13V9a5 5 0 0 1 10 0v4\"/><path d=\"M3 15c2-2 6-3 9-3s7 1 9 3c-4 2-14 2-18 0z\"/>",
    vestr: "<path d=\"M8 3l-4 3v15h16V6l-4-3-4 4-4-4z\"/><path d=\"M12 7v14\"/>",
    blanket: "<path d=\"M4 6h16v14H4z\"/><path d=\"M4 11h16M9 6v14M15 6v14\"/>",
    terminal: "<path d=\"M5 7l5 5l-5 5\" /> <path d=\"M12 19l7 0\" />",
    nature: "<path d=\"M3 20h18l-6.921 -14.612a2.3 2.3 0 0 0 -4.158 0l-6.921 14.612z\" /> <path d=\"M7.5 11l2 2.5l2.5 -2.5l2 3l2.5 -2\" />",
    camera: "<path d=\"M5 7h1a2 2 0 0 0 2 -2a1 1 0 0 1 1 -1h6a1 1 0 0 1 1 1a2 2 0 0 0 2 2h1a2 2 0 0 1 2 2v9a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-9a2 2 0 0 1 2 -2\" /> <path d=\"M9 13a3 3 0 1 0 6 0a3 3 0 0 0 -6 0\" />",
    tee: "<path d=\"M15 4l6 2v5h-3v8a1 1 0 0 1 -1 1h-10a1 1 0 0 1 -1 -1v-8h-3v-5l6 -2a3 3 0 0 0 6 0\" />",
    sleeve: "<path d=\"M15 4l6 2v5h-3v8a1 1 0 0 1 -1 1h-10a1 1 0 0 1 -1 -1v-8h-3v-5l6 -2a3 3 0 0 0 6 0\" /> <path d=\"M10.5 11h2.5l-1.5 5\" />",
    sweater: "<path d=\"M16 3l-4 5l-4 -5\" /> <path d=\"M12 19a2 2 0 0 1 -2 2h-4a2 2 0 0 1 -2 -2v-8.172a2 2 0 0 1 .586 -1.414l.828 -.828a2 2 0 0 0 .586 -1.414v-2.172a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v2.172a2 2 0 0 0 .586 1.414l.828 .828a2 2 0 0 1 .586 1.414v8.172a2 2 0 0 1 -2 2h-4a2 2 0 0 1 -2 -2z\" /> <path d=\"M20 13h-3a1 1 0 0 0 -1 1v2a1 1 0 0 0 1 1h3\" /> <path d=\"M4 17h3a1 1 0 0 0 1 -1v-2a1 1 0 0 0 -1 -1h-3\" /> <path d=\"M12 19v-11\" />",
    fleece: "<path d=\"M16 3l-4 5l-4 -5\" /> <path d=\"M12 19a2 2 0 0 1 -2 2h-4a2 2 0 0 1 -2 -2v-8.172a2 2 0 0 1 .586 -1.414l.828 -.828a2 2 0 0 0 .586 -1.414v-2.172a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v2.172a2 2 0 0 0 .586 1.414l.828 .828a2 2 0 0 1 .586 1.414v8.172a2 2 0 0 1 -2 2h-4a2 2 0 0 1 -2 -2z\" /> <path d=\"M20 13h-3a1 1 0 0 0 -1 1v2a1 1 0 0 0 1 1h3\" /> <path d=\"M4 17h3a1 1 0 0 0 1 -1v-2a1 1 0 0 0 -1 -1h-3\" /> <path d=\"M12 19v-11\" />",
    jacket: "<path d=\"M16 3l-4 5l-4 -5\" /> <path d=\"M12 19a2 2 0 0 1 -2 2h-4a2 2 0 0 1 -2 -2v-8.172a2 2 0 0 1 .586 -1.414l.828 -.828a2 2 0 0 0 .586 -1.414v-2.172a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v2.172a2 2 0 0 0 .586 1.414l.828 .828a2 2 0 0 1 .586 1.414v8.172a2 2 0 0 1 -2 2h-4a2 2 0 0 1 -2 -2z\" /> <path d=\"M20 13h-3a1 1 0 0 0 -1 1v2a1 1 0 0 0 1 1h3\" /> <path d=\"M4 17h3a1 1 0 0 0 1 -1v-2a1 1 0 0 0 -1 -1h-3\" /> <path d=\"M12 19v-11\" />",
    rain: "<path d=\"M7 18a4.6 4.4 0 0 1 0 -9a5 4.5 0 0 1 11 2h1a3.5 3.5 0 0 1 0 7\" /> <path d=\"M11 13v2m0 3v2m4 -5v2m0 3v2\" />",
    parka: "<path d=\"M16 3l-4 5l-4 -5\" /> <path d=\"M12 19a2 2 0 0 1 -2 2h-4a2 2 0 0 1 -2 -2v-8.172a2 2 0 0 1 .586 -1.414l.828 -.828a2 2 0 0 0 .586 -1.414v-2.172a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v2.172a2 2 0 0 0 .586 1.414l.828 .828a2 2 0 0 1 .586 1.414v8.172a2 2 0 0 1 -2 2h-4a2 2 0 0 1 -2 -2z\" /> <path d=\"M20 13h-3a1 1 0 0 0 -1 1v2a1 1 0 0 0 1 1h3\" /> <path d=\"M4 17h3a1 1 0 0 0 1 -1v-2a1 1 0 0 0 -1 -1h-3\" /> <path d=\"M12 19v-11\" />",
    shoe: "<path d=\"M4 6h5.426a1 1 0 0 1 .863 .496l1.064 1.823a3 3 0 0 0 1.896 1.407l4.677 1.114a4 4 0 0 1 3.074 3.89v2.27a1 1 0 0 1 -1 1h-16a1 1 0 0 1 -1 -1v-10a1 1 0 0 1 1 -1z\" /> <path d=\"M14 13l1 -2\" /> <path d=\"M8 18v-1a4 4 0 0 0 -4 -4h-1\" /> <path d=\"M10 12l1.5 -3\" />",
    sandal: "<path d=\"M4 6h5.426a1 1 0 0 1 .863 .496l1.064 1.823a3 3 0 0 0 1.896 1.407l4.677 1.114a4 4 0 0 1 3.074 3.89v2.27a1 1 0 0 1 -1 1h-16a1 1 0 0 1 -1 -1v-10a1 1 0 0 1 1 -1z\" /> <path d=\"M14 13l1 -2\" /> <path d=\"M8 18v-1a4 4 0 0 0 -4 -4h-1\" /> <path d=\"M10 12l1.5 -3\" />",
    sock: "<path d=\"M13 3v6l4.798 5.142a4 4 0 0 1 -5.441 5.86l-6.736 -6.41a2 2 0 0 1 -.621 -1.451v-9.141h8z\" /> <path d=\"M7.895 15.768c.708 -.721 1.105 -1.677 1.105 -2.768a4 4 0 0 0 -4 -4\" />",
    helmet: "<path d=\"M12 4a9 9 0 0 1 5.656 16h-11.312a9 9 0 0 1 5.656 -16z\" /> <path d=\"M20 9h-8.8a1 1 0 0 0 -.968 1.246c.507 2 1.596 3.418 3.268 4.254c2 1 4.333 1.5 7 1.5\" />",
    glasses: "<path d=\"M8 4h-2l-3 10\" /> <path d=\"M16 4h2l3 10\" /> <path d=\"M10 16h4\" /> <path d=\"M21 16.5a3.5 3.5 0 0 1 -7 0v-2.5h7v2.5\" /> <path d=\"M10 16.5a3.5 3.5 0 0 1 -7 0v-2.5h7v2.5\" /> <path d=\"M4 14l4.5 4.5\" /> <path d=\"M15 14l4.5 4.5\" />",
    cream: "<path d=\"M7.502 19.423c2.602 2.105 6.395 2.105 8.996 0c2.602 -2.105 3.262 -5.708 1.566 -8.546l-4.89 -7.26c-.42 -.625 -1.287 -.803 -1.936 -.397a1.376 1.376 0 0 0 -.41 .397l-4.893 7.26c-1.695 2.838 -1.035 6.441 1.567 8.546z\" />",
    sun: "<path d=\"M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0 -8 0\" /> <path d=\"M3 12h1m8 -9v1m8 8h1m-9 8v1m-6.4 -15.4l.7 .7m12.1 -.7l-.7 .7m0 11.4l.7 .7m-12.1 -.7l-.7 .7\" />",
    bottle: "<path d=\"M10 5h4v-2a1 1 0 0 0 -1 -1h-2a1 1 0 0 0 -1 1v2z\" /> <path d=\"M14 3.5c0 1.626 .507 3.212 1.45 4.537l.05 .07a8.093 8.093 0 0 1 1.5 4.694v6.199a2 2 0 0 1 -2 2h-6a2 2 0 0 1 -2 -2v-6.2c0 -1.682 .524 -3.322 1.5 -4.693l.05 -.07a7.823 7.823 0 0 0 1.45 -4.537\" /> <path d=\"M7 14.803a2.4 2.4 0 0 0 1 -.803a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 1 -.805\" />",
    thermos: "<path d=\"M5 11h14v-3h-14z\" /> <path d=\"M17.5 11l-1.5 10h-8l-1.5 -10\" /> <path d=\"M6 8v-1a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v1\" /> <path d=\"M15 5v-2\" />",
    umbrella: "<path d=\"M4 12a8 8 0 0 1 16 0z\" /> <path d=\"M12 12v6a2 2 0 0 0 4 0\" />",
    warm: "<path d=\"M16 18a2 2 0 0 1 2 2a2 2 0 0 1 2 -2a2 2 0 0 1 -2 -2a2 2 0 0 1 -2 2zm0 -12a2 2 0 0 1 2 2a2 2 0 0 1 2 -2a2 2 0 0 1 -2 -2a2 2 0 0 1 -2 2zm-7 12a6 6 0 0 1 6 -6a6 6 0 0 1 -6 -6a6 6 0 0 1 -6 6a6 6 0 0 1 6 6z\" />",
    stroll: "<path d=\"M8 19m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /> <path d=\"M18 19m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /> <path d=\"M2 5h2.5l1.632 4.897a6 6 0 0 0 5.693 4.103h2.675a5.5 5.5 0 0 0 0 -11h-.5v6\" /> <path d=\"M6 9h14\" /> <path d=\"M9 17l1 -3\" /> <path d=\"M16 14l1 3\" />",
    walk: "<path d=\"M13 4m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\" /> <path d=\"M7 21l3 -4\" /> <path d=\"M16 21l-2 -4l-3 -3l1 -6\" /> <path d=\"M6 12l2 -3l4 -1l3 3l3 1\" />",
    run: "<path d=\"M13 4m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\" /> <path d=\"M4 17l5 1l.75 -1.5\" /> <path d=\"M15 21l0 -4l-4 -3l1 -6\" /> <path d=\"M7 12l0 -3l5 -1l3 3l3 1\" />",
    bike: "<path d=\"M5 18m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0\" /> <path d=\"M19 18m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0\" /> <path d=\"M12 19l0 -4l-3 -3l5 -4l2 3l3 0\" /> <path d=\"M17 5m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\" />",
    ski: "<path d=\"M11 3a1 1 0 1 0 2 0a1 1 0 0 0 -2 0\" /> <path d=\"M17 17.5l-5 -4.5v-6l5 4\" /> <path d=\"M7 17.5l5 -4.5\" /> <path d=\"M15.103 21.58l6.762 -14.502a2 2 0 0 0 -.968 -2.657\" /> <path d=\"M8.897 21.58l-6.762 -14.503a2 2 0 0 1 .968 -2.657\" /> <path d=\"M7 11l5 -4\" />",
    sit: "<path d=\"M5 11a2 2 0 0 1 2 2v2h10v-2a2 2 0 1 1 4 0v4a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-4a2 2 0 0 1 2 -2z\" /> <path d=\"M5 11v-5a3 3 0 0 1 3 -3h8a3 3 0 0 1 3 3v5\" /> <path d=\"M6 19v2\" /> <path d=\"M18 19v2\" />",
    play: "<path d=\"M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0\" /> <path d=\"M6 5.3a9 9 0 0 1 0 13.4\" /> <path d=\"M18 5.3a9 9 0 0 0 0 13.4\" />"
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

  // ── Бумажная кукла (только светлая тема) ────────────────────────────────
  var DOLL_SLOT = {
    'шапка': 'head', 'кепка': 'head', 'теплая шапка с ушами': 'head',
    'панама / шляпа от солнца': 'head', 'шлем': 'head',
    'перчатки': 'hands', 'теплые варежки': 'hands',
    'снуд / бафф (можно на лицо)': 'neck', 'шарф': 'neck',
    'демисезонная куртка': 'torso', 'ветровка': 'torso',
    'дождевик / мембранная куртка': 'torso', 'зимняя куртка / пуховик': 'torso',
    'флисовая кофта': 'torso', 'свитер / толстовка': 'torso',
    'легкий кардиган / худи': 'torso', 'лонгслив': 'torso',
    'термобелье (верх)': 'torso', 'футболка': 'torso', 'хлопковое боди': 'torso',
    'джинсы / брюки': 'legs', 'термобелье (низ)': 'legs', 'теплые брюки': 'legs',
    'легкие брюки': 'legs', 'утепленные штаны': 'legs',
    'ветрозащитные штаны сверху': 'legs', 'шорты': 'legs',
    'демисезонные ботинки': 'feet', 'резиновые сапоги': 'feet',
    'зимние ботинки': 'feet', 'кроссовки': 'feet',
    'легкая открытая обувь': 'feet', 'шерстяные / термоноски': 'feet'
  };
  var DOLL_COLOR = {
    head: '#d9c3ab', neck: '#d7b3c0', torso: '#c9d7e6',
    legs: '#b3c1d1', feet: '#8e99a5', hands: '#cfb79e'
  };
  var DOLL_SHAPES = {
    torso: '<rect x="68" y="98" width="64" height="80" rx="16"/>',
    legs: '<rect x="78" y="172" width="18" height="80" rx="9"/><rect x="104" y="172" width="18" height="80" rx="9"/>',
    feet: '<rect x="68" y="250" width="26" height="16" rx="8"/><rect x="106" y="250" width="26" height="16" rx="8"/>',
    head: '<path d="M74 62 A26 26 0 0 1 126 62 L126 44 A26 26 0 0 0 74 44 Z"/>',
    neck: '<rect x="86" y="84" width="28" height="16" rx="7"/>',
    hands: '<circle cx="41" cy="150" r="9"/><circle cx="159" cy="150" r="9"/>'
  };
  var DOLL_ORDER = ['legs', 'feet', 'torso', 'hands', 'neck', 'head'];
  var dollWired = false;

  function dollPaint() {
    var g = doc.getElementById('doll-clothes');
    if (!g) return;
    var html = '';
    for (var i = 0; i < DOLL_ORDER.length; i++) {
      var slot = DOLL_ORDER[i];
      var on = g.getAttribute('data-' + slot) === '1';
      if (!on || !DOLL_SHAPES[slot]) continue;
      html += '<g data-slot="' + slot + '" fill="' + (DOLL_COLOR[slot] || '#cfd8e3') +
              '" stroke="rgba(0,0,0,.18)" stroke-width="1.2" opacity="0.94">' + DOLL_SHAPES[slot] + '</g>';
    }
    g.innerHTML = html;
  }

  function dollToggle(slot) {
    var g = doc.getElementById('doll-clothes');
    if (!g || !slot) return;
    var cur = g.getAttribute('data-' + slot) === '1';
    g.setAttribute('data-' + slot, cur ? '0' : '1');
    dollPaint();
  }

  function decorateDoll() {
    var box = doc.getElementById('outfit');
    if (!box || dollWired) return;
    dollWired = true;
    box.addEventListener('click', function (e) {
      if (!isAir()) return;
      var item = e.target && e.target.closest ? e.target.closest('.item') : null;
      if (!item) return;
      var nmEl = item.querySelector('.nm');
      var name = normName(nmEl ? nmEl.textContent : '');
      var slot = DOLL_SLOT[name];
      if (!slot) return;
      dollToggle(slot);
      var sec = doc.getElementById('doll-section');
      if (sec && !sec.hidden && sec.scrollIntoView) {
        try { sec.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (err) {}
      }
    });
  }

  function syncDoll() {
    var sec = doc.getElementById('doll-section');
    if (!sec) return;
    if (isAir()) sec.removeAttribute('hidden');
    else sec.setAttribute('hidden', '');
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
    syncDoll();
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
    decorateDoll();
    applyAltText();
    observeHeadline();
    stripHeadline();
    syncDoll();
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

