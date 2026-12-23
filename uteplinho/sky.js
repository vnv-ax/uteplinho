// Живое небо светлой темы «Утеплиньо».
// Canvas 2D без библиотек и картинок: объёмные облака рисуются процедурно,
// три слоя глубины с параллаксом от курсора, дождь / снег / град, гроза с молниями,
// туман, солнце, луна и звёзды. Всё зависит от сводки и прогноза.
// Проверить любую погоду: ?sky=clear|partly|cloudy|overcast|rain|storm|snow|fog (+ &night или &dusk).
(function (w) {
  'use strict';

  var doc = w.document;
  var rootEl = doc.documentElement;
  var COVER = { SKC: 0, CLR: 0, NSC: 0, NCD: 0, CAVOK: 0, FEW: 0.2, SCT: 0.45, BKN: 0.75, OVC: 1, VV: 1 };

  var mode = 'now';           // 'now' — по сводке, 'end' — прогноз к концу прогулки
  var back, bg, front, fg;    // canvas за панелью и перед ней
  var W = 0, H = 0, dpr = 1, narrow = false;
  var raf = 0, running = false, lastTs = 0, clock = 0;
  var lite = false, slow = 0, frames = 0;   // слабое устройство — рисуем в меньшем разрешении
  var sprites = null, buildQueue = [];
  var clouds = [], deck = [], wisps = [], fogBanks = [], stars = [];
  var drops = [], flakes = [], splashes = [];
  var flake = null;
  var target = null;          // целевое состояние погоды
  var cur = null;             // плавно догоняющее его текущее
  var pal = null;             // текущая палитра
  var mouse = { x: 0, y: 0, tx: 0, ty: 0, px: -1, py: -1 };
  var bolt = null, flashT = 9, nextBolt = 2.5, flashX = 0.2, flashY = 0.2, flashK = 1, flashOn = false;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function num(v, d) { var n = Number(v); return v !== null && v !== '' && isFinite(n) ? n : d; }
  function seeded(seed) {
    var s = seed % 2147483647 || 1;
    return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  }
  function mq(q) { try { return w.matchMedia && w.matchMedia(q).matches; } catch (e) { return false; } }
  function reduced() { return mq('(prefers-reduced-motion: reduce)'); }
  function isAir() { return rootEl.getAttribute('data-theme') === 'air'; }
  function makeCanvas(cw, ch) {
    var c = doc.createElement('canvas');
    c.width = Math.max(1, cw); c.height = Math.max(1, ch);
    return c;
  }

  // ── Шум ────────────────────────────────────────────────────────────────
  var PERM = (function () {
    var r = seeded(7331), a = [], i;
    for (i = 0; i < 256; i++) a[i] = r();
    return a;
  })();
  function vnoise(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    function h(i, j) { return PERM[(i * 37 + j * 101 + ((i * j) & 255) * 13) & 255]; }
    return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
  }
  function fbm(x, y, oct) {
    var s = 0, a = 0.5, n = 0;
    for (var i = 0; i < oct; i++) {
      s += vnoise(x, y) * a; n += a;
      x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; a *= 0.52;
    }
    return s / n;
  }

  // ── Спрайты облаков: считаем один раз альфу и освещённость, красим по палитре ──
  // k — во сколько раз спрайт растянуть, чтобы размер на экране не зависел от его разрешения
  function spriteFromField(sw, sh, fill) {
    var a = new Uint8ClampedArray(sw * sh), l = new Uint8ClampedArray(sw * sh);
    fill(a, l);
    var c = makeCanvas(sw, sh);
    return { w: sw, h: sh, k: 1, a: a, l: l, c: c, g: c.getContext('2d'), key: '' };
  }

  // Кучевое облако: объединение шаров (высотное поле), искажённое шумом.
  function cumulus(sw, sh, seed, tall) {
    return spriteFromField(sw, sh, function (A, L) {
      var r = seeded(seed), puffs = [], i, x, y;
      var base = sh * 0.74;
      var cx = sw / 2;
      var nBase = 7;
      for (i = 0; i < nBase; i++) {
        var f = i / (nBase - 1);
        var rad = sh * (0.11 + 0.09 * Math.sin(f * Math.PI)) * (0.85 + r() * 0.3);
        puffs.push([sw * (0.17 + 0.66 * f) + (r() - 0.5) * sw * 0.04, base - rad * 0.55, rad]);
      }
      var nTop = tall ? 26 : 17;
      for (i = 0; i < nTop; i++) {
        var u = (r() + r()) / 2;                       // гуще к центру
        var px = sw * (0.22 + 0.56 * u);
        var lift = 1 - Math.abs(px - cx) / (sw * 0.34);
        var pr = sh * (tall ? 0.09 + 0.1 * r() : 0.08 + 0.13 * r()) * (0.6 + 0.5 * clamp(lift, 0, 1));
        var py = base - sh * 0.1 - Math.pow(r(), tall ? 0.8 : 1.2) * sh * (tall ? 0.54 : 0.36) * clamp(lift + 0.12, 0, 1);
        py = Math.max(py, pr + sh * 0.05);
        puffs.push([px, py, pr]);
      }
      var hgt = new Float32Array(sw * sh);
      var k = 6 / sw;
      for (y = 0; y < sh; y++) {
        for (x = 0; x < sw; x++) {
          var wx = x + (fbm(x * k * 2.6, y * k * 2.6, 4) - 0.5) * sh * 0.2;
          var wy = y + (fbm(x * k * 2.6 + 40, y * k * 2.6 + 40, 4) - 0.5) * sh * 0.2;
          var best = 0, sum = 0;
          for (i = 0; i < puffs.length; i++) {
            var p = puffs[i], dx = wx - p[0], dy = wy - p[1];
            var d2 = p[2] * p[2] - dx * dx - dy * dy;
            if (d2 > 0) { var z = Math.sqrt(d2); if (z > best) best = z; sum += z; }
          }
          var hv = best + (sum - best) * 0.09;
          // плоское, чуть рваное основание
          var cut = base + (fbm(x * k * 3, 3.3, 3) - 0.5) * sh * 0.07;
          hv *= 1 - smooth(cut - sh * 0.07, cut + sh * 0.05, wy);
          hgt[y * sw + x] = hv;
        }
      }
      var maxR = sh * 0.19, st = 3;
      for (y = 0; y < sh; y++) {
        for (x = 0; x < sw; x++) {
          var idx = y * sw + x, h0 = hgt[idx];
          if (h0 <= 0) continue;
          var n1 = fbm(x * k * 7, y * k * 7, 4);
          var al = smooth(0, maxR * 0.55, h0 + (n1 - 0.55) * maxR * 0.55);
          var hl = hgt[y * sw + Math.max(0, x - st)], hr = hgt[y * sw + Math.min(sw - 1, x + st)];
          var hu = hgt[Math.max(0, y - st) * sw + x], hd = hgt[Math.min(sh - 1, y + st) * sw + x];
          var nx = hl - hr, ny = hu - hd, nz = st * 3.2;
          var len = Math.sqrt(nx * nx + ny * ny + nz * nz);
          var dif = (nx * -0.42 + ny * -0.78 + nz * 0.46) / len;
          var vert = smooth(sh * 0.3, base + sh * 0.02, y);
          var light = 0.66 + dif * 0.3 - vert * 0.52 + (n1 - 0.5) * 0.2 + (1 - al) * 0.22;
          A[idx] = al * 255;
          L[idx] = clamp(light, 0, 1) * 255;
        }
      }
    });
  }

  // Слоистая пелена: широкая мягкая лента с клочьями.
  function stratus(sw, sh, seed) {
    return spriteFromField(sw, sh, function (A, L) {
      var x, y, o = seed * 13.7;
      for (y = 0; y < sh; y++) {
        for (x = 0; x < sw; x++) {
          var u = x / sw, v = y / sh;
          var n = fbm(u * 6 + o, v * 3.4 + o, 5);
          var env = Math.sin(u * Math.PI) * Math.pow(Math.sin(v * Math.PI), 0.8);
          var al = smooth(0.12, 0.62, env * (0.35 + n * 1.25));
          var i = y * sw + x;
          A[i] = al * 255;
          L[i] = clamp(0.82 - v * 0.75 + (fbm(u * 14 + o, v * 9, 4) - 0.5) * 0.9, 0, 1) * 255;
        }
      }
    });
  }

  // Перистые: вытянутые волокна.
  function cirrus(sw, sh, seed) {
    return spriteFromField(sw, sh, function (A, L) {
      var x, y, o = seed * 7.9;
      for (y = 0; y < sh; y++) {
        for (x = 0; x < sw; x++) {
          var u = x / sw, v = y / sh;
          var bend = v + (u - 0.5) * 0.35 + (fbm(u * 3 + o, v * 2, 3) - 0.5) * 0.4;
          var n = fbm(u * 4 + o, bend * 22, 5);
          var env = Math.pow(Math.sin(u * Math.PI) * Math.sin(v * Math.PI), 1.3);
          var i = y * sw + x;
          A[i] = smooth(0.46, 0.82, n) * env * 215;
          L[i] = 240;
        }
      }
    });
  }

  function planSprites() {
    sprites = { cum: [], str: [], cir: [], tow: [] };
    var q = [];
    function add(list, fn) {
      q.push(function () {
        var s = fn();
        // экранный размер как у спрайта полного разрешения
        var full = list === sprites.str ? (narrow ? 420 : 640) : list === sprites.cir ? 520 : list === sprites.tow ? (narrow ? 320 : 430) : (narrow ? 340 : 460);
        s.k = full / s.w;
        list.push(s);
      });
    }
    var cw = narrow ? 280 : 390, ch = narrow ? 164 : 230;
    var sw2 = narrow ? 320 : 480, tw = narrow ? 250 : 340, th = narrow ? 233 : 316;
    add(sprites.cum, function () { return cumulus(cw, ch, 11); });
    add(sprites.str, function () { return stratus(sw2, 165, 1); });
    add(sprites.cum, function () { return cumulus(cw, ch, 29); });
    add(sprites.cum, function () { return cumulus(cw, ch, 47); });
    add(sprites.str, function () { return stratus(sw2, 165, 2); });
    add(sprites.cum, function () { return cumulus(cw, ch, 83); });
    add(sprites.cum, function () { return cumulus(cw, ch, 131); });
    add(sprites.cir, function () { return cirrus(390, 165, 3); });
    add(sprites.cir, function () { return cirrus(390, 165, 8); });
    add(sprites.tow, function () { return cumulus(tw, th, 191, true); });
    add(sprites.tow, function () { return cumulus(tw, th, 233, true); });
    buildQueue = q;
  }

  function colorize(s) {
    var key = pal.key;
    if (s.key === key) return false;
    s.key = key;
    var img = s.g.createImageData(s.w, s.h), d = img.data;
    var lit = pal.lit, sh = pal.shade, mid = pal.mid, lut = new Uint8ClampedArray(768), i;
    for (i = 0; i < 256; i++) {
      var t = i / 255;
      for (var c = 0; c < 3; c++) {
        lut[i * 3 + c] = t < 0.5 ? lerp(sh[c], mid[c], t * 2) : lerp(mid[c], lit[c], (t - 0.5) * 2);
      }
    }
    var n = s.w * s.h;
    for (i = 0; i < n; i++) {
      var al = s.a[i];
      if (!al) continue;
      var j = i * 4, k = s.l[i] * 3;
      d[j] = lut[k]; d[j + 1] = lut[k + 1]; d[j + 2] = lut[k + 2]; d[j + 3] = al;
    }
    s.g.putImageData(img, 0, 0);
    return true;
  }

  // ── Погода из приложения ───────────────────────────────────────────────
  function sunElevation(lat, lon, ms) {
    var d = new Date(ms);
    var day = Math.floor((ms - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000) + 1;
    var utcH = d.getUTCHours() + d.getUTCMinutes() / 60;
    var g = 2 * Math.PI / 365 * (day - 1 + (utcH - 12) / 24);
    var decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) +
      0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    var eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) -
      0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    var ha = ((utcH * 60 + eq + 4 * lon) / 4 - 180) * Math.PI / 180;
    var la = lat * Math.PI / 180;
    var s = Math.sin(la) * Math.sin(decl) + Math.cos(la) * Math.cos(decl) * Math.cos(ha);
    return Math.asin(clamp(s, -1, 1)) * 180 / Math.PI;
  }

  function layersOf(clouds, fallback) {
    var out = { low: 0, mid: 0, high: 0 }, any = false;
    if (clouds && clouds.length) {
      for (var i = 0; i < clouds.length; i++) {
        var c = clouds[i] || {};
        var v = COVER[String(c.cover || '').toUpperCase()];
        if (v == null) continue;
        any = true;
        var ft = num(c.base, 0);          // высота в футах
        var k = ft >= 18000 ? 'high' : ft >= 7000 ? 'mid' : 'low';
        if (v > out[k]) out[k] = v;
      }
    }
    if (!any) out.low = clamp(num(fallback, 0), 0, 1);
    return out;
  }

  function blank() {
    return { low: 0.4, mid: 0, high: 0, cover: 0.4, rain: 0, snow: 0, hail: 0, drizzle: false,
      thunder: false, maybeThunder: false, cb: false, fog: 0, wind: 2, gust: 0, dir: 270, sun: 30, ready: false };
  }

  function addPrecip(s, precip, text) {
    var kind = precip && precip.kind, rate = num(precip && precip.rate, 0.5) || 0.5;
    if (!kind || kind === 'none') return;
    if (kind === 'snow') s.snow = rate;
    else if (kind === 'sleet') { s.snow = rate * 0.7; s.rain = rate * 0.6; }
    else if (kind === 'hail') { s.hail = rate; s.rain = rate * 0.7; }
    else s.rain = rate;
    s.drizzle = /(^|\s)[-+]?(FZ)?DZ(\s|$)/.test(text || '');
  }

  function fromApp() {
    var s = blank();
    var app = w.__app, st = app && app.st, data = st && st.data, metar = data && data.metar;
    var place = (data && data.place) || (st && st.place) || {};
    var lat = num(place.lat, NaN), lon = num(place.lon, NaN);
    var when = Date.now();
    var f = null;
    if (mode === 'end' && w.__UteplinhoExtras && w.__UteplinhoExtras.forecastAt) {
      f = w.__UteplinhoExtras.forecastAt();
      if (f) when = f.targetMs;
    }
    if (isFinite(lat) && isFinite(lon)) s.sun = sunElevation(lat, lon, when);
    else {
      var d = new Date(), hh = d.getHours() + d.getMinutes() / 60;
      s.sun = Math.sin((hh - 7.5) / 9.5 * Math.PI) * 30;
    }
    s.lat = lat;
    s.hour = new Date(when).getHours() + new Date(when).getMinutes() / 60;
    if (!metar) return s;
    s.ready = true;

    var plan = (st.rec && st.rec.plan) || {};
    var wx = metar.wx || {};
    var src = { clouds: metar.clouds, cover: metar.cover, precip: wx.precip, thunder: wx.thunder,
      fog: wx.fog, mist: wx.mist, vis: metar.visM, wind: metar.windMs, gust: metar.gustMs,
      dir: metar.windDir, text: metar.wxStr, raw: metar.raw };

    if (f) {
      var p = f.period;
      if (p) {
        var pw = p.wx || {};
        src = { clouds: p.clouds, cover: p.cover, precip: pw.precip, thunder: pw.thunder,
          fog: pw.fog, mist: pw.mist, vis: p.visM, wind: p.windMs, gust: p.gustMs,
          dir: p.windDir == null ? metar.windDir : p.windDir, text: p.wxStr, raw: p.wxStr };
      } else {
        src.clouds = null;
        src.cover = num(plan.cover, metar.cover);
        src.precip = plan.precip || src.precip;
        src.thunder = plan.thunder;
        src.wind = num(plan.wind, src.wind);
      }
    } else if (!data.live) {
      src.precip = wx.precip;
    }

    var l = layersOf(src.clouds, src.cover);
    s.low = l.low; s.mid = l.mid; s.high = l.high;
    s.cover = Math.max(l.low, l.mid, l.high);
    addPrecip(s, src.precip, src.text);
    s.thunder = !!src.thunder;
    s.maybeThunder = !s.thunder && !!plan.thunderPossible;
    s.cb = s.thunder || /(FEW|SCT|BKN|OVC)\d{3}CB/.test(src.raw || '') || /\dCB(\s|$)/.test(src.raw || '');
    s.tcu = /\dTCU(\s|$)/.test(src.raw || '');
    if (s.rain || s.snow || s.hail || s.thunder) {
      s.cover = Math.max(s.cover, 0.85);
      s.low = Math.max(s.low, 0.75);
    }
    var vis = num(src.vis, 10000);
    if (src.fog || vis < 1000) s.fog = clamp(1 - vis / 4000, 0.7, 1);
    else if (src.mist || vis < 5000) s.fog = clamp(1 - vis / 7000, 0.25, 0.55);
    s.wind = clamp(num(src.wind, 2), 0, 25);
    s.gust = clamp(num(src.gust, 0), 0, 35);
    s.dir = num(src.dir, 270);
    return s;
  }

  // Переопределение для проверки из адресной строки: ?sky=storm&night
  function fromQuery(s) {
    var q = String(w.location && w.location.search || '');
    var m = /[?&]sky=([a-z]+)/.exec(q);
    if (!m) return s;
    var P = {
      clear: { low: 0, mid: 0, high: 0 }, partly: { low: 0.25, mid: 0, high: 0.2 },
      cloudy: { low: 0.6, mid: 0.3 }, overcast: { low: 1, mid: 0.6 },
      rain: { low: 0.9, mid: 1, rain: 0.8, wind: 6 }, snow: { low: 1, mid: 0.5, snow: 0.8, wind: 3 },
      storm: { low: 1, mid: 1, rain: 1, thunder: true, cb: true, wind: 11 }, fog: { low: 0.8, fog: 0.95, wind: 1 }
    }[m[1]];
    if (!P) return s;
    var o = blank();
    o.sun = /[?&]night/.test(q) ? -20 : /[?&]dusk/.test(q) ? 1 : 32;
    o.hour = s.hour; o.ready = true;
    for (var k in P) o[k] = P[k];
    o.cover = Math.max(o.low, o.mid, o.high);
    return o;
  }

  // ── Палитра ────────────────────────────────────────────────────────────
  function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function mixc(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function rgb(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a == null ? 1 : a) + ')'; }
  var SKY = {
    day:   { top: '#3f86cf', mid: '#86bce8', bot: '#dcedf4', lit: '#ffffff', cm: '#dde7f3', shade: '#8ea6c6' },
    dusk:  { top: '#4a5a96', mid: '#c48d9e', bot: '#ffcf9c', lit: '#ffe6c8', cm: '#e2a9a4', shade: '#6d6490' },
    night: { top: '#060c1f', mid: '#122041', bot: '#2b3a5e', lit: '#8496bd', cm: '#46557a', shade: '#161f38' },
    grey:  { top: '#7c8b9e', mid: '#a7b3c0', bot: '#d5dbdf', lit: '#eceff3', cm: '#bcc5d1', shade: '#737f92' },
    storm: { top: '#1c2433', mid: '#3e485b', bot: '#7b8291', lit: '#a3abbb', cm: '#636c80', shade: '#262d3f' }
  };
  var KEYS = ['top', 'mid', 'bot', 'lit', 'cm', 'shade'];
  function paletteFor(s) {
    var day = smooth(-2, 12, s.sun), night = 1 - smooth(-9, 0, s.sun);
    var wet = Math.max(s.rain, s.snow, s.hail);
    var grey = clamp(smooth(0.6, 1, s.cover) * 0.75 + wet * 0.3 + s.fog * 0.5, 0, 1);
    var storm = s.thunder ? 1 : s.cb ? 0.55 : smooth(0.35, 1, s.rain) * 0.5;
    var out = {}, i;
    for (i = 0; i < KEYS.length; i++) {
      var k = KEYS[i];
      var c = mixc(hex(SKY.dusk[k]), hex(SKY.day[k]), day);
      var g = hex(SKY.grey[k]), t = hex(SKY.storm[k]);
      if (s.snow && !s.thunder) g = mixc(g, [240, 243, 248], 0.25);
      c = mixc(c, g, grey);
      c = mixc(c, t, storm);
      // ночью и серое небо, и гроза темнеют
      var nc = hex(SKY.night[k]);
      if (grey > 0.3) nc = mixc(nc, mixc(nc, [70, 74, 88], 0.45), grey);
      out[k] = mixc(c, nc, night);
    }
    out.night = night; out.grey = grey; out.day = day;
    return out;
  }
  function stepPalette(dt, snap) {
    var t = paletteFor(target);
    var k = snap || !pal ? 1 : 1 - Math.exp(-dt * 2.2);
    if (!pal) pal = t;
    var i, moved = 0;
    for (i = 0; i < KEYS.length; i++) pal[KEYS[i]] = mixc(pal[KEYS[i]], t[KEYS[i]], k);
    pal.night = lerp(pal.night, t.night, k);
    pal.grey = lerp(pal.grey, t.grey, k);
    pal.day = lerp(pal.day, t.day, k);
    pal.mid = pal.cm;
    var key = '';
    var parts = [pal.lit, pal.cm, pal.shade];
    for (i = 0; i < 3; i++) for (var j = 0; j < 3; j++) { key += (parts[i][j] / 7 | 0) + '.'; moved++; }
    pal.key = key;
  }

  // ── Расстановка ────────────────────────────────────────────────────────
  var LAYERS = [
    { n: 14, scale: [0.34, 0.6], y: [0.04, 0.82], speed: 0.42, par: 10, alpha: 0.82 },
    { n: 10, scale: [0.72, 1.1], y: [0.02, 0.78], speed: 0.72, par: 24, alpha: 0.94 },
    { n: 5,  scale: [1.25, 1.8], y: [0.0, 0.86], speed: 1.15, par: 48, alpha: 0.9 }
  ];
  function scatter() {
    var r = seeded(991), i, j;
    clouds = [];
    for (j = 0; j < LAYERS.length; j++) {
      var L = LAYERS[j];
      for (i = 0; i < L.n; i++) {
        clouds.push({
          layer: j, rank: i,
          // золотое сечение — облака равномерно расходятся по ширине при любом количестве
          x: (i * 0.618034 + j * 0.27 + r() * 0.08) % 1,
          y: L.y[0] + ((i * 0.7548776 + j * 0.41) % 1) * (L.y[1] - L.y[0]),
          s: lerp(L.scale[0], L.scale[1], r()),
          sp: (i + j * 3) % 5, flip: r() < 0.5, a: 0, v: 0.85 + r() * 0.3
        });
      }
    }
    deck = [];
    for (i = 0; i < 10; i++) {
      deck.push({ x: (i * 0.2 + r() * 0.08) % 1, y: i < 5 ? -0.08 + r() * 0.06 : 0.09 + r() * 0.12,
        s: 1.15 + r() * 0.5, sp: i % 2, a: 0, low: i >= 5 });
    }
    wisps = [
      { x: 0.08, y: 0.9, s: 1.15, sp: 0, ph: 0 },
      { x: 0.91, y: 0.8, s: 0.95, sp: 1, ph: 2 },
      { x: 0.8, y: 0.99, s: 1.25, sp: 0, ph: 4 }
    ];
    fogBanks = [];
    for (i = 0; i < 9; i++) {
      fogBanks.push({ x: (i * 0.618) % 1, y: 0.35 + ((i * 0.37) % 1) * 0.72, s: 1.3 + r(), sp: i % 2,
        v: (r() < 0.5 ? -1 : 1) * (4 + r() * 8) });
    }
    stars = [];
    for (i = 0; i < 170; i++) stars.push([r(), r() * 0.85, 0.4 + r() * r() * 1.5, r() * 6.28]);
  }

  function countFor(layer, s) {
    var c = Math.max(s.low, s.mid * 0.85);
    if (c <= 0.02) return 0;
    var n = layer === 0 ? 2 + c * 12 : layer === 1 ? c * 10.5 - 0.6 : c * 6 - 1.2;
    if (narrow) n *= 0.6;
    return clamp(Math.round(n), 0, LAYERS[layer].n);
  }

  // ── Осадки ─────────────────────────────────────────────────────────────
  function fit(arr, n, make) {
    while (arr.length < n) arr.push(make(arr.length));
    if (arr.length > n) arr.length = n;
  }
  function newDrop(i) {
    var z = i % 10 < 5 ? 0 : i % 10 < 8 ? 1 : 2;
    return { x: Math.random(), y: Math.random() * H, z: z, k: 0.8 + Math.random() * 0.4 };
  }
  function newFlake(i) {
    var z = i % 12 < 7 ? 0 : i % 12 < 11 ? 1 : 2;
    return { x: Math.random(), y: Math.random() * H, z: z, k: 0.7 + Math.random() * 0.6,
      ph: Math.random() * 6.28, f: 0.5 + Math.random() * 1.2 };
  }
  function flakeSprite() {
    var c = makeCanvas(32, 32), g = c.getContext('2d');
    var gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.45, 'rgba(255,255,255,.92)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    return c;
  }
  // снос по горизонтали: откуда дует ветер (METAR) → куда летит; смотрим на север
  function windX(s) {
    var v = -Math.sin(s.dir * Math.PI / 180);
    if (Math.abs(v) < 0.35) v = v < 0 ? -0.35 : 0.35;
    return v;
  }

  function drawPrecip(dt) {
    var area = clamp(W * H / (1440 * 900), 0.35, 1.8);
    var i, p, d;
    var gust = cur.gust > cur.wind ? (cur.gust - cur.wind) * Math.max(0, Math.sin(clock * 0.7) * Math.sin(clock * 0.23)) : 0;
    var push = windX(target) * (cur.wind + gust);

    fit(drops, Math.round((cur.rain > 0.02 ? 120 + cur.rain * 520 : 0) * area), newDrop);
    if (drops.length) {
      var col = pal.night > 0.5 ? [176, 200, 240] : pal.grey > 0.5 && !target.thunder ? [70, 92, 122] : [214, 230, 250];
      var dz = target.drizzle;
      for (var z = 0; z < 3; z++) {
        var vy = (dz ? 330 : 700) * (0.75 + z * 0.34);
        var len = (dz ? 6 : 14) * (0.7 + z * 0.55);
        var slant = push * 26 * (0.75 + z * 0.25);
        bg.strokeStyle = rgb(col, [0.32, 0.46, 0.62][z]);
        bg.lineWidth = [0.8, 1.2, 1.9][z];
        bg.lineCap = 'round';
        bg.beginPath();
        for (i = 0; i < drops.length; i++) {
          d = drops[i];
          if (d.z !== z) continue;
          d.y += vy * d.k * dt;
          d.x += slant * d.k * dt / W;
          if (d.y > H) {
            if (z === 2 && splashes.length < 60 && !dz) splashes.push({ x: d.x * W, y: H - 3 - Math.random() * 26, t: 0 });
            d.y = -len - Math.random() * 60; d.x = Math.random();
          }
          if (d.x > 1) d.x -= 1; else if (d.x < 0) d.x += 1;
          var px = d.x * W + mouse.x * -(6 + z * 16), py = d.y;
          bg.moveTo(px, py);
          bg.lineTo(px - slant * len / vy, py - len);
        }
        bg.stroke();
      }
      bg.lineWidth = 1;
      for (i = splashes.length - 1; i >= 0; i--) {
        p = splashes[i];
        p.t += dt * 3.2;
        if (p.t >= 1) { splashes.splice(i, 1); continue; }
        bg.strokeStyle = rgb(col, (1 - p.t) * 0.7);
        bg.beginPath();
        bg.ellipse ? bg.ellipse(p.x, p.y, 2 + p.t * 11, 0.8 + p.t * 3, 0, 0, 6.283) : bg.arc(p.x, p.y, 2 + p.t * 8, 3.14, 6.283);
        bg.stroke();
      }
    } else splashes.length = 0;

    fit(flakes, Math.round((cur.snow > 0.02 ? 110 + cur.snow * 330 : 0) * area), newFlake);
    for (i = 0; i < flakes.length; i++) {
      p = flakes[i];
      p.y += [32, 58, 100][p.z] * p.k * dt;
      p.x += (push * (7 + p.z * 5) + Math.sin(clock * p.f + p.ph) * (10 + p.z * 9)) * dt / W;
      if (p.y > H + 12) { p.y = -12; p.x = Math.random(); }
      if (p.x > 1.02) p.x = -0.02; else if (p.x < -0.02) p.x = 1.02;
      var size = [3.6, 6.2, 13][p.z] * p.k;
      bg.globalAlpha = [0.75, 0.95, 0.66][p.z];
      bg.drawImage(flake, p.x * W - size / 2 - mouse.x * (6 + p.z * 22), p.y - size / 2 - mouse.y * p.z * 8, size, size);
    }
    bg.globalAlpha = 1;

    if (cur.hail > 0.02) {
      bg.fillStyle = 'rgba(244,249,255,.92)';
      for (i = 0; i < 70; i++) {
        var hy = (clock * (760 + (i % 5) * 90) + i * 173) % (H + 40) - 20;
        var hx = ((i * 0.618034) % 1) * W + push * hy * 0.04;
        bg.beginPath(); bg.arc(hx, hy, 1.6 + (i % 3), 0, 6.283); bg.fill();
      }
    }
  }

  // ── Гроза ──────────────────────────────────────────────────────────────
  function jag(x1, y1, x2, y2, disp, depth, out) {
    if (depth <= 0) { out.push([x2, y2]); return; }
    var mx = (x1 + x2) / 2 + (Math.random() - 0.5) * disp;
    var my = (y1 + y2) / 2 + (Math.random() - 0.5) * disp * 0.35;
    jag(x1, y1, mx, my, disp * 0.54, depth - 1, out);
    jag(mx, my, x2, y2, disp * 0.54, depth - 1, out);
  }
  function strike(silent) {
    var side = Math.random() < 0.5;
    flashX = narrow ? 0.12 + Math.random() * 0.76 : side ? 0.05 + Math.random() * 0.23 : 0.72 + Math.random() * 0.23;
    flashY = 0.08 + Math.random() * 0.16;
    flashT = 0;
    flashK = silent ? 0.35 : 1;
    bolt = null;
    if (silent) return;
    var x1 = flashX * W, y1 = flashY * H, x2 = x1 + (Math.random() - 0.5) * W * 0.16, y2 = H * (0.62 + Math.random() * 0.34);
    var main = [[x1, y1]];
    jag(x1, y1, x2, y2, (y2 - y1) * 0.36, 7, main);
    var lines = [{ p: main, k: 1 }];
    for (var i = 14; i < main.length - 20; i += 17 + (Math.random() * 16 | 0)) {
      var a = main[i];
      var bx = a[0] + (Math.random() < 0.5 ? -1 : 1) * (40 + Math.random() * 130), by = a[1] + 50 + Math.random() * 150;
      var br = [a];
      jag(a[0], a[1], bx, by, 70, 5, br);
      lines.push({ p: br, k: 0.45 });
    }
    bolt = lines;
  }
  function flashLevel() {
    if (flashT > 1.1) return 0;
    var a = Math.exp(-flashT * 11);
    var b = 0.75 * Math.exp(-Math.pow((flashT - 0.22) / 0.055, 2));
    var c = 0.35 * Math.exp(-Math.pow((flashT - 0.48) / 0.09, 2));
    return Math.min(1, a + b + c) * flashK;
  }
  function stepStorm(dt) {
    flashT += dt;
    if (target.thunder || target.maybeThunder) {
      nextBolt -= dt;
      if (nextBolt <= 0) {
        strike(!target.thunder);
        nextBolt = target.thunder ? 3.5 + Math.random() * 6 : 11 + Math.random() * 14;
      }
    } else nextBolt = 1.6;
    var on = flashLevel() > 0.25 && flashK === 1;
    if (on !== flashOn) {
      flashOn = on;
      if (on) rootEl.setAttribute('data-flash', ''); else rootEl.removeAttribute('data-flash');
    }
  }
  function drawFlash() {
    var f = flashLevel();
    if (f < 0.02) return;
    var x = flashX * W, y = flashY * H, R = Math.max(W, H) * 0.75;
    bg.save();
    bg.globalCompositeOperation = 'lighter';
    var g = bg.createRadialGradient(x, y, 0, x, y, R);
    g.addColorStop(0, 'rgba(190,200,255,' + (0.75 * f).toFixed(3) + ')');
    g.addColorStop(0.3, 'rgba(130,140,220,' + (0.3 * f).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(80,90,160,0)');
    bg.fillStyle = g;
    bg.fillRect(0, 0, W, H);
    if (bolt && flashT < 0.55) {
      bg.lineJoin = 'round'; bg.lineCap = 'round';
      var passes = [[16, 'rgba(130,150,255,', 0.16], [6, 'rgba(180,195,255,', 0.45], [2.2, 'rgba(255,255,255,', 1]];
      for (var p = 0; p < passes.length; p++) {
        for (var i = 0; i < bolt.length; i++) {
          var L = bolt[i];
          bg.strokeStyle = passes[p][1] + clamp(passes[p][2] * f * 1.5, 0, 1).toFixed(3) + ')';
          bg.lineWidth = passes[p][0] * L.k;
          bg.beginPath();
          bg.moveTo(L.p[0][0], L.p[0][1]);
          for (var j = 1; j < L.p.length; j++) bg.lineTo(L.p[j][0], L.p[j][1]);
          bg.stroke();
        }
      }
    }
    bg.restore();
  }

  // ── Солнце, луна, звёзды ───────────────────────────────────────────────
  function glow(g, x, y, r, color, a) {
    var gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, rgb(color, a));
    gr.addColorStop(1, rgb(color, 0));
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function drawCelestial() {
    var clear = clamp(1 - cur.cover * 0.85 - cur.fog * 0.6 - (target.thunder ? 0.5 : 0), 0, 1);
    var night = pal.night, i;
    if (night > 0.05) {
      var sa = night * clamp(1 - cur.cover * 1.05, 0, 1);
      if (sa > 0.02) {
        for (i = 0; i < stars.length; i++) {
          var s = stars[i];
          bg.globalAlpha = sa * (0.55 + 0.45 * Math.sin(clock * 1.3 + s[3]));
          bg.fillStyle = '#fff';
          bg.fillRect(s[0] * W - mouse.x * 4, s[1] * H - mouse.y * 3, s[2], s[2]);
        }
        bg.globalAlpha = 1;
      }
      var mx = W * (narrow ? 0.82 : 0.83) - mouse.x * 7, my = H * 0.16 - mouse.y * 5, mr = narrow ? 18 : 30;
      var ma = night * clamp(0.25 + clear, 0, 1) * (1 - cur.fog * 0.6);
      glow(bg, mx, my, mr * 6, [170, 195, 240], 0.3 * ma);
      bg.globalAlpha = ma;
      bg.fillStyle = '#eef2ff';
      bg.beginPath(); bg.arc(mx, my, mr, 0, 6.283); bg.fill();
      bg.fillStyle = 'rgba(160,172,205,.45)';
      var cr = [[-0.3, -0.2, 0.22], [0.25, 0.15, 0.3], [-0.1, 0.45, 0.14], [0.35, -0.4, 0.12]];
      for (i = 0; i < cr.length; i++) { bg.beginPath(); bg.arc(mx + cr[i][0] * mr, my + cr[i][1] * mr, cr[i][2] * mr, 0, 6.283); bg.fill(); }
      bg.globalAlpha = 1;
    }
    var day = 1 - night;
    if (day > 0.05 && target.sun > -5) {
      var h = clamp(num(target.hour, 13), 6, 20);
      var sx = W * (narrow ? 0.8 : h < 13 ? 0.17 : 0.84) - mouse.x * 9;
      var sy = H * lerp(0.74, 0.15, smooth(-3, 28, target.sun)) - mouse.y * 6;
      var warm = mixc([255, 168, 92], [255, 246, 214], smooth(2, 24, target.sun));
      var a = day * clamp(clear + 0.08 * (1 - pal.grey), 0, 1);
      bg.save();
      bg.globalCompositeOperation = 'lighter';
      glow(bg, sx, sy, Math.min(W, H) * 0.55, warm, 0.34 * a);
      glow(bg, sx, sy, narrow ? 70 : 130, warm, 0.6 * a);
      bg.restore();
      bg.globalAlpha = a;
      bg.fillStyle = rgb(mixc(warm, [255, 255, 255], 0.6));
      bg.beginPath(); bg.arc(sx, sy, narrow ? 17 : 28, 0, 6.283); bg.fill();
      bg.globalAlpha = 1;
      glow(bg, sx, sy, narrow ? 36 : 62, [255, 252, 232], 0.85 * a);
    }
  }

  // ── Кадр ───────────────────────────────────────────────────────────────
  function drawSprite(g, s, cx, cy, sw, sh, alpha, flip) {
    if (alpha < 0.01 || cx + sw / 2 < 0 || cx - sw / 2 > W || cy + sh / 2 < 0 || cy - sh / 2 > H) return;
    g.globalAlpha = alpha;
    if (flip) {
      g.save(); g.translate(cx, cy); g.scale(-1, 1); g.drawImage(s.c, -sw / 2, -sh / 2, sw, sh); g.restore();
    } else g.drawImage(s.c, cx - sw / 2, cy - sh / 2, sw, sh);
    g.globalAlpha = 1;
  }
  function usable(list, i) {
    if (!list.length) return null;
    var s = list[i % list.length];
    return s.key ? s : null;
  }

  function step(dt, snap) {
    var k = snap ? 1 : 1 - Math.exp(-dt * 1.6);
    var names = ['low', 'mid', 'high', 'cover', 'rain', 'snow', 'hail', 'fog', 'wind', 'gust'];
    if (!cur) { cur = {}; for (var n in target) cur[n] = target[n]; }
    for (var i = 0; i < names.length; i++) cur[names[i]] = lerp(cur[names[i]], target[names[i]], k);
    stepPalette(dt, snap);
    mouse.x = lerp(mouse.x, mouse.tx, 1 - Math.exp(-dt * 4));
    mouse.y = lerp(mouse.y, mouse.ty, 1 - Math.exp(-dt * 4));
    clock += dt;
    stepStorm(dt);
  }

  // спрайты строим и перекрашиваем по одному за кадр, чтобы не было рывков
  function warm(all) {
    var budget = all ? 99 : 1;
    while (buildQueue.length && budget > 0) { buildQueue.shift()(); budget--; }
    var lists = [sprites.cum, sprites.str, sprites.cir, sprites.tow];
    budget = all ? 99 : 2;
    for (var i = 0; i < lists.length && budget > 0; i++) {
      for (var j = 0; j < lists[i].length && budget > 0; j++) if (colorize(lists[i][j])) budget--;
    }
  }

  function draw(dt) {
    var i, c, s, L, sw, sh, x, y, span;
    var g = bg;
    var sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, rgb(pal.top));
    sky.addColorStop(0.52, rgb(pal.mid));
    sky.addColorStop(1, rgb(pal.bot));
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    drawCelestial();

    var scale = narrow ? 0.72 : clamp(W / 1440, 0.8, 1.35);
    var dirX = windX(target), speed = 5 + cur.wind * 3.4;
    var scrollY = w.pageYOffset || 0;

    // перистые: высокий слой или «лёгкая вуаль» в почти ясный день
    var ci = Math.max(cur.high, target.ready && cur.cover < 0.35 ? 0.22 : 0) * (1 - smooth(0.7, 1, Math.max(cur.low, cur.mid)));
    if (ci > 0.02) {
      for (i = 0; i < 5; i++) {
        s = usable(sprites.cir, i);
        if (!s) continue;
        sw = s.w * s.k * (1.2 + (i % 3) * 0.3) * scale; sh = s.h * s.k * (1.1 + (i % 2) * 0.4) * scale;
        span = W + sw;
        x = ((((i * 0.618 + 0.1) % 1) * span + dirX * speed * 0.2 * clock) % span + span) % span - sw / 2;
        y = H * (0.08 + ((i * 0.43) % 1) * 0.5);
        drawSprite(g, s, x - mouse.x * 5, y - mouse.y * 4, sw, sh, clamp(ci * 1.7, 0, 0.9), i % 2);
      }
    }

    // сплошная пелена сверху
    var over = smooth(0.55, 1, Math.max(cur.low, cur.mid));
    if (over > 0.01) {
      var veil = g.createLinearGradient(0, 0, 0, H * 0.75);
      veil.addColorStop(0, rgb(pal.cm, 0.85 * over));
      veil.addColorStop(1, rgb(pal.cm, 0));
      g.fillStyle = veil;
      g.fillRect(0, 0, W, H * 0.75);
      for (i = 0; i < deck.length; i++) {
        c = deck[i];
        s = usable(sprites.str, c.sp);
        if (!s) continue;
        sw = s.w * s.k * c.s * scale * 1.15; sh = s.h * s.k * c.s * scale * 1.2;
        span = W + sw;
        x = ((c.x * span + dirX * speed * (c.low ? 0.6 : 0.34) * clock) % span + span) % span - sw / 2;
        y = c.y * H + sh * 0.3;
        drawSprite(g, s, x - mouse.x * (c.low ? 18 : 9), y - mouse.y * (c.low ? 10 : 5), sw, sh, over * (c.low ? 0.8 : 0.95) * (1 - cur.fog * 0.75), i % 3 === 0);
      }
    }

    // грозовые башни
    var tw = target.cb ? 1 : target.tcu ? 0.8 : 0;
    cur.tower = lerp(cur.tower || 0, tw, dt ? 1 - Math.exp(-dt * 1.2) : 1);
    if (cur.tower > 0.02) {
      var spots = [[0.1, 0.27, 1.45], [0.89, 0.34, 1.65], [0.66, 0.12, 1.0]];
      for (i = 0; i < spots.length; i++) {
        s = usable(sprites.tow, i);
        if (!s) continue;
        sw = s.w * s.k * spots[i][2] * scale; sh = s.h * s.k * spots[i][2] * scale;
        x = spots[i][0] * W + Math.sin(clock * 0.03 + i * 2) * 40 * dirX;
        drawSprite(g, s, x - mouse.x * 16, spots[i][1] * H - mouse.y * 9, sw, sh, cur.tower * 0.97, i === 1);
      }
    }

    var flashDrawn = false;
    for (i = 0; i < clouds.length; i++) {
      c = clouds[i];
      L = LAYERS[c.layer];
      if (c.layer === 2 && !flashDrawn) { drawFlash(); flashDrawn = true; }
      var want = c.rank < countFor(c.layer, target) ? 1 : 0;
      c.a = dt ? lerp(c.a, want, 1 - Math.exp(-dt * 1.4)) : want;
      if (c.a < 0.01) continue;
      s = usable(sprites.cum, c.sp);
      if (!s) continue;
      // при сплошной облачности облака крупнее и смыкаются
      var grow = scale * c.s * (1 + over * 0.28);
      sw = s.w * s.k * grow; sh = s.h * s.k * grow;
      span = W + sw;
      x = ((c.x * span + dirX * speed * L.speed * c.v * clock) % span + span) % span - sw / 2;
      y = c.y * H - scrollY * c.layer * 0.02 + Math.sin(clock * 0.12 + i) * 3 * c.layer;
      drawSprite(g, s, x - mouse.x * L.par, y - mouse.y * L.par * 0.55, sw, sh, c.a * L.alpha * (1 - cur.fog * 0.82), c.flip);
    }
    if (!flashDrawn) drawFlash();

    drawFog(g, scale);
    drawPrecip(dt);
    drawFront(scale);
  }

  function drawFog(g, scale) {
    if (cur.fog < 0.02) return;
    var tone = mixc(pal.bot, [236, 238, 240], 0.55 * (1 - pal.night));
    g.fillStyle = rgb(tone, 0.62 * cur.fog);
    g.fillRect(0, 0, W, H);
    for (var i = 0; i < fogBanks.length; i++) {
      var f = fogBanks[i], s = usable(sprites.str, f.sp);
      if (!s) continue;
      var sw = s.w * s.k * f.s * scale * 1.3, sh = s.h * s.k * f.s * scale * 0.9, span = W + sw;
      var x = ((f.x * span + f.v * clock) % span + span) % span - sw / 2;
      drawSprite(g, s, x - mouse.x * (8 + i * 3), f.y * H - mouse.y * 6, sw, sh, cur.fog * 0.62, i % 2);
    }
  }

  // лёгкие клочья поверх краёв панели — чтобы она «сидела» в облаках
  function drawFront(scale) {
    if (!fg) return;
    fg.clearRect(0, 0, W, H);
    if (narrow) return;
    var amount = clamp(cur.cover * 0.9 + cur.fog * 0.6 + 0.18, 0, 0.72);
    var half = Math.min(W * 0.5, 292);
    for (var i = 0; i < wisps.length; i++) {
      var v = wisps[i], s = usable(sprites.str, v.sp);
      if (!s) continue;
      var sw = s.w * s.k * v.s * scale, sh = s.h * s.k * v.s * scale * 0.9;
      var side = v.x < 0.5 ? -1 : 1;
      // центр клочка держим снаружи колонки: на панель заходит только мягкий край
      var x = W / 2 + side * (half + sw * (0.24 + 0.04 * i)) + Math.sin(clock * 0.05 + v.ph) * 28;
      var y = v.y * H + Math.sin(clock * 0.09 + v.ph) * 8;
      drawSprite(fg, s, x - mouse.x * 70, y - mouse.y * 30, sw, sh, amount, side > 0);
    }
  }

  // ── Цикл и жизненный цикл ──────────────────────────────────────────────
  function frame(ts) {
    raf = 0;
    if (!running) return;
    raf = w.requestAnimationFrame(frame);
    var moving = Math.abs(mouse.tx - mouse.x) + Math.abs(mouse.ty - mouse.y) > 0.004;
    var busy = moving || flashT < 1.1 || drops.length;
    var minGap = narrow || lite ? 31 : busy ? 15 : 31;
    if (lastTs && ts - lastTs < minGap) return;
    if (!lite && lastTs && !buildQueue.length && ++frames > 30) {
      slow = slow * 0.95 + (ts - lastTs > 48 ? 0.05 : 0);
      if (slow > 0.55) { lite = true; W = 0; resize(); }
    }
    var dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    warm(false);
    step(dt, false);
    draw(dt);
  }
  function still() {
    if (!bg || !target) return;
    warm(true);
    step(0, true);
    for (var i = 0; i < 2; i++) warm(true);
    mouse.x = mouse.y = 0;
    flashT = 9;
    draw(0);
  }

  function resize() {
    var nw = w.innerWidth || 1280, nh = w.innerHeight || 800;
    var isNarrow = nw <= 820;
    // на телефонах высота прыгает вместе с адресной строкой — не пересоздаём из-за этого
    if (nw === W && Math.abs(nh - H) < 90 && H) return false;
    var rebuild = !sprites || isNarrow !== narrow;
    W = nw; H = isNarrow ? nh + 90 : nh; narrow = isNarrow;
    dpr = lite ? 0.7 : 1;
    [[back, bg], [front, fg]].forEach(function (p) {
      p[0].width = Math.round(W * dpr); p[0].height = Math.round(H * dpr);
      p[0].style.width = W + 'px'; p[0].style.height = H + 'px';
      p[1].setTransform(dpr, 0, 0, dpr, 0, 0);
    });
    if (rebuild) planSprites();
    return true;
  }

  function mount() {
    if (back) return true;
    var box = doc.getElementById('clouds');
    if (!box) return false;
    back = makeCanvas(1, 1); back.id = 'skyBack';
    front = makeCanvas(1, 1); front.id = 'skyFront';
    front.setAttribute('aria-hidden', 'true');
    bg = back.getContext('2d'); fg = front.getContext('2d');
    if (!bg || !fg) return false;
    box.appendChild(back);
    doc.body.appendChild(front);
    flake = flakeSprite();
    scatter();
    return true;
  }

  // ── Переключатель «сейчас / к концу прогулки» ──────────────────────────
  var dock = null, dockHtml = '';
  function skyWord(s) {
    var t = s.thunder ? 'гроза' : s.hail ? 'град' : s.snow && s.rain ? 'мокрый снег' : s.snow ? 'снег' :
      s.rain ? (s.drizzle ? 'морось' : 'дождь') : s.fog > 0.6 ? 'туман' :
      s.cover < 0.1 ? 'ясно' : s.cover < 0.35 ? 'малооблачно' : s.cover < 0.65 ? 'переменная облачность' :
      s.cover < 0.9 ? 'облачно' : 'пасмурно';
    return t + (s.wind >= 1 ? ' · ветер ' + Math.round(s.wind) + ' м/с' : '');
  }
  function renderDock() {
    var host = doc.getElementById('app');
    if (!host) return;
    if (!dock) {
      dock = doc.createElement('div');
      dock.id = 'skyDock';
      dock.addEventListener('click', function (e) {
        var b = e.target && e.target.closest ? e.target.closest('button[data-sky-mode]') : null;
        if (!b) return;
        mode = b.getAttribute('data-sky-mode');
        sync();
      });
      doc.body.appendChild(dock);
    }
    if (!isAir() || !target || !target.ready) { dock.hidden = true; return; }
    var html = '<div class="sd-word">небо: ' + skyWord(target) + '</div><div class="sd-seg" role="group" aria-label="Какое небо показывать">' +
      '<button type="button" data-sky-mode="now" aria-pressed="' + (mode === 'now') + '">сейчас</button>' +
      '<button type="button" data-sky-mode="end" aria-pressed="' + (mode === 'end') + '">к концу прогулки</button></div>';
    if (html !== dockHtml) { dock.innerHTML = html; dockHtml = html; }
    dock.hidden = false;
  }

  function stop() {
    running = false;
    if (raf) { w.cancelAnimationFrame(raf); raf = 0; }
    rootEl.removeAttribute('data-flash');
    flashOn = false;
  }
  function sync() {
    if (!isAir()) { stop(); renderDock(); if (front) front.style.display = 'none'; return; }
    if (!mount()) return;
    front.style.display = '';
    var first = !target;
    resize();
    target = fromQuery(fromApp());
    if (first) { step(0, true); clouds.forEach(function (c) { c.a = c.rank < countFor(c.layer, target) ? 1 : 0; }); }
    var box = doc.getElementById('clouds');
    var night = target.sun < -6;
    box.setAttribute('data-sky', night ? 'night' : target.sun < 8 ? 'dusk' : 'day');
    // ночью и в грозу небо тёмное — стекло делаем плотнее, чтобы текст читался
    if (night || target.thunder || target.cb) rootEl.setAttribute('data-night', ''); else rootEl.removeAttribute('data-night');
    renderDock();
    if (reduced() || doc.hidden) { stop(); still(); return; }
    if (!running) { running = true; lastTs = 0; raf = w.requestAnimationFrame(frame); }
  }

  function pointer(e) {
    if (e.pointerType === 'touch' || reduced()) return;
    mouse.tx = clamp(e.clientX / Math.max(1, W) * 2 - 1, -1, 1);
    mouse.ty = clamp(e.clientY / Math.max(1, H) * 2 - 1, -1, 1);
    var app = doc.getElementById('app');
    if (app && isAir()) {
      // блик на стекле едет за курсором
      var r = app.getBoundingClientRect();
      app.style.setProperty('--gx', (e.clientX - r.left) + 'px');
      app.style.setProperty('--gy', (e.clientY - r.top) + 'px');
    }
  }

  function init() {
    w.addEventListener('pointermove', pointer, { passive: true });
    doc.addEventListener('mouseleave', function () { mouse.tx = mouse.ty = 0; });
    w.addEventListener('resize', function () { if (back && resize()) sync(); });
    doc.addEventListener('visibilitychange', function () { if (doc.hidden) stop(); else sync(); });
    if (w.MutationObserver) new MutationObserver(sync).observe(rootEl, { attributes: true, attributeFilter: ['data-theme'] });
    w.setInterval(function () { if (!doc.hidden) sync(); }, 60000);
    sync();
  }

  w.__UteplinhoSky = { sync: sync, state: function () { return target; }, strike: function () { strike(false); }, still: still };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
