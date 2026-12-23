// Погода для сайта: aviationweather.gov не отдаёт CORS, поэтому METAR/TAF идут
// через публичный ридер. Если он недоступен — используется open-meteo (CORS есть).
window.WW_PROXY = '';

(function () {
  const AWC = /^https:\/\/aviationweather\.gov\/api\/data\/(metar|taf)\?/;
  const READER = 'https://r.jina.ai/';
  const OPEN_METEO = 'https://api.open-meteo.com/v1/forecast';
  const nativeFetch = window.fetch.bind(window);
  const cache = new Map(); // url -> { ts, body }; чтобы не расходовать лимит ридера

  function stripReaderHeader(text) {
    const s = String(text).trim();
    const i = s.search(/[\[{]/);
    return i > 0 ? s.slice(i) : s;
  }

  // В старом Safari (iOS < 12.2) нет нативного AbortController: таймаут делаем
  // через Promise.race, а сигнал передаём только нативному контроллеру.
  const hasNativeAbort = typeof AbortController === 'function' && !AbortController.__polyfill;

  async function viaReader(url) {
    let ctrl = null;
    let timer = null;
    if (hasNativeAbort) {
      try {
        ctrl = new AbortController();
        timer = setTimeout(() => ctrl.abort(), 9000);
      } catch (e) { ctrl = null; }
    }
    const timeout = new Promise((_, reject) => {
      if (!hasNativeAbort) timer = setTimeout(() => reject(new Error('reader timeout')), 9000);
    });
    try {
      const request = nativeFetch(READER + url, ctrl ? { signal: ctrl.signal } : {});
      const res = await Promise.race([request, timeout]);
      if (!res.ok) throw new Error('reader ' + res.status);
      const body = stripReaderHeader(await res.text());
      JSON.parse(body);
      return body;
    } finally {
      clearTimeout(timer);
    }
  }

  // Запасной источник: open-meteo отдаёт CORS, собираем структуру, понятную app.js.
  function coverOf(cloud) {
    if (cloud < 10) return 'SKC';
    if (cloud < 35) return 'FEW';
    if (cloud < 65) return 'SCT';
    if (cloud < 90) return 'BKN';
    return 'OVC';
  }
  function wxOf(code) {
    if (code === 45 || code === 48) return 'FG';
    if (code >= 51 && code <= 57) return 'DZ';
    if (code >= 61 && code <= 67) return 'RA';
    if (code >= 71 && code <= 77) return 'SN';
    if (code >= 80 && code <= 82) return 'SHRA';
    if (code === 85 || code === 86) return 'SHSN';
    if (code >= 95) return 'TSRA';
    return '';
  }
  async function viaOpenMeteo(url) {
    const isTaf = /\/taf\?/.test(url);
    if (isTaf) return []; // прогноза в формате TAF нет — приложение покажет предупреждение
    const p = new URL(url).searchParams.get('bbox') || '';
    const box = p.split(',').map(Number);
    if (box.length !== 4 || box.some((n) => !Number.isFinite(n))) throw new Error('bad bbox');
    const lat = (box[0] + box[2]) / 2;
    const lon = (box[1] + box[3]) / 2;
    // строку запроса собираем вручную: старые Safari не умеют
    // new URLSearchParams({ ... }) с объектом
    const params = {
      latitude: String(lat), longitude: String(lon),
      current: 'temperature_2m,dew_point_2m,relative_humidity_2m,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m',
      wind_speed_unit: 'ms', timezone: 'auto', forecast_days: '1',
    };
    const q = Object.keys(params).map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(params[k])).join('&');
    const res = await nativeFetch(OPEN_METEO + '?' + q);
    if (!res.ok) throw new Error('open-meteo ' + res.status);
    const j = await res.json();
    const c = j.current || {};
    const temp = Number(c.temperature_2m);
    if (!Number.isFinite(temp)) throw new Error('open-meteo: нет температуры');
    const wx = wxOf(Number(c.weather_code));
    const cover = coverOf(Number(c.cloud_cover) || 0);
    const ts = Math.floor(Date.parse(c.time || '') / 1000) || Math.floor(Date.now() / 1000);
    return [{
      icaoId: 'OPEN', name: 'Open-Meteo', lat, lon,
      obsTime: ts, temp, dewp: Number(c.dew_point_2m),
      wdir: Number(c.wind_direction_10m),
      wspd: (Number(c.wind_speed_10m) || 0) / 0.514444,
      wgst: (Number(c.wind_gusts_10m) || 0) / 0.514444,
      visib: '6+', altim: 1013,
      wxString: wx, clouds: [{ cover }],
      cloudCover: Number(c.cloud_cover) || 0,
      rawOb: `OPEN-METEO ${Math.round(temp)}/${Math.round(Number(c.dew_point_2m))} ${wx} ${cover}`,
      fltCat: '',
    }];
  }

  window.fetch = async function (input, init) {
    const url = typeof input === 'string' ? input : input && input.url;
    if (!url || !AWC.test(url)) return nativeFetch(input, init);
    const hit = cache.get(url);
    if (hit && Date.now() - hit.ts < 3 * 60e3) return new Response(hit.body, { status: 200, headers: { 'content-type': 'application/json; charset=utf-8' } });
    let body;
    try {
      body = await viaReader(url);
    } catch (e) {
      body = await viaOpenMeteo(url); // вернёт объект, сериализуем ниже
      if (typeof body !== 'string') body = JSON.stringify(body);
    }
    cache.set(url, { ts: Date.now(), body });
    return new Response(body, { status: 200, headers: { 'content-type': 'application/json; charset=utf-8' } });
  };
})();
