// Спутниковый вид: реальный снимок из космоса без подписей (Яндекс.Карты, l=sat)
// + погодные эффекты поверх (дождь, снег, туман, облачность, ночь). Canvas 2D, ES5.
(function (w) {
  'use strict';

  var TAU = Math.PI * 2;
  var ZOOM = 13;
  var MAP_URL = 'https://static-maps.yandex.ru/1.x/?l=sat&z=' + ZOOM + '&ll=';
  var ESRI_URL = 'https://server.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/export?bbox=';
  var MAX_W = 650, MAX_H = 450;
  // Какой провайдер пробуем первым (запоминаем после неудачи Яндекса —
  // static-maps.yandex.ru недоступен в некоторых сетях и странах).
  var prefProvider = 'yandex';

  function mercX(lon) { return lon * 20037508.34 / 180; }
  function mercY(lat) { return Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * 20037508.34 / Math.PI; }

  function clamp(v, mn, mx) { return v < mn ? mn : v > mx ? mx : v; }
  function rgba(c, a) { a = a == null ? 1 : a; return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }

  function SatelliteView(canvas, holder) {
    this.canvas = canvas;
    this.holder = holder;
    this.ctx = canvas.getContext('2d');
    this.W = 0; this.H = 0; this.dpr = 1;
    this.desc = {};
    this.t = 0;
    this.staticLevel = 0;
    this.staticTarget = 0;
    this.running = false;
    this.visible = true;
    this.mobile = false;
    this._throttle = 0;
    this._loopOn = false; this._gen = 0;
    this.center = null; this.centerKey = '';
    this.provider = prefProvider;
    this.img = null; this.imgUrl = ''; this.imgOk = false; this.imgErr = false;
    this._reqId = 0; this._retryTimer = null;
    this._dirty = true;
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
    this._dirty = true;
    this._request();
    if (this.W) this.draw();
  };

  SatelliteView.prototype.setDescriptor = function (d) {
    this.desc = d || {};
    var lat = this.desc.lat, lon = this.desc.lon;
    if ((lat == null || lon == null) && this.desc.place) {
      lat = this.desc.place.lat; lon = this.desc.place.lon;
    }
    lat = (lat == null) ? NaN : Number(lat);
    lon = (lon == null) ? NaN : Number(lon);
    if (isFinite(lat) && isFinite(lon) && Math.abs(lat) <= 85 && Math.abs(lon) <= 180) {
      var key = lat.toFixed(5) + ',' + lon.toFixed(5);
      if (key !== this.centerKey) {
        // новый город — старый снимок не показываем
        this.centerKey = key;
        this.center = { lat: lat, lon: lon };
        this.provider = prefProvider;
        this.img = null; this.imgOk = false; this.imgErr = false; this.imgUrl = '';
        this._cancelRetry();
      }
    }
    this._dirty = true;
    this._request();
    if (this.W) this.draw();
  };

  SatelliteView.prototype._cancelRetry = function () {
    if (this._retryTimer) { try { clearTimeout(this._retryTimer); } catch (e) {} this._retryTimer = null; }
  };

  SatelliteView.prototype._buildUrl = function () {
    if (!this.center || !this.W || !this.H) return '';
    var sw = this.W, sh = this.H;
    if (sw > MAX_W || sh > MAX_H) {
      var k = Math.min(MAX_W / this.W, MAX_H / this.H);
      sw = Math.floor(this.W * k); sh = Math.floor(this.H * k);
    }
    sw = Math.max(16, Math.round(sw)); sh = Math.max(16, Math.round(sh));
    if (this.provider === 'esri') {
      // ESRI World Imagery: снимок по bbox (Web Mercator), ключи не нужны
      var mpp = 156543.03392 * Math.cos(this.center.lat * Math.PI / 180) / Math.pow(2, ZOOM);
      var x = mercX(this.center.lon), y = mercY(this.center.lat);
      var hw = mpp * sw / 2, hh = mpp * sh / 2;
      return ESRI_URL + (x - hw).toFixed(1) + ',' + (y - hh).toFixed(1) + ',' +
        (x + hw).toFixed(1) + ',' + (y + hh).toFixed(1) +
        '&bboxSR=3857&size=' + sw + ',' + sh + '&format=jpg&f=image';
    }
    return MAP_URL + this.center.lon.toFixed(5) + ',' + this.center.lat.toFixed(5) + '&size=' + sw + ',' + sh;
  };

  SatelliteView.prototype._request = function (force) {
    if (!this.center || !this.W || !this.H) return;
    var url = this._buildUrl();
    if (!url) return;
    if (!force && url === this.imgUrl && (this.imgOk || !this.imgErr)) return;
    this._cancelRetry();
    var self = this, id = ++this._reqId;
    this.imgUrl = url;
    this.imgErr = false;
    var im = new Image();
    var done = false;
    var fail = function () {
      if (done || id !== self._reqId) return;
      done = true;
      self.imgErr = true;
      if (self.provider === 'yandex') prefProvider = 'esri';
      self.provider = self.provider === 'yandex' ? 'esri' : 'yandex';
      self.imgUrl = '';
      self._cancelRetry();
      if (self._dirty || self.running) self.draw();
      if (self.provider === 'esri') {
        // Яндекс.Статкарта недоступен — сразу пробуем ESRI World Imagery
        self._request(true);
        return;
      }
      // повторная попытка другого провайдера позже (сеть могла моргнуть)
      self._retryTimer = setTimeout(function () {
        self._retryTimer = null;
        if (id === self._reqId && self.center) self._request(true);
      }, 6000);
    };
    im.onload = function () {
      if (done || id !== self._reqId) return;
      done = true;
      prefProvider = self.provider;
      self.img = im; self.imgOk = true; self.imgErr = false;
      self._dirty = true;
      if (self.running && self.visible) self.draw();
      else if (self.W) self.draw();
    };
    im.onerror = function () {
      // старый Safari: попробуем без crossOrigin (снимок будет виден, хоть canvas и «испачкается»)
      if (!im.__retryNoCors) {
        im.__retryNoCors = true;
        try { im.removeAttribute('crossorigin'); } catch (e) {}
        try { im.src = url; return; } catch (e) {}
      }
      fail();
    };
    try { im.crossOrigin = 'anonymous'; } catch (e) {}
    im.src = url;
  };

  SatelliteView.prototype.setCast = function (c) { this.cast = c || null; };
  SatelliteView.prototype.setStatic = function (v) { this.staticTarget = v ? 1 : 0; };

  // ── Отрисовка ─────────────────────────────────────────────────────────────
  SatelliteView.prototype._paintPlaceholder = function (g, W, H) {
    var gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#dbeafe');
    gr.addColorStop(0.55, '#e0f2fe');
    gr.addColorStop(1, '#f0f9ff');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    // мягкие «облака» (без резких форм)
    var i, cx, cy, r;
    for (i = 0; i < 4; i++) {
      cx = W * (0.12 + 0.26 * i);
      cy = H * (0.28 + 0.14 * (i % 2));
      r = Math.max(W, H) * (0.22 + 0.05 * i);
      var rg = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      rg.addColorStop(0, 'rgba(255,255,255,0.62)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg;
      g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (this.center) {
      // город есть, снимок ещё грузится или недоступен
      g.fillStyle = 'rgba(15,23,42,0.6)';
      g.font = '600 12px -apple-system,"Segoe UI",Roboto,Arial,sans-serif';
      g.fillText(this.imgErr ? 'СНИМОК НЕДОСТУПЕН' : 'ЗАГРУЖАЮ СНИМОК…', W / 2, H / 2);
      if (this.imgErr) {
        g.fillStyle = 'rgba(15,23,42,0.42)';
        g.font = '500 11px -apple-system,"Segoe UI",Roboto,Arial,sans-serif';
        g.fillText('проверьте соединение', W / 2, H / 2 + 18);
      }
    } else {
      g.fillStyle = 'rgba(15,23,42,0.72)';
      g.font = '700 13px -apple-system,"Segoe UI",Roboto,Arial,sans-serif';
      g.fillText('ВВЕДИТЕ НАСЕЛЁННЫЙ ПУНКТ', W / 2, H / 2 - 9);
      g.fillStyle = 'rgba(15,23,42,0.45)';
      g.font = '500 11px -apple-system,"Segoe UI",Roboto,Arial,sans-serif';
      g.fillText('покажу спутниковый снимок', W / 2, H / 2 + 10);
    }
  };

  SatelliteView.prototype._paintAtmosphere = function (g, W, H, t) {
    var d = this.desc;
    var isNight = d.isNight || (d.sunElev != null && d.sunElev < -6);
    var cover = clamp(Number(d.cover) || 0, 0, 1);
    var elev = d.sunElev;

    // Ночь — холодное затемнение
    if (isNight) {
      g.fillStyle = 'rgba(6,12,30,0.58)';
      g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(30,60,110,0.12)';
      g.fillRect(0, 0, W, H);
    } else if (elev != null && elev > -7 && elev < 9) {
      // рассвет/закат — тёплый отсвет
      var wa = clamp((9 - Math.abs(elev)) / 9, 0, 1) * 0.22;
      g.fillStyle = rgba([255, 150, 70], wa);
      g.fillRect(0, 0, W, H);
    }

    // Облачность / дымка
    if (cover > 0.55) {
      var ha = clamp((cover - 0.55) * 0.5, 0, 0.2);
      g.fillStyle = rgba(isNight ? [40, 50, 70] : [200, 208, 214], ha);
      g.fillRect(0, 0, W, H);
    }

    // Снежный покров — лёгкая холодная дымка
    if (d.snowCover) {
      g.fillStyle = 'rgba(225,236,245,' + (isNight ? 0.06 : 0.08) + ')';
      g.fillRect(0, 0, W, H);
    }

    var precip = d.precip;
    if (precip && precip.rate > 0.05) {
      var kind = precip.kind || 'rain';
      var intensity = clamp(precip.rate / 3, 0.12, 1);
      var drops = Math.floor((this.mobile ? 70 : 150) * intensity + 20);
      var windX = (d.windMs || 0) * 0.4 * Math.cos((d.windDir || 0) * Math.PI / 180);
      var windY = (d.windMs || 0) * 0.4 * Math.sin((d.windDir || 0) * Math.PI / 180);

      if (kind === 'snow' || kind === 'sleet') {
        g.fillStyle = rgba([255, 255, 255], isNight ? 0.55 : 0.8);
        for (var i = 0; i < drops; i++) {
          var x = ((i * 149 + t * (26 + windX) + 1000) % (W + 20)) - 10;
          var y = ((i * 211 + t * (16 + windY) + 1000) % (H + 20)) - 10;
          var r = 0.9 + (i % 3) * 0.55;
          var sway = Math.sin(t * 1.6 + i * 0.7) * 2.2;
          g.beginPath(); g.arc(x + sway, y, r, 0, TAU); g.fill();
        }
      } else {
        g.strokeStyle = rgba([190, 208, 228], isNight ? 0.28 : 0.42);
        g.lineWidth = 1;
        g.lineCap = 'round';
        for (var j = 0; j < drops; j++) {
          var rx = ((j * 163 + t * (120 + windX) + 2000) % (W + 40)) - 20;
          var ry = ((j * 229 + t * (260 + windY) + 2000) % (H + 40)) - 20;
          var len = 8 + (j % 4) * 4;
          var dx = -windX * 0.12, dy = len;
          g.beginPath();
          g.moveTo(rx, ry);
          g.lineTo(rx + dx, ry + dy);
          g.stroke();
        }
      }
    }

    // Туман
    if (d.fog) {
      var fa = clamp(0.18 + cover * 0.3, 0.12, 0.42);
      var fg = g.createLinearGradient(0, H * 0.25, 0, H);
      fg.addColorStop(0, rgba([225, 231, 234], 0));
      fg.addColorStop(0.5, rgba([225, 231, 234], fa * 0.65));
      fg.addColorStop(1, rgba([225, 231, 234], fa));
      g.fillStyle = fg;
      g.fillRect(0, H * 0.25, W, H * 0.75);
    }
  };

  SatelliteView.prototype.draw = function () {
    if (!this.W || !this.H) return;
    this._dirty = false;
    var g = this.ctx, W = this.W, H = this.H;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, W, H);

    if (this.center && this.img && this.imgOk) {
      try {
        g.drawImage(this.img, 0, 0, W, H);
      } catch (e) {
        g.clearRect(0, 0, W, H);
        this._paintPlaceholder(g, W, H);
      }
      this._paintAtmosphere(g, W, H, this.t);
      if (this.staticLevel > 0.03) {
        g.fillStyle = rgba([210, 224, 228], 0.12 * this.staticLevel);
        g.fillRect(0, 0, W, H);
      }
    } else {
      this._paintPlaceholder(g, W, H);
    }
  };

  SatelliteView.prototype.frame = function (dt) {
    if (!(dt > 0)) dt = 0.016;
    this.t += Math.min(dt, 0.1);
    this.staticLevel += (this.staticTarget - this.staticLevel) * Math.min(1, dt * 6);
    if (this.center || this._dirty) this.draw();
  };

  SatelliteView.prototype._beginLoop = function () {
    if (this._loopOn) return;
    this._loopOn = true;
    this._gen++;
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
  SatelliteView.prototype._endLoop = function () { this._loopOn = false; this._gen++; };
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
  SatelliteView.prototype.advance = function (t, step) { step = step || 1 / 30; for (var x = 0; x < t; x += step) this.frame(step); };
  SatelliteView.prototype.snapshot = function () { this.draw(); try { return this.canvas.toDataURL('image/png'); } catch (e) { return ''; } };

  w.__SatelliteView = SatelliteView;
})(window);
