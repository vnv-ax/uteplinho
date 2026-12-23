// Дополнения к «Утеплиньо»: недавние города, прогноз к концу прогулки,
// лента погоды на карте, карточка для шаринга и инициализация кнопки «Ещё» в словаре.
(function (w) {
  'use strict';

  var doc = w.document;
  var RECENT_KEY = 'uteplinho.recent.v1';
  var RECENT_MAX = 6;
  var lastFe = '';
  var lastRecentHtml = '';
  var lastRibbon = '';

  function byId(id) { return doc.getElementById(id); }
  function finite(v) { return typeof v === 'number' && isFinite(v); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function num(v, digits) {
    if (!finite(v)) v = Number(v);
    if (!finite(v)) return '—';
    var s = v.toFixed(digits == null ? 1 : digits);
    s = s.replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
    return s.replace('-', '\u2212');
  }
  function fmtWind(v) { return num(v, 1); }
  function fmtTemp(v) {
    if (!finite(v)) v = Number(v);
    if (!finite(v)) return '—';
    var r = Math.round(v);
    return (r > 0 ? '+' : r < 0 ? '\u2212' : '') + Math.abs(r);
  }
  function ruPlural(n, forms) {
    n = Math.abs(Math.round(n)) % 100;
    var n1 = n % 10;
    if (n > 10 && n < 20) return forms[2];
    if (n1 > 1 && n1 < 5) return forms[1];
    if (n1 === 1) return forms[0];
    return forms[2];
  }
  function ruMinutes(m) {
    m = Math.round(m);
    if (m < 60) return m + ' мин';
    var h = Math.floor(m / 60), r = m % 60;
    return h + ' ' + ruPlural(h, ['час', 'часа', 'часов']) + (r ? ' ' + r + ' мин' : '');
  }
  function storageGet(key) {
    try { return w.localStorage.getItem(key); } catch (e) { return null; }
  }
  function storageSet(key, val) {
    try { w.localStorage.setItem(key, val); } catch (e) {}
  }

  // ── Недавние города ─────────────────────────────────────────────────────
  function placeKey(p) {
    return Number(p.lat).toFixed(2) + ',' + Number(p.lon).toFixed(2);
  }
  function cleanPlace(p) {
    return {
      name: p.name || '',
      region: p.region || '',
      country: p.country || '',
      cc: p.cc || '',
      lat: Number(p.lat),
      lon: Number(p.lon),
      pop: Number(p.pop) || 0,
      display: p.display || [p.name, p.region, p.country].filter(Boolean).join(', ')
    };
  }
  function loadRecent() {
    var raw;
    try { raw = JSON.parse(storageGet(RECENT_KEY) || '[]'); } catch (e) { return []; }
    if (!Array.isArray(raw)) return [];
    return raw.filter(function (p) {
      return p && p.name && finite(Number(p.lat)) && finite(Number(p.lon));
    }).map(cleanPlace).slice(0, RECENT_MAX);
  }
  function saveRecent(list) {
    storageSet(RECENT_KEY, JSON.stringify(list.slice(0, RECENT_MAX)));
  }
  var RECENT_SHOWN = 2;
  function renderRecent(force) {
    var box = byId('recent');
    if (!box) return;
    var list = loadRecent();
    if (!list.length) {
      if (!box.hidden || lastRecentHtml) { box.hidden = true; box.innerHTML = ''; lastRecentHtml = ''; }
      return;
    }
    var html = list.slice(0, RECENT_SHOWN).map(function (p, i) {
      return '<button type="button" class="recent-chip" data-i="' + i + '" title="' + esc(p.display || p.name) + '">' + esc(p.name) + '?</button>';
    }).join('');
    if (force || html !== lastRecentHtml) {
      box.innerHTML = html;
      lastRecentHtml = html;
    }
    box.hidden = false;
  }
  function recordRecent(place) {
    if (!place || !place.name) return;
    var p = cleanPlace(place);
    if (!finite(p.lat) || !finite(p.lon)) return;
    var list = loadRecent();
    var key = placeKey(p);
    var before = list.map(placeKey).join('|');
    list = list.filter(function (x) { return placeKey(x) !== key; });
    list.unshift(p);
    list = list.slice(0, RECENT_MAX);
    var after = list.map(placeKey).join('|');
    if (after === before && list.length) return;
    saveRecent(list);
    renderRecent(true);
  }
  function bindRecent() {
    var box = byId('recent');
    if (!box || box.__bound) return;
    box.__bound = true;
    box.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('.recent-chip') : null;
      if (!btn) return;
      var list = loadRecent();
      var p = list[Number(btn.getAttribute('data-i'))];
      var app = w.__app;
      if (!p || !app || !app.st) return;
      app.st.place = p;
      var input = byId('place'), geo = byId('geoState'), sug = byId('suggest');
      if (input) input.value = p.display || p.name;
      if (geo) { geo.className = 'geo ok'; geo.textContent = '\u2713'; }
      if (sug) sug.hidden = true;
      try { app.go(); } catch (err) {}
    });
  }

  // ── Прогноз к концу прогулки ────────────────────────────────────────────
  var PRECIP_RU = { rain: 'дождь', snow: 'снег', sleet: 'мокрый снег', hail: 'град', none: 'без осадков' };
  var CLOUD_COVER = { SKC: 0, CLR: 0, NSC: 0, NCD: 0, CAVOK: 0, FEW: 0.2, SCT: 0.45, BKN: 0.75, OVC: 1, VV: 1 };

  function mod(a, n) { return ((a % n) + n) % n; }
  function diurnal(h) { return 3.5 * Math.sin((h - 9) * Math.PI * 2 / 24); }
  function placeHour(ms, lon) {
    var d = new Date(ms);
    return mod(d.getUTCHours() + d.getUTCMinutes() / 60 + lon / 15, 24);
  }
  function estTemp(metar, baseMs, targetMs, lon) {
    return metar.tempC + diurnal(placeHour(targetMs, lon)) - diurnal(placeHour(baseMs, lon));
  }
  function cloudWord(cover) {
    var c = Number(cover);
    if (!finite(c)) c = 0;
    return c < 0.1 ? 'ясно' : c < 0.35 ? 'малооблачно' : c < 0.65 ? 'переменная облачность' : c < 0.9 ? 'облачно' : 'пасмурно';
  }
  function coverFromClouds(clouds) {
    if (!Array.isArray(clouds) || !clouds.length) return 0;
    var max = 0;
    for (var i = 0; i < clouds.length; i++) {
      var v = CLOUD_COVER[String((clouds[i] && clouds[i].cover) || '').toUpperCase()];
      if (v != null && v > max) max = v;
    }
    return max;
  }
  function pickPeriod(periods, target) {
    var active = (periods || []).filter(function (p) {
      return p && finite(p.fromTs) && finite(p.toTs) && p.fromTs < target && p.toTs > target &&
        (p.prob == null || p.prob >= 30);
    });
    if (!active.length) return null;
    function rank(p) {
      var c = String(p.change || 'BASE').toUpperCase();
      var def = (c === 'BECMG' || c === 'TEMPO') ? 0 : (c === 'BASE' || c === '') ? 1 : 2;
      return [def, p.prob != null ? 1 : 0, p.toTs - p.fromTs];
    }
    active.sort(function (a, b) {
      var ra = rank(a), rb = rank(b);
      return (ra[0] - rb[0]) || (ra[1] - rb[1]) || (ra[2] - rb[2]);
    });
    return active[0];
  }
  function forecastAt() {
    var app = w.__app, st = app && app.st;
    if (!st || !st.data || !st.data.metar || !st.rec) return null;
    var data = st.data, rec = st.rec, metar = data.metar;
    var dur = Math.max(5, Math.min(600, Number(st.duration) || 60));
    var baseMs = data.live ? Date.now() : (finite(metar.ts) ? metar.ts : Date.now());
    var targetMs = baseMs + dur * 60000;
    var place = data.place || st.place || {};
    var lon = finite(Number(place.lon)) ? Number(place.lon) : 0;
    var periods = (data.taf && data.taf.periods) || [];
    var period = pickPeriod(periods, targetMs);
    var plan = rec.plan || {};
    var out = {
      minutes: dur, targetMs: targetMs, tempC: null, tempEstimated: true,
      cond: '', windMs: null, gustMs: null, source: 'none'
    };
    if (period) {
      out.source = 'taf';
      out.windMs = finite(period.windMs) ? period.windMs : (finite(plan.wind) ? plan.wind : null);
      out.gustMs = finite(period.gustMs) ? period.gustMs : null;
      var pwx = period.wx || {};
      var texts = Array.isArray(pwx.text) ? pwx.text.filter(Boolean) : [];
      if (finite(period.tempC)) { out.tempC = period.tempC; out.tempEstimated = false; }
      else { out.tempC = estTemp(metar, baseMs, targetMs, lon); out.tempEstimated = true; }
      var kind = pwx.precip && pwx.precip.kind;
      if (texts.length) out.cond = texts.slice(0, 2).join(', ');
      else if (kind && kind !== 'none') out.cond = PRECIP_RU[kind] || kind;
      else out.cond = cloudWord(finite(period.cover) ? period.cover : coverFromClouds(period.clouds));
      out.precipKind = kind || 'none';
    } else if (plan && finite(plan.tempNext)) {
      out.source = 'plan';
      out.windMs = finite(plan.wind) ? plan.wind : (finite(metar.windMs) ? metar.windMs : null);
      out.gustMs = null;
      if (plan.tempEstimated === false && dur <= 90) {
        out.tempC = plan.tempNext;
        out.tempEstimated = false;
      } else {
        out.tempC = estTemp(metar, baseMs, targetMs, lon);
        out.tempEstimated = true;
      }
      var pk = plan.precip && plan.precip.kind;
      if (pk && pk !== 'none') out.cond = PRECIP_RU[pk] || pk;
      else out.cond = cloudWord(plan.cover);
      out.precipKind = pk || 'none';
    } else if (finite(metar.tempC)) {
      out.source = 'estimate';
      out.tempC = estTemp(metar, baseMs, targetMs, lon);
      out.tempEstimated = true;
      out.windMs = finite(plan.wind) ? plan.wind : (finite(metar.windMs) ? metar.windMs : null);
      out.cond = cloudWord(metar.cover);
    } else {
      return null;
    }
    return out;
  }
  function renderForecastEnd() {
    var box = byId('forecastEnd');
    if (!box) return;
    var f = forecastAt();
    if (!f) {
      if (!box.hidden || lastFe) { box.hidden = true; box.innerHTML = ''; lastFe = ''; }
      return;
    }
    var tempStr = (f.tempEstimated ? '\u2248 ' : '') + fmtTemp(f.tempC) + '°';
    var windStr = finite(f.windMs) ? ('ветер ' + fmtWind(f.windMs) + ' м/с') : '';
    if (finite(f.windMs) && finite(f.gustMs) && f.gustMs > f.windMs + 1.5) {
      windStr += ', порывы до ' + fmtWind(f.gustMs) + ' м/с';
    }
    var timeStr = '';
    try {
      timeStr = new Date(f.targetMs).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    } catch (e) { timeStr = ''; }
    var html = '<div class="fe-head">' +
      '<span class="fe-k">К КОНЦУ ПРОГУЛКИ</span>' +
      '<span class="fe-when">через ' + esc(ruMinutes(f.minutes)) + (timeStr ? ' · ' + esc(timeStr) : '') + '</span>' +
      '</div>' +
      '<div class="fe-body">' +
        '<span class="fe-temp">' + esc(tempStr) + '</span>' +
        '<span class="fe-txt"><b>' + esc(f.cond || '—') + '</b>' +
        (windStr ? '<small>' + esc(windStr) + '</small>' : '') + '</span>' +
      '</div>' +
      (f.source === 'taf' ? '' : '<div class="fe-note">оценка по суточному ходу и текущей сводке</div>');
    if (html !== lastFe) { box.innerHTML = html; lastFe = html; }
    if (box.hidden) box.hidden = false;
  }
  function renderShareRow() {
    var row = byId('shareRow');
    if (!row) return;
    var app = w.__app, st = app && app.st;
    var show = !!(st && st.rec && st.data && st.data.metar);
    if (row.hidden === show) row.hidden = !show;
  }

  // ── Лента погоды поверх нижней части карты ──────────────────────────────
  function wxRibbonData() {
    var app = w.__app, st = app && app.st;
    if (!st || !st.rec || !st.data || !st.data.metar) return null;
    var data = st.data, metar = data.metar;
    var place = data.place || st.place || {};
    var wx = metar.wx || {};
    var texts = Array.isArray(wx.text) ? wx.text.filter(Boolean) : [];
    return {
      place: String(place.name || place.display || '').toUpperCase(),
      temp: fmtTemp(metar.tempC),
      cond: texts.join(', ') || cloudWord(metar.cover),
      feels: finite(st.rec.feels) ? fmtTemp(st.rec.feels) : '',
      wind: finite(Number(metar.windMs)) ? fmtWind(metar.windMs) : '',
      dir: (metar.windDir != null && finite(Number(metar.windDir)))
        ? WIND_RU[Math.round(Number(metar.windDir) / 45) % 8] : ''
    };
  }
  function renderWxRibbon() {
    var box = byId('wxRibbon');
    if (!box) return;
    var d = wxRibbonData();
    if (!d) {
      if (!box.hidden || lastRibbon) { box.hidden = true; box.innerHTML = ''; lastRibbon = ''; }
      return;
    }
    var air = isAirTheme();
    var html, parts = [];
    function add(cls, text) {
      parts.push('<span class="wr-item' + (cls ? ' ' + cls : '') + '">' + text + '</span>');
    }
    if (air) {
      if (d.place) add('wr-place', esc(d.place));
      add('wr-temp', esc(d.temp) + '°');
      if (d.cond) add('', esc(d.cond.toLowerCase()));
      if (d.feels) add('wr-feel', 'ощущается ' + esc(d.feels) + '°');
      if (d.wind) add('', 'ветер ' + esc(d.wind) + ' м/с' + (d.dir ? ' ' + esc(d.dir) : ''));
    } else {
      add('wr-tag', '[WX]');
      if (d.place) add('wr-place', esc(d.place));
      add('wr-temp', esc(d.temp) + 'C');
      if (d.cond) add('', esc(d.cond.toUpperCase()));
      if (d.feels) add('wr-feel', 'ОЩУЩ ' + esc(d.feels) + '°');
      if (d.wind) add('', 'ВЕТЕР ' + esc(d.wind) + 'М/С' + (d.dir ? ' ' + esc(d.dir) : ''));
    }
    html = parts.join('');
    if (html !== lastRibbon) { box.innerHTML = html; lastRibbon = html; }
    if (box.hidden) box.hidden = false;
  }
  function observeTheme() {
    if (!w.MutationObserver) return;
    try {
      new MutationObserver(function () { renderWxRibbon(); cloudsSync(); })
        .observe(doc.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    } catch (e) {}
  }

  // ── Облака по бокам светлой темы (CSS 3D, спрайт cloud.png из spite/CSS3DClouds, MIT) ──
  // Вид облаков зависит от времени суток (небо, яркость) и погоды (плотность, цвет, скорость).
  var cl = { world: null, layers: [], raf: 0, last: 0, t0: 0, built: false, on: false, key: '', wantBases: 10, speed: 1, sway: 24, wind: 0, sky: 'day', fxKind: '', fxRate: 0, fxPrev: 0 };
  var fx = { ctx: null, W: 0, H: 0, dpr: 0, parts: [], dirty: true };
  function sunElevation(lat, lon, ms) {
    var d = new Date(ms || Date.now());
    var start = Date.UTC(d.getUTCFullYear(), 0, 1);
    var day = Math.floor((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - start) / 86400000) + 1;
    var utcH = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
    var g = 2 * Math.PI / 365 * (day - 1 + (utcH - 12) / 24);
    var decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) +
      0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    var eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) -
      0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    var solarMin = utcH * 60 + eq + 4 * lon;
    var ha = (solarMin / 4 - 180) * Math.PI / 180;
    var la = lat * Math.PI / 180;
    var s = Math.sin(la) * Math.sin(decl) + Math.cos(la) * Math.cos(decl) * Math.cos(ha);
    return Math.asin(Math.max(-1, Math.min(1, s))) * 180 / Math.PI;
  }
  function cloudState() {
    var d = {};
    try { d = (w.__UteplinhoTheme && w.__UteplinhoTheme.desc && w.__UteplinhoTheme.desc()) || {}; } catch (e) {}
    var app = w.__app, st = app && app.st, data = st && st.data, metar = data && data.metar;
    var place = (data && data.place) || (st && st.place) || {};
    var lat = Number(place.lat), lon = Number(place.lon);
    var sun = finite(Number(d.sunElev)) ? Number(d.sunElev) : null;
    if (sun == null && isFinite(lat) && isFinite(lon)) sun = sunElevation(lat, lon, Date.now());
    if (sun == null) {
      var nd = new Date(), hh = nd.getHours() + nd.getMinutes() / 60;
      sun = Math.sin((hh - 6) / 12 * Math.PI) * 50;
    }
    var sky = sun < -6 ? 'night' : sun < 8 ? 'dusk' : 'day';
    var cover = finite(Number(d.cover)) ? Number(d.cover) : null;
    var kind = (d.precip && d.precip.kind) || 'none';
    var rate = (d.precip && Number(d.precip.rate)) || 0;
    var fog = !!d.fog, wind = finite(Number(d.windMs)) ? Number(d.windMs) : 0;
    if (metar) {
      if (cover == null && finite(Number(metar.cover))) cover = Number(metar.cover);
      var mp = metar.wx && metar.wx.precip;
      if ((!kind || kind === 'none') && mp && mp.kind) { kind = mp.kind; rate = Number(mp.rate) || 0; }
      if (!wind && finite(Number(metar.windMs))) wind = Number(metar.windMs);
      var tx = (metar.wx && Array.isArray(metar.wx.text)) ? metar.wx.text.join(' ').toLowerCase() : '';
      if (!fog && /(^|\s)(fg|br|mifg|bcfg|prfg)(\s|$)/.test(tx)) fog = true;
      if (cover == null && metar.clouds) cover = coverFromClouds(metar.clouds);
    }
    if (cover == null) cover = 0.45;
    cover = Math.max(0, Math.min(1, cover));
    var wx;
    if (fog) wx = 'fog';
    else if (kind === 'snow' || kind === 'sleet') { wx = 'snow'; if (cover < 0.75) cover = 0.75; }
    else if (kind && kind !== 'none') { wx = 'rain'; if (cover < 0.75) cover = 0.75; }
    else wx = cover < 0.1 ? 'clear' : cover < 0.35 ? 'partly' : cover < 0.65 ? 'cloudy' : 'overcast';
    var bases = wx === 'clear' ? 2 : wx === 'partly' ? 4 : wx === 'cloudy' ? 6 : wx === 'fog' ? 6 : 10;
    if ((wx === 'rain' || wx === 'snow') && rate > 1.2) bases = 12;
    wind = Math.max(0, Math.min(22, wind));
    return {
      sky: sky, wx: wx, bases: bases, wind: wind, rate: rate,
      speed: 1 + wind * 0.11, sway: 16 + wind * 1.3,
      key: sky + '|' + wx + '|' + bases
    };
  }
  function clApplyState(st) {
    var box = byId('clouds');
    if (box) {
      if (box.getAttribute('data-sky') !== st.sky) box.setAttribute('data-sky', st.sky);
      if (box.getAttribute('data-wx') !== st.wx) box.setAttribute('data-wx', st.wx);
    }
    cl.speed = st.speed;
    cl.sway = st.sway;
    cl.wind = st.wind;
    cl.sky = st.sky;
    var fk = (st.wx === 'rain' || st.wx === 'snow') ? st.wx : '';
    var fr = fk ? (st.rate || 1) : 0;
    if (fk !== cl.fxKind || Math.abs(fr - cl.fxRate) > 0.6) {
      cl.fxKind = fk;
      cl.fxRate = fr;
      fx.dirty = true;
    }
    if (cl.key !== st.key) {
      if (cl.key) cl.needBases = true;
      cl.key = st.key;
      cl.wantBases = st.bases;
      cl.cover = st.cover;
    }
  }
  function clReduced() {
    try { return w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }
  function clNarrow() {
    try { return w.matchMedia && w.matchMedia('(max-width:820px)').matches; } catch (e) { return false; }
  }
  function clBuild() {
    if (cl.built) return;
    var stage = byId('cloudStage');
    if (!stage) return;
    cl.built = true;
    cl.width = w.innerWidth || 1280;
    var world = doc.createElement('div');
    world.className = 'cl-world';
    stage.appendChild(world);
    cl.world = world;
    var bases = cl.wantBases || 10, b, j, n;
    var halfW = (w.innerWidth || 1280) / 2, spanY = Math.max(560, (w.innerHeight || 800) * 0.9);
    for (b = 0; b < bases; b++) {
      var base = doc.createElement('div');
      base.className = 'cl-base';
      // куча облаков только в боковых полях: слева и справа от колонки
      var side = (b % 2) ? 1 : -1;
      var bx = side * (halfW * 0.6 + Math.random() * halfW * 0.2);
      var by = (Math.random() - 0.5) * spanY;
      var bz = 256 - Math.random() * 512;
      base.style.transform = 'translateX(' + bx + 'px) translateY(' + by + 'px) translateZ(' + bz + 'px)';
      world.appendChild(base);
      n = 5 + Math.round(Math.random() * 10);
      for (j = 0; j < n; j++) {
        var layer = doc.createElement('div');
        layer.className = 'cl-layer';
        var x = (Math.random() - 0.5) * 102;
        var y = (Math.random() - 0.5) * 102;
        var z = 100 - Math.random() * 200;
        var a = Math.random() * 360;
        var s = 0.25 + Math.random();
        layer.__x = x; layer.__y = y; layer.__z = z; layer.__a = a; layer.__s = s;
        layer.__speed = 0.1 * Math.random() * (Math.random() < 0.5 ? 1 : -1);
        cl.layers.push(layer);
        base.appendChild(layer);
      }
    }
  }
  function clPlace(wx, wy) {
    var i, t;
    if (cl.world) {
      t = 'translateZ(40px) rotateX(' + wx.toFixed(2) + 'deg) rotateY(' + wy.toFixed(2) + 'deg)';
      cl.world.style.transform = t;
    }
    for (i = 0; i < cl.layers.length; i++) {
      var l = cl.layers[i];
      t = 'translateX(' + l.__x.toFixed(1) + 'px) translateY(' + l.__y.toFixed(1) + 'px) translateZ(' + l.__z.toFixed(1) + 'px)' +
        ' rotateY(' + (-wy).toFixed(2) + 'deg) rotateX(' + (-wx).toFixed(2) + 'deg)' +
        ' rotateZ(' + l.__a.toFixed(1) + 'deg) scale(' + l.__s.toFixed(2) + ')';
      l.style.transform = t;
    }
  }
  function clFrame(ts) {
    if (!cl.on) { cl.raf = 0; return; }
    if (ts - cl.last < 33) { cl.raf = w.requestAnimationFrame(clFrame); return; }
    var dt = cl.fxPrev ? Math.min(0.06, (ts - cl.fxPrev) / 1000) : 0.033;
    cl.fxPrev = ts;
    cl.last = ts;
    var t = (ts - cl.t0) / 1000;
    var i;
    var sp = cl.speed || 1;
    for (i = 0; i < cl.layers.length; i++) cl.layers[i].__a += cl.layers[i].__speed * sp;
    clPlace(Math.sin(t * 0.11 * sp) * 9, Math.sin(t * 0.07 * sp) * (cl.sway || 24));
    if (cl.fxKind) fxDraw(dt, t);
    cl.raf = w.requestAnimationFrame(clFrame);
  }
  function clStart() {
    if (cl.on) return;
    clBuild();
    if (!cl.world) return;
    cl.on = true;
    if (clReduced()) { clPlace(0, 0); return; }
    cl.t0 = (w.performance && w.performance.now) ? w.performance.now() : Date.now();
    cl.last = 0;
    if (!cl.raf) cl.raf = w.requestAnimationFrame(clFrame);
  }
  function clStop() {
    cl.on = false;
    if (cl.raf) { try { w.cancelAnimationFrame(cl.raf); } catch (e) {} cl.raf = 0; }
  }
  function clReset() {
    if (cl.world && cl.world.parentNode) cl.world.parentNode.removeChild(cl.world);
    cl.world = null;
    cl.layers = [];
    cl.built = false;
  }
  // ── Дождь и снег в боковых полях (canvas поверх облаков, маска та же) ──
  function fxX(W) {
    var half = W / 2, zone = half - 280;
    if (zone < 24) return Math.random() * W;
    var x = Math.random() * (zone + 30);
    return Math.random() < 0.5 ? x : W - x;
  }
  function fxSpawn() {
    fx.parts = [];
    if (!fx.ctx) return;
    fx.ctx.clearRect(0, 0, fx.W, fx.H);
    var kind = cl.fxKind;
    if (!kind) return;
    var rate = cl.fxRate || 1;
    var n = kind === 'rain'
      ? Math.max(90, Math.min(300, Math.round(90 + rate * 80)))
      : Math.max(70, Math.min(240, Math.round(70 + rate * 70)));
    var i, W = fx.W, H = fx.H, wnd = Math.min(16, cl.wind || 0);
    for (i = 0; i < n; i++) {
      if (kind === 'rain') {
        fx.parts.push({
          x: fxX(W), y: Math.random() * H,
          vy: 620 + Math.random() * 420,
          dx: 30 + wnd * 24 * (0.6 + Math.random() * 0.8),
          len: 9 + Math.random() * 15,
          a: 0.26 + Math.random() * 0.34
        });
      } else {
        fx.parts.push({
          x: fxX(W), y: Math.random() * H,
          vy: 32 + Math.random() * 56,
          r: 1 + Math.random() * 1.8,
          amp: 8 + Math.random() * 18,
          f: 0.6 + Math.random() * 1.1,
          ph: Math.random() * 6.283,
          a: 0.5 + Math.random() * 0.42,
          drift: wnd * 5 * (Math.random() - 0.2)
        });
      }
    }
  }
  function fxDraw(dt, t) {
    var g = fx.ctx;
    if (!g || !fx.W || !fx.H) return;
    var kind = cl.fxKind;
    g.clearRect(0, 0, fx.W, fx.H);
    if (!kind || !fx.parts.length) return;
    var W = fx.W, H = fx.H, p, i;
    var night = cl.sky === 'night', dusk = cl.sky === 'dusk';
    if (kind === 'rain') {
      g.lineWidth = 1;
      g.lineCap = 'round';
      for (i = 0; i < fx.parts.length; i++) {
        p = fx.parts[i];
        if (dt > 0) {
          p.y += p.vy * dt;
          p.x += p.dx * dt;
          if (p.y - p.len > H) { p.y = -p.len - Math.random() * 40; p.x = fxX(W); }
          if (p.x > W + 40) p.x -= W + 80;
        }
        g.strokeStyle = 'rgba(' + (night ? '178,200,234' : dusk ? '150,158,190' : '128,158,190') + ',' + p.a.toFixed(2) + ')';
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(p.x - p.dx * (p.len / p.vy), p.y - p.len);
        g.stroke();
      }
    } else {
      g.fillStyle = 'rgba(255,255,255,' + (night ? '0.72' : dusk ? '0.8' : '0.86') + ')';
      for (i = 0; i < fx.parts.length; i++) {
        p = fx.parts[i];
        if (dt > 0) {
          p.y += p.vy * dt;
          p.x += (p.drift + Math.sin((t || 0) * p.f + p.ph) * p.amp) * dt;
          if (p.y - p.r > H) { p.y = -p.r; p.x = fxX(W); }
          if (p.x < -10) p.x = W + 8;
          else if (p.x > W + 10) p.x = -8;
        }
        g.globalAlpha = p.a;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, 6.2832);
        g.fill();
      }
      g.globalAlpha = 1;
    }
  }
  function fxSync() {
    var box = byId('clouds');
    if (!box) return;
    var cv = byId('wxFx');
    if (!cv) {
      cv = doc.createElement('canvas');
      cv.id = 'wxFx';
      cv.setAttribute('aria-hidden', 'true');
      box.appendChild(cv);
    }
    var W = w.innerWidth || 1280, H = w.innerHeight || 800;
    var dpr = Math.min(1.5, w.devicePixelRatio || 1);
    if (fx.W !== W || fx.H !== H || fx.dpr !== dpr) {
      fx.W = W; fx.H = H; fx.dpr = dpr;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      fx.ctx = cv.getContext('2d');
      if (fx.ctx) fx.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      fx.dirty = true;
    }
    if (fx.dirty) {
      fx.dirty = false;
      fxSpawn();
      fxDraw(0, 0);
    }
  }
  function cloudsSync() {
    if (!isAirTheme() || clNarrow()) { clStop(); return; }
    var st = cloudState();
    clApplyState(st);
    if (cl.built && (Math.abs((w.innerWidth || 1280) - cl.width) > 240 || cl.needBases)) {
      clStop(); clReset();
    }
    cl.needBases = false;
    clBuild();
    fxSync();
    if (!cl.world) return;
    if (doc.hidden || clReduced()) { clStop(); clPlace(0, 0); fxDraw(0, 0); return; }
    cl.fxPrev = 0;
    clStart();
  }
  function cloudsInit() {
    cloudsSync();
    if (doc.addEventListener) doc.addEventListener('visibilitychange', cloudsSync);
    w.addEventListener('resize', cloudsSync);
    // раз в минуту: сменились сутки/погода — обновляем небо и облака
    try { w.setInterval(cloudsSync, 60000); } catch (e) {}
  }

  // ── Карточка для шаринга ────────────────────────────────────────────────
  var ACTS = {
    stroll: 'Неспешная прогулка', walk: 'Быстрая ходьба', run: 'Бег', bike: 'Велосипед',
    ski: 'Лыжи', sit: 'Сижу на лавочке', play: 'Активные игры'
  };
  var WIND_RU = ['С', 'СВ', 'В', 'ЮВ', 'Ю', 'ЮЗ', 'З', 'СЗ'];
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function clockOf(ms) {
    var d = new Date(ms || Date.now());
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function cleanItemName(n) { return String(n || '').split(' /')[0].split(' (')[0].trim(); }
  function isAirTheme() {
    return !!(w.__UteplinhoTheme && w.__UteplinhoTheme.get && w.__UteplinhoTheme.get() === 'air');
  }
  function outfitForCard() {
    var app = w.__app, st = app && app.st;
    if (!st || !st.rec) return null;
    var variants = st.rec.variants || [];
    var v = null, i;
    for (i = 0; i < variants.length; i++) if (variants[i].id === st.variant) v = variants[i];
    if (!v) v = variants[1] || variants[0];
    if (!v) return null;
    var person = st.who === 'kid' && v.child ? v.child : v.adult;
    if (!person) return null;
    var items = person.items || [];
    function byLayer(g) {
      return items.filter(function (it) { return it && it.layerGroup === g; })
        .sort(function (a, b) { return (a.layerIndex || 0) - (b.layerIndex || 0); })
        .map(function (it) { return cleanItemName(it.name); }).filter(Boolean);
    }
    function bySlots(slots) {
      return items.filter(function (it) { return it && slots.indexOf(it.slot) >= 0; })
        .map(function (it) { return cleanItemName(it.name); }).filter(Boolean);
    }
    var groups = [];
    var torso = byLayer('torso'), legs = byLayer('legs');
    var feet = bySlots(['feet', 'socks']);
    var head = bySlots(['head', 'neck', 'hands']);
    var acc = (person.accessories || []).map(function (it) { return cleanItemName(it.name); }).filter(Boolean);
    if (torso.length) groups.push({ k: 'ВЕРХ', v: torso.join(' · ') });
    if (legs.length) groups.push({ k: 'НИЗ', v: legs.join(' · ') });
    if (feet.length) groups.push({ k: 'ОБУВЬ', v: feet.join(' · ') });
    if (head.length) groups.push({ k: 'ГОЛОВА · ШЕЯ · РУКИ', v: head.join(' · ') });
    if (acc.length) groups.push({ k: 'С СОБОЙ', v: acc.join(' · ') });
    return { title: v.title || '', hint: v.hint || '', who: st.who === 'kid' ? 'kid' : 'adult', groups: groups };
  }
  function collectShare() {
    var app = w.__app, st = app && app.st;
    if (!st || !st.data || !st.data.metar || !st.rec) return null;
    var data = st.data, metar = data.metar, rec = st.rec;
    var place = data.place || st.place || {};
    var wx = metar.wx || {};
    var texts = Array.isArray(wx.text) ? wx.text.filter(Boolean) : [];
    var outfit = outfitForCard();
    return {
      place: place.name || place.display || '',
      region: [place.region, place.country].filter(Boolean).join(', '),
      tempC: metar.tempC,
      feels: rec.feels,
      cond: texts.join(', ') || cloudWord(metar.cover),
      windMs: metar.windMs,
      windDir: (metar.windDir != null && finite(Number(metar.windDir))) ? WIND_RU[Math.round(Number(metar.windDir) / 45) % 8] : '',
      gustMs: metar.gustMs,
      station: data.station && data.station.icao,
      live: !!data.live,
      updated: data.live ? ('METAR ' + clockOf(metar.ts)) : 'демо-сводка',
      variant: outfit,
      activity: ACTS[st.activity] || '',
      duration: ruMinutes(Math.max(5, Math.min(600, Number(st.duration) || 60))),
      endForecast: forecastAt(),
      kid: st.who === 'kid' && rec.kid ? rec.kid : null
    };
  }

  function wrapText(ctx, text, maxWidth) {
    var words = String(text || '').split(/\s+/).filter(Boolean);
    var lines = [], cur = '', i;
    if (!words.length) return [''];
    for (i = 0; i < words.length; i++) {
      var wd = words[i];
      var test = cur ? cur + ' ' + wd : wd;
      if (ctx.measureText(test).width <= maxWidth) { cur = test; continue; }
      if (cur) { lines.push(cur); cur = ''; }
      if (ctx.measureText(wd).width <= maxWidth) { cur = wd; continue; }
      var part = '';
      for (var c = 0; c < wd.length; c++) {
        if (part && ctx.measureText(part + wd[c]).width > maxWidth) { lines.push(part); part = wd[c]; }
        else part += wd[c];
      }
      cur = part;
    }
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }
  function cardMeta(info) {
    var meta = [info.activity, info.duration].filter(Boolean).join(' · ');
    if (info.variant && info.variant.who === 'kid' && info.kid) {
      meta += (meta ? ' · ' : '') + 'ребёнку ' + info.kid.age + ' ' +
        ruPlural(Math.floor(info.kid.age) || 1, ['год', 'года', 'лет']);
    }
    return meta;
  }
  function cardWind(info) {
    var s = 'ветер ' + fmtWind(info.windMs) + ' м/с' + (info.windDir ? ' ' + info.windDir : '');
    if (finite(info.gustMs) && finite(info.windMs) && info.gustMs > info.windMs + 1.5) {
      s += ', порывы до ' + fmtWind(info.gustMs) + ' м/с';
    }
    return s;
  }
  function cardEndLine(end, ascii) {
    var pre = end.tempEstimated ? (ascii ? '~ ' : '\u2248 ') : '';
    return pre + fmtTemp(end.tempC) + '°, ' + (end.cond || '—') +
      (finite(end.windMs) ? ' · ветер ' + fmtWind(end.windMs) + ' м/с' : '');
  }
  function cardDate() {
    var d = new Date();
    return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }) + ', ' + clockOf(d.getTime());
  }

  // ── Карточка «бумага» — для светлой темы (где карта) ────────────────────
  function drawCardLight(info) {
    var W = 1080, PAD = 64, CW = W - PAD * 2;
    var canvas = doc.createElement('canvas');
    var ctx = canvas.getContext('2d');
    var F = 'JBM, "JetBrains Mono", Consolas, "DejaVu Sans Mono", monospace';
    var FG = '#151513', MUT = '#62625c', LINE = '#9b9a92', WARM = '#9b5315', COLD = '#176a96', PAPER = '#f3f2ec';
    var i;

    // ── измерения ──
    var psize = 64;
    ctx.font = '700 ' + psize + 'px ' + F;
    while (psize > 34 && ctx.measureText(info.place).width > CW) {
      psize -= 2;
      ctx.font = '700 ' + psize + 'px ' + F;
    }
    var tempSize = 112;
    var tempStr = fmtTemp(info.tempC) + '°';
    ctx.font = '700 ' + tempSize + 'px ' + F;
    var colX = Math.max(PAD + ctx.measureText(tempStr).width + 44, PAD + 340);
    var colW = W - PAD - colX;
    var condLines, feelLines, windLines;
    ctx.font = '700 30px ' + F;
    condLines = wrapText(ctx, info.cond || '—', colW);
    ctx.font = '400 24px ' + F;
    feelLines = wrapText(ctx, 'ощущается ' + fmtTemp(info.feels) + '°', colW);
    windLines = wrapText(ctx, cardWind(info), colW);
    var meta = cardMeta(info);
    ctx.font = '400 24px ' + F;
    var metaLines = wrapText(ctx, meta, CW);
    var vTitle = (info.variant && info.variant.title) || '';
    ctx.font = '700 19px ' + F;
    var pillW = vTitle ? ctx.measureText(vTitle).width + 36 : 0;

    // ── вертикальная раскладка ──
    var headY = 56 + 26;
    var rule1Y = headY + 20 + 18;
    var placeY = rule1Y + 88;
    var regionY = placeY + 44;
    var tempTop = (info.region && info.region !== info.place ? regionY : placeY) + 34;
    var tempBase = tempTop + Math.round(tempSize * 0.82);
    var colBottom = tempTop + condLines.length * 40 + feelLines.length * 34 + windLines.length * 34;
    var weatherBottom = Math.max(tempBase + 8, colBottom);
    var rule2Y = weatherBottom + 26;
    var outfitHeadY = rule2Y + 58;
    var metaBaseline = outfitHeadY + 24 + 28;
    var y = metaBaseline + (metaLines.length - 1) * 36 + 26;

    var groups = (info.variant && info.variant.groups) || [];
    var rows = [];
    var ry = y + 4;
    for (i = 0; i < groups.length; i++) {
      ctx.font = '400 28px ' + F;
      var glines = wrapText(ctx, groups[i].v, CW - 250);
      rows.push({ k: groups[i].k, lines: glines, base: ry + 44, sep: ry });
      ry = ry + 44 + (glines.length - 1) * 40 + 24;
    }
    y = ry;

    var end = info.endForecast, endLines = [], blockTop = 0, blockH = 0, endLabelY = 0, endBaseY = 0;
    if (end) {
      ctx.font = '400 27px ' + F;
      endLines = wrapText(ctx, cardEndLine(end), CW - 56);
      blockTop = y + 24;
      endLabelY = blockTop + 46;
      endBaseY = endLabelY + 40;
      blockH = (endBaseY - blockTop) + (endLines.length - 1) * 38 + 26;
      y = blockTop + blockH;
    }
    var footLineY = y + 26;
    var footerY = footLineY + 32;
    var H = footerY + 40;
    canvas.width = W;
    canvas.height = H;
    ctx = canvas.getContext('2d');

    function dotLine(x1, x2, yy) {
      ctx.save();
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 1;
      if (ctx.setLineDash) ctx.setLineDash([2, 5]);
      ctx.beginPath();
      ctx.moveTo(x1, yy + 0.5);
      ctx.lineTo(x2, yy + 0.5);
      ctx.stroke();
      ctx.restore();
    }
    function eqLine(yy) {
      ctx.fillStyle = MUT;
      ctx.font = '400 22px ' + F;
      var ew = ctx.measureText('=').width || 13;
      var n = Math.max(10, Math.floor(CW / ew));
      ctx.fillText(new Array(n + 1).join('='), PAD, yy);
    }

    // ── бумага ──
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';

    // ── шапка ──
    ctx.font = '700 26px ' + F;
    ctx.fillStyle = FG;
    ctx.fillText('утеплиньо', PAD, headY);
    var bw = ctx.measureText('утеплиньо').width;
    ctx.fillRect(PAD, headY + 6, bw, 2);
    ctx.font = '400 20px ' + F;
    ctx.fillStyle = MUT;
    ctx.fillText('что надеть', PAD + bw + 16, headY);
    ctx.textAlign = 'right';
    ctx.fillText(cardDate(), W - PAD, headY);
    ctx.textAlign = 'left';

    eqLine(rule1Y);

    // ── город ──
    ctx.fillStyle = FG;
    ctx.font = '700 ' + psize + 'px ' + F;
    ctx.fillText(info.place, PAD, placeY);
    if (info.region && info.region !== info.place) {
      ctx.fillStyle = MUT;
      ctx.font = '400 24px ' + F;
      ctx.fillText(info.region, PAD, regionY);
    }

    // ── погода ──
    var tc = Number(info.tempC);
    ctx.fillStyle = (finite(tc) && tc < 0) ? COLD : WARM;
    ctx.font = '700 ' + tempSize + 'px ' + F;
    ctx.fillText(tempStr, PAD - 4, tempBase);
    var ty = tempTop;
    ctx.fillStyle = FG;
    ctx.font = '700 30px ' + F;
    for (i = 0; i < condLines.length; i++) { ty += 40; ctx.fillText(condLines[i], colX, ty); }
    ctx.fillStyle = MUT;
    ctx.font = '400 24px ' + F;
    for (i = 0; i < feelLines.length; i++) { ty += 34; ctx.fillText(feelLines[i], colX, ty); }
    for (i = 0; i < windLines.length; i++) { ty += 34; ctx.fillText(windLines[i], colX, ty); }

    eqLine(rule2Y);

    // ── одежда ──
    ctx.fillStyle = FG;
    ctx.font = '700 20px ' + F;
    ctx.fillText('ЧТО НАДЕТЬ', PAD, outfitHeadY);
    if (vTitle) {
      var px = W - PAD - pillW, py = outfitHeadY - 26;
      ctx.fillStyle = FG;
      ctx.fillRect(px, py, pillW, 36);
      ctx.fillStyle = PAPER;
      ctx.font = '700 19px ' + F;
      ctx.textAlign = 'center';
      ctx.fillText(vTitle, px + pillW / 2, py + 25);
      ctx.textAlign = 'left';
    }
    ctx.fillStyle = MUT;
    ctx.font = '400 24px ' + F;
    for (i = 0; i < metaLines.length; i++) ctx.fillText(metaLines[i], PAD, metaBaseline + i * 36);

    for (i = 0; i < rows.length; i++) {
      var row = rows[i];
      dotLine(PAD, W - PAD, row.sep);
      ctx.fillStyle = MUT;
      ctx.font = '700 17px ' + F;
      if ('letterSpacing' in ctx) ctx.letterSpacing = '1px';
      ctx.fillText(row.k, PAD, row.base - 2);
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      ctx.fillStyle = FG;
      ctx.font = '400 28px ' + F;
      for (var li = 0; li < row.lines.length; li++) ctx.fillText(row.lines[li], PAD + 230, row.base + li * 40);
    }

    // ── прогноз к концу прогулки ──
    if (end) {
      ctx.fillStyle = 'rgba(21,21,19,0.03)';
      ctx.fillRect(PAD, blockTop, CW, blockH);
      ctx.strokeStyle = FG;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(PAD + 0.75, blockTop + 0.75, CW - 1.5, blockH - 1.5);
      ctx.fillStyle = MUT;
      ctx.font = '700 18px ' + F;
      if ('letterSpacing' in ctx) ctx.letterSpacing = '1px';
      ctx.fillText('К КОНЦУ ПРОГУЛКИ', PAD + 28, endLabelY);
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      var when = 'через ' + ruMinutes(end.minutes) + ', ' + clockOf(end.targetMs) +
        (end.source === 'taf' ? '' : ' · оценка');
      ctx.font = '400 18px ' + F;
      ctx.textAlign = 'right';
      ctx.fillText(when, W - PAD - 28, endLabelY);
      ctx.textAlign = 'left';
      ctx.fillStyle = FG;
      ctx.font = '400 27px ' + F;
      for (i = 0; i < endLines.length; i++) ctx.fillText(endLines[i], PAD + 28, endBaseY + i * 38);
    }

    // ── подвал ──
    dotLine(PAD, W - PAD, footLineY);
    ctx.fillStyle = MUT;
    ctx.font = '400 20px ' + F;
    ctx.fillText('утеплиньо · weather.wf.md', PAD, footerY);
    if (info.station) {
      ctx.textAlign = 'right';
      ctx.fillText('Данные: ' + info.updated + ' · ' + info.station, W - PAD, footerY);
      ctx.textAlign = 'left';
    }
    return canvas;
  }

  // ── Карточка «ASCII» — для терминальной темы ────────────────────────────
  function asciiGlyph(cond) {
    var s = String(cond || '').toLowerCase();
    if (/снег|snow|метель|позем|крупа|снеж/.test(s)) return ['   .--.    ', '  (    ).  ', ' (_.--._)  ', ' *  *  *   '];
    if (/дожд|ливень|гроза|морос|rain|shower/.test(s)) return ['   .--.    ', '  (    ).  ', ' (_.--._)  ', ' / / / /   '];
    if (/ясно|солнеч|clear|sun/.test(s)) return ['   \\ | /   ', ' - ( ) -   ', '   / | \\   ', '           '];
    return ['   .--.    ', '  (    ).  ', ' (_.--._)  ', '           '];
  }
  function drawCardAscii(info) {
    var W = 1080;
    var canvas = doc.createElement('canvas');
    canvas.width = W;
    canvas.height = 10;
    var ctx = canvas.getContext('2d');
    var F = 'JBM, "JetBrains Mono", Consolas, "DejaVu Sans Mono", monospace';
    var BG = '#050806', GREEN = '#5dff8a', AMBER = '#ffb347', CYAN = '#5ad8ff', TXT = '#e6ffee', DIM = '#6f9480', PALE = '#b7d8c3';
    var FS = 23, LH = 33, BASE = 25;
    var i, k;
    ctx.font = '400 ' + FS + 'px ' + F;
    var cw = ctx.measureText('M').width || FS * 0.6;
    var PAD = 40;
    var cols = Math.max(40, Math.floor((W - PAD * 2) / cw));
    var gridW = cols * cw;
    var X0 = Math.round((W - gridW) / 2);
    var innerX = X0 + cw * 2;
    var rightPipeX = X0 + (cols - 1) * cw;
    var innerW = gridW - cw * 4 - cw * 0.5;

    function rep(ch, n) { return new Array(Math.max(0, n) + 1).join(ch); }

    var rows = [];
    function eqRow() { rows.push({ kind: 'eq', h: LH }); }
    function dashRow() { rows.push({ kind: 'dash', h: LH }); }
    function gap(h) { rows.push({ kind: 'gap', h: h }); }
    function textRow(lines, fn, h, base) {
      rows.push({ kind: 'text', h: h || lines * LH, lines: lines || 1, base: base == null ? BASE : base, fn: fn });
    }

    var groups = (info.variant && info.variant.groups) || [];
    var meta = cardMeta(info);
    var vTitle = (info.variant && info.variant.title) || '';
    var dateStr = cardDate();
    var tempStr = fmtTemp(info.tempC) + 'C';
    var condStr = String(info.cond || '—').toUpperCase();
    var feelStr = finite(Number(info.feels)) ? 'ощущается ' + fmtTemp(info.feels) + '°' : '';
    var windStr = cardWind(info);
    var glyph = asciiGlyph(info.cond);

    var glyphX = rightPipeX - cw * 12;
    var infoX = innerX + cw * 15;
    var infoW = Math.max(cw * 12, glyphX - infoX - cw * 2);
    ctx.font = '700 24px ' + F;
    var condLines = condStr ? wrapText(ctx, condStr, infoW) : [];
    ctx.font = '400 ' + FS + 'px ' + F;
    var feelLines = feelStr ? wrapText(ctx, feelStr, infoW) : [];
    var windLines = windStr ? wrapText(ctx, windStr, infoW) : [];
    var wxLineCount = Math.max(4, condLines.length + feelLines.length + windLines.length);
    var wxH = wxLineCount * LH + 10;

    // шапка
    eqRow();
    textRow(1, function (g, top, by) {
      g.textAlign = 'left';
      g.font = '700 ' + FS + 'px ' + F; g.fillStyle = GREEN;
      g.fillText('УТЕПЛИНЬО', innerX, by);
      g.font = '400 ' + (FS - 2) + 'px ' + F; g.fillStyle = DIM;
      g.fillText(':: что надеть', innerX + cw * 11, by);
      g.textAlign = 'right'; g.fillStyle = CYAN;
      g.fillText(dateStr, rightPipeX - cw, by);
      g.textAlign = 'left';
    });
    eqRow();
    gap(14);

    // город
    textRow(1, function (g, top, by) {
      g.textAlign = 'left';
      g.font = '700 40px ' + F; g.fillStyle = GREEN;
      g.fillText(String(info.place || '').toUpperCase(), innerX, by);
    }, 52, 38);
    if (info.region && info.region !== info.place) {
      textRow(1, function (g, top, by) {
        g.textAlign = 'left';
        g.font = '400 ' + FS + 'px ' + F; g.fillStyle = PALE;
        g.fillText(info.region, innerX, by);
      });
    }
    gap(10);

    // погода + ASCII-значок
    textRow(wxLineCount, function (g, top, by) {
      g.textAlign = 'left';
      g.font = '700 72px ' + F; g.fillStyle = AMBER;
      g.fillText(tempStr, innerX, top + 76);
      var cx = infoX, ly = by;
      g.font = '700 24px ' + F; g.fillStyle = TXT;
      for (var n = 0; n < condLines.length; n++) { g.fillText(condLines[n], cx, ly); ly += LH; }
      g.font = '400 ' + FS + 'px ' + F; g.fillStyle = PALE;
      for (n = 0; n < feelLines.length; n++) { g.fillText(feelLines[n], cx, ly); ly += LH; }
      for (n = 0; n < windLines.length; n++) { g.fillText(windLines[n], cx, ly); ly += LH; }
      g.font = '400 20px ' + F; g.fillStyle = AMBER;
      for (n = 0; n < glyph.length; n++) g.fillText(glyph[n], glyphX, top + BASE + 6 + n * 27);
    }, wxH, BASE);
    gap(8);
    dashRow();

    // одежда
    ctx.font = '700 ' + FS + 'px ' + F;
    var metaLines = meta ? wrapText(ctx, meta, innerW) : [];
    textRow(1, function (g, top, by) {
      g.textAlign = 'left';
      g.font = '700 ' + FS + 'px ' + F; g.fillStyle = CYAN;
      g.fillText('> ЧТО НАДЕТЬ', innerX, by);
      if (vTitle) {
        g.textAlign = 'right'; g.fillStyle = AMBER;
        g.font = '700 ' + (FS - 2) + 'px ' + F;
        g.fillText('[' + vTitle + ']', rightPipeX - cw, by);
        g.textAlign = 'left';
      }
    });
    if (metaLines.length) {
      textRow(metaLines.length, function (g, top, by) {
        g.textAlign = 'left';
        g.font = '400 ' + FS + 'px ' + F; g.fillStyle = PALE;
        for (var n = 0; n < metaLines.length; n++) g.fillText(metaLines[n], innerX, by + n * LH);
      });
    }
    for (i = 0; i < groups.length; i++) {
      dashRow();
      ctx.font = '400 ' + FS + 'px ' + F;
      var valLines = wrapText(ctx, groups[i].v, innerW - cw * 2);
      (function (grp, lines) {
        textRow(1, function (g, top, by) {
          g.textAlign = 'left';
          g.font = '700 ' + FS + 'px ' + F; g.fillStyle = GREEN;
          g.fillText('[' + grp.k + ']', innerX, by);
        });
        textRow(lines.length, function (g, top, by) {
          g.textAlign = 'left';
          g.font = '400 ' + FS + 'px ' + F; g.fillStyle = TXT;
          for (var n = 0; n < lines.length; n++) g.fillText(lines[n], innerX + cw * 2, by + n * LH);
        });
      })(groups[i], valLines);
    }

    // прогноз к концу прогулки
    var end = info.endForecast;
    if (end) {
      dashRow();
      var when = 'через ' + ruMinutes(end.minutes) + ', ' + clockOf(end.targetMs) + (end.source === 'taf' ? '' : ' · оценка');
      textRow(1, function (g, top, by) {
        g.textAlign = 'left';
        g.font = '700 ' + FS + 'px ' + F; g.fillStyle = CYAN;
        g.fillText('К КОНЦУ ПРОГУЛКИ', innerX, by);
        g.textAlign = 'right'; g.fillStyle = DIM;
        g.font = '400 ' + (FS - 3) + 'px ' + F;
        g.fillText(when, rightPipeX - cw, by);
        g.textAlign = 'left';
      });
      ctx.font = '400 ' + FS + 'px ' + F;
      var endLines = wrapText(ctx, cardEndLine(end, true), innerW - cw * 2);
      textRow(endLines.length, function (g, top, by) {
        g.textAlign = 'left';
        g.font = '400 ' + FS + 'px ' + F; g.fillStyle = TXT;
        for (var n = 0; n < endLines.length; n++) g.fillText(endLines[n], innerX + cw * 2, by + n * LH);
      });
    }

    // подвал
    dashRow();
    textRow(1, function (g, top, by) {
      g.textAlign = 'left';
      g.font = '400 ' + (FS - 3) + 'px ' + F; g.fillStyle = DIM;
      g.fillText('утеплиньо :: weather.wf.md', innerX, by);
      if (info.station) {
        g.textAlign = 'right';
        g.fillText('Данные: ' + info.updated + ' :: ' + info.station, rightPipeX - cw, by);
        g.textAlign = 'left';
      }
    });
    eqRow();

    var total = 0;
    for (i = 0; i < rows.length; i++) total += rows[i].h;
    var H = PAD + total + PAD;
    canvas.height = H;
    ctx = canvas.getContext('2d');

    // ── фон и сканлайны ──
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(93,255,138,0.025)';
    for (var sy = 0; sy < H; sy += 3) ctx.fillRect(0, sy, W, 1);

    // ── строки ──
    var y = PAD;
    for (var ri = 0; ri < rows.length; ri++) {
      var r = rows[ri];
      if (r.kind === 'eq' || r.kind === 'dash') {
        ctx.font = '700 ' + FS + 'px ' + F;
        ctx.textAlign = 'left';
        ctx.fillStyle = r.kind === 'eq' ? GREEN : DIM;
        ctx.fillText('+' + rep(r.kind === 'eq' ? '=' : '-', cols - 2) + '+', X0, y + BASE);
      } else if (r.kind === 'text') {
        ctx.font = '400 ' + FS + 'px ' + F;
        ctx.fillStyle = DIM;
        ctx.textAlign = 'left';
        for (k = 0; k < r.lines; k++) {
          var py = y + r.base + k * LH;
          ctx.fillText('|', X0, py);
          ctx.fillText('|', rightPipeX, py);
        }
        r.fn(ctx, y, y + r.base);
      }
      y += r.h;
    }
    return canvas;
  }

  function drawCard(info) {
    return isAirTheme() ? drawCardLight(info) : drawCardAscii(info);
  }

  // ── Шаринг ──────────────────────────────────────────────────────────────
  function shareFileName(info) {
    var s = String(info.place || 'погода').replace(/[\\/:*?"<>|]+/g, ' ').trim().replace(/\s+/g, '-');
    return 'uteplinho-' + (s || 'погода') + '.png';
  }
  function triggerDownload(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = doc.createElement('a');
    a.href = url;
    a.download = name;
    a.style.display = 'none';
    doc.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 5000);
  }
  function doShare(btn) {
    var info = collectShare();
    if (!info) return Promise.resolve(false);
    var label = btn && btn.querySelector ? btn.querySelector('span') : null;
    var old = label ? label.textContent : '';
    function restore() { if (label && old) label.textContent = old; if (btn) btn.disabled = false; }
    function done(msg) {
      if (!btn) return;
      if (label) label.textContent = msg;
      setTimeout(restore, 2200);
    }
    if (btn) { btn.disabled = true; if (label) label.textContent = 'Готовлю картинку…'; }
    var fontsReady = (doc.fonts && doc.fonts.ready) ? doc.fonts.ready : Promise.resolve();
    return fontsReady.catch(function () {}).then(function () {
      var canvas;
      try { canvas = drawCard(info); } catch (err) { restore(); return false; }
      return new Promise(function (resolve) {
        function finish(blob) {
          if (!blob) { restore(); resolve(false); return; }
          var name = shareFileName(info);
          var file = null;
          try { file = new File([blob], name, { type: 'image/png' }); } catch (e) {}
          var nav = w.navigator || {};
          var canNative = false;
          if (file && nav.canShare && nav.share) {
            try { canNative = nav.canShare({ files: [file] }); } catch (e2) { canNative = false; }
          }
          if (canNative) {
            try {
              nav.share({ files: [file] }).then(function () {
                if (btn) { done('Готово ✓'); } resolve(true);
              }).catch(function (err) {
                if (err && err.name === 'AbortError') { restore(); resolve(false); return; }
                triggerDownload(blob, name);
                done('Картинка сохранена');
                resolve(true);
              });
              return;
            } catch (e3) { /* падаем в скачивание */ }
          }
          triggerDownload(blob, name);
          done('Картинка сохранена');
          resolve(true);
        }
        if (canvas.toBlob) {
          canvas.toBlob(finish, 'image/png');
        } else {
          try {
            var b64 = canvas.toDataURL('image/png').split(',')[1];
            var bin = w.atob(b64);
            var arr = new Uint8Array(bin.length);
            for (var bi = 0; bi < bin.length; bi++) arr[bi] = bin.charCodeAt(bi);
            finish(new w.Blob([arr], { type: 'image/png' }));
          } catch (e4) { finish(null); }
        }
      });
    });
  }

  // ── Связывание с приложением ────────────────────────────────────────────
  function onResults() {
    var app = w.__app, st = app && app.st;
    if (!st || !st.rec || !st.data) return;
    var place = st.data.place || st.place;
    if (place && place.name) recordRecent(place);
    renderForecastEnd();
    renderShareRow();
    renderWxRibbon();
    cloudsSync();
  }
  function bindShare() {
    var btn = byId('shareBtn');
    if (!btn || btn.__bound) return;
    btn.__bound = true;
    btn.addEventListener('click', function () { doShare(btn); });
  }
  function observe() {
    var v = byId('variants');
    if (v && w.MutationObserver) {
      new MutationObserver(function () { onResults(); }).observe(v, { childList: true });
    }
  }
  function init() {
    bindRecent();
    renderRecent();
    bindShare();
    observe();
    observeTheme();
    cloudsInit();
    if (w.__app && w.__app.st && w.__app.st.rec) onResults();
    if (doc.fonts && doc.fonts.load) {
      try {
        doc.fonts.load('700 48px Tektur');
        doc.fonts.load('500 32px "Golos Text"');
        doc.fonts.load('700 32px JBM');
        doc.fonts.load('400 24px JBM');
      } catch (e) {}
    }
  }

  w.__UteplinhoExtras = {
    recent: loadRecent,
    clearRecent: function () { saveRecent([]); renderRecent(true); },
    forecastAt: forecastAt,
    collectShare: collectShare,
    buildCard: function () { var info = collectShare(); return info ? drawCard(info) : null; },
    share: function () { return doShare(byId('shareBtn')); }
  };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
