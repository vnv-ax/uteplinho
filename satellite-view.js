// Спутниковый вид из космоса — процедурная генерация рельефа + погода
// Никаких внешних загрузок, только Canvas 2D. Работает офлайн.
(function (w) {
  'use strict';

  var TAU = Math.PI * 2;
  function css(c, a) { a = a == null ? 1 : a; return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function shade(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }
  function clamp(v, mn, mx) { return v < mn ? mn : v > mx ? mx : v; }
  function noise2d(x, y, seed) {
    // Простой детерминированный шум
    var n = Math.sin(x * 12.9898 + y * 78.233 + seed) * 43758.5453;
    return n - Math.floor(n);
  }
  function fbm(x, y, octaves, seed) {
    var val = 0, amp = 0.5, freq = 1;
    for (var i = 0; i < octaves; i++) {
      val += noise2d(x * freq, y * freq, seed + i * 100) * amp;
      amp *= 0.5; freq *= 2;
    }
    return val;
  }

  // Палитры рельефа по биомам
  var BIOME_COLORS = {
    // [низ, сред, высок, вода]
    tropical:     { low: [30, 120, 50], mid: [60, 160, 80], high: [100, 180, 100], water: [20, 80, 140] },
    temperate:    { low: [40, 100, 40], mid: [70, 130, 60], high: [120, 150, 90], water: [30, 70, 130] },
    conifer:      { low: [35, 85, 35], mid: [55, 110, 50], high: [90, 130, 80], water: [25, 60, 110] },
    taiga:        { low: [30, 80, 30], mid: [50, 100, 45], high: [85, 120, 75], water: [20, 55, 100] },
    steppe:       { low: [100, 120, 60], mid: [130, 150, 80], high: [160, 170, 100], water: [40, 90, 140] },
    desert:       { low: [180, 160, 90], mid: [200, 180, 110], high: [220, 200, 130], water: [50, 120, 160] },
    mountain:     { low: [80, 90, 70], mid: [110, 120, 90], high: [180, 180, 170], water: [40, 80, 120] },
    arctic:       { low: [200, 210, 220], mid: [220, 230, 240], high: [240, 245, 250], water: [180, 200, 220] },
    tundra:       { low: [160, 170, 150], mid: [190, 200, 180], high: [220, 225, 220], water: [150, 180, 200] },
    default:      { low: [50, 100, 50], mid: [80, 130, 70], high: [130, 160, 100], water: [30, 80, 130] }
  };

  // Цвета погоды/атмосферы
  var WEATHER_PALETTES = {
    clear:       { skyTop: [60, 140, 220], skyMid: [120, 190, 240], skyBot: [180, 220, 245], sun: [255, 240, 180], sunGlow: [255, 255, 200] },
    overcast:    { skyTop: [100, 120, 140], skyMid: [140, 155, 170], skyBot: [170, 185, 195], sun: [200, 200, 200], sunGlow: [200, 200, 200] },
    rain:        { skyTop: [70, 90, 110],   skyMid: [100, 120, 140], skyBot: [130, 150, 170], sun: [180, 180, 180], sunGlow: [180, 180, 180] },
    snow:        { skyTop: [120, 140, 170], skyMid: [160, 180, 200], skyBot: [200, 220, 235], sun: [220, 230, 240], sunGlow: [230, 240, 250] },
    dusk:        { skyTop: [40, 30, 70],    skyMid: [130, 70, 100],  skyBot: [220, 140, 90],  sun: [255, 170, 70],  sunGlow: [255, 210, 130] },
    night:       { skyTop: [10, 10, 35],    skyMid: [20, 25, 55],    skyBot: [40, 50, 90],    sun: [255, 245, 210], sunGlow: [255, 255, 220] },
    nightSnow:   { skyTop: [30, 40, 70],    skyMid: [60, 75, 110],   skyBot: [100, 120, 150], sun: [220, 230, 240], sunGlow: [230, 240, 250] }
  };

  function pickWeatherPalette(desc) {
    var isNight = desc.isNight || desc.sunElev < -6;
    var hasPrecip = desc.precip && desc.precip.rate > 0.1;
    var precipKind = desc.precip && desc.precip.kind;
    var isSnow = precipKind === 'snow' || precipKind === 'sleet' || (desc.snowCover && desc.tempC < 1);
    var overcast = desc.cover > 0.85 && !isNight;

    if (isNight && isSnow) return WEATHER_PALETTES.nightSnow;
    if (isNight) return WEATHER_PALETTES.night;
    if (hasPrecip && isSnow) return WEATHER_PALETTES.snow;
    if (hasPrecip) return WEATHER_PALETTES.rain;
    if (overcast) return WEATHER_PALETTES.overcast;
    if (desc.sunElev < 15 && desc.sunElev > -6) return WEATHER_PALETTES.dusk;
    return WEATHER_PALETTES.clear;
  }

  function pickBiomeColors(biome) {
    return BIOME_COLORS[biome] || BIOME_COLORS.default;
  }

  // Основной класс
  function SatelliteView(canvas, holder) {
    this.canvas = canvas;
    this.holder = holder;
    this.ctx = canvas.getContext('2d');
    this.W = 0; this.H = 0; this.dpr = 1;
    this.desc = {};
    this.pal = null;
    this.biomeColors = null;
    this.t = 0;
    this.staticLevel = 0;
    this.running = false;
    this.visible = true;
    this.terrainCache = null;
    this._gen = 0; this._loopOn = false; this._throttle = 0;
    this._seed = Math.random() * 10000; // фиксированный сид для сессии
    var self = this;
    this._onResize = function () { self.resize(); };
    w.addEventListener('resize', this._onResize);
    if (w.ResizeObserver) {
      try { this._ro = new ResizeObserver(this._onResize); this._ro.observe(holder); } catch (e) {}
    }
    if (w.IntersectionObserver) {
      try { this._io = new IntersectionObserver(function (es) { if (es[0]) self._setVisible(es[0].isIntersecting); }, { rootMargin: '140px 0px' }); this._io.observe(holder); } catch (e) {}
    }
  }

  SatelliteView.prototype.resize = function () {
    var ww = Math.max(180, this.holder.clientWidth || 320);
    var hh = Math.max(160, this.holder.clientHeight || 240);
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
    this.terrainCache = document.createElement('canvas');
    this.terrainCache.width = this.canvas.width; this.terrainCache.height = this.canvas.height;
    this.skyCache = document.createElement('canvas');
    this.skyCache.width = this.canvas.width; this.skyCache.height = this.canvas.height;
    this.dirty = true;
    if (this.W) this.draw();
  };

  SatelliteView.prototype.setDescriptor = function (d) {
    this.desc = d || {};
    this.pal = pickWeatherPalette(this.desc);
    this.biomeColors = pickBiomeColors(this.desc.biome);
    this.dirty = true;
    if (this.W) this.draw();
  };

  SatelliteView.prototype._ensureDefaults = function () {
    var d = this.desc;
    if (!d.biome) d.biome = 'temperate';
    if (!d.zone) d.zone = 'temperate';
    if (d.tempC == null) d.tempC = 10;
    if (d.isNight == null) d.isNight = false;
    if (d.sunElev == null) d.sunElev = 30;
    if (d.cover == null) d.cover = 0.3;
    if (!d.precip) d.precip = { kind: 'none', rate: 0 };
    if (d.snowCover == null) d.snowCover = false;
    if (!d.season) d.season = 'spring';
    if (d.hot == null) d.hot = false;
    if (d.windMs == null) d.windMs = 0;
    if (d.windDir == null) d.windDir = 0;
    if (d.fog == null) d.fog = false;
  };

  SatelliteView.prototype.setCast = function (c) { this.cast = c || null; };
  SatelliteView.prototype.setStatic = function (v) { this.staticTarget = v ? 1 : 0; };

  // Генерация рельефа (кешируется)
  SatelliteView.prototype._paintTerrain = function (cv, W, H) {
    var g = cv.getContext('2d');
    var dpr = this.dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);

    var bc = this.biomeColors;
    var seed = this._seed;
    var desc = this.desc;

    // Масштаб шума — больше = крупнее детали (z=13 ~ 0.025)
    var scale = 0.025 * (1 + (desc.cover || 0) * 0.3);
    var elevationScale = 1.0;

    // Рисуем по строкам для скорости
    var imgData = g.createImageData(W, H);
    var data = imgData.data;

    for (var y = 0; y < H; y++) {
      for (var x = 0; x < W; x++) {
        var nx = x * scale, ny = y * scale;
        // Базовый рельеф (FBM)
        var elev = fbm(nx, ny, 5, seed);
        // Река/озёра — линейные фичи (частота под новый масштаб)
        var river = Math.abs(Math.sin(ny * 80 + Math.sin(nx * 30) * 2)) < 0.015 ? 1 : 0;
        var lake = fbm(nx * 7, ny * 7, 3, seed + 500) > 0.75 && fbm(nx * 13, ny * 13, 2, seed + 600) > 0.6 ? 1 : 0;
        var water = river || lake;

        // Снежный покров
        var snowCover = desc.snowCover || (desc.precip && desc.precip.kind === 'snow' && desc.tempC < 2);
        var snowLevel = snowCover ? 0.3 : 0.85; // ниже = снег ниже

        var idx = (y * W + x) * 4;
        if (water) {
          // Вода
          var wcol = bc.water;
          var depth = 0.5 + 0.5 * noise2d(nx * 2, ny * 2, seed + 100);
          data[idx]     = Math.round(wcol[0] * (0.7 + depth * 0.3));
          data[idx + 1] = Math.round(wcol[1] * (0.7 + depth * 0.3));
          data[idx + 2] = Math.round(wcol[2] * (0.9 + depth * 0.1));
          data[idx + 3] = 255;
        } else if (elev > snowLevel || (snowCover && elev > 0.4)) {
          // Снег на вершинах
          var sn = 0.85 + 0.15 * noise2d(nx * 4, ny * 4, seed + 200);
          data[idx]     = Math.round(240 * sn);
          data[idx + 1] = Math.round(245 * sn);
          data[idx + 2] = Math.round(250 * sn);
          data[idx + 3] = 255;
        } else if (elev > 0.65) {
          // Высота — горы/холмы
          var t = (elev - 0.65) / 0.35;
          var col = mix(bc.mid, bc.high, t);
          var varn = 0.95 + 0.1 * noise2d(nx * 5, ny * 5, seed + 300);
          data[idx]     = Math.round(col[0] * varn);
          data[idx + 1] = Math.round(col[1] * varn);
          data[idx + 2] = Math.round(col[2] * varn);
          data[idx + 3] = 255;
        } else if (elev > 0.35) {
          // Средняя высота
          var t = (elev - 0.35) / 0.3;
          var col = mix(bc.low, bc.mid, t);
          var varn = 0.97 + 0.06 * noise2d(nx * 3, ny * 3, seed + 400);
          data[idx]     = Math.round(col[0] * varn);
          data[idx + 1] = Math.round(col[1] * varn);
          data[idx + 2] = Math.round(col[2] * varn);
          data[idx + 3] = 255;
        } else {
          // Низменность
          var t = elev / 0.35;
          var col = mix(shade(bc.low, 0.8), bc.low, t);
          var varn = 0.98 + 0.04 * noise2d(nx * 2, ny * 2, seed + 500);
          data[idx]     = Math.round(col[0] * varn);
          data[idx + 1] = Math.round(col[1] * varn);
          data[idx + 2] = Math.round(col[2] * varn);
          data[idx + 3] = 255;
        }
      }
    }
    g.putImageData(imgData, 0, 0);
  };

  // Небо/атмосфера
  SatelliteView.prototype._paintSky = function (cv, W, H) {
    var g = cv.getContext('2d');
    var dpr = this.dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);

    var hz = H * 0.55;
    var pal = this.pal;
    var desc = this.desc;
    var isNight = desc.isNight || desc.sunElev < -6;

    // Градиент неба
    var gr = g.createLinearGradient(0, 0, 0, hz * 1.2);
    gr.addColorStop(0, css(pal.skyTop));
    gr.addColorStop(0.5, css(pal.skyMid));
    gr.addColorStop(1, css(pal.skyBot));
    g.fillStyle = gr;
    g.fillRect(0, 0, W, hz * 1.2);

    // Солнце/луна
    var e = desc.sunElev;
    if (e > -9 && !isNight) {
      var prog = clamp((e + 6) / 66, 0, 1);
      var sx = W * (0.12 + 0.76 * prog);
      var sy = hz - (0.12 + Math.sin(prog * Math.PI) * 0.48) * hz;
      var r = clamp(Math.min(W, H) * 0.045, 12, 32);
      var vis = clamp((e + 9) / 8, 0, 1) * (1 - desc.cover * 0.7);
      if (vis > 0.03) {
        var rg = g.createRadialGradient(sx, sy, r * 0.15, sx, sy, r * 3.5);
        rg.addColorStop(0, css(pal.sunGlow, 0.5 * vis));
        rg.addColorStop(0.4, css(pal.sunGlow, 0.15 * vis));
        rg.addColorStop(1, css(pal.sunGlow, 0));
        g.fillStyle = rg; g.beginPath(); g.arc(sx, sy, r * 3.5, 0, TAU); g.fill();
        g.fillStyle = css(pal.sun, 0.95 * vis); g.beginPath(); g.arc(sx, sy, r, 0, TAU); g.fill();
        // Блик на воде (если есть низменности)
        if (desc.cover < 0.9) {
          g.fillStyle = css(pal.sun, 0.12 * vis);
          g.beginPath(); g.ellipse(sx, hz * 1.05, W * 0.3, H * 0.08, 0, 0, TAU); g.fill();
        }
      }
      this.sunPos = { x: sx, y: sy, r: r, vis: vis };
    } else {
      // Луна
      var moonA = clamp((0.3 - (isNight ? 0 : 1)) / 0.3, 0, 1) * (1 - desc.cover * 0.4);
      if (moonA > 0.03) {
        var mx = W * 0.78, my = hz * 0.28, mr = clamp(Math.min(W, H) * 0.035, 10, 24);
        var mg = g.createRadialGradient(mx, my, mr * 0.2, mx, my, mr * 3);
        mg.addColorStop(0, css([230, 235, 240], 0.25 * moonA));
        mg.addColorStop(0.5, css([200, 210, 220], 0.08 * moonA));
        mg.addColorStop(1, css([200, 210, 220], 0));
        g.fillStyle = mg; g.beginPath(); g.arc(mx, my, mr * 3, 0, TAU); g.fill();
        g.fillStyle = css([220, 225, 230], 0.9 * moonA); g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill();
        // Серп
        g.fillStyle = css(pal.skyBot, 0.95); g.beginPath(); g.arc(mx + mr * 0.4, my - mr * 0.1, mr * 0.8, 0, TAU); g.fill();
      }
      this.sunPos = null;
    }

    // Звёзды
    if (isNight && desc.cover < 0.9) {
      g.fillStyle = css([245, 244, 235], 0.7);
      for (var i = 0; i < 80; i++) {
        var px = (i * 127 * 1.3) % W;
        var py = (i * 311 * 1.3) % (hz * 0.85);
        if ((i * 17) % 7 < 2) { g.fillRect(px, py, 1.2, 1.2); }
      }
    }

    // Облака (простые слои)
    if (desc.cover > 0.2) {
      var cloudA = clamp(desc.cover * 0.6, 0, 0.7);
      for (var c = 0; c < 6; c++) {
        var cx = (this.t * 8 + c * 170 + this._seed * 13) % (W + 200) - 100;
        var cy = hz * 0.15 + c * hz * 0.12 + Math.sin(this.t * 0.5 + c) * 20;
        var cw = 120 + c * 40;
        var ch = 40 + c * 15;
        var cgr = g.createRadialGradient(cx, cy, 0, cx, cy, cw * 0.6);
        cgr.addColorStop(0, css([255, 255, 255], 0.35 * cloudA));
        cgr.addColorStop(1, css([220, 225, 230], 0));
        g.fillStyle = cgr;
        g.beginPath();
        g.ellipse(cx, cy, cw, ch, 0, 0, TAU);
        g.fill();
      }
    }
  };

  // Погода поверх всего
  SatelliteView.prototype._paintWeather = function (g, W, H, t) {
    var hz = H * 0.55;
    var desc = this.desc;
    var isNight = desc.isNight || desc.sunElev < -6;
    var precip = desc.precip;
    var cover = desc.cover || 0;

    if (precip && precip.rate > 0.05) {
      var kind = precip.kind || 'rain';
      var intensity = clamp(precip.rate / 3, 0.1, 1);
      var drops = Math.floor(300 * intensity * (this.mobile ? 0.5 : 1));
      var windX = (desc.windMs || 0) * 0.5 * Math.cos((desc.windDir || 0) * Math.PI / 180);
      var windY = (desc.windMs || 0) * 0.5 * Math.sin((desc.windDir || 0) * Math.PI / 180);

      if (kind === 'snow' || kind === 'sleet') {
        // Снег
        g.fillStyle = css([255, 255, 255], isNight ? 0.8 : 0.9);
        for (var i = 0; i < drops; i++) {
          var x = ((i * 149 + t * (20 + windX)) % W);
          var y = ((i * 211 + t * (12 + windY)) % H);
          var r = 1 + (i % 3) * 0.7;
          var sway = Math.sin(t * 3 + i * 0.5) * 2;
          g.beginPath(); g.arc(x + sway, y, r, 0, TAU); g.fill();
        }
      } else {
        // Дождь
        g.strokeStyle = css([180, 200, 225], isNight ? 0.5 : 0.65);
        g.lineWidth = 1;
        g.lineCap = 'round';
        for (var i = 0; i < drops; i++) {
          var x = ((i * 163 + t * (80 + windX)) % W);
          var y = ((i * 229 + t * (150 + windY)) % H);
          var len = 12 + (i % 4) * 6;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x - windX * 0.3, y + len);
          g.stroke();
        }
        // Всплески на "земле" (нижняя часть)
        if (!isNight) {
          g.fillStyle = css([200, 220, 240], 0.4);
          for (var i = 0; i < drops * 0.15; i++) {
            var x = ((i * 223 + t * 60) % W);
            var y = H * 0.55 + H * 0.45 * ((i * 17) % 100) / 100;
            g.beginPath(); g.arc(x, y, 1.5, 0, TAU); g.fill();
          }
        }
      }
    }

    // Туман
    if (desc.fog && cover > 0.4) {
      var fogA = clamp(cover * 0.35, 0.05, 0.45);
      var fg = g.createLinearGradient(0, hz * 0.85, 0, H);
      fg.addColorStop(0, css(this.pal.skyBot, 0));
      fg.addColorStop(1, css(this.pal.skyBot, fogA));
      g.fillStyle = fg; g.fillRect(0, hz * 0.85, W, H - hz * 0.85);
    }

    // Свечение за горизонтом (рассвет/закат)
    if (desc.sunElev > -8 && desc.sunElev < 8) {
      var glowA = clamp((8 - Math.abs(desc.sunElev)) / 8, 0, 1) * (1 - cover * 0.6);
      if (glowA > 0.05) {
        var hgr = g.createLinearGradient(0, hz * 0.7, 0, hz * 1.1);
        hgr.addColorStop(0, css([255, 160, 60], 0));
        hgr.addColorStop(0.5, css([255, 160, 60], 0.18 * glowA));
        hgr.addColorStop(1, css([255, 120, 40], 0));
        g.fillStyle = hgr; g.fillRect(0, hz * 0.7, W, hz * 0.4);
      }
    }
  };

  SatelliteView.prototype.draw = function () {
    if (!this.W || !this.H) return;
    this._ensureDefaults();
    if (this.dirty) {
      this._paintTerrain(this.terrainCache, this.W, this.H);
      this._paintSky(this.skyCache, this.W, this.H);
      this.dirty = false;
    }
    var g = this.ctx, W = this.W, H = this.H;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, W, H);

    // 1. Небо (из кэша)
    g.drawImage(this.skyCache, 0, 0, W, H);

    // 2. Террейн (из кэша)
    g.drawImage(this.terrainCache, 0, 0, W, H);

    // 3. Погода поверх
    this._paintWeather(g, W, H, this.t);

    // 4. Статичное затемнение при загрузке
    if (this.staticLevel > 0.03) {
      g.fillStyle = css(this.pal.skyBot, 0.08 * this.staticLevel);
      g.fillRect(0, 0, W, H);
    }
  };

  SatelliteView.prototype.frame = function (dt) {
    if (!(dt > 0)) dt = 0.016;
    this.t += Math.min(dt, 0.1);
    this.staticLevel += (this.staticTarget - this.staticLevel) * Math.min(1, dt * 6);
    this.draw();
  };

  SatelliteView.prototype._beginLoop = function () {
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
      if (w.document && w.document.hidden) { last = now(); return; }
      var cur = now();
      if (self._throttle && cur - lastDraw < self._throttle) return;
      var dt = Math.min(0.05, Math.max(0, (cur - last) / 1000));
      last = cur; lastDraw = cur;
      self.frame(dt);
    };
    tick();
  };
  SatelliteView.prototype._endLoop = function () { this._loopOn = false; this._gen = (this._gen || 0) + 1; };
  SatelliteView.prototype._setVisible = function (v) {
    v = !!v; if (this.visible === v) return; this.visible = v;
    if (v) { if (this.running) { if (this.W) this.draw(); if (!this._loopOn) this._beginLoop(); } }
    else if (this._loopOn) this._endLoop();
  };
  SatelliteView.prototype.start = function () {
    if (this.running) { if (this.visible && !this._loopOn) this._beginLoop(); return; }
    this.running = true; if (this.visible) this._beginLoop();
  };
  SatelliteView.prototype.stop = function () { this.running = false; if (this._loopOn) this._endLoop(); };
  SatelliteView.prototype.advance = function (t, step) { step = step || 1/30; for (var x=0; x<t; x+=step) this.frame(step); };
  SatelliteView.prototype.snapshot = function () { this.draw(); try { return this.canvas.toDataURL('image/png'); } catch(e){ return ''; } };

  w.__SatelliteView = SatelliteView;
})(window);