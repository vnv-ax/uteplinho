// Векторные пейзажи для «воздушной» темы.
// Рисуются на Canvas 2D: мягкое небо, слоистые холмы и горы, озеро,
// деревья по сезону, погода и персонажи в подобранной одежде.
// Код намеренно написан в ES5-стиле — работает на старых iPhone.
(function (w) {
  'use strict';

  var PI = Math.PI, TAU = PI * 2;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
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
    if (s.charAt(0) === '#' && s.length === 7) {
      return [parseInt(s.substr(1, 2), 16), parseInt(s.substr(3, 2), 16), parseInt(s.substr(5, 2), 16)];
    }
    return fb || [110, 140, 155];
  }
  function rnd(seed) {
    var s = (seed >>> 0) || 1;
    return function () {
      s = (Math.imul ? Math.imul(s, 1664525) : s * 1664525) + 1013904223;
      s = s >>> 0;
      return s / 4294967296;
    };
  }
  function oval(g, cx, cy, rx, ry, fill, stroke, lw) {
    g.save();
    g.translate(cx, cy);
    g.scale(Math.max(0.001, rx), Math.max(0.001, ry));
    g.beginPath();
    g.arc(0, 0, 1, 0, TAU);
    g.restore();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); }
  }
  function roundRect(g, x, y, wd, ht, r) {
    r = Math.min(r, Math.abs(wd) / 2, Math.abs(ht) / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + wd - r, y);
    g.quadraticCurveTo(x + wd, y, x + wd, y + r);
    g.lineTo(x + wd, y + ht - r);
    g.quadraticCurveTo(x + wd, y + ht, x + wd - r, y + ht);
    g.lineTo(x + r, y + ht);
    g.quadraticCurveTo(x, y + ht, x, y + ht - r);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }

  var DEFAULT = {
    sunElev: 18, cover: 0.22, precip: { kind: 'none', rate: 0 }, thunder: false, fog: false,
    visM: 10000, windMs: 3, gustMs: 4, tempC: 18, season: 'summer', biome: 'deciduous',
    snowCover: false, hot: false, isNight: false, lat: 55.75, lon: 37.62
  };

  function normDesc(d) {
    d = d || {};
    return {
      sunElev: Number.isFinite(d.sunElev) ? d.sunElev : 18,
      cover: clamp(Number(d.cover) || 0, 0, 1),
      precip: d.precip || { kind: 'none', rate: 0 },
      thunder: !!d.thunder,
      fog: !!d.fog || Number(d.visM) < 1500,
      visM: Number.isFinite(d.visM) ? d.visM : 10000,
      windMs: Number(d.windMs) || 0,
      gustMs: Number(d.gustMs) || 0,
      tempC: Number.isFinite(d.tempC) ? d.tempC : 18,
      season: d.season || 'summer',
      biome: d.biome || 'deciduous',
      snowCover: !!d.snowCover,
      hot: !!d.hot || Number(d.tempC) >= 29,
      isNight: !!d.isNight,
      lat: Number.isFinite(d.lat) ? d.lat : 55.75,
      lon: Number.isFinite(d.lon) ? d.lon : 37.62
    };
  }

  // ── Палитра и состояние сцены ────────────────────────────────────────────
  function palette(d) {
    var p = {};
    var e = d.sunElev;
    var kind = (d.precip && d.precip.kind) || 'none';
    var rate = clamp((d.precip && d.precip.rate) || 0, 0, 3);
    var cover = d.cover;
    var over = clamp(cover * 0.72 + (kind !== 'none' ? 0.2 : 0) + (d.thunder ? 0.2 : 0) + (d.fog ? 0.16 : 0), 0, 0.94);
    var day = smooth(-8, 7, e);
    var dusk = Math.exp(-Math.pow((e - 1.5) / 7, 2));
    var night = 1 - day;
    var snow = d.snowCover || kind === 'snow';
    var season = d.season;
    var biome = d.biome;
    var hot = d.hot;

    var top = [112, 178, 226], mid = [172, 216, 238], bot = [238, 246, 243];
    if (hot) { top = [84, 170, 216]; mid = [144, 212, 229]; bot = [253, 240, 214]; }
    if (biome === 'tropical') { top = [88, 184, 218]; mid = [132, 214, 224]; bot = [242, 246, 227]; }
    top = mix([20, 33, 66], top, day);
    mid = mix([42, 61, 104], mid, day);
    bot = mix([98, 108, 150], bot, day);

    top = mix(top, [110, 122, 184], dusk * 0.4 * (0.35 + 0.65 * day));
    mid = mix(mid, [238, 156, 150], dusk * 0.7 * (0.3 + 0.7 * day));
    bot = mix(bot, [255, 216, 172], dusk * 0.86 * (0.3 + 0.7 * day));

    var oTop = mix([72, 88, 108], [158, 173, 186], day);
    var oMid = mix([88, 104, 124], [190, 202, 212], day);
    var oBot = mix([112, 128, 146], [226, 232, 236], day);
    if (kind === 'snow' || snow) {
      oTop = mix(oTop, [190, 203, 217], 0.5);
      oMid = mix(oMid, [217, 227, 237], 0.5);
      oBot = mix(oBot, [244, 248, 251], 0.5);
    }
    top = mix(top, oTop, over * 0.9);
    mid = mix(mid, oMid, over * 0.86);
    bot = mix(bot, oBot, over * 0.8);
    if (d.thunder) {
      top = mix(top, [24, 32, 52], 0.5);
      mid = mix(mid, [48, 60, 84], 0.52);
      bot = mix(bot, [110, 120, 140], 0.34);
    }
    p.top = top; p.mid = mid; p.bot = bot;
    p.day = day; p.night = night; p.dusk = dusk; p.over = over; p.snow = snow; p.hot = hot;
    p.kind = kind; p.cover = cover; p.season = season; p.biome = biome; p.thunder = d.thunder;
    p.foggy = d.fog || d.visM < 1600;
    p.wind = clamp(d.windMs / 14, 0, 1);

    function nightShift(c) { return mix(c, [30, 46, 74], night * 0.78); }
    function atmo(c, k) { return nightShift(mix(c, [154, 168, 180], over * (k == null ? 0.28 : k))); }

    var leafBase;
    if (biome === 'tropical') leafBase = [62, 154, 121];
    else if (season === 'autumn') leafBase = [198, 146, 82];
    else if (season === 'spring') leafBase = [124, 184, 128];
    else if (season === 'winter') leafBase = [142, 164, 146];
    else leafBase = [92, 166, 118];

    p.sun = mix([255, 245, 214], [255, 190, 128], clamp(dusk * 1.1, 0, 1));
    p.sunGlow = mix([255, 232, 178], [255, 160, 112], clamp(dusk, 0, 1));
    p.moon = [240, 237, 218];
    p.ridgeFar = atmo(biome === 'tropical' ? [132, 188, 188] : [122, 162, 180], 0.3);
    var midRidge = biome === 'tropical' ? [92, 164, 146] : (snow ? [170, 192, 214] : (biome === 'conifer' ? [88, 136, 152] : (season === 'autumn' ? [154, 130, 106] : (season === 'spring' ? [124, 176, 134] : (season === 'winter' ? [136, 158, 154] : [92, 152, 134])))));
    p.ridgeMid = atmo(midRidge, 0.16);
    var groundA, groundB;
    if (snow) { groundA = [238, 244, 249]; groundB = [198, 214, 232]; }
    else if (biome === 'tropical' || hot) { groundA = [132, 194, 132]; groundB = [66, 148, 112]; }
    else if (season === 'autumn') { groundA = [200, 164, 108]; groundB = [142, 106, 68]; }
    else if (season === 'spring') { groundA = [166, 206, 142]; groundB = [102, 166, 112]; }
    else if (season === 'winter') { groundA = [186, 200, 188]; groundB = [128, 154, 142]; }
    else { groundA = [122, 178, 124]; groundB = [58, 134, 98]; }
    p.groundTop = nightShift(groundA); p.groundBottom = nightShift(groundB);
    p.groundMid = nightShift(mix(groundA, groundB, 0.42));
    p.meadow = nightShift(mix(groundA, leafBase, 0.28));

    p.lakeTop = atmo(snow ? [226, 238, 246] : (biome === 'tropical' || hot ? [152, 220, 228] : [168, 214, 228]), 0.18);
    p.lakeBottom = atmo(snow ? [188, 208, 228] : (biome === 'tropical' || hot ? [80, 174, 188] : [98, 172, 204]), 0.22);
    p.path = atmo(snow ? [246, 249, 252] : (biome === 'tropical' || hot ? [244, 224, 190] : [232, 214, 186]), 0.12);
    p.pathEdge = atmo(snow ? [204, 220, 236] : [190, 166, 134], 0.18);

    var trunk = [116, 92, 76];
    p.trunk = nightShift(trunk);
    p.trunkDark = nightShift(shade(trunk, 0.76));
    p.leafGreen = nightShift([72, 152, 102]);
    p.leafLight = nightShift([128, 190, 122]);
    p.leafDark = nightShift([46, 114, 88]);
    p.pine = nightShift([42, 116, 102]);
    p.pineDark = nightShift([28, 86, 84]);
    p.pineLight = nightShift([84, 156, 128]);
    p.snowCap = nightShift([246, 250, 253]);
    p.snowShadow = nightShift([202, 218, 236]);
    p.palm = nightShift([48, 148, 114]);
    p.palmLight = nightShift([102, 190, 138]);
    p.palmTrunk = nightShift([172, 136, 96]);
    p.sand = nightShift([226, 204, 160]);

    p.autumn1 = nightShift([232, 146, 76]);
    p.autumn2 = nightShift([208, 92, 70]);
    p.autumn3 = nightShift([242, 190, 88]);
    p.blossom = nightShift([244, 190, 200]);
    p.blossomDark = nightShift([224, 156, 172]);

    p.cloudBody = mix(mix([255, 255, 255], [182, 198, 212], over * 0.82), [64, 80, 114], night * 0.86);
    p.cloudBody = mix(p.cloudBody, [255, 214, 196], dusk * 0.62 * (1 - night));
    p.cloudLight = mix(p.cloudBody, [255, 255, 255], 0.46);
    p.cloudShade = mix(p.cloudBody, [86, 104, 130], 0.32);
    if (d.thunder) { p.cloudBody = mix(p.cloudBody, [58, 68, 92], 0.55); p.cloudLight = mix(p.cloudBody, [176, 184, 202], 0.32); }
    p.birds = day > 0.35 && over < 0.62 && !d.thunder && kind === 'none';
    p.glints = (snow ? 0.35 : 1) * (1 - over * 0.55) + 0.15;
    p.rate = rate;
    return p;
  }

  // ── Генерация детерминированных деталей сцены ─────────────────────────────
  function buildScenery(d, pal) {
    var seed = (Math.abs(Math.round(d.lat * 131 + d.lon * 17)) % 9000) + 17;
    var r = rnd(seed);
    var sc = { clouds: [], stars: [], glints: [], drops: [], snow: [], floaters: [], birds: [], peaks: [] };
    var i, n;

    // облака
    var clearish = pal.cover < 0.18 && pal.kind === 'none';
    n = clearish ? 3 : Math.round(3 + pal.cover * 5 + (pal.over > 0.6 ? 2 : 0));
    for (i = 0; i < n; i++) {
      var depth = 0.55 + r() * 0.75;
      sc.clouds.push({
        x: r(), y: 0.08 + r() * 0.4, w: (clearish ? 0.2 : 0.18) + r() * 0.26,
        h: 0.06 + r() * 0.07, v: (0.003 + r() * 0.006) * depth, depth: depth,
        lumps: 4 + Math.floor(r() * 3), seed: Math.floor(r() * 1000), alpha: 0.55 + r() * 0.34
      });
    }
    // звёзды
    for (i = 0; i < 70; i++) {
      sc.stars.push({ x: r(), y: r() * 0.8, s: 0.7 + r() * 1.3, a: 0.4 + r() * 0.6, spark: r() > 0.88 });
    }
    // блики на воде
    for (i = 0; i < 14; i++) {
      sc.glints.push({ x: 0.16 + r() * 0.68, y: r(), w: 0.03 + r() * 0.07, ph: r() * TAU, sp: 0.6 + r() * 1.4 });
    }
    // осадки
    var kind = pal.kind, rate = pal.rate;
    if (kind === 'rain' || kind === 'sleet' || kind === 'hail') {
      n = Math.round(clamp(58 + 26 * rate, 60, 132));
      for (i = 0; i < n; i++) sc.drops.push({ x: r(), y: r(), sp: 0.8 + r() * 0.7, len: 9 + r() * 10, a: 0.25 + r() * 0.35, lw: 1 + r() * 0.8, hail: kind === 'hail' && r() > 0.7 });
    } else if (kind === 'snow') {
      n = Math.round(clamp(46 + 22 * rate, 50, 110));
      for (i = 0; i < n; i++) sc.snow.push({ x: r(), y: r(), sp: 0.25 + r() * 0.35, r: 1.1 + r() * 2, ph: r() * TAU, sw: 8 + r() * 16, a: 0.5 + r() * 0.45 });
    }
    // листья / лепестки
    if (!pal.snow && kind === 'none' && pal.day > 0.35) {
      if (pal.season === 'autumn') {
        for (i = 0; i < 7; i++) sc.floaters.push({ x: r(), y: 0.3 + r() * 0.5, sp: 0.018 + r() * 0.026, ph: r() * TAU, k: Math.floor(r() * 3), s: 0.7 + r() * 0.6 });
      } else if (pal.season === 'spring') {
        for (i = 0; i < 6; i++) sc.floaters.push({ x: r(), y: 0.3 + r() * 0.5, sp: 0.014 + r() * 0.018, ph: r() * TAU, k: 3, s: 0.6 + r() * 0.5 });
      }
    }
    // птицы
    if (pal.birds) {
      n = 3 + Math.floor(r() * 3);
      for (i = 0; i < n; i++) sc.birds.push({ x: r() * 0.8, y: 0.16 + r() * 0.3, sp: 0.008 + r() * 0.011, ph: r() * TAU, s: 3.4 + r() * 3.2, dir: r() > 0.5 ? 1 : -1 });
    }
    // вершины гор (если есть)
    var peaks = 4 + Math.floor(r() * 3);
    for (i = 0; i < peaks; i++) sc.peaks.push({ x: (i + 0.2 + r() * 0.6) / peaks, h: 0.55 + r() * 0.45, w: 0.18 + r() * 0.12 });
    sc.seed = seed;
    return sc;
  }

  function hasMountain(pal) {
    return pal.biome === 'conifer' || pal.snow || pal.season === 'winter';
  }


  // ── Сцена на Canvas 2D ────────────────────────────────────────────────────
  function AirScene(canvas, holder) {
    this.canvas = canvas;
    this.holder = holder;
    this.ctx = canvas.getContext('2d');
    this.W = 0; this.H = 0; this.dpr = 1;
    this.desc = normDesc(null);
    this.cast = null;
    this.pal = palette(this.desc);
    this.sc = buildScenery(this.desc, this.pal);
    this.t = 0;
    this.staticTarget = 0; this.staticLevel = 0; this.pulse = 0;
    this.running = false; this.active = false;
    this.visible = true; this._loopOn = false; this._gen = 0;
    this._throttle = 0; this.mobile = false;
    this.dirty = true;
    this.skyCache = null; this.landCache = null;
    this.sunPos = null;
    var self = this;
    this._onResize = function () { self.resize(); };
    w.addEventListener('resize', this._onResize);
    if (w.ResizeObserver) {
      try { this._ro = new ResizeObserver(this._onResize); this._ro.observe(holder); } catch (e) {}
    }
    // останавливаем анимацию, когда сцена вне экрана — прокрутка страницы остаётся плавной
    if (w.IntersectionObserver) {
      try {
        this._io = new IntersectionObserver(function (entries) {
          var en = entries && entries[0];
          if (en) self._setVisible(en.isIntersecting);
        }, { rootMargin: '140px 0px' });
        this._io.observe(holder);
      } catch (e) { this._io = null; }
    }
    this.resize();
  }

  AirScene.prototype.resize = function () {
    var ww = Math.max(180, this.holder.clientWidth || this.canvas.clientWidth || 320);
    var hh = Math.max(160, this.holder.clientHeight || this.canvas.clientHeight || 240);
    var small = ww <= 700 || (w.matchMedia && w.matchMedia('(max-width: 960px)').matches);
    var dpr = Math.min(small ? 1.5 : 2, w.devicePixelRatio || 1);
    this.mobile = !!small;
    this._throttle = small ? 33 : 0;
    if (this.W === ww && this.H === hh && this.dpr === dpr) return;
    this.W = ww; this.H = hh; this.dpr = dpr;
    this.canvas.width = Math.round(ww * dpr);
    this.canvas.height = Math.round(hh * dpr);
    this.canvas.style.width = ww + 'px';
    this.canvas.style.height = hh + 'px';
    this.skyCache = document.createElement('canvas');
    this.skyCache.width = this.canvas.width; this.skyCache.height = this.canvas.height;
    this.landCache = document.createElement('canvas');
    this.landCache.width = this.canvas.width; this.landCache.height = this.canvas.height;
    this.dirty = true;
    if (this.W) this.draw();
  };

  AirScene.prototype.setDescriptor = function (d) {
    this.desc = normDesc(d);
    this.pal = palette(this.desc);
    this.sc = buildScenery(this.desc, this.pal);
    this.dirty = true;
    if (this.W) this.draw();
  };
  AirScene.prototype.setCast = function (c) { this.cast = c || null; };
  AirScene.prototype.setStatic = function (v) { this.staticTarget = v ? 1 : 0; };

  AirScene.prototype.ensureCaches = function () {
    if (!this.dirty || !this.skyCache || !this.landCache) return;
    this.dirty = false;
    var d = this.desc, pal = this.pal, sc = this.sc;
    this.paintSky(this.skyCache, this.W, this.H, d, pal, sc);
    this.paintLand(this.landCache, this.W, this.H, d, pal, sc);
  };

  AirScene.prototype.paintSky = function (cv, W, H, d, pal, sc) {
    var g = cv.getContext('2d');
    var dpr = this.dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    var hz = H * 0.575;
    var gr = g.createLinearGradient(0, 0, 0, hz * 1.12);
    gr.addColorStop(0, css(pal.top));
    gr.addColorStop(0.52, css(pal.mid));
    gr.addColorStop(1, css(pal.bot));
    g.fillStyle = gr;
    g.fillRect(0, 0, W, hz * 1.14);

    // звёзды
    var starA = clamp(1 - pal.day * 1.7, 0, 1) * (1 - pal.over * 0.85);
    if (starA > 0.06) {
      for (var i = 0; i < sc.stars.length; i++) {
        var st = sc.stars[i];
        var sx = st.x * W, sy = st.y * hz * 0.92;
        var a = starA * st.a * (0.75 + 0.25 * Math.sin(st.x * 40 + st.y * 90));
        if (st.spark) {
          g.strokeStyle = css([255, 250, 235], a);
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(sx - st.s * 2.2, sy); g.lineTo(sx + st.s * 2.2, sy);
          g.moveTo(sx, sy - st.s * 2.2); g.lineTo(sx, sy + st.s * 2.2);
          g.stroke();
        } else {
          g.fillStyle = css([245, 244, 236], a);
          g.beginPath(); g.arc(sx, sy, st.s * 0.62, 0, TAU); g.fill();
        }
      }
    }

    var e = d.sunElev;
    // солнце
    if (e > -9) {
      var prog = clamp((e + 6) / 66, 0, 1);
      var sx2 = W * (0.13 + 0.74 * prog);
      var sy2 = hz - (0.16 + Math.sin(prog * PI) * 0.5) * hz;
      var sunR = clamp(Math.min(W, H) * 0.055, 15, 38);
      var vis = clamp((e + 9) / 8, 0, 1) * (1 - pal.over * 0.82);
      if (vis > 0.02) {
        var glowR = sunR * (3.6 + pal.dusk * 1.4);
        var rg = g.createRadialGradient(sx2, sy2, sunR * 0.2, sx2, sy2, glowR);
        rg.addColorStop(0, css(pal.sunGlow, 0.5 * vis));
        rg.addColorStop(0.42, css(pal.sunGlow, 0.18 * vis));
        rg.addColorStop(1, css(pal.sunGlow, 0));
        g.fillStyle = rg;
        g.beginPath(); g.arc(sx2, sy2, glowR, 0, TAU); g.fill();
        g.strokeStyle = css(pal.sun, 0.26 * vis);
        g.lineWidth = 1.5;
        g.beginPath(); g.arc(sx2, sy2, sunR * 1.55 + 2, 0, TAU); g.stroke();
        g.fillStyle = css(pal.sun, 0.96 * vis);
        g.beginPath(); g.arc(sx2, sy2, sunR, 0, TAU); g.fill();
        g.fillStyle = css([255, 255, 248], 0.45 * vis);
        g.beginPath(); g.arc(sx2 - sunR * 0.22, sy2 - sunR * 0.24, sunR * 0.52, 0, TAU); g.fill();
      }
      this.sunPos = { x: sx2 / W, y: sy2 / H, vis: vis };
    } else {
      this.sunPos = null;
    }

    // луна
    var moonA = clamp((0.32 - pal.day) / 0.32, 0, 1) * (1 - pal.over * 0.5);
    if (moonA > 0.03) {
      var mx = W * 0.76, my = hz * 0.3, mr = clamp(Math.min(W, H) * 0.047, 14, 30);
      var mg = g.createRadialGradient(mx, my, mr * 0.3, mx, my, mr * 4.4);
      mg.addColorStop(0, css([232, 234, 222], 0.24 * moonA));
      mg.addColorStop(0.45, css([214, 220, 226], 0.08 * moonA));
      mg.addColorStop(1, css([214, 220, 226], 0));
      g.fillStyle = mg;
      g.beginPath(); g.arc(mx, my, mr * 4.4, 0, TAU); g.fill();
      g.fillStyle = css(pal.moon, 0.95 * moonA);
      g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill();
      // «откусываем» серп цветом неба
      var localSky = mix(pal.top, pal.mid, clamp(my / (hz * 0.52), 0, 1));
      g.fillStyle = css(localSky, 0.94);
      g.beginPath(); g.arc(mx + mr * 0.42, my - mr * 0.16, mr * 0.88, 0, TAU); g.fill();
    }

    // лёгкая дымка у горизонта
    var hzGrad = g.createLinearGradient(0, hz * 0.72, 0, hz * 1.05);
    hzGrad.addColorStop(0, css(pal.bot, 0));
    hzGrad.addColorStop(1, css(pal.bot, 0.42));
    g.fillStyle = hzGrad;
    g.fillRect(0, hz * 0.72, W, hz * 0.45);
  };

  function ridgePath(g, W, H, baseY, amp, freq, phase, step) {
    g.beginPath();
    g.moveTo(-2, H + 2);
    for (var x = -2; x <= W + step; x += step) {
      var u = x / W;
      var y = baseY - amp * (0.55 * Math.sin(u * freq * TAU + phase) + 0.3 * Math.sin(u * freq * 1.83 * TAU + phase * 1.7 + 0.6) + 0.15 * Math.sin(u * freq * 3.1 * TAU + phase * 0.5 + 1.2));
      g.lineTo(x, y);
    }
    g.lineTo(W + 2, H + 2);
    g.closePath();
  }

  AirScene.prototype.paintLand = function (cv, W, H, d, pal, sc) {
    var g = cv.getContext('2d');
    var dpr = this.dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    var hz = H * 0.575;
    var step = Math.max(4, W / 110);

    // земля-основа
    var gg = g.createLinearGradient(0, hz, 0, H);
    gg.addColorStop(0, css(pal.groundTop));
    gg.addColorStop(0.45, css(pal.groundMid));
    gg.addColorStop(1, css(pal.groundBottom));
    g.fillStyle = gg;
    g.fillRect(0, hz - 1, W, H - hz + 1);

    // дальние горы
    if (hasMountain(pal)) {
      var count = sc.peaks.length;
      var baseM = hz + H * 0.018, ampM = H * 0.2;
      var mY = function (x) {
        var p = clamp(x / W, 0, 0.9999) * count;
        var idx = Math.floor(p), f = p - idx;
        var pk = sc.peaks[idx];
        var tri = 1 - Math.abs(f - 0.5) * 2;
        return baseM - ampM * pk.h * (0.2 + 0.8 * tri);
      };
      g.beginPath();
      g.moveTo(-2, H + 2);
      for (var mx = -2; mx <= W + step; mx += step) g.lineTo(mx, mY(mx));
      g.lineTo(W + 2, H + 2);
      g.closePath();
      var mg = g.createLinearGradient(0, baseM - ampM, 0, baseM + H * 0.04);
      mg.addColorStop(0, css(mix(pal.ridgeFar, pal.bot, 0.18)));
      mg.addColorStop(1, css(mix(pal.ridgeFar, pal.ridgeMid, 0.45)));
      g.fillStyle = mg;
      g.fill();
      // снежные шапки / светлые грани
      g.save();
      g.clip();
      var capCol = pal.snow ? pal.snowCap : mix(pal.ridgeFar, [255, 250, 240], pal.day > 0.3 ? 0.4 : 0.12);
      for (var pi = 0; pi < count; pi++) {
        var pk2 = sc.peaks[pi];
        var pxc = (pi + 0.5) / count * W;
        var py = baseM - ampM * pk2.h;
        var capH = ampM * pk2.h * 0.3;
        var capW = (W / count) * (0.18 + pk2.w * 0.12);
        g.fillStyle = css(capCol, 0.92);
        g.beginPath();
        g.moveTo(pxc, py - 1);
        g.lineTo(pxc + capW, py + capH);
        g.lineTo(pxc + capW * 0.5, py + capH * 0.76);
        g.lineTo(pxc + capW * 0.18, py + capH * 1.08);
        g.lineTo(pxc, py + capH * 0.82);
        g.lineTo(pxc - capW * 0.22, py + capH * 1.06);
        g.lineTo(pxc - capW * 0.52, py + capH * 0.78);
        g.lineTo(pxc - capW, py + capH);
        g.closePath();
        g.fill();
      }
      g.restore();
    }

    // дальние холмы
    ridgePath(g, W, H, hz + H * 0.014, H * 0.075, 1.15, 0.7 + sc.seed * 0.001, step);
    g.fillStyle = css(pal.ridgeFar);
    g.fill();

    // средние холмы
    ridgePath(g, W, H, hz + H * 0.036, H * 0.06, 1.6, 2.1 + sc.seed * 0.002, step);
    g.fillStyle = css(pal.ridgeMid);
    g.fill();
    // мягкий свет на склоне
    g.save();
    g.globalAlpha = 0.18;
    ridgePath(g, W, H, hz + H * 0.046, H * 0.055, 2.3, 4.4 + sc.seed * 0.0013, step);
    g.fillStyle = css(mix(pal.ridgeMid, pal.bot, 0.7));
    g.fill();
    g.restore();

    // озеро / залив
    var lakeTop = hz + H * 0.062;
    var lakeH = H * 0.118;
    var lakeBottom = lakeTop + lakeH;
    var lx0 = W * 0.11, lx1 = W * 0.93;
    g.beginPath();
    g.moveTo(lx0, lakeTop + lakeH * 0.34);
    g.bezierCurveTo(W * 0.27, lakeTop - lakeH * 0.1, W * 0.58, lakeTop - lakeH * 0.02, lx1, lakeTop + lakeH * 0.2);
    g.bezierCurveTo(W * 0.86, lakeTop + lakeH * 0.66, W * 0.58, lakeTop + lakeH * 1.02, W * 0.36, lakeTop + lakeH * 0.9);
    g.bezierCurveTo(W * 0.22, lakeTop + lakeH * 0.84, W * 0.1, lakeTop + lakeH * 0.76, lx0, lakeTop + lakeH * 0.34);
    g.closePath();
    var lg = g.createLinearGradient(0, lakeTop, 0, lakeBottom);
    lg.addColorStop(0, css(pal.lakeTop));
    lg.addColorStop(0.55, css(mix(pal.lakeTop, pal.lakeBottom, 0.55)));
    lg.addColorStop(1, css(pal.lakeBottom));
    g.fillStyle = lg;
    g.fill();
    g.strokeStyle = css(mix(pal.lakeTop, [255, 255, 255], 0.55), 0.35);
    g.lineWidth = 1.2;
    g.stroke();
    // тёмная линия дальнего берега
    g.beginPath();
    g.moveTo(lx0 + lx0 * 0.02, lakeTop + lakeH * 0.33);
    g.bezierCurveTo(W * 0.27, lakeTop - lakeH * 0.1, W * 0.58, lakeTop - lakeH * 0.02, lx1, lakeTop + lakeH * 0.2);
    g.strokeStyle = css(shade(pal.ridgeMid, 0.75), 0.45);
    g.lineWidth = 2;
    g.stroke();

    // прибрежные деревья и кусты
    drawFarTrees(g, W, H, hz, lakeTop, lakeH, pal, sc);

    // передний план — мягкий холм
    var moundY = H * 0.795;
    var fg = g.createLinearGradient(0, moundY, 0, H);
    fg.addColorStop(0, css(pal.meadow));
    fg.addColorStop(0.5, css(mix(pal.meadow, pal.groundBottom, 0.45)));
    fg.addColorStop(1, css(pal.groundBottom));
    g.beginPath();
    g.moveTo(-2, H + 2);
    g.lineTo(-2, moundY + H * 0.02);
    g.bezierCurveTo(W * 0.18, moundY - H * 0.035, W * 0.38, moundY + H * 0.005, W * 0.55, moundY + H * 0.012);
    g.bezierCurveTo(W * 0.73, moundY + H * 0.02, W * 0.88, moundY - H * 0.022, W + 2, moundY + H * 0.01);
    g.lineTo(W + 2, H + 2);
    g.closePath();
    g.fillStyle = fg;
    g.fill();

    // тропинка от озера к зрителю
    var pathTop = lakeBottom + H * 0.004;
    g.beginPath();
    g.moveTo(W * 0.55, pathTop);
    g.bezierCurveTo(W * 0.44, H * 0.81, W * 0.62, H * 0.86, W * 0.43, H + 2);
    g.lineTo(W * 0.81, H + 2);
    g.bezierCurveTo(W * 0.72, H * 0.92, W * 0.65, H * 0.86, W * 0.66, H * 0.80);
    g.bezierCurveTo(W * 0.67, H * 0.78, W * 0.67, H * 0.772, W * 0.645, pathTop);
    g.closePath();
    g.fillStyle = css(pal.path, 0.92);
    g.fill();
    g.strokeStyle = css(pal.pathEdge, 0.35);
    g.lineWidth = 1.4;
    g.stroke();
    // блик по левому краю тропинки
    g.beginPath();
    g.moveTo(W * 0.553, pathTop + 2);
    g.bezierCurveTo(W * 0.447, H * 0.815, W * 0.622, H * 0.862, W * 0.46, H);
    g.strokeStyle = css(mix(pal.path, [255, 255, 255], 0.55), 0.5);
    g.lineWidth = 2;
    g.stroke();

    // фактура травы / снега / песка
    drawGroundDetails(g, W, H, hz, lakeTop, lakeBottom, pal, sc);

    // крупные деревья по краям кадра
    drawBigTrees(g, W, H, pal, sc);

    // лёгкая световая вуаль сверху для глубины
    var vg = g.createLinearGradient(0, hz * 0.85, 0, H);
    vg.addColorStop(0, css(pal.bot, 0));
    vg.addColorStop(1, css(shade(pal.groundBottom, 0.7), 0.16));
    g.fillStyle = vg;
    g.fillRect(0, hz * 0.85, W, H - hz * 0.85);
  };


  // ── Деревья и растительность ───────────────────────────────────────────────
  function leafColors(pal, seed) {
    if (pal.biome === 'tropical') return [pal.palm, pal.palm, pal.palmLight];
    if (pal.season === 'autumn') {
      var k = Math.abs(Math.floor(seed)) % 3;
      if (k === 0) return [pal.autumn1, pal.autumn1, pal.autumn3];
      if (k === 1) return [pal.autumn2, pal.autumn2, pal.autumn1];
      return [pal.autumn3, pal.autumn3, pal.autumn1];
    }
    if (pal.season === 'spring') {
      if (Math.abs(Math.floor(seed)) % 5 === 2) return [pal.blossomDark, pal.blossom, [255, 232, 236]];
      return [pal.leafDark, pal.leafGreen, pal.leafLight];
    }
    return [pal.leafDark, pal.leafGreen, pal.leafLight];
  }

  function drawPine(g, x, baseY, h, pal, seed, small) {
    var w = h * 0.48;
    g.fillStyle = css(pal.trunkDark);
    roundRect(g, x - h * 0.026, baseY - h * 0.22, h * 0.052, h * 0.22, h * 0.02);
    g.fill();
    var snowK = pal.snow ? 1 : 0;
    var tiers = 3;
    for (var i = 0; i < tiers; i++) {
      var k = i / (tiers - 1);
      var bot = baseY - h * (0.14 + 0.24 * i);
      var top = bot - h * (0.42 - 0.07 * i);
      var half = w * (0.5 - 0.12 * i);
      var col = i === 0 ? pal.pineDark : (i === 1 ? pal.pine : pal.pineLight);
      g.fillStyle = css(col);
      g.beginPath();
      g.moveTo(x, top);
      g.quadraticCurveTo(x + half * 0.34, top + (bot - top) * 0.55, x + half, bot);
      g.quadraticCurveTo(x + half * 0.3, bot + h * 0.035, x, bot + h * 0.016);
      g.quadraticCurveTo(x - half * 0.3, bot + h * 0.035, x - half, bot);
      g.quadraticCurveTo(x - half * 0.34, top + (bot - top) * 0.55, x, top);
      g.closePath();
      g.fill();
      if (snowK && !small) {
        g.strokeStyle = css(pal.snowCap, 0.86);
        g.lineWidth = Math.max(1.4, h * 0.028);
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(x, top + h * 0.02);
        g.quadraticCurveTo(x + half * 0.32, top + (bot - top) * 0.5, x + half * 0.92, bot - h * 0.02);
        g.stroke();
        g.beginPath();
        g.moveTo(x, top + h * 0.02);
        g.quadraticCurveTo(x - half * 0.3, top + (bot - top) * 0.48, x - half * 0.75, bot - h * 0.075);
        g.stroke();
      }
    }
    if (snowK && !small) {
      oval(g, x - h * 0.03, baseY - h * 0.018, h * 0.22, h * 0.045, css(pal.snowCap, 0.55));
    }
  }

  function drawRoundTree(g, x, baseY, h, pal, seed, small) {
    var cols = leafColors(pal, seed);
    var r = rnd(seed + 7);
    // ствол с развилкой
    g.strokeStyle = css(pal.trunk);
    g.lineCap = 'round';
    g.lineWidth = Math.max(1.5, h * 0.07);
    g.beginPath();
    g.moveTo(x, baseY);
    g.quadraticCurveTo(x - h * 0.02, baseY - h * 0.26, x + h * 0.015, baseY - h * 0.48);
    g.stroke();
    g.lineWidth = Math.max(1.2, h * 0.04);
    g.beginPath();
    g.moveTo(x, baseY - h * 0.3);
    g.lineTo(x - h * 0.17, baseY - h * 0.54);
    g.moveTo(x + h * 0.008, baseY - h * 0.36);
    g.lineTo(x + h * 0.18, baseY - h * 0.58);
    g.stroke();
    // крона из кругов
    var cy = baseY - h * 0.68;
    var blobs = [
      [0, -0.06, 0.3, 0], [-0.2, 0.05, 0.24, 0], [0.21, 0.03, 0.25, 1], [-0.1, -0.2, 0.2, 1], [0.13, -0.19, 0.19, 2], [0.02, 0.15, 0.22, 1]
    ];
    for (var pass = 0; pass < 2; pass++) {
      for (var i = 0; i < blobs.length; i++) {
        var b = blobs[i];
        var bx = x + b[0] * h * (1 + (r() - 0.5) * 0.12);
        var by = cy + b[1] * h;
        var br = h * b[2] * (1 + (r() - 0.5) * 0.1);
        if (pass === 0) {
          g.fillStyle = css(pal.trunkDark, 0.12);
          oval(g, bx + h * 0.015, by + h * 0.025, br, br * 0.9);
        } else {
          g.fillStyle = css(cols[b[3]]);
          var dy = (b[1] < 0 ? -0.01 : 0.01) * h;
          oval(g, bx, by + dy, br, br * 0.92);
        }
      }
    }
    // солнечные блики
    g.fillStyle = css(cols[2], 0.55);
    oval(g, x - h * 0.11, cy - h * 0.17, h * 0.12, h * 0.09);
    oval(g, x + h * 0.13, cy - h * 0.14, h * 0.075, h * 0.06);
    if (pal.snow && !small) {
      g.fillStyle = css(pal.snowCap, 0.82);
      oval(g, x - h * 0.12, cy - h * 0.2, h * 0.16, h * 0.055);
      oval(g, x + h * 0.14, cy - h * 0.17, h * 0.11, h * 0.045);
    }
  }

  function drawBareTree(g, x, baseY, h, pal, seed) {
    var r = rnd(seed + 3);
    g.strokeStyle = css(pal.trunk);
    g.lineCap = 'round';
    var w0 = Math.max(1.6, h * 0.07);
    g.lineWidth = w0;
    g.beginPath();
    g.moveTo(x, baseY);
    g.quadraticCurveTo(x - h * 0.025, baseY - h * 0.3, x + h * 0.02, baseY - h * 0.55);
    g.stroke();
    var branches = [
      [-0.02, -0.32, -0.22, -0.55, -0.31, -0.78],
      [0.0, -0.4, 0.2, -0.58, 0.28, -0.82],
      [0.015, -0.52, -0.07, -0.74, -0.03, -0.94],
      [0.12, -0.48, 0.3, -0.52, 0.38, -0.68],
      [-0.13, -0.48, -0.32, -0.55, -0.4, -0.66]
    ];
    for (var b = 0; b < branches.length; b++) {
      var br = branches[b];
      g.lineWidth = Math.max(1.1, w0 * (0.56 - b * 0.06));
      g.beginPath();
      g.moveTo(x + br[0] * h, baseY + br[1] * h);
      g.quadraticCurveTo(x + br[2] * h, baseY + br[3] * h, x + br[4] * h, baseY + br[5] * h);
      g.stroke();
      if (pal.snow) {
        g.fillStyle = css(pal.snowCap, 0.86);
        oval(g, x + br[4] * h, baseY + br[5] * h - 1, h * 0.038, h * 0.018);
        oval(g, x + (br[2] * 0.6 + br[4] * 0.4) * h, baseY + (br[3] * 0.6 + br[5] * 0.4) * h - 1, h * 0.026, h * 0.013);
      }
    }
    if (pal.snow) {
      oval(g, x - h * 0.02, baseY - h * 0.015, h * 0.22, h * 0.045, css(pal.snowCap, 0.62));
    }
  }

  function drawPalm(g, x, baseY, h, pal, seed, lean) {
    var r = rnd(seed + 11);
    lean = lean || 1;
    var topX = x + lean * h * 0.16, topY = baseY - h * 0.76;
    // ствол из сегментов
    g.strokeStyle = css(pal.palmTrunk);
    g.lineCap = 'round';
    var segs = 7;
    for (var i = 0; i < segs; i++) {
      var t0 = i / segs, t1 = (i + 1) / segs;
      var p0 = bezPoint(x, baseY, x + lean * h * 0.035, baseY - h * 0.4, topX - lean * h * 0.08, topY + h * 0.08, topX, topY, t0);
      var p1 = bezPoint(x, baseY, x + lean * h * 0.035, baseY - h * 0.4, topX - lean * h * 0.08, topY + h * 0.08, topX, topY, t1);
      g.lineWidth = Math.max(2, h * (0.072 - 0.03 * t0));
      g.strokeStyle = css(i % 2 ? pal.palmTrunk : shade(pal.palmTrunk, 0.88));
      g.beginPath();
      g.moveTo(p0.x, p0.y);
      g.lineTo(p1.x, p1.y);
      g.stroke();
    }
    // листья
    var n = 7;
    for (var k = 0; k < n; k++) {
      var ang = -PI * 0.98 + (k / (n - 1)) * PI * 1.1 + (r() - 0.5) * 0.12;
      var len = h * (0.34 + r() * 0.12);
      var ex = topX + Math.cos(ang) * len + lean * h * 0.08;
      var ey = topY + Math.sin(ang) * len * 0.72 + h * 0.14;
      var mx = topX + Math.cos(ang) * len * 0.52;
      var my = topY + Math.sin(ang) * len * 0.18 - h * 0.05;
      var nx = -Math.sin(ang), ny = Math.cos(ang);
      var wid = h * 0.075;
      g.fillStyle = css(k % 2 ? pal.palm : pal.palmLight);
      g.beginPath();
      g.moveTo(topX, topY);
      g.quadraticCurveTo(mx + nx * wid, my + ny * wid, ex, ey);
      g.quadraticCurveTo(mx - nx * wid, my - ny * wid, topX, topY);
      g.closePath();
      g.fill();
      g.strokeStyle = css(shade(pal.palm, 0.78), 0.45);
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(topX, topY);
      g.quadraticCurveTo(mx, my, ex, ey);
      g.stroke();
    }
    // кокосы
    var coco = r() > 0.35 ? 2 : 0;
    for (var c = 0; c < coco; c++) {
      oval(g, topX - h * 0.03 + c * h * 0.055, topY + h * 0.035, h * 0.032, h * 0.036, css(shade(pal.palmTrunk, 0.72)));
    }
  }

  function bezPoint(x0, y0, x1, y1, x2, y2, x3, y3, t) {
    var u = 1 - t;
    return {
      x: u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
      y: u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3
    };
  }

  function drawBush(g, x, baseY, h, pal, seed) {
    var cols = leafColors(pal, seed + 1);
    var r = rnd(seed + 5);
    g.fillStyle = css(cols[0]);
    oval(g, x, baseY - h * 0.42, h * 0.72, h * 0.46);
    oval(g, x - h * 0.48, baseY - h * 0.3, h * 0.45, h * 0.35);
    oval(g, x + h * 0.48, baseY - h * 0.3, h * 0.46, h * 0.34);
    g.fillStyle = css(cols[1]);
    oval(g, x - h * 0.16, baseY - h * 0.52, h * 0.52, h * 0.38);
    oval(g, x + h * 0.34, baseY - h * 0.4, h * 0.35, h * 0.28);
    g.fillStyle = css(cols[2], 0.6);
    oval(g, x - h * 0.12, baseY - h * 0.64, h * 0.24, h * 0.16);
    if (pal.snow) {
      g.fillStyle = css(pal.snowCap, 0.86);
      oval(g, x - h * 0.12, baseY - h * 0.76, h * 0.42, h * 0.15);
      oval(g, x + h * 0.35, baseY - h * 0.56, h * 0.28, h * 0.11);
    }
    if (!pal.snow && pal.day > 0.4 && r() > 0.55 && (pal.season === 'spring' || pal.season === 'summer')) {
      g.fillStyle = css(pal.season === 'spring' ? [255, 226, 232] : [255, 236, 180], 0.85);
      for (var i = 0; i < 4; i++) oval(g, x + (r() - 0.5) * h * 0.9, baseY - h * (0.3 + r() * 0.35), h * 0.042, h * 0.042);
    }
  }

  function drawFarTrees(g, W, H, hz, lakeTop, lakeH, pal, sc) {
    var seed = sc.seed;
    var far = [
      [0.045, 0.775, 0.085], [0.09, 0.76, 0.06], [0.145, 0.752, 0.042],
      [0.955, 0.78, 0.085], [0.905, 0.765, 0.06], [0.855, 0.752, 0.044],
      [0.23, 0.75, 0.04], [0.79, 0.748, 0.038]
    ];
    var i, t;
    if (pal.biome === 'conifer' || pal.snow || pal.season === 'winter') {
      for (i = 0; i < far.length; i++) {
        var f = far[i];
        if (pal.season !== 'winter' || pal.biome === 'conifer' || i % 2 === 0) drawPine(g, f[0] * W, f[1] * H, f[2] * H, pal, seed + i, true);
        else drawBareTree(g, f[0] * W, f[1] * H, f[2] * H * 1.35, pal, seed + i);
      }
    } else if (pal.biome === 'tropical') {
      for (i = 0; i < far.length; i += 2) drawPalm(g, far[i][0] * W, far[i][1] * H, far[i][2] * H * 2.1, pal, seed + i, far[i][0] < 0.5 ? 1 : -1);
      drawBush(g, W * 0.08, H * 0.765, H * 0.075, pal, seed + 2);
      drawBush(g, W * 0.93, H * 0.775, H * 0.08, pal, seed + 4);
    } else {
      for (i = 0; i < far.length; i++) {
        var f2 = far[i];
        if (i % 2 === 0) drawRoundTree(g, f2[0] * W, f2[1] * H, f2[2] * H * 1.55, pal, seed + i * 13, true);
        else drawBush(g, f2[0] * W, f2[1] * H, f2[2] * H * 1.25, pal, seed + i);
      }
    }
    // едва заметные деревья на дальнем гребне
    if (pal.biome !== 'tropical') {
      for (i = 0; i < 7; i++) {
        var tx = W * (0.13 + i * 0.125 + ((seed * (i + 3)) % 7) * 0.006);
        var ty = hz + H * 0.043 + Math.sin(tx / W * 4.2 + 2.1) * H * 0.012;
        if (pal.biome === 'conifer' || pal.snow) drawPine(g, tx, ty, H * 0.036, pal, seed + 50 + i, true);
        else { g.fillStyle = css(pal.ridgeMid, 0.85); oval(g, tx, ty - H * 0.022, H * 0.013, H * 0.022); }
      }
    }
    void lakeTop; void lakeH;
  }

  function drawBigTrees(g, W, H, pal, sc) {
    var seed = sc.seed;
    if (pal.biome === 'tropical') {
      drawPalm(g, W * 0.045, H * 0.965, H * 0.3, pal, seed + 3, 1);
      drawPalm(g, W * 0.955, H * 0.985, H * 0.38, pal, seed + 8, -1);
      drawBush(g, W * 0.105, H * 0.945, H * 0.085, pal, seed + 12);
      drawBush(g, W * 0.88, H * 0.935, H * 0.09, pal, seed + 14);
      return;
    }
    if (pal.biome === 'conifer' || pal.snow || pal.season === 'winter') {
      if (pal.biome === 'conifer' || pal.season === 'winter' || pal.snow) {
        drawPine(g, W * 0.035, H * 0.97, H * 0.32, pal, seed + 1, false);
        drawPine(g, W * 0.115, H * 0.93, H * 0.19, pal, seed + 2, false);
        drawPine(g, W * 0.955, H * 0.985, H * 0.35, pal, seed + 3, false);
        if (!pal.snow && pal.season !== 'winter') {
          drawRoundTree(g, W * 0.86, H * 0.93, H * 0.14, pal, seed + 6, false);
        } else {
          drawBush(g, W * 0.885, H * 0.915, H * 0.08, pal, seed + 7);
        }
      } else {
        drawRoundTree(g, W * 0.035, H * 0.97, H * 0.27, pal, seed + 1, false);
        drawRoundTree(g, W * 0.955, H * 0.985, H * 0.31, pal, seed + 3, false);
        drawBush(g, W * 0.11, H * 0.93, H * 0.075, pal, seed + 12);
        drawBush(g, W * 0.885, H * 0.925, H * 0.08, pal, seed + 14);
      }
      return;
    }
    if (pal.season === 'winter') {
      drawBareTree(g, W * 0.045, H * 0.97, H * 0.3, pal, seed + 1);
      drawBareTree(g, W * 0.95, H * 0.985, H * 0.34, pal, seed + 3);
    } else {
      drawRoundTree(g, W * 0.035, H * 0.97, H * 0.28, pal, seed + 1, false);
      drawRoundTree(g, W * 0.955, H * 0.985, H * 0.32, pal, seed + 3, false);
    }
    drawBush(g, W * 0.115, H * 0.93, H * 0.078, pal, seed + 12);
    drawBush(g, W * 0.885, H * 0.925, H * 0.085, pal, seed + 14);
  }

  function drawGroundDetails(g, W, H, hz, lakeTop, lakeBottom, pal, sc) {
    var r = rnd(sc.seed + 99);
    var i, x, y;
    if (pal.snow) {
      // снежные сугробы и искры
      for (i = 0; i < 7; i++) {
        x = W * (0.05 + r() * 0.9); y = H * (0.83 + r() * 0.12);
        if (x > W * 0.44 && x < W * 0.72) continue;
        g.fillStyle = css(pal.snowCap, 0.32);
        oval(g, x, y, W * (0.04 + r() * 0.05), H * 0.011);
      }
      g.fillStyle = css([255, 255, 255], 0.55 * pal.day);
      for (i = 0; i < 16; i++) {
        x = W * r(); y = H * (0.8 + r() * 0.17);
        oval(g, x, y, 1.3, 1.3);
      }
      return;
    }
    // травинки и мелкие цветы по краям
    var grassCol = mix(pal.meadow, pal.groundBottom, 0.55);
    for (i = 0; i < 46; i++) {
      x = W * r(); y = H * (0.82 + r() * 0.16);
      if (x > W * 0.39 && x < W * 0.74) continue;
      var len = H * (0.014 + r() * 0.022);
      var lean = (r() - 0.5) * len * 0.8;
      g.strokeStyle = css(i % 3 === 0 ? shade(grassCol, 0.82) : grassCol, 0.42);
      g.lineWidth = 1.3;
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + lean * 0.4, y - len * 0.6, x + lean, y - len); g.stroke();
    }
    if (pal.day > 0.35 && (pal.season === 'spring' || pal.season === 'summer' || pal.hot)) {
      var petals = [[255, 246, 225], [255, 220, 228], [255, 230, 160]];
      for (i = 0; i < 12; i++) {
        x = W * r(); y = H * (0.84 + r() * 0.12);
        if (x > W * 0.38 && x < W * 0.76) continue;
        var col = petals[i % 3];
        g.fillStyle = css(mix(col, [30, 46, 74], pal.night * 0.6), 0.75);
        oval(g, x, y, 1.8 + r() * 1.2, 1.5 + r()); 
      }
    }
    // камешки у тропинки
    for (i = 0; i < 6; i++) {
      x = W * (0.65 + r() * 0.16); y = H * (0.84 + r() * 0.1);
      oval(g, x, y, 2 + r() * 2.5, 1.2 + r() * 1.2, css(pal.pathEdge, 0.35));
    }
    void hz; void lakeTop; void lakeBottom;
  }


  // ── Динамические слои: облака, птицы, вода, туман, осадки ──────────────────
  AirScene.prototype.drawClouds = function (g, W, H, t) {
    var pal = this.pal, sc = this.sc, hz = H * 0.575;
    var wind = 0.55 + pal.wind * 2.6;
    for (var i = 0; i < sc.clouds.length; i++) {
      var c = sc.clouds[i];
      var cw = c.w * W, ch = c.h * H;
      var span = W + cw * 2.2;
      var cx = ((c.x * span + t * c.v * wind * W * 2.6) % span + span) % span - cw * 1.1;
      var by = c.y * hz * 1.02 + ch * 0.25;
      var r = rnd(c.seed + 3);
      var lumps = c.lumps;
      g.save();
      g.globalAlpha = c.alpha * (0.72 + 0.28 * (1 - pal.over));
      // тень-основа
      g.fillStyle = css(pal.cloudShade, 0.42);
      cloudPath(g, cx, by + ch * 0.12, cw, ch, lumps, c.seed);
      g.fill();
      // тело
      g.fillStyle = css(pal.cloudBody, 0.92);
      cloudPath(g, cx, by, cw, ch, lumps, c.seed);
      g.fill();
      // светлые верхушки
      g.fillStyle = css(pal.cloudLight, 0.55);
      for (var k = 1; k < lumps - 1; k++) {
        var px = cx + (k / (lumps - 1) - 0.5) * cw * 0.68;
        var rad = ch * (0.28 + r() * 0.18);
        var py = by - ch * (0.22 + r() * 0.18);
        g.beginPath(); g.arc(px, py, rad, 0, TAU); g.fill();
      }
      g.restore();
    }
  };

  function cloudPath(g, cx, baseY, cw, ch, lumps, seed) {
    var r = rnd(seed + 17);
    g.beginPath();
    for (var i = 0; i < lumps; i++) {
      var f = lumps === 1 ? 0.5 : i / (lumps - 1);
      var mid = 1 - Math.abs(f - 0.5) * 2;
      var rad = ch * (0.28 + mid * 0.34 * (0.75 + r() * 0.35));
      var px = cx + (f - 0.5) * cw * 0.72;
      var py = baseY - rad * (0.35 + mid * 0.42) - ch * 0.05;
      g.moveTo(px + rad, py);
      g.arc(px, py, rad, 0, TAU);
    }
    // плоское основание
    var bw = cw * 0.36, bh = ch * 0.24;
    g.moveTo(cx - bw + bh, baseY - bh);
    g.arc(cx - bw + bh, baseY - bh, bh, PI, PI * 1.5);
    g.lineTo(cx + bw - bh, baseY - bh * 2);
    g.arc(cx + bw - bh, baseY - bh, bh, -PI * 0.5, 0);
    g.lineTo(cx + bw, baseY);
    g.lineTo(cx - bw, baseY);
    g.closePath();
  }

  AirScene.prototype.drawBirds = function (g, W, H, t) {
    if (!this.pal.birds) return;
    var sc = this.sc, hz = H * 0.575;
    g.save();
    g.strokeStyle = css(shade(this.pal.top, 0.55), 0.58 * (0.5 + this.pal.day * 0.5));
    g.lineWidth = Math.max(1.1, H * 0.0022);
    g.lineCap = 'round';
    for (var i = 0; i < sc.birds.length; i++) {
      var b = sc.birds[i];
      var x = (((b.x + t * b.sp * b.dir * 4) % 1.16) + 1.16) % 1.16 * W - W * 0.06;
      var y = (b.y + Math.sin(t * 0.35 + b.ph) * 0.008) * hz;
      var s = b.s * clamp(H / 520, 0.72, 1.25);
      var wing = Math.sin(t * 5.2 + b.ph) * s * 0.52;
      g.beginPath();
      g.moveTo(x - s, y - wing * 0.55);
      g.quadraticCurveTo(x - s * 0.45, y - s * 0.42 - wing, x, y);
      g.quadraticCurveTo(x + s * 0.45, y - s * 0.42 - wing, x + s, y - wing * 0.55);
      g.stroke();
    }
    g.restore();
  };

  AirScene.prototype.drawLake = function (g, W, H, t) {
    var pal = this.pal, sc = this.sc, hz = H * 0.575;
    var y0 = hz + H * 0.075, band = H * 0.092;
    var col = mix([255, 255, 255], pal.sun, pal.dusk * 0.7);
    g.save();
    g.lineCap = 'round';
    for (var i = 0; i < sc.glints.length; i++) {
      var gl = sc.glints[i];
      var a = pal.glints * (0.24 + 0.26 * Math.sin(t * gl.sp + gl.ph));
      if (a <= 0.015) continue;
      var gy = y0 + ((gl.y + gl.ph * 0.13) % 1) * band;
      var gx = W * (0.17 + gl.x * 0.66) + Math.sin(t * gl.sp * 0.7 + gl.ph) * W * 0.014;
      var lw = W * gl.w * (0.55 + 0.35 * Math.sin(t * gl.sp * 0.8 + gl.ph * 2));
      // блики не должны вылезать за форму озера
      if (gy < y0 + band * 0.1) lw *= 0.5;
      g.strokeStyle = css(col, a);
      g.lineWidth = Math.max(1.2, H * 0.0028);
      g.beginPath();
      g.moveTo(gx - lw * 0.5, gy);
      g.lineTo(gx + lw * 0.5, gy);
      g.stroke();
    }
    // солнечная (лунная) дорожка
    var sx = this.sunPos ? this.sunPos.x : 0.72;
    var vis = this.sunPos ? this.sunPos.vis : (pal.day < 0.3 ? (1 - pal.over * 0.5) * 0.45 : 0);
    if (vis > 0.05) {
      var scol = pal.day < 0.3 ? [232, 236, 230] : pal.sun;
      for (var k = 0; k < 7; k++) {
        var yy = y0 + k * (band / 7) + Math.sin(t * 1.2 + k) * 1.3;
        var ww = W * (0.035 + k * 0.009);
        var xx = W * (0.35 + sx * 0.34) + Math.sin(t * 0.9 + k * 1.7) * 4;
        var aa = vis * (0.16 + 0.16 * Math.sin(t * 1.5 + k * 1.3));
        if (aa <= 0.02) continue;
        g.strokeStyle = css(scol, aa);
        g.lineWidth = Math.max(1.4, H * 0.0034);
        g.beginPath();
        g.moveTo(xx - ww, yy);
        g.lineTo(xx + ww, yy);
        g.stroke();
      }
    }
    g.restore();
  };

  AirScene.prototype.drawFog = function (g, W, H, t) {
    if (!this.pal.foggy) return;
    var day = this.pal.day;
    var col = mix([226, 235, 242], [146, 164, 190], (1 - day) * 0.7);
    var hz = H * 0.575;
    g.save();
    for (var k = 0; k < 3; k++) {
      var y = hz + H * (0.01 + k * 0.065) + Math.sin(t * 0.25 + k) * 3;
      var shift = (((t * (7 + k * 3)) % (W * 1.5)) + W * 1.5) % (W * 1.5) - W * 0.35;
      var gr = g.createLinearGradient(shift - W * 0.55, 0, shift + W * 0.75, 0);
      gr.addColorStop(0, css(col, 0));
      gr.addColorStop(0.45, css(col, 0.26 - k * 0.03));
      gr.addColorStop(1, css(col, 0));
      g.fillStyle = gr;
      g.fillRect(0, y, W, H * (0.075 + k * 0.01));
    }
    g.restore();
  };

  AirScene.prototype.drawFloaters = function (g, W, H, t) {
    var sc = this.sc, pal = this.pal;
    if (!sc.floaters.length) return;
    var cols = [pal.autumn1, pal.autumn2, pal.autumn3, pal.blossom];
    g.save();
    for (var i = 0; i < sc.floaters.length; i++) {
      var f = sc.floaters[i];
      var span = W * 1.16;
      var x = (((f.x + t * f.sp * (1 + pal.wind * 1.4)) % 1.14) - 0.05) * W;
      var y = (f.y + Math.sin(t * 0.75 + f.ph) * 0.02) * H;
      var s = f.s * clamp(H / 520, 0.72, 1.3);
      var rot = t * 0.9 + f.ph;
      var c = cols[f.k % cols.length];
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.fillStyle = css(c, 0.82);
      g.beginPath();
      g.moveTo(-7 * s, 0);
      g.quadraticCurveTo(0, -4.6 * s, 7 * s, 0);
      g.quadraticCurveTo(0, 4.6 * s, -7 * s, 0);
      g.fill();
      g.strokeStyle = css(shade(c, 0.72), 0.4);
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(-6 * s, 0); g.lineTo(6 * s, 0); g.stroke();
      g.restore();
      if (x > span) f.x = -0.04;
    }
    g.restore();
  };

  AirScene.prototype.drawWeather = function (g, W, H, t) {
    var pal = this.pal, sc = this.sc, d = this.desc;
    var wind = 0.25 + pal.wind * 0.9;
    var i, dr, x, y;
    g.save();
    // ветровые штрихи
    if (d.windMs >= 6.5 && pal.kind !== 'snow') {
      g.strokeStyle = css(mix([255, 255, 255], [60, 80, 104], pal.night * 0.7), 0.16 + pal.wind * 0.12);
      g.lineWidth = Math.max(1.1, H * 0.0022);
      g.lineCap = 'round';
      for (i = 0; i < 5; i++) {
        var wy = H * (0.42 + i * 0.065) + Math.sin(t * 0.7 + i) * 5;
        var wx = ((t * (0.09 + i * 0.025) + i * 0.23) % 1.25) * W - W * 0.12;
        var wl = W * (0.09 + (i % 2) * 0.05);
        g.beginPath();
        g.moveTo(wx, wy);
        g.quadraticCurveTo(wx + wl * 0.5, wy - H * 0.012, wx + wl, wy);
        g.stroke();
      }
    }
    // дождь / град / мокрый снег
    if (pal.kind === 'rain' || pal.kind === 'sleet' || pal.kind === 'hail') {
      var rcol = pal.night > 0.5 || pal.thunder ? [196, 218, 236] : [74, 112, 146];
      g.lineCap = 'round';
      for (i = 0; i < sc.drops.length; i++) {
        dr = sc.drops[i];
        var cyc = dr.y + t * dr.sp;
        y = (cyc % 1.08 - 0.04) * H;
        x = ((dr.x + Math.floor(cyc) * 0.37 + pal.wind * 0.18 * (y / H)) % 1) * W;
        if (dr.hail) {
          g.fillStyle = css([226, 240, 250], 0.6);
          g.beginPath(); g.arc(x, y, 1.8 + dr.len * 0.05, 0, TAU); g.fill();
        } else {
          var len = dr.len * clamp(H / 430, 0.7, 1.5);
          g.strokeStyle = css(rcol, dr.a);
          g.lineWidth = dr.lw;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x - wind * len * 0.35, y + len);
          g.stroke();
        }
      }
    }
    // снег
    if (pal.kind === 'snow') {
      for (i = 0; i < sc.snow.length; i++) {
        dr = sc.snow[i];
        y = (((dr.y + t * dr.sp) % 1.08) - 0.04) * H;
        x = (((dr.x + Math.sin(t * 0.8 + dr.ph) * 0.018 + pal.wind * t * 0.03) % 1) + 1) % 1 * W;
        var rad = dr.r * clamp(H / 460, 0.72, 1.35);
        g.fillStyle = css([255, 255, 255], dr.a * (0.72 + pal.day * 0.26));
        g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
        if (dr.r > 2.5) {
          g.strokeStyle = css([255, 255, 255], dr.a * 0.55);
          g.lineWidth = 0.9;
          g.beginPath(); g.moveTo(x - rad * 1.9, y); g.lineTo(x + rad * 1.9, y); g.moveTo(x, y - rad * 1.9); g.lineTo(x, y + rad * 1.9); g.stroke();
        }
      }
    }
    // вспышка молнии
    if (pal.thunder) {
      var f1 = Math.sin(t * 0.83) * Math.sin(t * 2.17 + 1.3);
      var flash = Math.max(0, (f1 - 0.86) * 8);
      if (flash > 0.01) {
        g.fillStyle = css([255, 252, 238], Math.min(0.32, flash * 0.3));
        g.fillRect(0, 0, W, H);
      }
    }
    g.restore();
  };


  // ── Пейзажные детали (без людей): пустая скамейка и птичка ─────────────────
  function drawLoneBench(g, x, groundY, ph, pal) {
    var u = ph / 106;
    var wood = mix([188, 146, 106], [32, 50, 78], pal.night * 0.68);
    var dark = shade(wood, 0.72), light = mix(wood, [255, 255, 255], 0.22);
    var right = 36;
    g.save();
    g.translate(x, groundY);
    g.scale(u, u);
    oval(g, 2, 0, 46, 5.5, css([20, 40, 55], 0.14 * pal.day + 0.07));
    g.fillStyle = css(dark);
    roundRect(g, -32, -27, 4, 27, 1.6); g.fill();
    roundRect(g, right - 10, -27, 4, 27, 1.6); g.fill();
    roundRect(g, -30, -13, right + 22, 2.6, 1.2); g.fill();
    roundRect(g, -35, -68, 4.4, 42, 2); g.fill();
    roundRect(g, right - 2, -68, 4.4, 42, 2); g.fill();
    g.fillStyle = css(wood);
    roundRect(g, -35, -65, right + 4, 6.4, 3); g.fill();
    roundRect(g, -35, -55, right + 4, 6.4, 3); g.fill();
    roundRect(g, -35, -45, right + 4, 6.4, 3); g.fill();
    g.fillStyle = css(light, 0.45);
    roundRect(g, -33, -64, right - 2, 1.8, 0.9); g.fill();
    roundRect(g, -33, -54, right - 2, 1.8, 0.9); g.fill();
    roundRect(g, -33, -44, right - 2, 1.8, 0.9); g.fill();
    g.fillStyle = css(dark);
    roundRect(g, -39, -30, right + 42, 6.6, 3); g.fill();
    g.fillStyle = css(wood);
    roundRect(g, -39, -31.5, right + 42, 5.2, 2.5); g.fill();
    g.fillStyle = css(light, 0.5);
    roundRect(g, -36, -31, right + 35, 1.4, 0.7); g.fill();
    if (pal.snow) {
      g.fillStyle = css(pal.snowCap, 0.86);
      roundRect(g, -36, -67, right + 5, 3.8, 1.9); g.fill();
      roundRect(g, -38, -32.5, right + 41, 3.4, 1.7); g.fill();
    }
    // маленькая птичка на спинке
    if (pal.day > 0.3 && !pal.foggy) {
      var bc = mix([86, 108, 124], [36, 52, 82], pal.night * 0.5);
      oval(g, -8, -70.5, 4.4, 3.4, css(bc));
      oval(g, -1.6, -72.8, 2.7, 2.7, css(bc));
      g.fillStyle = css(mix([242, 186, 98], [40, 56, 86], pal.night * 0.5));
      g.beginPath();
      g.moveTo(0.6, -72.8); g.lineTo(4.2, -72); g.lineTo(0.6, -71.4);
      g.closePath(); g.fill();
      oval(g, -0.8, -76, 1.3, 1, css(shade(bc, 0.74)));
    }
    g.restore();
  }


  // ── Сборка сцены ───────────────────────────────────────────────────────────
  AirScene.prototype.draw = function () {
    if (!this.W || !this.H) return;
    this.ensureCaches();
    var g = this.ctx, W = this.W, H = this.H, t = this.t, pal = this.pal;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.drawImage(this.skyCache, 0, 0, W, H);
    this.drawClouds(g, W, H, t);
    this.drawBirds(g, W, H, t);
    g.drawImage(this.landCache, 0, 0, W, H);
    this.drawLake(g, W, H, t);
    this.drawFog(g, W, H, t);
    this.drawFloaters(g, W, H, t);
    // только пейзаж: люди и коляски в «воздушную» сцену не добавляются
    var bph = Math.min(clamp(H * 0.3, 90, 190), W * 0.34);
    drawLoneBench(g, W * 0.5, H * 0.888, bph, pal);
    this.drawWeather(g, W, H, t);
    // мягкое затемнение, пока сцена стоит на паузе загрузки
    if (this.staticLevel > 0.03) {
      g.fillStyle = css(pal.bot, 0.08 * this.staticLevel);
      g.fillRect(0, 0, W, H);
    }
  };

  AirScene.prototype.frame = function (dt) {
    if (!(dt > 0)) dt = 0.016;
    this.t += Math.min(dt, 0.1);
    this.staticLevel += (this.staticTarget - this.staticLevel) * Math.min(1, dt * 6);
    this.pulse = Math.max(0, this.pulse - dt * 2.2);
    this.draw();
  };

  AirScene.prototype._beginLoop = function () {
    if (this._loopOn) return;
    this._loopOn = true;
    this._gen = (this._gen || 0) + 1;
    var gen = this._gen, self = this;
    var raf = w.requestAnimationFrame || function (cb) { return setTimeout(function () { cb(Date.now()); }, 16); };
    var now = function () { return (w.performance && w.performance.now) ? w.performance.now() : Date.now(); };
    var last = now(), lastDraw = 0;
    var tick = function () {
      if (gen !== self._gen || !self._loopOn) return;
      raf(tick);
      if (document.hidden) { last = now(); return; }
      var cur = now();
      if (self._throttle && cur - lastDraw < self._throttle) return;
      var dt = Math.min(0.05, Math.max(0, (cur - last) / 1000));
      last = cur; lastDraw = cur;
      self.frame(dt);
    };
    tick();
  };
  AirScene.prototype._endLoop = function () {
    this._loopOn = false;
    this._gen = (this._gen || 0) + 1;
  };
  AirScene.prototype._setVisible = function (v) {
    v = !!v;
    if (this.visible === v) return;
    this.visible = v;
    if (v) {
      if (this.running) {
        if (this.W) this.draw();
        if (!this._loopOn) this._beginLoop();
      }
    } else if (this._loopOn) {
      this._endLoop();
    }
  };
  AirScene.prototype.start = function () {
    if (this.running) {
      if (this.visible && !this._loopOn) this._beginLoop();
      return;
    }
    this.running = true;
    this.active = true;
    if (this.visible) this._beginLoop();
  };
  AirScene.prototype.stop = function () {
    this.running = false;
    this.active = false;
    if (this._loopOn) this._endLoop();
  };
  AirScene.prototype.advance = function (t, step) {
    step = step || 1 / 30;
    for (var x = 0; x < t; x += step) this.frame(step);
  };
  AirScene.prototype.snapshot = function () {
    this.draw();
    try { return this.canvas.toDataURL('image/png'); } catch (e) { return ''; }
  };

  w.__AirScene = AirScene;
})(window);

