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
  // Иконки: Tabler Icons (MIT, outline) — https://iconavo.dev/ru/tabler?style=outline
  // Для предметов, которых нет в наборе (брюки, обувь, перчатки, головные уборы, лавочка),
  // формы нарисованы в том же контуре 24×24 / stroke 1.65.
  var ICON_PATHS = {
    pants: "<path d=\"M8 4h8l2 16h-4l-2-9-2 9H6L8 4z\"/><path d=\"M8 7.5h8\"/>",
    pants2: "<path d=\"M8 4h8l2 16h-4l-2-9-2 9H6L8 4z\"/><path d=\"M8 7.5h8\"/><path d=\"M9.2 15h1.6M13.2 15h1.6\"/>",
    shorts: "<path d=\"M7 4h10l1.5 10h-5L12 8l-1.5 6h-5L7 4z\"/><path d=\"M7 7.5h10\"/>",
    boot: "<path d=\"M8 4h5v8.5l3.5 1.5a2 2 0 0 1 1.5 1.7V19H7v-3.5l1-1V4z\"/><path d=\"M8 8h5\"/><path d=\"M7 16h11\"/>",
    boot2: "<path d=\"M7 4h7v8.5l3.5 1.5a2 2 0 0 1 1.5 1.7V19H6v-3.5l1-1V4z\"/><path d=\"M7 7.5h7\"/><path d=\"M6 16h13\"/><path d=\"M9.5 11v2M12.5 11v2\"/>",
    glove: "<path d=\"M8 20v-5.2L6.2 11a1 1 0 0 1 1.6-1.2L10 12V5a1 1 0 0 1 2 0v6V4a1 1 0 0 1 2 0v7V5.5a1 1 0 0 1 2 0V13l1.2-1.4a1 1 0 0 1 1.6 1.2L17 15v5\"/><path d=\"M8 17h9\"/>",
    mitten: "<path d=\"M8 20h7a2 2 0 0 0 2-2v-6a4 4 0 0 0-8 0v1H8a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2z\"/><path d=\"M9 14h6\"/><path d=\"M8 17h8\"/>",
    scarf: "<path d=\"M5 5c3 3 11 3 14 0l1 3c-4 3-12 3-16 0z\"/><path d=\"M9 8v11h4V8\"/><path d=\"M13 14h4v4h-4\"/>",
    beanie: "<path d=\"M5 13a7 7 0 0 1 14 0z\"/><path d=\"M4 13h16v5H4z\"/><path d=\"M12 6V4\"/>",
    earflap: "<path d=\"M5 13a7 7 0 0 1 14 0z\"/><path d=\"M4 13h16v4H4z\"/><path d=\"M6 17v4M18 17v4M9 17v3M15 17v3\"/>",
    cap: "<path d=\"M5 13a7 7 0 0 1 14 0z\"/><path d=\"M3 13h18c1 0 1 2-1 2H5c-2 0-2-2-2-2z\"/><path d=\"M12 6v7\"/>",
    hat: "<path d=\"M7 13V9a5 5 0 0 1 10 0v4\"/><path d=\"M3 15c2-2 6-3 9-3s7 1 9 3c-4 2-14 2-18 0z\"/>",
    vestr: "<path d=\"M8 4l-3 2v14h14V6l-3-2-4 4-4-4z\"/><path d=\"M12 8v12\"/><path d=\"M7 13h10\"/>",
    blanket: "<path d=\"M4 6h16v14H4z\"/><path d=\"M4 11h16M9 6v14M15 6v14\"/>",
    terminal: "<path d=\"M5 7l5 5l-5 5\"/> <path d=\"M12 19h7\"/>",
    nature: "<path d=\"M3 20h18l-6.921 -14.612a2.3 2.3 0 0 0 -4.158 0l-6.921 14.612z\"/> <path d=\"M7.5 11l2 2.5l2.5 -2.5l2 3l2.5 -2\"/>",
    camera: "<path d=\"M5 7h1a2 2 0 0 0 2 -2a1 1 0 0 1 1 -1h6a1 1 0 0 1 1 1a2 2 0 0 0 2 2h1a2 2 0 0 1 2 2v9a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-9a2 2 0 0 1 2 -2\"/> <path d=\"M9 13a3 3 0 1 0 6 0a3 3 0 0 0 -6 0\"/>",
    tee: "<path d=\"M15 4l6 2v5h-3v8a1 1 0 0 1 -1 1h-10a1 1 0 0 1 -1 -1v-8h-3v-5l6 -2a3 3 0 0 0 6 0\"/>",
    sleeve: "<path d=\"M15 4l6 2v5h-3v8a1 1 0 0 1 -1 1h-10a1 1 0 0 1 -1 -1v-8h-3v-5l6 -2a3 3 0 0 0 6 0\"/> <path d=\"M10.5 11h2.5l-1.5 5\"/>",
    sweater: "<path d=\"M16 3l-4 5l-4 -5\"/> <path d=\"M12 19a2 2 0 0 1 -2 2h-4a2 2 0 0 1 -2 -2v-8.172a2 2 0 0 1 .586 -1.414l.828 -.828a2 2 0 0 0 .586 -1.414v-2.172a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v2.172a2 2 0 0 0 .586 1.414l.828 .828a2 2 0 0 1 .586 1.414v8.172a2 2 0 0 1 -2 2h-4a2 2 0 0 1 -2 -2\"/> <path d=\"M20 13h-3a1 1 0 0 0 -1 1v2a1 1 0 0 0 1 1h3\"/> <path d=\"M4 17h3a1 1 0 0 0 1 -1v-2a1 1 0 0 0 -1 -1h-3\"/> <path d=\"M12 19v-11\"/>",
    fleece: "<path d=\"M16 3l-4 5l-4 -5\"/> <path d=\"M12 19a2 2 0 0 1 -2 2h-4a2 2 0 0 1 -2 -2v-8.172a2 2 0 0 1 .586 -1.414l.828 -.828a2 2 0 0 0 .586 -1.414v-2.172a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v2.172a2 2 0 0 0 .586 1.414l.828 .828a2 2 0 0 1 .586 1.414v8.172a2 2 0 0 1 -2 2h-4a2 2 0 0 1 -2 -2\"/> <path d=\"M20 13h-3a1 1 0 0 0 -1 1v2a1 1 0 0 0 1 1h3\"/> <path d=\"M4 17h3a1 1 0 0 0 1 -1v-2a1 1 0 0 0 -1 -1h-3\"/> <path d=\"M12 19v-11\"/>",
    jacket: "<path d=\"M16 3l-4 5l-4 -5\"/> <path d=\"M12 19a2 2 0 0 1 -2 2h-4a2 2 0 0 1 -2 -2v-8.172a2 2 0 0 1 .586 -1.414l.828 -.828a2 2 0 0 0 .586 -1.414v-2.172a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v2.172a2 2 0 0 0 .586 1.414l.828 .828a2 2 0 0 1 .586 1.414v8.172a2 2 0 0 1 -2 2h-4a2 2 0 0 1 -2 -2\"/> <path d=\"M20 13h-3a1 1 0 0 0 -1 1v2a1 1 0 0 0 1 1h3\"/> <path d=\"M4 17h3a1 1 0 0 0 1 -1v-2a1 1 0 0 0 -1 -1h-3\"/> <path d=\"M12 19v-11\"/>",
    rain: "<path d=\"M7 18a4.6 4.4 0 0 1 0 -9a5 4.5 0 0 1 11 2h1a3.5 3.5 0 0 1 0 7\"/> <path d=\"M11 13v2m0 3v2m4 -5v2m0 3v2\"/>",
    parka: "<path d=\"M16 3l-4 5l-4 -5\"/> <path d=\"M12 19a2 2 0 0 1 -2 2h-4a2 2 0 0 1 -2 -2v-8.172a2 2 0 0 1 .586 -1.414l.828 -.828a2 2 0 0 0 .586 -1.414v-2.172a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v2.172a2 2 0 0 0 .586 1.414l.828 .828a2 2 0 0 1 .586 1.414v8.172a2 2 0 0 1 -2 2h-4a2 2 0 0 1 -2 -2\"/> <path d=\"M20 13h-3a1 1 0 0 0 -1 1v2a1 1 0 0 0 1 1h3\"/> <path d=\"M4 17h3a1 1 0 0 0 1 -1v-2a1 1 0 0 0 -1 -1h-3\"/> <path d=\"M12 19v-11\"/>",
    shoe: "<path d=\"M4 6h5.426a1 1 0 0 1 .863 .496l1.064 1.823a3 3 0 0 0 1.896 1.407l4.677 1.114a4 4 0 0 1 3.074 3.89v2.27a1 1 0 0 1 -1 1h-16a1 1 0 0 1 -1 -1v-10a1 1 0 0 1 1 -1\"/> <path d=\"M14 13l1 -2\"/> <path d=\"M8 18v-1a4 4 0 0 0 -4 -4h-1\"/> <path d=\"M10 12l1.5 -3\"/>",
    sandal: "<path d=\"M18 4c2.21 0 4 1.682 4 3.758c0 .078 0 .156 -.008 .234l-.6 9.014c-.11 1.683 -1.596 3 -3.392 3s-3.28 -1.311 -3.392 -3l-.6 -9.014c-.138 -2.071 1.538 -3.855 3.743 -3.985a4.15 4.15 0 0 1 .25 -.007l-.001 0\"/> <path d=\"M14.5 14c1 -3.333 2.167 -5 3.5 -5c1.333 0 2.5 1.667 3.5 5\"/> <path d=\"M18 16v1\"/> <path d=\"M6 4c2.21 0 4 1.682 4 3.758c0 .078 0 .156 -.008 .234l-.6 9.014c-.11 1.683 -1.596 3 -3.392 3s-3.28 -1.311 -3.392 -3l-.6 -9.014c-.138 -2.071 1.538 -3.855 3.742 -3.985c.084 0 .167 -.007 .25 -.007\"/> <path d=\"M2.5 14c1 -3.333 2.167 -5 3.5 -5c1.333 0 2.5 1.667 3.5 5\"/> <path d=\"M6 16v1\"/>",
    sock: "<path d=\"M13 3v6l4.798 5.142a4 4 0 0 1 -5.441 5.86l-6.736 -6.41a2 2 0 0 1 -.621 -1.451v-9.141h8\"/> <path d=\"M7.895 15.768c.708 -.721 1.105 -1.677 1.105 -2.768a4 4 0 0 0 -4 -4\"/>",
    helmet: "<path d=\"M12 4a9 9 0 0 1 5.656 16h-11.312a9 9 0 0 1 5.656 -16\"/> <path d=\"M20 9h-8.8a1 1 0 0 0 -.968 1.246c.507 2 1.596 3.418 3.268 4.254c2 1 4.333 1.5 7 1.5\"/>",
    glasses: "<path d=\"M8 4h-2l-3 10\"/> <path d=\"M16 4h2l3 10\"/> <path d=\"M10 16h4\"/> <path d=\"M21 16.5a3.5 3.5 0 0 1 -7 0v-2.5h7v2.5\"/> <path d=\"M10 16.5a3.5 3.5 0 0 1 -7 0v-2.5h7v2.5\"/> <path d=\"M4 14l4.5 4.5\"/> <path d=\"M15 14l4.5 4.5\"/>",
    cream: "<path d=\"M7.502 19.423c2.602 2.105 6.395 2.105 8.996 0c2.602 -2.105 3.262 -5.708 1.566 -8.546l-4.89 -7.26c-.42 -.625 -1.287 -.803 -1.936 -.397a1.376 1.376 0 0 0 -.41 .397l-4.893 7.26c-1.695 2.838 -1.035 6.441 1.567 8.546z\"/>",
    sun: "<path d=\"M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0\"/> <path d=\"M3 12h1m8 -9v1m8 8h1m-9 8v1m-6.4 -15.4l.7 .7m12.1 -.7l-.7 .7m0 11.4l.7 .7m-12.1 -.7l-.7 .7\"/>",
    bottle: "<path d=\"M10 5h4v-2a1 1 0 0 0 -1 -1h-2a1 1 0 0 0 -1 1v2\"/> <path d=\"M14 3.5c0 1.626 .507 3.212 1.45 4.537l.05 .07a8.093 8.093 0 0 1 1.5 4.694v6.199a2 2 0 0 1 -2 2h-6a2 2 0 0 1 -2 -2v-6.2c0 -1.682 .524 -3.322 1.5 -4.693l.05 -.07a7.823 7.823 0 0 0 1.45 -4.537\"/> <path d=\"M7 14.803a2.4 2.4 0 0 0 1 -.803a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 1 -.805\"/>",
    thermos: "<path d=\"M5 11h14v-3h-14l0 3\"/> <path d=\"M17.5 11l-1.5 10h-8l-1.5 -10\"/> <path d=\"M6 8v-1a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v1\"/> <path d=\"M15 5v-2\"/>",
    umbrella: "<path d=\"M4 12a8 8 0 0 1 16 0l-16 0\"/> <path d=\"M12 12v6a2 2 0 0 0 4 0\"/>",
    warm: "<path d=\"M12 10.941c2.333 -3.308 .167 -7.823 -1 -8.941c0 3.395 -2.235 5.299 -3.667 6.706c-1.43 1.408 -2.333 3.294 -2.333 5.588c0 3.704 3.134 6.706 7 6.706c3.866 0 7 -3.002 7 -6.706c0 -1.712 -1.232 -4.403 -2.333 -5.588c-2.084 3.353 -3.257 3.353 -4.667 2.235\"/>",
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
    air: function () { return air; }
  };

  if (doc.readyState === 'loading' && !doc.getElementById('holder')) doc.addEventListener('DOMContentLoaded', init);
  else init();
})(window);

