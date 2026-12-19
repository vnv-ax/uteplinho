// Дополнения к «Утеплиньо»: недавние города, прогноз к концу прогулки,
// карточка для шаринга и инициализация кнопки «Ещё» в словаре.
(function (w) {
  'use strict';

  var doc = w.document;
  var RECENT_KEY = 'uteplinho.recent.v1';
  var RECENT_MAX = 6;
  var lastFe = '';
  var lastRecentHtml = '';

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
  function renderRecent(force) {
    var box = byId('recent');
    if (!box) return;
    var list = loadRecent();
    if (!list.length) {
      if (!box.hidden || lastRecentHtml) { box.hidden = true; box.innerHTML = ''; lastRecentHtml = ''; }
      return;
    }
    var html = '<span class="recent-lab">Недавние</span><div class="recent-list">' +
      list.map(function (p, i) {
        return '<button type="button" class="recent-chip" data-i="' + i + '" title="' + esc(p.display || p.name) + '">' + esc(p.name) + '</button>';
      }).join('') + '</div>';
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
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function drawCard(info) {
    var W = 1080, PAD = 72, CW = W - PAD * 2;
    var canvas = doc.createElement('canvas');
    canvas.width = W;
    canvas.height = 1350;
    var ctx = canvas.getContext('2d');
    var F_BODY = '"Golos Text", "Segoe UI", system-ui, sans-serif';
    var F_HEAD = 'Tektur, "Golos Text", "Segoe UI", system-ui, sans-serif';

    // ── измерения ──
    var psize = 78;
    ctx.font = '700 ' + psize + 'px ' + F_HEAD;
    while (psize > 44 && ctx.measureText(info.place).width > CW) {
      psize -= 4;
      ctx.font = '700 ' + psize + 'px ' + F_HEAD;
    }
    var placeW = ctx.measureText(info.place).width;
    var meta = [info.activity, info.duration].filter(Boolean).join(' · ');
    if (info.variant && info.variant.who === 'kid' && info.kid) {
      meta += (meta ? ' · ' : '') + 'ребёнку ' + info.kid.age + ' ' +
        ruPlural(Math.floor(info.kid.age) || 1, ['год', 'года', 'лет']);
    }
    ctx.font = '500 28px ' + F_BODY;
    var metaLines = wrapText(ctx, meta, CW);
    var groups = (info.variant && info.variant.groups) || [];
    var rows = [], i;
    for (i = 0; i < groups.length; i++) {
      ctx.font = '500 32px ' + F_BODY;
      rows.push({ k: groups[i].k, lines: wrapText(ctx, groups[i].v, CW - 274) });
    }
    // заголовок варианта
    var vTitle = (info.variant && info.variant.title) || '';
    ctx.font = '700 24px ' + F_BODY;
    var pillW = vTitle ? ctx.measureText(vTitle).width + 40 : 0;

    // ── вертикальная раскладка ──
    var brandY = 96;
    var placeY = 224;
    var regionY = placeY + 56;
    var tempTop = regionY + 46;
    var tempSize = 148;
    var tempBase = tempTop + Math.round(tempSize * 0.8);
    var condBase = tempBase - 102;
    var feelBase = condBase + 52;
    var windBase = feelBase + 44;
    var weatherBottom = Math.max(tempTop + tempSize, windBase + 12);
    var dividerY = weatherBottom + 34;
    var outfitHeadY = dividerY + 68;
    var metaBase = outfitHeadY + 54;
    var y = metaBase + (metaLines.length - 1) * 40 + 56;
    var layoutRows = [];
    for (i = 0; i < rows.length; i++) {
      ctx.font = '500 32px ' + F_BODY;
      var wrapped = wrapText(ctx, groups[i].v, CW - 274);
      layoutRows.push({ k: rows[i].k, lines: wrapped, base: y });
      y += (wrapped.length - 1) * 46 + 54;
    }
    var end = info.endForecast, endLines = [], endBaseY = 0, blockTop = 0, blockH = 0;
    if (end) {
      ctx.font = '500 30px ' + F_BODY;
      var ft = (end.tempEstimated ? '\u2248 ' : '') + fmtTemp(end.tempC) + '°, ' + (end.cond || '—') +
        (finite(end.windMs) ? ' · ветер ' + fmtWind(end.windMs) + ' м/с' : '');
      endLines = wrapText(ctx, ft, CW - 72);
      blockTop = y - 6;
      blockH = 36 + 30 + 10 + endLines.length * 42 + 26;
      endBaseY = blockTop + 36 + 30 + 10 + 28;
      y = blockTop + blockH;
      end.h = blockH;
    }
    var footerY = y + 54;
    var H = footerY + 56;
    canvas.height = H;

    // ── фон ──
    var g = ctx.createLinearGradient(0, 0, W * 0.4, H);
    g.addColorStop(0, '#0a1424');
    g.addColorStop(0.55, '#0f2238');
    g.addColorStop(1, '#16344f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    var r1 = ctx.createRadialGradient(W - 60, -40, 0, W - 60, -40, 640);
    r1.addColorStop(0, 'rgba(56,189,248,0.34)');
    r1.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = r1;
    ctx.fillRect(0, 0, W, Math.min(H, 780));
    var r2 = ctx.createRadialGradient(40, H - 60, 0, 40, H - 60, 660);
    r2.addColorStop(0, 'rgba(125,211,252,0.18)');
    r2.addColorStop(1, 'rgba(125,211,252,0)');
    ctx.fillStyle = r2;
    ctx.fillRect(0, Math.max(0, H - 760), W, 760);
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (var gy = 120; gy < H; gy += 54) {
      for (var gx = 36; gx < W; gx += 54) {
        ctx.beginPath();
        ctx.arc(gx + ((Math.floor(gy / 54) % 2) ? 27 : 0), gy, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    var topLine = ctx.createLinearGradient(0, 0, W, 0);
    topLine.addColorStop(0, 'rgba(56,189,248,0)');
    topLine.addColorStop(0.5, 'rgba(56,189,248,0.9)');
    topLine.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = topLine;
    ctx.fillRect(0, 0, W, 6);

    // ── шапка ──
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#38bdf8';
    roundRect(ctx, PAD, brandY - 24, 14, 14, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 30px ' + F_HEAD;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
    ctx.fillText('УТЕПЛИНЬО', PAD + 28, brandY);
    var brandW = ctx.measureText('УТЕПЛИНЬО').width;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.fillStyle = 'rgba(186,214,238,0.72)';
    ctx.font = '500 24px ' + F_BODY;
    ctx.fillText('· что надеть', PAD + 28 + brandW + 16, brandY);
    var d = new Date();
    var dateStr = d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }) + ', ' + clockOf(d.getTime());
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(186,214,238,0.78)';
    ctx.font = '500 26px ' + F_BODY;
    ctx.fillText(dateStr, W - PAD, brandY);
    ctx.textAlign = 'left';

    // ── город ──
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 ' + psize + 'px ' + F_HEAD;
    ctx.fillText(info.place, PAD - 2, placeY);
    if (info.region && info.region !== info.place) {
      ctx.fillStyle = 'rgba(163,190,214,0.92)';
      ctx.font = '500 30px ' + F_BODY;
      ctx.fillText(info.region, PAD, regionY);
    }

    // ── погода ──
    var tg = ctx.createLinearGradient(0, tempTop, 0, tempBase);
    tg.addColorStop(0, '#ffffff');
    tg.addColorStop(1, '#9fdcff');
    ctx.fillStyle = tg;
    ctx.font = '700 ' + tempSize + 'px ' + F_HEAD;
    var tempStr = fmtTemp(info.tempC) + '°';
    ctx.fillText(tempStr, PAD - 4, tempBase);
    var tempW = ctx.measureText(tempStr).width;
    var colX = Math.max(PAD + tempW + 52, PAD + 380);
    var condStr = info.cond || '—';
    ctx.fillStyle = '#f1f9ff';
    ctx.font = '700 38px ' + F_BODY;
    ctx.fillText(condStr, colX, condBase);
    ctx.fillStyle = 'rgba(186,214,238,0.95)';
    ctx.font = '500 30px ' + F_BODY;
    ctx.fillText('ощущается ' + fmtTemp(info.feels) + '°', colX, feelBase);
    var windStr = 'ветер ' + fmtWind(info.windMs) + ' м/с' + (info.windDir ? ' ' + info.windDir : '');
    if (finite(info.gustMs) && finite(info.windMs) && info.gustMs > info.windMs + 1.5) {
      windStr += ', порывы до ' + fmtWind(info.gustMs) + ' м/с';
    }
    ctx.fillText(windStr, colX, windBase);

    // ── разделитель ──
    var dg = ctx.createLinearGradient(PAD, 0, W - PAD, 0);
    dg.addColorStop(0, 'rgba(125,211,252,0.55)');
    dg.addColorStop(1, 'rgba(125,211,252,0.05)');
    ctx.fillStyle = dg;
    ctx.fillRect(PAD, dividerY, CW, 2);

    // ── одежда: заголовок ──
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '700 26px ' + F_BODY;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
    ctx.fillText('ЧТО НАДЕТЬ', PAD, outfitHeadY);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    if (vTitle) {
      var px = W - PAD - pillW, py = outfitHeadY - 30;
      ctx.fillStyle = 'rgba(56,189,248,0.16)';
      roundRect(ctx, px, py, pillW, 44, 22);
      ctx.fill();
      ctx.strokeStyle = 'rgba(125,211,252,0.5)';
      ctx.lineWidth = 2;
      roundRect(ctx, px, py, pillW, 44, 22);
      ctx.stroke();
      ctx.fillStyle = '#d6efff';
      ctx.font = '700 22px ' + F_BODY;
      ctx.textAlign = 'center';
      ctx.fillText(vTitle, px + pillW / 2, py + 30);
      ctx.textAlign = 'left';
    }
    ctx.fillStyle = 'rgba(163,190,214,0.92)';
    ctx.font = '500 27px ' + F_BODY;
    for (i = 0; i < metaLines.length; i++) ctx.fillText(metaLines[i], PAD, metaBase + i * 40);

    // ── одежда: строки ──
    for (i = 0; i < layoutRows.length; i++) {
      var row = layoutRows[i];
      if (i > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.075)';
        ctx.fillRect(PAD, row.base - 38, CW, 2);
      }
      ctx.fillStyle = 'rgba(140,168,194,0.95)';
      ctx.font = '700 21px ' + F_BODY;
      if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px';
      // подпись строки: если длинная — в две строки
      var lab = wrapText(ctx, row.k, 230);
      ctx.fillText(lab[0], PAD, row.base - 2);
      if (lab[1]) ctx.fillText(lab[1], PAD, row.base + 26);
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      ctx.fillStyle = '#f2f8ff';
      ctx.font = '500 32px ' + F_BODY;
      for (var li = 0; li < row.lines.length; li++) ctx.fillText(row.lines[li], PAD + 258, row.base + li * 46);
    }

    // ── прогноз к концу прогулки ──
    if (end) {
      ctx.fillStyle = 'rgba(255,255,255,0.065)';
      roundRect(ctx, PAD, blockTop, CW, blockH, 26);
      ctx.fill();
      ctx.strokeStyle = 'rgba(125,211,252,0.26)';
      ctx.lineWidth = 2;
      roundRect(ctx, PAD, blockTop, CW, blockH, 26);
      ctx.stroke();
      var bh = blockTop + 36 + 24;
      ctx.fillStyle = '#7dd3fc';
      ctx.font = '700 24px ' + F_BODY;
      if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
      ctx.fillText('К КОНЦУ ПРОГУЛКИ', PAD + 36, bh);
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      var when = 'через ' + ruMinutes(end.minutes) + ', ' + clockOf(end.targetMs) +
        (end.source === 'taf' ? '' : ' · оценка');
      ctx.fillStyle = 'rgba(163,190,214,0.92)';
      ctx.font = '500 24px ' + F_BODY;
      ctx.textAlign = 'right';
      ctx.fillText(when, W - PAD - 36, bh);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#eaf5ff';
      ctx.font = '600 31px ' + F_BODY;
      for (i = 0; i < endLines.length; i++) ctx.fillText(endLines[i], PAD + 36, endBaseY + i * 42);
    }

    // ── подвал ──
    ctx.fillStyle = 'rgba(124,147,171,0.9)';
    ctx.font = '500 23px ' + F_BODY;
    ctx.fillText('Утеплиньо · weather.wf.md', PAD, footerY);
    if (info.station) {
      ctx.textAlign = 'right';
      ctx.fillText('Данные: ' + info.updated + ' · ' + info.station, W - PAD, footerY);
      ctx.textAlign = 'left';
    }
    return canvas;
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
  function shareText(info) {
    var parts = [info.place + ': ' + fmtTemp(info.tempC) + '°, ' + (info.cond || '')];
    if (info.variant && info.variant.groups.length) {
      parts.push('Надеть: ' + info.variant.groups.map(function (g) { return g.k + ' — ' + g.v; }).join('; '));
    }
    return parts.join('\n') + '\n— Утеплиньо';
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
              nav.share({ files: [file], title: 'Утеплиньо — что надеть', text: shareText(info) }).then(function () {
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
    if (w.__app && w.__app.st && w.__app.st.rec) onResults();
    if (doc.fonts && doc.fonts.load) {
      try {
        doc.fonts.load('700 48px Tektur');
        doc.fonts.load('500 32px "Golos Text"');
        doc.fonts.load('700 32px JBM');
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
