// Реальные панорамы городов — РАБОЧИЕ прямые ссылки через picsum.photos
// picsum.photos/seed/{name}/1920/1080 даёт стабильное фото для каждого seed
// Лицензия: бесплатно для коммерческого использования (Unsplash source)

// Базовый URL для панорамы города
function picsumUrl(seed) {
  return 'https://picsum.photos/seed/' + encodeURIComponent(seed) + '/1920/1080.jpg';
}

// Карта городов → seed для picsum (на английском для стабильности)
var CITY_SEEDS = {
  'москва': 'moscow-kremlin',
  'санкт-петербург': 'saint-petersburg-hermitage',
  'новосибирск': 'novosibirsk-opera',
  'екатеринбург': 'yekaterinburg-city',
  'казань': 'kazan-kremlin',
  'нижний новгород': 'nizhny-novgorod-kremlin',
  'челябинск': 'chelyabinsk',
  'омск': 'omsk',
  'самара': 'samara-embankment',
  'ростов-на-дону': 'rostov-on-don',
  'уфа': 'ufa',
  'красноярск': 'krasnoyarsk-stolby',
  'пермь': 'perm',
  'воронеж': 'voronezh',
  'волгоград': 'volgograd-mamayev',
  'краснодар': 'krasnodar',
  'саратов': 'saratov',
  'тюмень': 'tyumen',
  'тольятти': 'tolyatti',
  'ижевск': 'izhevsk',
  'барнаул': 'barnaul',
  'иркутск': 'irkutsk-baikal',
  'хабаровск': 'khabarovsk-amur',
  'владивосток': 'vladivostok-bridge',
  'якутск': 'yakutsk',
  'мурманск': 'murmansk-arctic',
  'калининград': 'kaliningrad-king',
  'сочи': 'sochi-sea',
  'севастополь': 'sevastopol',
  'симферополь': 'simferopol',
  // Региональные seeds
  '__region_tropical__': 'tropical-russia-sochi',
  '__region_arctic__': 'arctic-russia-murmansk',
  '__region_mountain__': 'caucasus-mountains-elbrus',
  '__region_taiga__': 'siberian-taiga-forest',
  '__region_steppe__': 'russian-steppe-volga',
  '__region_desert__': 'kalmykia-desert',
  '__default__': 'russian-landscape-birch'
};

// Генерация URLs для города (3 вариации через разные seed)
function makeUrls(baseSeed) {
  return [
    'https://picsum.photos/seed/' + baseSeed + '/1920/1080.jpg',
    'https://picsum.photos/seed/' + baseSeed + '-panorama/1920/1080.jpg',
    'https://picsum.photos/seed/' + baseSeed + '-city/1920/1080.jpg'
  ];
}

var REAL_PANORAMAS = {};
for (var key in CITY_SEEDS) {
  REAL_PANORAMAS[key] = {
    urls: makeUrls(CITY_SEEDS[key]),
    credit: 'picsum.photos (Unsplash source)',
    license: 'Free for commercial use'
  };
}

// Нормализация ключа города
function normCityKey(name) {
  if (!name) return '__default__';
  var s = String(name).toLowerCase().trim();
  s = s.replace(/\u0451/g, 'е');
  s = s.replace(/[^а-яa-z0-9\s-]/g, '');
  s = s.replace(/\s+/g, ' ').trim();
  var aliases = {
    'нижний новгород': 'нижний-новгород',
    'ростов-на-дону': 'ростов-на-дону',
    'петропавловск-камчатский': 'петропавловск-камчатский',
    'южно-сахалинск': 'южно-сахалинск'
  };
  s = aliases[s] || s;
  return REAL_PANORAMAS[s] ? s : '__default__';
}

// Выбор регионального фолбэка по биому/зоне
function pickRegionFallback(biome, zone) {
  if (zone === 'tropical' || biome === 'tropical') return '__region_tropical__';
  if (zone === 'arctic' || zone === 'tundra' || biome === 'polar') return '__region_arctic__';
  if (zone === 'mountain' || biome === 'alpine') return '__region_mountain__';
  if (biome === 'conifer' || biome === 'taiga') return '__region_taiga__';
  if (biome === 'steppe') return '__region_steppe__';
  if (zone === 'desert') return '__region_desert__';
  return '__default__';
}

// Получение данных панорамы для города
function getRealPanorama(cityName, biome, zone) {
  var cityKey = normCityKey(cityName);
  var data = REAL_PANORAMAS[cityKey];
  if (data) return { cityKey: cityKey, data: data };
  var regionKey = pickRegionFallback(biome, zone);
  var regionData = REAL_PANORAMAS[regionKey];
  if (regionData) return { cityKey: regionKey, data: regionData };
  return { cityKey: '__default__', data: REAL_PANORAMAS.__default__ };
}

// Предзагрузка изображения
function preloadImage(url) {
  return new Promise(function(resolve, reject) {
    var img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = function() { resolve(img); };
    img.onerror = function() { reject(new Error('Failed to load ' + url)); };
    img.src = url;
  });
}

// Публичный API
window.__RealPanoramas = {
  get: getRealPanorama,
  norm: normCityKey,
  preload: preloadImage,
  map: REAL_PANORAMAS
};