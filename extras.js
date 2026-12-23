// Дополнения к «ПО ПОГОДЕ»: недавние города, прогноз к концу прогулки,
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
    var bases = cl.wantBases || 10;
    // облака по всей ширине (а не только в боковых полях): стекло преломляет их за собой
    bases = Math.max(3, Math.round(bases * 1.4));
    var b, j, n;
    var halfW = (w.innerWidth || 1280) / 2, spanY = Math.max(560, (w.innerHeight || 800) * 0.9);
    for (b = 0; b < bases; b++) {
      var base = doc.createElement('div');
      base.className = 'cl-base';
      var bx = (Math.random() - 0.5) * halfW * 1.7;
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
  // ── Дождь и снег по всей ширине неба (стекло преломляет их за собой) ──
  function fxX(W) {
    return Math.random() * W;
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

  // ── Карточка в стиле темы «воздух»: небо с облаками + стеклянная панель ──
  var cardCloud = null;
  function cardCloudImg() {
    if (!cardCloud) {
      cardCloud = new w.Image();
      cardCloud.src = 'cloud.png?v=1';
    }
    return cardCloud;
  }
  function cardRoundRect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function paintCardSky(c, W, H) {
    var lg = c.createLinearGradient(0, 0, W * 0.35, H);
    lg.addColorStop(0, '#6fb2ee');
    lg.addColorStop(0.34, '#a8cff7');
    lg.addColorStop(0.67, '#dccff8');
    lg.addColorStop(1, '#f9d6c0');
    c.fillStyle = lg;
    c.fillRect(0, 0, W, H);

    function glow(cx, cy, rx, ry, rgb, a) {
      c.save();
      c.translate(cx, cy);
      c.scale(rx, ry);
      var rg = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      rg.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
      rg.addColorStop(0.64, 'rgba(' + rgb + ',0)');
      rg.addColorStop(1, 'rgba(' + rgb + ',0)');
      c.fillStyle = rg;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    }
    glow(W * 0.12, H * 0.05, W * 0.62, H * 0.30, '255,255,255', 0.70);
    glow(W * 0.88, H * 0.10, W * 0.55, H * 0.34, '96,165,250', 0.68);
    glow(W * 0.86, H * 0.86, W * 0.60, H * 0.32, '196,181,253', 0.62);
    glow(W * 0.10, H * 0.88, W * 0.52, H * 0.28, '253,186,136', 0.56);

    var img = cardCloudImg();
    var ready = !!(img && img.complete && img.naturalWidth > 0);
    var clouds = [
      { x: 0.04, y: 0.04, s: 0.74, a: 0.86, r: -0.10 },
      { x: 0.95, y: 0.05, s: 0.78, a: 0.82, r: 0.12 },
      { x: 0.24, y: 0.18, s: 0.78, a: 0.60, r: -0.04 },
      { x: 0.80, y: 0.22, s: 0.72, a: 0.55, r: 0.08 },
      { x: -0.03, y: 0.36, s: 0.56, a: 0.74, r: 0.04 },
      { x: 1.02, y: 0.42, s: 0.60, a: 0.76, r: -0.08 },
      { x: 0.22, y: 0.58, s: 0.68, a: 0.48, r: 0.06 },
      { x: 0.80, y: 0.66, s: 0.70, a: 0.50, r: -0.06 },
      { x: 0.01, y: 0.74, s: 0.62, a: 0.78, r: -0.05 },
      { x: 0.99, y: 0.80, s: 0.64, a: 0.76, r: 0.07 },
      { x: 0.16, y: 0.97, s: 0.64, a: 0.72, r: 0.05 },
      { x: 0.84, y: 0.98, s: 0.66, a: 0.72, r: -0.06 },
      { x: 0.50, y: 0.74, s: 0.80, a: 0.42, r: 0.02 }
    ];
    for (var i = 0; i < clouds.length; i++) {
      var cl = clouds[i];
      var size = W * cl.s;
      c.save();
      c.globalAlpha = cl.a;
      c.translate(W * cl.x, H * cl.y);
      c.rotate(cl.r || 0);
      if (ready) {
        c.drawImage(img, -size / 2, -size / 2, size, size);
      } else {
        for (var k = 0; k < 5; k++) {
          var px = (k - 2) * size * 0.13;
          var py = (k % 2 ? -size * 0.07 : size * 0.02);
          var pr = size * (0.17 + (k % 2) * 0.04);
          var pg = c.createRadialGradient(px, py, 0, px, py, pr);
          pg.addColorStop(0, 'rgba(255,255,255,0.85)');
          pg.addColorStop(0.6, 'rgba(255,255,255,0.45)');
          pg.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = pg;
          c.beginPath();
          c.arc(px, py, pr, 0, Math.PI * 2);
          c.fill();
        }
      }
      c.restore();
    }
  }

  function drawCardLight(info) {
    var W = 1080;
    var M = 72;
    var PADX = 48;
    var R = 26;
    var CX = M + PADX;
    var CW = W - CX * 2;
    var HEAD = 'Tektur, "Golos Text", "Segoe UI", sans-serif';
    var BODY = '"Golos Text", "Segoe UI", system-ui, sans-serif';
    var INK = '#10233c', INK2 = '#314962', MUT = '#526981';
    var ACCENT = '#0b7fb2', WARM = '#a9580c', COLD = '#1b6d9f';
    var LINE = 'rgba(16,35,60,0.13)';
    var LINE2 = 'rgba(16,35,60,0.12)';
    var SURFACE = 'rgba(255,255,255,0.40)';

    var scratch = doc.createElement('canvas');
    var mc = scratch.getContext('2d');
    function setFont(c, weight, size, fam) { c.font = weight + ' ' + size + 'px ' + fam; }
    function setSpace(c, v) { if ('letterSpacing' in c) c.letterSpacing = v; }
    function fitSize(c, text, weight, fam, maxW, start, min) {
      var s = start;
      while (s > min) {
        setFont(c, weight, s, fam);
        if (c.measureText(text).width <= maxW) break;
        s -= 2;
      }
      setFont(c, weight, s, fam);
      return s;
    }
    var i;

    // ── вертикальная раскладка (сначала измеряем) ──
    var y = M + 44;
    var headBase = y + 20;
    var line1 = y + 46;
    y = line1 + 28;

    var tempRaw = fmtTemp(info.tempC) + '°';
    var tempSize = fitSize(mc, tempRaw, 700, HEAD, 320, 116, 80);
    setFont(mc, 700, tempSize, HEAD);
    var tempStr = tempRaw;
    var tempW = mc.measureText(tempStr).width;

    var placeRaw = String(info.place || '—').toUpperCase();
    var placeSize = fitSize(mc, placeRaw, 700, HEAD, CW, 56, 30);
    setFont(mc, 700, placeSize, HEAD);
    var placeLines = [placeRaw];
    if (mc.measureText(placeRaw).width > CW) placeLines = wrapText(mc, placeRaw, CW);
    var placeTop = y;
    var placeLH = Math.round(placeSize * 1.06);
    var placeBaseOff = Math.round(placeSize * 0.80);
    y = placeTop + placeLines.length * placeLH + 4;

    var regionTxt = (info.region && info.region !== info.place) ? String(info.region) : '';
    var regionLines = [];
    if (regionTxt) {
      setFont(mc, 400, 21, BODY);
      regionLines = wrapText(mc, regionTxt, CW);
    }
    var regionTop = y;
    if (regionLines.length) y += regionLines.length * 30 + 2;
    y += 14;

    var colX = CX + Math.max(tempW + 40, 250);
    var colW = Math.max(240, CX + CW - colX);
    var colBlocks = [];
    setFont(mc, 700, 29, HEAD);
    var condLines = wrapText(mc, String(info.cond || '—'), colW);
    colBlocks.push({ lines: condLines, weight: 700, size: 29, fam: HEAD, lh: 38, color: INK, gap: 0 });
    if (finite(info.feels)) {
      setFont(mc, 500, 23, BODY);
      var feelLines = wrapText(mc, 'ощущается ' + fmtTemp(info.feels) + '°', colW);
      colBlocks.push({ lines: feelLines, weight: 500, size: 23, fam: BODY, lh: 31, color: INK2, gap: 4 });
    }
    if (finite(info.windMs)) {
      setFont(mc, 400, 21, BODY);
      var windLines = wrapText(mc, cardWind(info), colW);
      colBlocks.push({ lines: windLines, weight: 400, size: 21, fam: BODY, lh: 29, color: MUT, gap: 4 });
    }
    var rightH = 0;
    for (i = 0; i < colBlocks.length; i++) {
      rightH += colBlocks[i].gap + colBlocks[i].lines.length * colBlocks[i].lh;
    }
    var rowTop = y;
    var rowH = Math.max(Math.round(tempSize * 0.86), rightH);
    var tempBase = rowTop + Math.round(tempSize * 0.79);
    y = rowTop + rowH + 16;
    var line2 = y;
    y = line2 + 26;

    var outfitTop = y;
    var outfitBase = outfitTop + 22;
    var vTitle = (info.variant && info.variant.title) || '';
    var pillH = 30;
    setFont(mc, 700, 15, HEAD);
    setSpace(mc, '1.1px');
    var vTextW = vTitle ? mc.measureText(vTitle).width : 0;
    setSpace(mc, '0px');
    var pillW = vTitle ? Math.ceil(vTextW) + 30 : 0;
    y = outfitTop + 32 + 10;

    var metaTxt = cardMeta(info);
    var metaLines = [];
    if (metaTxt) {
      setFont(mc, 400, 20, BODY);
      metaLines = wrapText(mc, metaTxt, CW);
    }
    var metaTop = y;
    y += metaLines.length ? metaLines.length * 29 + 12 : 0;

    var groups = (info.variant && info.variant.groups) || [];
    var gLayout = [];
    for (i = 0; i < groups.length; i++) {
      setFont(mc, 500, 23, BODY);
      var glines = wrapText(mc, String(groups[i].v || '—'), CW - 44);
      if (!glines.length) glines = ['—'];
      var gH = 51 + glines.length * 32;
      gLayout.push({ k: groups[i].k, lines: glines, top: y, h: gH });
      y += gH + 10;
    }
    if (groups.length) y += 4;

    var end = info.endForecast;
    var endL = null;
    if (end) {
      var fTop = y + 2;
      var fPad = 22;
      var fPadX = 24;
      var innerW = CW - fPadX * 2;
      var endTempStr = (end.tempEstimated ? '\u2248 ' : '') + fmtTemp(end.tempC) + '°';
      setFont(mc, 700, 44, HEAD);
      var endTempW = mc.measureText(endTempStr).width;
      var endColX = Math.max(endTempW + 26, 160);
      var endColW = Math.max(220, innerW - endColX);
      var endCond = String(end.cond || '').trim();
      var endCondLines = [];
      if (endCond) {
        setFont(mc, 600, 20, BODY);
        endCondLines = wrapText(mc, endCond, endColW);
      }
      var endWindLines = [];
      if (finite(end.windMs)) {
        setFont(mc, 400, 19, BODY);
        endWindLines = wrapText(mc, 'ветер ' + fmtWind(end.windMs) + ' м/с', endColW);
      }
      var endRightH = endCondLines.length * 28 + (endWindLines.length ? 2 + endWindLines.length * 26 : 0);
      var endMainH = Math.max(42, endRightH);
      var endH = fPad + 18 + 10 + endMainH + 18;
      var endLabelBase = fTop + fPad + 13;
      var when = 'через ' + ruMinutes(end.minutes) + ', ' + clockOf(end.targetMs) +
        (end.source === 'taf' ? '' : ' · оценка');
      var whenSize = 16;
      setFont(mc, 400, whenSize, BODY);
      var labelW = 172;
      setFont(mc, 400, 14, HEAD);
      setSpace(mc, '1.2px');
      labelW = mc.measureText('К КОНЦУ ПРОГУЛКИ').width;
      setSpace(mc, '0px');
      while (whenSize > 12) {
        setFont(mc, 400, whenSize, BODY);
        if (mc.measureText(when).width <= innerW - labelW - 24) break;
        whenSize -= 1;
      }
      endL = {
        top: fTop, h: endH, labelBase: endLabelBase, whenBase: endLabelBase, whenSize: whenSize, when: when,
        mainTop: fTop + fPad + 18 + 10, tempStr: endTempStr, tempBase: fTop + fPad + 18 + 10 + 36,
        colX: fPadX + endColX, condLines: endCondLines, windLines: endWindLines
      };
      y = fTop + endH;
    }

    var footLine = y + 24;
    var footBase = footLine + 26;
    var panelBottom = footBase + 34;
    var H = panelBottom + M;
    y = 0;

    // ── рисуем ──
    var canvas = doc.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');

    var bg = doc.createElement('canvas');
    bg.width = W;
    bg.height = H;
    var bc = bg.getContext('2d');
    paintCardSky(bc, W, H);
    ctx.drawImage(bg, 0, 0);

    // стеклянная панель: тень, размытое небо под ней, светлая вуаль и тонкая рамка
    var panelX = M, panelY = M, panelW = W - M * 2, panelH = H - M * 2;
    ctx.save();
    ctx.shadowColor = 'rgba(18,42,78,0.34)';
    ctx.shadowBlur = 46;
    ctx.shadowOffsetY = 20;
    ctx.fillStyle = 'rgba(250,252,255,0.58)';
    cardRoundRect(ctx, panelX, panelY, panelW, panelH, R);
    ctx.fill();
    ctx.restore();

    ctx.save();
    cardRoundRect(ctx, panelX, panelY, panelW, panelH, R);
    ctx.clip();
    var over = 60;
    try { ctx.filter = 'blur(8px)'; } catch (e1) {}
    ctx.drawImage(bg, -over / 2, -over / 2, W + over, H + over);
    try { ctx.filter = 'none'; } catch (e2) {}
    var glass = ctx.createLinearGradient(0, panelY, 0, panelY + panelH);
    glass.addColorStop(0, 'rgba(250,252,255,0.58)');
    glass.addColorStop(0.55, 'rgba(249,252,255,0.52)');
    glass.addColorStop(1, 'rgba(247,251,255,0.49)');
    ctx.fillStyle = glass;
    ctx.fillRect(panelX, panelY, panelW, panelH);
    ctx.restore();

    cardRoundRect(ctx, panelX, panelY, panelW, panelH, R);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.stroke();

    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    function hline(yy) {
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(CX, yy + 0.5);
      ctx.lineTo(CX + CW, yy + 0.5);
      ctx.stroke();
    }

    // шапка
    ctx.fillStyle = ACCENT;
    ctx.fillRect(CX, headBase - 15, 9, 9);
    setFont(ctx, 700, 26, HEAD);
    setSpace(ctx, '1.2px');
    ctx.fillStyle = INK;
    ctx.fillText('ПО ПОГОДЕ', CX + 18, headBase);
    setSpace(ctx, '0px');
    setFont(ctx, 400, 19, BODY);
    ctx.fillStyle = MUT;
    ctx.textAlign = 'right';
    ctx.fillText(cardDate(), W - M - PADX, headBase);
    ctx.textAlign = 'left';
    hline(line1);

    // город
    ctx.fillStyle = INK;
    setFont(ctx, 700, placeSize, HEAD);
    for (i = 0; i < placeLines.length; i++) {
      ctx.fillText(placeLines[i], CX, placeTop + i * placeLH + placeBaseOff);
    }
    if (regionLines.length) {
      setFont(ctx, 400, 21, BODY);
      ctx.fillStyle = MUT;
      for (i = 0; i < regionLines.length; i++) ctx.fillText(regionLines[i], CX, regionTop + i * 30 + 23);
    }

    // погода
    ctx.fillStyle = (finite(Number(info.tempC)) && Number(info.tempC) < 0) ? COLD : WARM;
    setFont(ctx, 700, tempSize, HEAD);
    ctx.fillText(tempStr, CX, tempBase);
    var cy = rowTop;
    for (i = 0; i < colBlocks.length; i++) {
      var cb = colBlocks[i];
      cy += cb.gap;
      setFont(ctx, cb.weight, cb.size, cb.fam);
      ctx.fillStyle = cb.color;
      var baseOff = Math.round(cb.lh * 0.72);
      for (var li = 0; li < cb.lines.length; li++) {
        ctx.fillText(cb.lines[li], colX, cy + baseOff + li * cb.lh);
      }
      cy += cb.lines.length * cb.lh;
    }
    hline(line2);

    // одежда: заголовок, вариант, мета
    ctx.fillStyle = ACCENT;
    ctx.fillRect(CX, outfitTop + 11, 8, 8);
    setFont(ctx, 700, 19, HEAD);
    setSpace(ctx, '1.5px');
    ctx.fillStyle = INK;
    ctx.fillText('ЧТО НАДЕТЬ', CX + 18, outfitBase);
    setSpace(ctx, '0px');
    if (vTitle) {
      var pillX = CX + CW - pillW;
      cardRoundRect(ctx, pillX, outfitTop, pillW, pillH, 7);
      ctx.fillStyle = '#173250';
      ctx.fill();
      setFont(ctx, 700, 15, HEAD);
      setSpace(ctx, '1.1px');
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(vTitle, pillX + pillW / 2 + 0.5, outfitTop + 20);
      ctx.textAlign = 'left';
      setSpace(ctx, '0px');
    }
    if (metaLines.length) {
      setFont(ctx, 400, 20, BODY);
      ctx.fillStyle = MUT;
      for (i = 0; i < metaLines.length; i++) ctx.fillText(metaLines[i], CX, metaTop + i * 29 + 21);
    }

    for (i = 0; i < gLayout.length; i++) {
      var gg = gLayout[i];
      cardRoundRect(ctx, CX, gg.top, CW, gg.h, 12);
      ctx.fillStyle = SURFACE;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = LINE2;
      ctx.stroke();
      setFont(ctx, 400, 14, HEAD);
      setSpace(ctx, '1px');
      ctx.fillStyle = MUT;
      ctx.fillText(String(gg.k || '').toUpperCase(), CX + 22, gg.top + 16 + 13);
      setSpace(ctx, '0px');
      setFont(ctx, 500, 23, BODY);
      ctx.fillStyle = INK;
      for (var gj = 0; gj < gg.lines.length; gj++) {
        ctx.fillText(gg.lines[gj], CX + 22, gg.top + 62 + gj * 32);
      }
    }

    if (endL) {
      var e = endL;
      cardRoundRect(ctx, CX, e.top, CW, e.h, 12);
      ctx.fillStyle = SURFACE;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = LINE2;
      ctx.stroke();
      setFont(ctx, 400, 14, HEAD);
      setSpace(ctx, '1.2px');
      ctx.fillStyle = MUT;
      ctx.fillText('К КОНЦУ ПРОГУЛКИ', CX + 24, e.labelBase);
      setSpace(ctx, '0px');
      setFont(ctx, 400, e.whenSize, BODY);
      ctx.fillStyle = MUT;
      ctx.textAlign = 'right';
      ctx.fillText(e.when, CX + CW - 24, e.whenBase);
      ctx.textAlign = 'left';
      setFont(ctx, 700, 44, HEAD);
      ctx.fillStyle = INK;
      ctx.fillText(e.tempStr, CX + 24, e.tempBase);
      var ey = e.mainTop;
      if (e.condLines.length) {
        setFont(ctx, 600, 20, BODY);
        ctx.fillStyle = INK;
        for (i = 0; i < e.condLines.length; i++) ctx.fillText(e.condLines[i], CX + e.colX, ey + 22 + i * 28);
        ey += e.condLines.length * 28;
      }
      if (e.windLines.length) {
        ey += 2;
        setFont(ctx, 400, 19, BODY);
        ctx.fillStyle = MUT;
        for (i = 0; i < e.windLines.length; i++) ctx.fillText(e.windLines[i], CX + e.colX, ey + 20 + i * 26);
      }
    }

    // подвал
    hline(footLine);
    setFont(ctx, 500, 17, BODY);
    ctx.fillStyle = MUT;
    ctx.fillText('ПО ПОГОДЕ · что надеть', CX, footBase);
    if (info.station) {
      setFont(ctx, 400, 16, BODY);
      ctx.textAlign = 'right';
      ctx.fillText('Данные: ' + info.updated + ' · ' + info.station, CX + CW, footBase);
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
      g.fillText('ПО ПОГОДЕ', innerX, by);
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
      g.fillText('по погоде :: weather.wf.md', innerX, by);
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
    return 'po_pogode-' + (s || 'погода') + '.png';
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
  function prepareCardAssets() {
    var jobs = [];
    if (doc.fonts && doc.fonts.load) {
      var wants = [
        '700 60px Tektur', '400 16px Tektur',
        '400 24px "Golos Text"', '500 24px "Golos Text"', '600 24px "Golos Text"',
        '400 24px JBM', '700 24px JBM'
      ];
      for (var i = 0; i < wants.length; i++) {
        try {
          var pr = doc.fonts.load(wants[i]);
          if (pr && pr.catch) jobs.push(pr.catch(function () {}));
        } catch (e) {}
      }
    }
    var img = cardCloudImg();
    if (img && !img.complete) {
      jobs.push(new Promise(function (resolve) {
        var done = false;
        function fin() { if (!done) { done = true; resolve(); } }
        try { img.addEventListener('load', fin); img.addEventListener('error', fin); } catch (e) {}
        setTimeout(fin, 1500);
      }));
    }
    var ready = (doc.fonts && doc.fonts.ready) ? doc.fonts.ready.catch(function () {}) : Promise.resolve();
    jobs.unshift(ready);
    return Promise.all(jobs);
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
    return prepareCardAssets().then(function () {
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
    cardCloudImg();
    observe();
    observeTheme();
    cloudsInit();
    if (w.__app && w.__app.st && w.__app.st.rec) onResults();
    if (doc.fonts && doc.fonts.load) {
      try {
        doc.fonts.load('700 48px Tektur');
        doc.fonts.load('400 16px Tektur');
        doc.fonts.load('400 24px "Golos Text"');
        doc.fonts.load('500 32px "Golos Text"');
        doc.fonts.load('600 24px "Golos Text"');
        doc.fonts.load('700 32px JBM');
        doc.fonts.load('400 24px JBM');
        doc.fonts.load('700 24px JBM');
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
