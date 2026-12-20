const fs = require('fs');
let h = fs.readFileSync('single.html', 'utf8');

let failed = false;
function rep(oldStr, newStr, label) {
  const o = oldStr.replace(/\n/g, '\r\n');
  const n2 = newStr.replace(/\n/g, '\r\n');
  const n = h.split(o).length - 1;
  if (n !== 1) { console.log('FAIL[' + label + '] occurrences=' + n); failed = true; return; }
  h = h.replace(o, n2);
  console.log('ok[' + label + ']');
}

// 1. providers
rep(
`  var MAP_URL = 'https://static-maps.yandex.ru/1.x/?l=sat&z=' + ZOOM + '&ll=';
  var MAX_W = 650, MAX_H = 450;`,
`  var MAP_URL = 'https://static-maps.yandex.ru/1.x/?l=sat&z=' + ZOOM + '&ll=';
  var ESRI_URL = 'https://server.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/export?bbox=';
  var MAX_W = 650, MAX_H = 450;
  // Какой провайдер пробуем первым (запоминаем после неудачи Яндекса —
  // static-maps.yandex.ru недоступен в некоторых сетях и странах).
  var prefProvider = 'yandex';

  function mercX(lon) { return lon * 20037508.34 / 180; }
  function mercY(lat) { return Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * 20037508.34 / Math.PI; }`,
'MAP_URL');

// 2. constructor provider state
rep(
`    this.center = null; this.centerKey = '';
    this.img = null; this.imgUrl = ''; this.imgOk = false; this.imgErr = false;`,
`    this.center = null; this.centerKey = '';
    this.provider = prefProvider;
    this.img = null; this.imgUrl = ''; this.imgOk = false; this.imgErr = false;`,
'ctor');

// 3. setDescriptor new city
rep(
`        this.centerKey = key;
        this.center = { lat: lat, lon: lon };
        this.img = null; this.imgOk = false; this.imgErr = false; this.imgUrl = '';`,
`        this.centerKey = key;
        this.center = { lat: lat, lon: lon };
        this.provider = prefProvider;
        this.img = null; this.imgOk = false; this.imgErr = false; this.imgUrl = '';`,
'setDescriptor');

// 4. _buildUrl
rep(
`    sw = Math.max(16, Math.round(sw)); sh = Math.max(16, Math.round(sh));
    return MAP_URL + this.center.lon.toFixed(5) + ',' + this.center.lat.toFixed(5) + '&size=' + sw + ',' + sh;`,
`    sw = Math.max(16, Math.round(sw)); sh = Math.max(16, Math.round(sh));
    if (this.provider === 'esri') {
      // ESRI World Imagery: снимок по bbox (Web Mercator), ключи не нужны
      var mpp = 156543.03392 * Math.cos(this.center.lat * Math.PI / 180) / Math.pow(2, ZOOM);
      var x = mercX(this.center.lon), y = mercY(this.center.lat);
      var hw = mpp * sw / 2, hh = mpp * sh / 2;
      return ESRI_URL + (x - hw).toFixed(1) + ',' + (y - hh).toFixed(1) + ',' +
        (x + hw).toFixed(1) + ',' + (y + hh).toFixed(1) +
        '&bboxSR=3857&size=' + sw + ',' + sh + '&format=jpg&f=image';
    }
    return MAP_URL + this.center.lon.toFixed(5) + ',' + this.center.lat.toFixed(5) + '&size=' + sw + ',' + sh;`,
'buildUrl');

// 5. fail + onload
rep(
`    var fail = function () {
      if (done || id !== self._reqId) return;
      done = true;
      self.imgErr = true;
      if (self._dirty || self.running) self.draw();
      // одна повторная попытка позже (сеть могла моргнуть)
      self._retryTimer = setTimeout(function () {
        self._retryTimer = null;
        if (id === self._reqId && self.center) self._request(true);
      }, 6000);
    };
    im.onload = function () {
      if (done || id !== self._reqId) return;
      done = true;
      self.img = im; self.imgOk = true; self.imgErr = false;`,
`    var fail = function () {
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
      self.img = im; self.imgOk = true; self.imgErr = false;`,
'fail');

if (!failed) { fs.writeFileSync('single.html', h, 'utf8'); console.log('single.html patched'); }
else console.log('NOT WRITTEN');
