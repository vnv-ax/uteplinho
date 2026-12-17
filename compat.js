// Совместимость со старыми iPhone / Safari:
//  - небольшие полифилы (Promise.finally, AbortController, closest и т.п.);
//  - если WebGL2 недоступен (Safari до iOS 15), вместо 3D-сцены рисуется
//    лёгкая пиксельная 2D-сцена на canvas — подсказки городов, расчёт одежды
//    и кнопка «КАДР» продолжают работать.
(function () {
  'use strict';
  var w = window;

  if (w.Promise && !Promise.prototype['finally']) {
    Promise.prototype['finally'] = function (cb) {
      var P = this.constructor || Promise;
      return this.then(function (v) {
        return P.resolve(cb()).then(function () { return v; });
      }, function (e) {
        return P.resolve(cb()).then(function () { throw e; });
      });
    };
  }

  if (!w.AbortController) {
    var AbortShim = function () {
      var sig = { aborted: false, onabort: null, _l: [] };
      sig.addEventListener = function (type, fn) { if (type === 'abort' && fn) sig._l.push(fn); };
      sig.removeEventListener = function (type, fn) {
        if (type !== 'abort') return;
        var k = sig._l.indexOf(fn);
        if (k >= 0) sig._l.splice(k, 1);
      };
      sig.throwIfAborted = function () { if (sig.aborted) { var e = new Error('Aborted'); e.name = 'AbortError'; throw e; } };
      this.signal = sig;
    };
    AbortShim.prototype.abort = function () {
      var sig = this.signal;
      if (sig.aborted) return;
      sig.aborted = true;
      var ev = { type: 'abort', target: sig };
      if (typeof sig.onabort === 'function') sig.onabort(ev);
      var list = sig._l.slice();
      for (var i = 0; i < list.length; i++) { try { list[i](ev); } catch (e) {} }
    };
    AbortShim.__polyfill = true;
    w.AbortController = AbortShim;
  }

  try {
    var fontsObj = document.fonts;
    if (!fontsObj) {
      fontsObj = {};
      try { document.fonts = fontsObj; } catch (eA) {}
      if (!document.fonts) {
        try { Object.defineProperty(document, 'fonts', { value: fontsObj, configurable: true }); } catch (eB) {}
      }
    }
    if (typeof fontsObj.load !== 'function') {
      fontsObj.load = function () { return w.Promise ? Promise.resolve([]) : { then: function () { return this; } }; };
    }
    if (!fontsObj.ready && w.Promise) fontsObj.ready = Promise.resolve();
  } catch (e) {}

  if (!Element.prototype.closest) {
    Element.prototype.closest = function (sel) {
      var el = this;
      var m = el.matches || el.webkitMatchesSelector || el.msMatchesSelector || el.mozMatchesSelector;
      while (el && el.nodeType === 1) {
        if (m.call(el, sel)) return el;
        el = el.parentElement || el.parentNode;
      }
      return null;
    };
  }
  if (!Element.prototype.matches) {
    Element.prototype.matches = Element.prototype.webkitMatchesSelector || Element.prototype.msMatchesSelector;
  }
  if (w.NodeList && !NodeList.prototype.forEach) {
    NodeList.prototype.forEach = Array.prototype.forEach;
  }
  if (!Array.prototype.includes) {
    Array.prototype.includes = function (x, from) {
      var a = from || 0;
      if (a < 0) a = Math.max(0, this.length + a);
      for (; a < this.length; a++) if (this[a] === x || (x !== x && this[a] !== this[a])) return true;
      return false;
    };
  }
  if (!Object.assign) {
    Object.assign = function (t) {
      for (var i = 1; i < arguments.length; i++) {
        var s = arguments[i];
        if (s) for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k)) t[k] = s[k];
      }
      return t;
    };
  }

  // ---------- пиксельная 2D-сцена (замена 3D при отсутствии WebGL2) ----------
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function mix(a, b, t) {
    t = clamp(t, 0, 1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }
  function shade(c, f) { return [c[0] * f, c[1] * f, c[2] * f]; }
  function css(c, a) {
    var r = clamp(Math.round(c[0]), 0, 255), g = clamp(Math.round(c[1]), 0, 255), b = clamp(Math.round(c[2]), 0, 255);
    return a == null ? 'rgb(' + r + ',' + g + ',' + b + ')' : 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }
  function hex(v, fb) {
    var s = String(v || '');
    if (s.charAt(0) === '#' && s.length === 4) s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
    if (/^#[0-9a-fA-F]{6}$/.test(s)) {
      return [parseInt(s.substr(1, 2), 16), parseInt(s.substr(3, 2), 16), parseInt(s.substr(5, 2), 16)];
    }
    return fb || [120, 140, 150];
  }
  function makeRand(seed) {
    var s = (seed >>> 0) || 1;
    return function () {
      s = (Math.imul ? Math.imul(s, 1664525) : (s * 1664525)) + 1013904223;
      s = s >>> 0;
      return s / 4294967296;
    };
  }
  function pickColor(c, day) { return mix(shade(c, 0.42), c, day); }

  function buildScene(desc) {
    var rnd = makeRand(1234 + Math.round((desc.cover || 0) * 100) + Math.round((desc.precip && desc.precip.rate || 0) * 100));
    var sc = { stars: [], clouds: [], trees: [], flecks: [], drops: [], motes: [] };
    var i;
    for (i = 0; i < 46; i++) sc.stars.push({ x: rnd(), y: rnd() * 0.9, s: rnd(), ph: rnd() * 6.28 });
    var cc = Math.round(2 + (desc.cover || 0) * 5);
    for (i = 0; i < cc; i++) {
      sc.clouds.push({ x: rnd(), y: 0.08 + rnd() * 0.34, w: 0.14 + rnd() * 0.28, h: 0.035 + rnd() * 0.05, v: 0.012 + rnd() * 0.02, seed: i + 1 });
    }
    var fr = [0.045, 0.12, 0.87, 0.95, 0.24, 0.79, 0.02, 0.985, 0.33, 0.69];
    for (i = 0; i < fr.length; i++) {
      if (i >= 5 && rnd() < 0.45) continue;
      sc.trees.push({ x: fr[i] + (rnd() - 0.5) * 0.03, k: 0.55 + rnd() * 0.55, kind: i % 3, ph: rnd() * 6.28 });
    }
    for (i = 0; i < 46; i++) sc.flecks.push({ x: rnd(), y: rnd(), s: rnd() });
    var kind = desc.precip ? desc.precip.kind : 'none';
    var rate = clamp((desc.precip && desc.precip.rate) || 1, 0.3, 2.5);
    var nDrops = 0;
    if (kind === 'rain' || kind === 'sleet' || kind === 'hail') nDrops = Math.round(26 + 26 * rate);
    else if (kind === 'snow') nDrops = Math.round(28 + 20 * rate);
    for (i = 0; i < nDrops; i++) {
      sc.drops.push({ x: rnd(), y: rnd(), v: 0.55 + rnd() * 0.75, len: 0.02 + rnd() * 0.03, ph: rnd() * 6.28, big: rnd() > 0.86 });
    }
    if ((desc.windMs || 0) > 4 || desc.hot) {
      for (i = 0; i < 18; i++) sc.motes.push({ x: rnd(), y: rnd(), v: 0.3 + rnd(), ph: rnd() * 6.28 });
    }
    return sc;
  }

  function FallbackView(canvas, holder) {
    var ctx = null;
    try { ctx = canvas.getContext('2d'); } catch (e) {}
    if (!ctx) {
      // если WebGL-контекст всё же успел занять canvas — подменяем на чистый
      var fresh = document.createElement('canvas');
      fresh.id = canvas.id || 'c';
      if (canvas.className) fresh.className = canvas.className;
      if (canvas.parentNode) canvas.parentNode.replaceChild(fresh, canvas);
      canvas = fresh;
      ctx = canvas.getContext('2d');
    }
    if (!ctx) throw new Error('2d context unavailable');
    this.canvas = canvas;
    this.holder = holder;
    this.ctx = ctx;
    this.fallback = true;
    this.style = { palette: 'color', ramp: 'hex', cell: 4, crt: true, bloom: false, scan: true, shimmer: false, dither: 0 };
    this.desc = null;
    this.cast = null;
    this.time = 0;
    this.running = false;
    this.staticTarget = 0;
    this.staticLevel = 0;
    this.pulse = 0;
    this.cols = 120;
    this.rows = 80;
    this.scene = null;
    this.sky = null;
    this._scan = null;
    this._vig = null;
    var self = this;
    this.pass = {
      rampKey: null,
      setRamp: function (r) { this.rampKey = r; },
      set: function () {}
    };
    this.onResize = function () { self.resize(); };
    w.addEventListener('resize', this.onResize);
    if (w.ResizeObserver) {
      try { this._ro = new ResizeObserver(this.onResize); this._ro.observe(holder); } catch (e) {}
    }
    this.resize();
  }

  FallbackView.prototype.applyStyle = function (t) { if (t) for (var k in t) if (Object.prototype.hasOwnProperty.call(t, k)) this.style[k] = t[k]; };
  FallbackView.prototype.setDescriptor = function (d) {
    this.desc = d || null;
    var dd = d || { sunElev: -18, cover: 0.15, precip: { kind: 'none', rate: 0 }, windMs: 2, biome: 'conifer', season: 'winter', snowCover: false };
    this.scene = buildScene(dd);
    this.sky = this.computeSky(dd);
    this.draw();
  };
  FallbackView.prototype.setCast = function (c) { this.cast = c || null; this.pulse = 1; this.draw(); };
  FallbackView.prototype.setStatic = function (v) { this.staticTarget = v ? 1 : 0; };

  FallbackView.prototype.computeSky = function (d) {
    var e = Number.isFinite(d.sunElev) ? d.sunElev : -18;
    var n = clamp((e + 7) / 12, 0, 1);
    n = n * n * (3 - 2 * n);
    var sun = Math.exp(-Math.pow((e - 1) / 5, 2));
    var cover = clamp(d.cover || 0, 0, 1);
    var pr = d.precip && d.precip.kind !== 'none' ? 0.5 + 0.3 * (d.precip.rate || 0) : 0;
    var over = clamp(cover * 0.75 + pr * 0.4, 0, 0.95);
    var top = mix([2, 4, 12], [29, 74, 128], n);
    var hor = mix([10, 18, 32], [90, 143, 192], n);
    hor = mix(hor, [208, 102, 58], sun * 0.65 * (1 - cover * 0.6));
    var gt = mix([8, 10, 15], [93, 100, 110], n);
    var gh = mix([14, 17, 23], [120, 128, 138], n);
    if (d.precip && d.precip.kind === 'snow') hor = mix(hor, [154, 164, 174], 0.3 * n);
    top = mix(top, gt, over);
    hor = mix(hor, gh, over * 0.85);
    return { top: top, hor: hor, n: n, cover: cover, over: over, sun: sun };
  };

  FallbackView.prototype.resize = function () {
    var h = this.holder, c = this.canvas;
    var ww = Math.max(200, h.clientWidth || 320), hh = Math.max(140, h.clientHeight || 240);
    var cols = clamp(Math.round(ww / 4), 96, 210);
    var rows = clamp(Math.round(cols * hh / ww), 56, 220);
    this.cols = cols; this.rows = rows;
    c.width = cols; c.height = rows;
    c.style.width = ww + 'px';
    c.style.height = hh + 'px';
    c.style.imageRendering = 'pixelated';
    c.style.webkitImageRendering = 'pixelated';
    try {
      var sc = document.createElement('canvas'); sc.width = 1; sc.height = 2;
      var sx = sc.getContext('2d');
      sx.fillStyle = 'rgba(0,0,0,0.10)'; sx.fillRect(0, 1, 1, 1);
      this._scan = this.ctx.createPattern(sc, 'repeat');
      var vc = document.createElement('canvas'); vc.width = cols; vc.height = rows;
      var vx = vc.getContext('2d');
      var gr = vx.createRadialGradient(cols / 2, rows / 2, Math.min(cols, rows) * 0.35, cols / 2, rows / 2, Math.max(cols, rows) * 0.72);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(0.75, 'rgba(0,0,0,0.18)');
      gr.addColorStop(1, 'rgba(0,0,0,0.55)');
      vx.fillStyle = gr; vx.fillRect(0, 0, cols, rows);
      this._vig = vc;
    } catch (e) { this._scan = null; this._vig = null; }
    if (this.sky) this.draw();
  };

  FallbackView.prototype.draw = function () {
    var g = this.ctx, W = this.cols, H = this.rows, t = this.time;
    var d = this.desc || { sunElev: -18, cover: 0.15, precip: { kind: 'none', rate: 0 }, windMs: 2, biome: 'conifer', season: 'winter', snowCover: false };
    if (!this.scene) this.setDescriptor(this.desc);
    var sky = this.sky || this.computeSky(d);
    var sc = this.scene;
    var hz = Math.round(H * 0.64);
    var gh = H - hz;
    var day = sky.n;
    var i, j;

    // небо — ступенчатый градиент
    var bands = 16;
    for (i = 0; i < bands; i++) {
      var tt = (i + 0.5) / bands;
      g.fillStyle = css(mix(sky.top, sky.hor, Math.pow(tt, 1.35)));
      var y0 = Math.floor(i * hz / bands), y1 = Math.floor((i + 1) * hz / bands);
      g.fillRect(0, y0, W, y1 - y0 + 1);
    }

    // звёзды
    if (day < 0.65 && sky.over < 0.75) {
      var sAlpha = (1 - day / 0.65) * (1 - sky.over) * 0.85;
      for (i = 0; i < sc.stars.length; i++) {
        var st = sc.stars[i];
        if (st.y > 0.6) continue;
        var tw = 0.45 + 0.45 * Math.sin(t * 1.8 + st.ph);
        g.fillStyle = 'rgba(220,235,255,' + (sAlpha * tw).toFixed(2) + ')';
        g.fillRect(Math.floor(st.x * W), Math.floor(st.y * hz), st.s > 0.82 ? 2 : 1, 1);
      }
    }

    // солнце / луна
    var e = Number.isFinite(d.sunElev) ? d.sunElev : -18;
    if (e > -9) {
      var sxp = clamp((e + 6) / 62, 0, 1);
      var sunX = Math.floor(W * (0.14 + 0.72 * sxp));
      var sunY = Math.floor(hz - Math.sin(sxp * Math.PI) * hz * 0.72 - 2);
      var sunCol = mix([255, 176, 86], [255, 236, 170], clamp(e / 40, 0, 1));
      var dim = (1 - sky.over * 0.8);
      g.fillStyle = css(sunCol, 0.16 * dim); g.fillRect(sunX - 8, sunY - 8, 16, 16);
      g.fillStyle = css(sunCol, 0.28 * dim); g.fillRect(sunX - 5, sunY - 5, 10, 10);
      g.fillStyle = css(sunCol, 0.95 * dim); g.fillRect(sunX - 3, sunY - 3, 6, 6);
    } else if (sky.over < 0.85) {
      var mx = Math.floor(W * 0.78), my = Math.floor(hz * 0.24);
      g.fillStyle = 'rgba(226,232,214,0.14)'; g.fillRect(mx - 7, my - 7, 14, 14);
      g.fillStyle = 'rgba(232,237,218,' + (0.9 * (1 - sky.over)).toFixed(2) + ')';
      g.fillRect(mx - 4, my - 4, 8, 8);
      g.fillStyle = css(sky.top, 0.9);
      g.fillRect(mx - 1, my - 5, 5, 5);
      g.fillRect(mx - 2, my - 3, 2, 3);
    }

    // облака
    var cloudLight = mix(mix(sky.hor, [255, 255, 255], 0.55), [48, 52, 62], sky.over * 0.75);
    var cloudDark = shade(cloudLight, 0.78);
    for (i = 0; i < sc.clouds.length; i++) {
      var cl = sc.clouds[i];
      var cw = Math.max(10, Math.round(cl.w * W));
      var chh = Math.max(2, Math.round(cl.h * H));
      var cxx = ((cl.x * W + t * cl.v * W * 2.2) % (W + cw * 2)) - cw;
      var cyy = Math.round(cl.y * hz);
      g.fillStyle = css(cloudDark, 0.95);
      g.fillRect(Math.round(cxx), cyy, cw, chh);
      g.fillStyle = css(cloudLight, 0.95);
      g.fillRect(Math.round(cxx) + Math.round(cw * 0.14), cyy - Math.max(1, Math.round(chh * 0.5)), Math.round(cw * 0.55), Math.max(1, Math.round(chh * 0.7)));
      g.fillRect(Math.round(cxx) + Math.round(cw * 0.42), cyy - Math.round(chh * 0.85), Math.round(cw * 0.34), Math.max(1, Math.round(chh)));
    }

    // далёкие холмы
    var hillCol = mix(mix([14, 24, 30], [72, 100, 118], day), shade(sky.hor, 0.7), 0.35);
    g.fillStyle = css(mix(hillCol, [0, 0, 0], 0.12));
    g.beginPath();
    g.moveTo(0, hz + 1);
    for (i = 0; i <= W; i += Math.max(4, Math.round(W / 24))) {
      var hx = i / W;
      var hy = hz - (0.035 + 0.03 * Math.sin(hx * 7 + 1.3) + 0.02 * Math.sin(hx * 15 + 0.4)) * H;
      g.lineTo(i, hy);
    }
    g.lineTo(W, hz + 1); g.closePath(); g.fill();

    // земля
    var snow = !!d.snowCover;
    var base;
    if (snow) base = mix([52, 64, 86], [202, 214, 228], day);
    else if (d.biome === 'tropical') base = mix([20, 44, 34], [62, 118, 66], day);
    else if (d.season === 'autumn') base = mix([42, 38, 28], [120, 98, 56], day);
    else if (d.season === 'winter') base = mix([34, 44, 40], [130, 138, 114], day);
    else base = mix([18, 38, 30], [66, 112, 60], day);
    if (d.hot) base = mix(base, [176, 150, 86], 0.32 * day);
    for (i = 0; i < 7; i++) {
      var gt2 = i / 6;
      var gc = mix(mix(base, sky.hor, 0.16 * (1 - gt2)), [0, 0, 0], gt2 * 0.26);
      var gy0 = hz + Math.floor(i * gh / 7), gy1 = hz + Math.floor((i + 1) * gh / 7);
      g.fillStyle = css(gc);
      g.fillRect(0, gy0, W, gy1 - gy0 + 1);
    }
    g.fillStyle = css(mix(sky.hor, base, 0.55), 0.8);
    g.fillRect(0, hz, W, 1);

    // тропинка
    var pathY = hz + Math.round(gh * 0.34);
    var pathH = Math.max(4, Math.round(gh * 0.2));
    var pathCol = snow ? mix([70, 84, 106], [176, 192, 212], day) : mix(shade(base, 0.6), mix(base, [128, 130, 124], 0.55), day);
    g.fillStyle = css(pathCol, 0.9);
    g.fillRect(Math.round(W * 0.06), pathY, Math.round(W * 0.88), pathH);
    g.fillStyle = css(shade(pathCol, 1.12), 0.7);
    g.fillRect(Math.round(W * 0.06), pathY, Math.round(W * 0.88), 1);

    // снежинки/травинки на земле
    for (i = 0; i < sc.flecks.length; i++) {
      var fk = sc.flecks[i];
      var fx = Math.floor(fk.x * W), fy = hz + 2 + Math.floor(fk.y * (gh - 3));
      g.fillStyle = css(snow ? [236, 242, 250] : shade(base, fk.s > 0.5 ? 1.2 : 0.78), snow ? 0.5 + fk.s * 0.3 : 0.85);
      g.fillRect(fx, fy, snow ? 2 : 1, 1);
    }

    // деревья
    var treasure = (d.windMs || 0) > 5 ? 1 : 0;
    for (i = 0; i < sc.trees.length; i++) {
      var tr = sc.trees[i];
      var tx = Math.round(tr.x * W) + Math.round(Math.sin(t * 1.1 + tr.ph) * (0.35 + treasure * 0.5));
      var th = Math.round(H * 0.2 * tr.k);
      var tby = hz + Math.round(gh * 0.22);
      this.drawTree(g, tx, tby, th, tr.kind, snow, day, d.biome, t);
    }

    // персонажи
    var cx = Math.round(W * 0.5);
    var feetY = pathY + Math.round(pathH * 0.72);
    var charH = clamp(Math.round(H * 0.38), 26, 72);
    if (this.cast) this.drawCast(g, cx, feetY, charH, day, snow, t);
    else {
      g.fillStyle = 'rgba(0,0,0,0.28)';
      g.fillRect(cx - 10, feetY - 1, 20, 2);
    }

    // осадки
    var kind = d.precip ? d.precip.kind : 'none';
    if (kind === 'rain' || kind === 'sleet' || kind === 'hail' || kind === 'snow') {
      var windPx = clamp((d.windMs || 0) / 8, 0, 1.4);
      for (i = 0; i < sc.drops.length; i++) {
        var dr = sc.drops[i];
        if (kind === 'snow') {
          var sx2 = ((dr.x * W + Math.sin(t * 0.9 + dr.ph) * (2 + windPx * 5) + t * (4 + windPx * 14) * dr.v) % W + W) % W;
          var sy2 = ((dr.y * (H + 8) + t * (8 + dr.v * 10)) % (H + 8)) - 4;
          g.fillStyle = 'rgba(240,247,255,' + (0.5 + dr.v * 0.35).toFixed(2) + ')';
          g.fillRect(Math.floor(sx2), Math.floor(sy2), dr.big ? 2 : 1, dr.big ? 2 : 1);
        } else if (kind === 'hail' || (kind === 'sleet' && dr.big)) {
          var hx2 = ((dr.x * W + t * (30 + windPx * 70) * dr.v) % W + W) % W;
          var hy2 = ((dr.y * H + t * (90 + dr.v * 60)) % H);
          g.fillStyle = 'rgba(235,244,255,0.85)';
          g.fillRect(Math.floor(hx2), Math.floor(hy2), 2, 2);
        } else {
          var rx = ((dr.x * W + t * (26 + windPx * 70) * dr.v) % (W + 10) + W) % (W + 10) - 5;
          var ry = ((dr.y * H + t * (95 + dr.v * 70)) % (H + 10)) - 5;
          g.fillStyle = 'rgba(176,206,238,' + (0.4 + dr.v * 0.25).toFixed(2) + ')';
          g.fillRect(Math.floor(rx), Math.floor(ry), 1, Math.max(2, Math.round(H * dr.len)));
          g.fillRect(Math.floor(rx) - 1, Math.floor(ry) + 1, 1, Math.max(2, Math.round(H * dr.len)));
        }
      }
    }
    // ветер / зной
    if (sc.motes.length) {
      var motesHot = !!d.hot;
      for (i = 0; i < sc.motes.length; i++) {
        var mo = sc.motes[i];
        var mx2 = ((mo.x * W + t * (motesHot ? 8 : 34) * mo.v + Math.sin(t + mo.ph) * 4) % W + W) % W;
        var my2 = ((mo.y * (hz + gh) - t * (motesHot ? 5 : 9) * mo.v + Math.sin(t * 1.4 + mo.ph) * 3) % (H + 4) + H + 4) % (H + 4) - 2;
        g.fillStyle = motesHot ? 'rgba(255,224,150,0.35)' : 'rgba(210,226,238,0.28)';
        g.fillRect(Math.floor(mx2), Math.floor(my2), motesHot ? 1 : 2, 1);
      }
    }
    // туман / низкая видимость
    if ((d.fog || (d.visM != null && d.visM < 1500)) && sky.over >= 0) {
      for (i = 0; i < 3; i++) {
        var fyy = Math.floor(hz * (0.25 + i * 0.18)) + Math.round(Math.sin(t * 0.3 + i) * 2);
        g.fillStyle = 'rgba(206,216,226,' + (0.10 + 0.04 * i).toFixed(2) + ')';
        g.fillRect(0, fyy, W, Math.max(3, Math.round(H * 0.06)));
      }
    }
    // молния
    var light = 0;
    if (d.thunder) {
      var cyc = t % 5.3;
      if (cyc < 0.09 || (cyc > 0.19 && cyc < 0.25)) {
        light = 0.42;
        g.fillStyle = 'rgba(235,240,255,0.75)';
        var bx = Math.round(W * (0.3 + 0.4 * ((Math.floor(t / 5.3) * 37) % 10) / 10));
        for (var b = 0; b < 7; b++) g.fillRect(bx + ((b * 7) % 5) - 2, Math.floor(hz * 0.12 + b * hz * 0.075), 2, Math.max(2, Math.round(hz * 0.08)));
      }
    }

    // «помехи» при загрузке/смене кадра
    if (this.staticLevel > 0.03) {
      var rnd = makeRand(Math.floor(t * 1000) + 7);
      var n = Math.round(W * H * 0.012 * this.staticLevel);
      for (i = 0; i < n; i++) {
        g.fillStyle = rnd() > 0.5 ? 'rgba(230,255,235,' + (0.35 * this.staticLevel).toFixed(2) + ')' : 'rgba(0,0,0,' + (0.45 * this.staticLevel).toFixed(2) + ')';
        g.fillRect(Math.floor(rnd() * W), Math.floor(rnd() * H), 1 + (rnd() > 0.9 ? 1 : 0), 1);
      }
      var gy = Math.floor(((t * 0.37) % 1) * H);
      g.fillStyle = 'rgba(200,255,220,' + (0.10 * this.staticLevel).toFixed(2) + ')';
      g.fillRect(0, gy, W, 2);
    }

    // скан-линии, вспышка, виньетка
    if (this._scan) {
      g.fillStyle = this._scan;
      g.fillRect(0, 0, W, H);
    }
    var fl = Math.max(this.pulse * 0.28, light);
    if (fl > 0.01) {
      g.fillStyle = 'rgba(255,255,255,' + clamp(fl, 0, 0.6).toFixed(2) + ')';
      g.fillRect(0, 0, W, H);
    }
    if (this._vig) {
      try { g.drawImage(this._vig, 0, 0); } catch (e) {}
    }
  };

  FallbackView.prototype.drawTree = function (g, x, baseY, h, kind, snow, day, biome, t) {
    var green = pickColor([36, 86, 54], day);
    var trunk = pickColor([78, 56, 40], day);
    var i, half, yy;
    if (biome === 'tropical') {
      g.fillStyle = css(trunk);
      g.fillRect(x - 1, baseY - h, 2, h);
      g.fillStyle = css(green);
      for (i = -1; i <= 1; i++) {
        g.fillRect(x + i * Math.round(h * 0.25) - 2, baseY - h - 3, 5, 2);
        g.fillRect(x + i * Math.round(h * 0.25) - 1, baseY - h - 1, 2, 2);
      }
      return;
    }
    var conifer = biome === 'conifer' || kind === 0;
    g.fillStyle = css(trunk);
    g.fillRect(x - 1, baseY - Math.round(h * 0.25), 2, Math.round(h * 0.25) + 1);
    if (conifer) {
      var tiers = 4;
      for (i = 0; i < tiers; i++) {
        var ty = baseY - h + Math.round(h * (0.12 + i * 0.21));
        half = Math.max(1, Math.round(h * (0.12 + i * 0.085)));
        var th = Math.max(2, Math.round(h * 0.18));
        g.fillStyle = css(mix(green, [0, 0, 0], 0.12 * (tiers - i) / tiers));
        g.fillRect(x - half, ty, half * 2, th);
        if (snow) {
          g.fillStyle = 'rgba(235,242,250,' + (0.55 + day * 0.35).toFixed(2) + ')';
          g.fillRect(x - half + 1, ty, Math.max(2, half), 1);
        }
      }
    } else {
      var crown = Math.round(h * 0.62);
      g.fillStyle = css(green);
      g.fillRect(x - Math.round(crown * 0.34), baseY - h + Math.round(h * 0.12), Math.round(crown * 0.68), crown);
      g.fillRect(x - Math.round(crown * 0.48), baseY - h + Math.round(h * 0.26), Math.round(crown * 0.96), Math.round(crown * 0.58));
      g.fillStyle = css(shade(green, 1.18));
      g.fillRect(x - Math.round(crown * 0.26), baseY - h + Math.round(h * 0.17), Math.round(crown * 0.3), Math.round(crown * 0.28));
      if (snow) {
        g.fillStyle = 'rgba(238,244,250,' + (0.45 + day * 0.4).toFixed(2) + ')';
        g.fillRect(x - Math.round(crown * 0.42), baseY - h + Math.round(h * 0.2), Math.round(crown * 0.7), 1);
        g.fillRect(x - Math.round(crown * 0.3), baseY - h + Math.round(h * 0.12), Math.round(crown * 0.42), 1);
      }
    }
  };

  function outfitInfo(outfit, day) {
    var o = { top: null, inner: null, legs: null, shoe: null, hat: null, neck: null, hand: null, acc: {} };
    if (outfit && outfit.items) {
      for (var i = 0; i < outfit.items.length; i++) {
        var it = outfit.items[i];
        if (!it) continue;
        if (it.slot === 'torso') { o.inner = o.top; o.top = it; }
        else if (it.slot === 'legs') o.legs = it;
        else if (it.slot === 'feet') o.shoe = it;
        else if (it.slot === 'head') o.hat = it;
        else if (it.slot === 'neck') o.neck = it;
        else if (it.slot === 'hands') o.hand = it;
      }
    }
    if (outfit && outfit.accessories) {
      for (var k = 0; k < outfit.accessories.length; k++) {
        var a = outfit.accessories[k];
        if (a && a.slot === 'acc') o.acc[a.id] = a;
      }
    }
    o.topC = pickColor(hex(o.top && o.top.color, [70, 92, 112]), day);
    o.innerC = o.inner ? pickColor(hex(o.inner.color, [60, 70, 80]), day) : null;
    o.legC = pickColor(hex(o.legs && o.legs.color, [52, 64, 88]), day);
    o.shoeC = pickColor(hex(o.shoe && o.shoe.color, [44, 42, 44]), day);
    o.hatC = o.hat ? pickColor(hex(o.hat.color, [150, 60, 60]), day) : null;
    o.neckC = o.neck ? pickColor(hex(o.neck.color, [200, 160, 60]), day) : null;
    o.handC = o.hand ? pickColor(hex(o.hand.color, [110, 130, 160]), day) : null;
    return o;
  }

  FallbackView.prototype.drawCast = function (g, cx, feetY, Hc, day, snow, t) {
    var cast = this.cast;
    if (!cast || !cast.adult) return;
    var act = cast.activity || 'walk';
    var speed = Number(cast.speed) || 1.4;
    var phase = t * (1.2 + speed * 0.9);
    var stroller = !!(cast.child && cast.child.stroller && (act === 'stroll' || act === 'walk' || act === 'sit' || act === 'run'));
    var adultX = cx, childX = cx;
    if (cast.child) {
      if (stroller) { adultX = cx - Hc * 0.12; childX = cx + Hc * 0.62; }
      else if (act === 'sit') { adultX = cx - Hc * 0.16; childX = cx + Hc * 0.2; }
      else { adultX = cx - Hc * 0.24; childX = cx + Hc * 0.26; }
    }
    // тень
    g.fillStyle = 'rgba(0,0,0,0.28)';
    if (cast.child) g.fillRect(Math.round(childX - Hc * 0.34), feetY - 1, Math.round(Hc * 0.8), 2);
    g.fillRect(Math.round(adultX - Hc * 0.28), feetY - 1, Math.round(Hc * 0.56), 2);

    if (act === 'sit') {
      this.drawBench(g, adultX, feetY, Hc, day);
      this.drawPerson(g, adultX, feetY, Hc, cast.adult, act, phase, day, true, t, snow);
      if (cast.child) {
        if (stroller) this.drawStroller(g, childX, feetY, Hc * 0.9, cast.child, day, phase);
        else this.drawPerson(g, childX, feetY - Hc * 0.165, Hc * 0.58, cast.child, 'sit', phase + 1, day, true, t, snow);
      }
      return;
    }
    if (act === 'bike' && !cast.child) {
      this.drawBike(g, adultX, feetY, Hc, day, phase, act);
    }
    if (act === 'ski') this.drawSkis(g, adultX, feetY, Hc, day);
    this.drawPerson(g, adultX, feetY, Hc, cast.adult, act, phase, day, false, t, snow);
    if (cast.child) {
      if (stroller) this.drawStroller(g, childX, feetY, Hc * 0.88, cast.child, day, phase);
      else this.drawPerson(g, childX, feetY, Hc * 0.58, cast.child, act === 'bike' || act === 'ski' ? act : 'walk', phase + 1.3, day, false, t, snow);
    }
    if (act === 'bike' && !cast.child) {
      // велосипед поверх ног
      this.drawBike(g, adultX, feetY, Hc, day, phase, 'bike');
    }
  };

  FallbackView.prototype.drawBench = function (g, cx, feetY, Hc, day) {
    var s = Hc / 28;
    var wood = css(pickColor([120, 86, 54], day));
    var dk = css(pickColor([74, 52, 34], day));
    var x = Math.round(cx - 12 * s);
    g.fillStyle = dk;
    g.fillRect(Math.round(cx - 9 * s), Math.round(feetY - 9 * s), Math.max(1, Math.round(2 * s)), Math.round(9 * s));
    g.fillRect(Math.round(cx + 10 * s), Math.round(feetY - 9 * s), Math.max(1, Math.round(2 * s)), Math.round(9 * s));
    g.fillStyle = wood;
    g.fillRect(x, Math.round(feetY - 11 * s), Math.round(23 * s), Math.max(2, Math.round(2 * s)));
    g.fillRect(Math.round(cx - 13 * s), Math.round(feetY - 25 * s), Math.max(2, Math.round(18 * s)), Math.max(2, Math.round(2 * s)));
    g.fillRect(Math.round(cx - 13 * s), Math.round(feetY - 21 * s), Math.max(1, Math.round(2 * s)), Math.round(10 * s));
    g.fillStyle = dk;
    g.fillRect(x, Math.round(feetY - 9 * s), Math.round(23 * s), 1);
  };

  FallbackView.prototype.drawBike = function (g, cx, feetY, Hc, day, phase, act) {
    var s = Hc / 28;
    var wheel = css(pickColor([36, 40, 46], day));
    var rim = css(pickColor([150, 165, 178], day));
    var frameC = css(pickColor([84, 196, 214], day));
    var r = 6.2 * s;
    var wy = feetY - r;
    var w1 = cx - 8.5 * s, w2 = cx + 8.5 * s;
    g.lineWidth = Math.max(1, Math.round(1.1 * s));
    g.strokeStyle = wheel;
    g.beginPath(); g.arc(w1, wy, r, 0, 6.2832); g.stroke();
    g.beginPath(); g.arc(w2, wy, r, 0, 6.2832); g.stroke();
    g.strokeStyle = rim;
    g.lineWidth = Math.max(1, Math.round(0.7 * s));
    var spin = phase % 6.2832;
    for (var k = 0; k < 3; k++) {
      var a = spin + k * 2.094;
      g.beginPath(); g.moveTo(w1, wy); g.lineTo(w1 + Math.cos(a) * r * 0.8, wy + Math.sin(a) * r * 0.8); g.stroke();
      g.beginPath(); g.moveTo(w2, wy); g.lineTo(w2 + Math.cos(a) * r * 0.8, wy + Math.sin(a) * r * 0.8); g.stroke();
    }
    g.strokeStyle = frameC;
    g.lineWidth = Math.max(1, Math.round(1.2 * s));
    var bb = { x: cx, y: feetY - 6.5 * s };
    var seat = { x: cx - 4 * s, y: feetY - 17 * s };
    var head = { x: cx + 6 * s, y: feetY - 16 * s };
    g.beginPath();
    g.moveTo(w1, wy); g.lineTo(seat.x, seat.y); g.lineTo(bb.x, bb.y); g.lineTo(w1, wy);
    g.moveTo(bb.x, bb.y); g.lineTo(head.x, head.y); g.lineTo(w2, wy);
    g.moveTo(seat.x, seat.y); g.lineTo(head.x, head.y);
    g.stroke();
    g.fillStyle = wheel;
    g.fillRect(Math.round(seat.x - 3 * s), Math.round(seat.y - 2 * s), Math.round(6 * s), Math.max(1, Math.round(1.5 * s)));
    g.fillStyle = rim;
    g.fillRect(Math.round(head.x - 1 * s), Math.round(head.y - 2 * s), Math.round(2 * s), Math.round(2 * s));
  };

  FallbackView.prototype.drawSkis = function (g, cx, feetY, Hc, day) {
    var s = Hc / 28;
    g.fillStyle = css(pickColor([214, 92, 72], day));
    g.fillRect(Math.round(cx - 8 * s), feetY - 1, Math.round(26 * s), Math.max(2, Math.round(1.4 * s)));
    g.fillRect(Math.round(cx - 4 * s), feetY + Math.max(1, Math.round(0.8 * s)), Math.round(24 * s), Math.max(1, Math.round(1.2 * s)));
    g.fillRect(Math.round(cx + 17 * s), feetY - 2, Math.round(3 * s), Math.max(2, Math.round(2 * s)));
  };

  FallbackView.prototype.drawPerson = function (g, cx, feetY, height, person, act, phase, day, seated, t, snow) {
    var s = height / 28;
    var o = outfitInfo(person && person.outfit, day);
    var skin = pickColor([236, 190, 152], day);
    var hair = pickColor([64, 44, 32], day);
    var dark = pickColor([24, 22, 26], day);
    var moving = act === 'walk' || act === 'stroll' || act === 'run' || act === 'play';
    var swing = moving ? Math.sin(phase) : 0;
    var fast = act === 'run' ? 1.6 : 1;
    var bob = act === 'play' ? Math.abs(Math.sin(phase * 1.6)) * 3 : (moving ? Math.abs(Math.sin(phase)) * 1.1 : 0);
    var yoff = -bob;
    var R = function (x, y, wd, ht, col) {
      g.fillStyle = col;
      g.fillRect(Math.round(cx + x * s), Math.round(feetY + (y + yoff) * s), Math.max(1, Math.round(wd * s)), Math.max(1, Math.round(ht * s)));
    };
    var top = css(o.topC), topD = css(shade(o.topC, 0.76)), topL = css(shade(o.topC, 1.16));
    var legC = css(o.legC), legD = css(shade(o.legC, 0.78));
    var shoe = css(o.shoeC);
    var longCoat = o.top && (o.top.id === 'parka' || o.top.id === 'raincoat' || o.top.style && (o.top.style.len || 0) > 0.12);

    if (seated) {
      this.drawSeated(g, cx, feetY, height, o, person, act, phase, day, t, snow);
      return;
    }
    if (act === 'bike') {
      // велосипедист: слегка наклонён, ноги на педалях
      R(-4, -11, 3, 8, legC);
      R(1, -11, 3, 8, legD);
      R(-4, -3, 4, 2.2, shoe);
      R(1, -3, 4, 2.2, shoe);
    } else {
      var lx = moving ? swing * 1.4 * fast : 0;
      var rx = moving ? -swing * 1.4 * fast : 0;
      var ly = moving ? Math.max(0, -swing) * 0.9 * fast : 0;
      var ry = moving ? Math.max(0, swing) * 0.9 * fast : 0;
      R(-4 + lx, -10 + ly, 3.2, 8 - ly, legC);
      R(0.8 + rx, -10 + ry, 3.2, 8 - ry, legD);
      R(-4.4 + lx, -2 + ly, 4, 2, shoe);
      R(0.8 + rx, -2 + ry, 4, 2, shoe);
      if (o.legs && o.legs.id === 'shorts') {
        R(-4 + lx, -4 + ly, 3.2, 3, css(skin, 0.95));
        R(0.8 + rx, -4 + ry, 3.2, 3, css(skin, 0.95));
      }
    }

    // торс
    var torsoTop = -21, torsoBot = longCoat ? -6 : -10;
    R(-5, torsoTop, 10, torsoBot - torsoTop, top);
    R(-5, torsoTop, 1.6, torsoBot - torsoTop, topL);
    R(3.6, torsoTop, 1.4, torsoBot - torsoTop, topD);
    if (o.innerC && o.top && o.inner && o.inner.id !== o.top.id) {
      R(-1.6, torsoTop + 0.6, 3.2, Math.min(8, torsoBot - torsoTop - 2), css(o.innerC));
    }
    R(-1, torsoTop, 0.8, longCoat ? 13 : 9, topD);
    if (o.acc.reflective) {
      var rc = css(pickColor(hex(o.acc.reflective.color, [230, 255, 70]), day));
      R(-5, torsoTop + 3, 10, 1.8, rc);
      R(-5, torsoTop + 7, 10, 1.2, rc);
    }
    // руки
    var armSwing = moving ? swing * 1.3 * fast : 0;
    if (act === 'play') {
      R(-7.6, -27, 2.6, 8, topD);
      R(5, -27, 2.6, 8, topD);
      R(-7.8, -29.2, 3, 2.6, o.handC ? css(o.handC) : css(skin));
      R(4.8, -29.2, 3, 2.6, o.handC ? css(o.handC) : css(skin));
    } else {
      R(-7.8, -20, 2.6, 8 + armSwing * 0.5, topD);
      R(5.2, -20, 2.6, 8 - armSwing * 0.5, top);
      R(-7.9, -12.2 + armSwing * 0.5, 2.8, 2.6, o.handC ? css(o.handC) : css(skin));
      R(5.1, -12.2 - armSwing * 0.5, 2.8, 2.6, o.handC ? css(o.handC) : css(skin));
    }

    // шея и голова
    if (o.neck) {
      var nc = css(o.neckC);
      R(-4.4, -22.4, 8.8, 2.6, nc);
      R(-2.6, -24.2, 5.2, 2.2, nc);
      R(2.4, -20.4, 2, 5, shade(o.neckC, 0.86));
    }
    R(-3.4, -28.2, 6.8, 7.2, css(skin));
    R(2.2, -28.2, 1.2, 7.2, css(shade(skin, 0.82)));
    R(-3.4, -28.4, 6.8, 2, hair);
    if (person && person.gender === 'f') {
      R(-4.2, -27.4, 1.3, 6, hair);
      R(3, -27.4, 1.3, 5, hair);
    }
    R(-2.2, -25.2, 1, 1, dark);
    R(1.2, -25.2, 1, 1, dark);
    R(-0.7, -23.4, 1.6, 0.7, css(shade(skin, 0.72)));

    // головной убор
    if (o.hat) {
      var hat = o.hatC, hatD = shade(o.hatC, 0.78), hatL = shade(o.hatC, 1.15);
      var kind = o.hat.style && o.hat.style.kind || o.hat.id;
      if (kind === 'cap') {
        R(-4.2, -30, 8.4, 3, css(hat));
        R(-4.2, -27.6, 9.8, 1.4, css(hatD));
      } else if (kind === 'panama') {
        R(-3.8, -30.4, 7.6, 3, css(hatL));
        R(-6.4, -27.8, 12.8, 1.6, css(hat));
      } else if (kind === 'earflap') {
        R(-4.6, -30.2, 9.2, 4, css(hat));
        R(-5.2, -27.8, 1.8, 4, css(hatD));
        R(3.4, -27.8, 1.8, 4, css(hatD));
        R(-4.6, -27.2, 9.2, 1.2, css(hatD));
      } else {
        R(-4.4, -30.2, 8.8, 4, css(hat));
        R(-4.4, -27.4, 8.8, 1.4, css(hatD));
        R(-1, -31.4, 2, 1.6, css(hatL));
      }
    }
    if (o.acc.helmet) {
      var hc3 = css(pickColor(hex(o.acc.helmet.color, [255, 84, 112]), day));
      R(-4.8, -30.4, 9.6, 4.4, hc3);
      R(-4.8, -28.8, 9.6, 1.2, css(shade(pickColor(hex(o.acc.helmet.color, [255, 84, 112]), day), 0.75)));
      R(4.4, -27.4, 1, 3, css(shade(o.topC, 0.5)));
    }
    if (o.acc.sunglasses) {
      R(-3.8, -25.8, 7.6, 1.7, css(pickColor([22, 24, 28], day)));
      R(-3.8, -25.8, 7.6, 0.6, 'rgba(255,255,255,0.25)');
    }
    if (o.acc.umbrella) {
      var uc = pickColor(hex(o.acc.umbrella.color, [232, 67, 147]), day);
      var ux = 6.6, uy = -12;
      g.strokeStyle = css(shade(uc, 0.55));
      g.lineWidth = Math.max(1, Math.round(0.8 * s));
      g.beginPath(); g.moveTo(Math.round(cx + ux * s), Math.round(feetY + (uy + yoff) * s)); g.lineTo(Math.round(cx + ux * s), Math.round(feetY + (-37 + yoff) * s)); g.stroke();
      R(ux - 10, -39.4, 20, 2, css(uc));
      R(ux - 7, -41.2, 14, 1.8, css(uc));
      R(ux - 3.4, -42.8, 6.8, 1.6, css(shade(uc, 1.15)));
      R(ux - 10, -37.4, 20, 1, css(shade(uc, 0.72)));
      R(ux - 10, -37.4, 1.6, 1.8, css(shade(uc, 0.72)));
      R(ux + 8.4, -37.4, 1.6, 1.8, css(shade(uc, 0.72)));
    }
  };

  FallbackView.prototype.drawSeated = function (g, cx, feetY, height, o, person, act, phase, day, t, snow) {
    var s = height / 28;
    var skin = pickColor([236, 190, 152], day);
    var hair = pickColor([64, 44, 32], day);
    var dark = pickColor([24, 22, 26], day);
    var R = function (x, y, wd, ht, col) {
      g.fillStyle = col;
      g.fillRect(Math.round(cx + x * s), Math.round(feetY + y * s), Math.max(1, Math.round(wd * s)), Math.max(1, Math.round(ht * s)));
    };
    var top = css(o.topC), topD = css(shade(o.topC, 0.76)), topL = css(shade(o.topC, 1.16));
    var legC = css(o.legC), legD = css(shade(o.legC, 0.78));
    var shoe = css(o.shoeC);
    // сидит на скамейке: бёдра на уровне сиденья (y=-10.5), голени вниз
    R(-2.4, -10.4, 8.4, 3.2, legC);
    R(4.8, -9.4, 3, 8.4, legD);
    R(4.4, -2, 4.4, 2, shoe);
    if (o.legs && o.legs.id === 'shorts') R(4.8, -7.4, 3, 5.4, css(skin, 0.95));
    var torsoTop = -21.5, torsoBot = -9.4;
    R(-3.4, torsoTop, 9.6, torsoBot - torsoTop, top);
    R(-3.4, torsoTop, 1.6, torsoBot - torsoTop, topL);
    R(4.8, torsoTop, 1.4, torsoBot - torsoTop, topD);
    if (o.innerC && o.top && o.inner && o.inner.id !== o.top.id) R(-0.2, torsoTop + 0.6, 3, 8, css(o.innerC));
    if (o.acc.reflective) {
      var rc = css(pickColor(hex(o.acc.reflective.color, [230, 255, 70]), day));
      R(-3.4, torsoTop + 3, 9.6, 1.8, rc);
      R(-3.4, torsoTop + 7, 9.6, 1.2, rc);
    }
    R(-6.2, -20, 2.6, 9, topD);
    R(6.2, -20, 2.6, 8, top);
    R(-6.3, -11.8, 2.8, 2.6, o.handC ? css(o.handC) : css(skin));
    R(6.1, -12.4, 2.8, 2.6, o.handC ? css(o.handC) : css(skin));
    if (o.neck) {
      var nc = css(o.neckC);
      R(-2.8, -23, 8.8, 2.6, nc);
      R(3.4, -21, 2, 5, shade(o.neckC, 0.86));
    }
    R(-1.8, -28.6, 6.8, 7, css(skin));
    R(3.8, -28.6, 1.2, 7, css(shade(skin, 0.82)));
    R(-1.8, -28.8, 6.8, 2, hair);
    if (person && person.gender === 'f') { R(-2.6, -27.8, 1.3, 6, hair); R(4.6, -27.8, 1.3, 5, hair); }
    R(-0.6, -25.6, 1, 1, dark);
    R(2.8, -25.6, 1, 1, dark);
    if (o.hat) {
      var hat = o.hatC, hatD = shade(o.hatC, 0.78), hatL = shade(o.hatC, 1.15);
      var kind = o.hat.style && o.hat.style.kind || o.hat.id;
      if (kind === 'cap') { R(-2.6, -30.4, 8.4, 3, css(hat)); R(-2.6, -28, 9.8, 1.4, css(hatD)); }
      else if (kind === 'panama') { R(-2.2, -30.8, 7.6, 3, css(hatL)); R(-4.8, -28.2, 12.8, 1.6, css(hat)); }
      else if (kind === 'earflap') { R(-3, -30.6, 9.2, 4, css(hat)); R(-3.6, -28.2, 1.8, 4, css(hatD)); R(5, -28.2, 1.8, 4, css(hatD)); }
      else { R(-2.8, -30.6, 8.8, 4, css(hat)); R(-2.8, -27.8, 8.8, 1.4, css(hatD)); R(0.6, -31.8, 2, 1.6, css(hatL)); }
    }
    if (o.acc.sunglasses) R(-2.2, -26.2, 7.6, 1.7, css(pickColor([22, 24, 28], day)));
    if (o.acc.umbrella) {
      var uc = pickColor(hex(o.acc.umbrella.color, [232, 67, 147]), day);
      var ux = 7.4;
      g.strokeStyle = css(shade(uc, 0.55));
      g.lineWidth = Math.max(1, Math.round(0.8 * s));
      g.beginPath(); g.moveTo(Math.round(cx + ux * s), Math.round(feetY - 12 * s)); g.lineTo(Math.round(cx + ux * s), Math.round(feetY - 37 * s)); g.stroke();
      R(ux - 10, -39.4, 20, 2, css(uc));
      R(ux - 7, -41.2, 14, 1.8, css(uc));
      R(ux - 10, -37.4, 20, 1, css(shade(uc, 0.72)));
    }
  };

  FallbackView.prototype.drawStroller = function (g, cx, feetY, height, child, day, phase) {
    var s = height / 28;
    var cr = child && child.outfit;
    var info = outfitInfo(cr, day);
    var bodyC = css(info.topC);
    var bodyD = css(shade(info.topC, 0.78));
    var frameC = css(pickColor([104, 112, 120], day));
    var dark = css(pickColor([28, 30, 34], day));
    var R = function (x, y, wd, ht, col) {
      g.fillStyle = col;
      g.fillRect(Math.round(cx + x * s), Math.round(feetY + y * s), Math.max(1, Math.round(wd * s)), Math.max(1, Math.round(ht * s)));
    };
    // колёса
    var wr = Math.max(2, Math.round(4.2 * s));
    g.fillStyle = dark;
    g.fillRect(Math.round(cx - 7 * s - wr * 0.5), Math.round(feetY - wr * 2), wr * 1.1, wr * 1.6);
    g.fillRect(Math.round(cx + 6 * s - wr * 0.5), Math.round(feetY - wr * 2), wr * 1.1, wr * 1.6);
    g.beginPath(); g.arc(Math.round(cx - 6.4 * s), Math.round(feetY - wr * 0.9), wr * 0.55, 0, 6.2832); g.fill();
    g.beginPath(); g.arc(Math.round(cx + 6.6 * s), Math.round(feetY - wr * 0.9), wr * 0.55, 0, 6.2832); g.fill();
    // рама
    g.strokeStyle = frameC; g.lineWidth = Math.max(1, Math.round(1.1 * s));
    g.beginPath();
    g.moveTo(Math.round(cx - 6 * s), Math.round(feetY - wr)); g.lineTo(Math.round(cx - 3 * s), Math.round(feetY - 14 * s));
    g.moveTo(Math.round(cx + 6 * s), Math.round(feetY - wr)); g.lineTo(Math.round(cx + 9 * s), Math.round(feetY - 19 * s));
    g.moveTo(Math.round(cx - 3 * s), Math.round(feetY - 14 * s)); g.lineTo(Math.round(cx + 9 * s), Math.round(feetY - 19 * s));
    g.stroke();
    R(8, -21, 4, 2, frameC);
    // люлька / сиденье
    R(-5, -13.4, 11, 6, bodyC);
    R(-5, -13.4, 11, 1.4, css(shade(info.topC, 1.18)));
    R(-5, -8.9, 11, 1.4, bodyD);
    // капюшон
    R(-4.6, -17, 7.4, 4.4, bodyD);
    R(-3.4, -18.4, 5, 1.8, bodyC);
    // ребёнок: лицо + шапка
    var skin = css(pickColor([236, 190, 152], day));
    R(-1.2, -17.2, 4.2, 3.6, skin);
    R(-1.6, -18.6, 5, 1.6, info.hatC ? css(info.hatC) : bodyD);
    R(0.2, -15.8, 0.8, 0.8, css(pickColor([24, 22, 26], day)));
    // одеяло
    if (cr && cr.accessories && cr.accessories.some(function (a) { return a && a.id === 'blanket'; })) {
      R(-4, -9.6, 9, 3, css(pickColor([170, 190, 214], day)));
    }
  };

  FallbackView.prototype.frame = function (dt) {
    if (!(dt > 0)) dt = 0.016;
    this.time += Math.min(dt, 0.1);
    this.staticLevel += (this.staticTarget - this.staticLevel) * Math.min(1, dt * 6);
    this.pulse = Math.max(0, this.pulse - dt * 2.2);
    this.draw();
  };
  FallbackView.prototype.start = function () {
    if (this.running) return;
    this.running = true;
    var self = this;
    var raf = w.requestAnimationFrame || function (cb) { return setTimeout(function () { cb(Date.now()); }, 16); };
    var last = (w.performance && w.performance.now) ? w.performance.now() : Date.now();
    var tick = function () {
      if (!self.running) return;
      raf(tick);
      if (document.hidden) { last = (w.performance && w.performance.now) ? w.performance.now() : Date.now(); return; }
      var now = (w.performance && w.performance.now) ? w.performance.now() : Date.now();
      var dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      self.frame(dt);
    };
    tick();
  };
  FallbackView.prototype.stop = function () { this.running = false; };
  FallbackView.prototype.advance = function (t, step) {
    step = step || 1 / 30;
    for (var x = 0; x < t; x += step) this.frame(step);
  };
  FallbackView.prototype.snapshot = function () {
    this.frame(0.0001);
    try {
      var ww = Math.max(1, Math.round(this.holder.clientWidth || this.canvas.width));
      var hh = Math.max(1, Math.round(this.holder.clientHeight || this.canvas.height));
      var out = document.createElement('canvas');
      out.width = ww; out.height = hh;
      var ox = out.getContext('2d');
      ox.imageSmoothingEnabled = false;
      ox.webkitImageSmoothingEnabled = false;
      ox.mozImageSmoothingEnabled = false;
      ox.drawImage(this.canvas, 0, 0, ww, hh);
      return out.toDataURL('image/png');
    } catch (e) {
      return this.canvas.toDataURL('image/png');
    }
  };

  function stubView(canvas, holder) {
    var v = {
      canvas: canvas, holder: holder, fallback: true, renderer: null,
      style: { palette: 'color', ramp: 'hex', cell: 4 },
      pass: { rampKey: null, setRamp: function () {}, set: function () {} },
      setDescriptor: function () {}, setCast: function () {}, setStatic: function () {},
      applyStyle: function () {}, resize: function () {}, frame: function () {},
      start: function () {}, stop: function () {}, advance: function () {},
      snapshot: function () { try { return canvas.toDataURL('image/png'); } catch (e) { return ''; } }
    };
    return v;
  }

  w.__UteplinhoView = function (To, canvas, holder) {
    var canGL = false;
    if (w.WebGL2RenderingContext) {
      try {
        var probe = document.createElement('canvas');
        canGL = !!probe.getContext('webgl2');
      } catch (e) { canGL = false; }
    }
    if (canGL) {
      try {
        var v = new To(canvas, holder);
        if (v && v.renderer) return v;
      } catch (e) {}
    }
    try {
      return new FallbackView(canvas, holder);
    } catch (e2) {
      return stubView(canvas, holder);
    }
  };
})();
