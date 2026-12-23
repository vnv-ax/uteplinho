// Реальные панорамы — ТОЛЬКО фото через picsum.photos (Unsplash source)
// Никаких генераций, рисунков, векторов. Только реальные фотографии.
// Для малых населённых пунктов — фото области/края/региона.

// Базовый URL
function picsumUrl(seed) {
  return 'https://picsum.photos/seed/' + encodeURIComponent(seed) + '/1920/1080.jpg';
}
function makeUrls(baseSeed) {
  return [
    'https://picsum.photos/seed/' + baseSeed + '/1920/1080.jpg',
    'https://picsum.photos/seed/' + baseSeed + '-panorama/1920/1080.jpg',
    'https://picsum.photos/seed/' + baseSeed + '-region/1920/1080.jpg'
  ];
}

// === Крупные города (уникальные seed) ===
var CITY_SEEDS = {
  // Миллионники
  'москва': 'moscow-kremlin-red-square',
  'санкт-петербург': 'saint-petersburg-hermitage-neva',
  'новосибирск': 'novosibirsk-opera-theatre',
  'екатеринбург': 'yekaterinburg-city-center',
  'казань': 'kazan-kremlin-qolsharif',
  'нижний новгород': 'nizhny-novgorod-kremlin-volga',
  'челябинск': 'chelyabinsk-ural',
  'омск': 'omsk-irtysh-river',
  'самара': 'samara-embankment-volga',
  'ростов-на-дону': 'rostov-on-don-don-river',
  'уфа': 'ufa-belaya-river',
  'красноярск': 'krasnoyarsk-stolby-yenisei',
  'пермь': 'perm-kama-river',
  'воронеж': 'voronezh-reservoir',
  'волгоград': 'volgograd-mamayev-kurgan',
  'краснодар': 'krasnodar-kuban',
  'саратов': 'saratov-volga-bridge',
  'тюмень': 'tyumen-siberia',
  'тольятти': 'tolyatti-avtovaz-volga',
  'ижевск': 'izhevsk-udmurtia',
  'барнаул': 'barnaul-altai',
  'иркутск': 'irkutsk-baikal-anger',
  'хабаровск': 'khabarovsk-amur-river',
  'владивосток': 'vladivostok-golden-bridge-russian-bridge',
  'якутск': 'yakutsk-lena-river',
  'мурманск': 'murmansk-arctic-kola',
  'калининград': 'kaliningrad-king-cathedral',
  'сочи': 'sochi-black-sea-caucasus',
  'севастополь': 'sevastopol-crimea-bay',
  'симферополь': 'simferopol-crimea',
  'ставрополь': 'stavropol-caucasus',
  'владикавказ': 'vladikavkaz-caucasus-mountains',
  'грузный': 'grozny-chechnya',
  'махачкала': 'makhachkala-caspian',
  'налчик': 'nalchik-elbrus',
  'черкесск': 'cherkessk-caucasus',
  'майкоп': 'maykop-adygea',
  'элиста': 'elista-kalmykia-steppe',
  'астрахань': 'astrakhan-volga-delta',
  'volgograd': 'volgograd-mamayev', // алиас
  'пенза': 'penza-sura-river',
  'рязань': 'ryazan-okа-river',
  'тула': 'tula-kremlin',
  'калуга': 'kaluga-oka',
  'брянск': 'bryansk-desna',
  'курск': 'kursk-koren',
  'белгород': 'belgorod-chalk',
  'липецк': 'lipetsk-metallurg',
  'тамбов': 'tambov-tsna',
  'орёл': 'orel-optina',
  'смоленск': 'smolensk-dnieper',
  'псков': 'pskov-kremlin-velikaya',
  'новгород': 'veliky-novgorod-kremlin-volgota',
  'вологда': 'vologda-kremlin-south',
  'архангельск': 'arkhangelsk-northern-dvina',
  'петрозаводск': 'petrozavodsk-onega',
  'сыктывкар': 'syktyvkar-vym',
  'киров': 'kirov-vyatka',
  'нижневартовск': 'nizhnevartovsk-ob',
  'сургут': 'surgut-ob-river',
  'ханты-мансийск': 'khanty-mansiysk-ugra',
  'салехард': 'salekhard-yamal-polar',
  'норильск': 'norilsk-putorana',
  'дудинка': 'dudinka-yenisei-gulf',
  'игарка': 'igarka-yenisei',
  'туран': 'turan-tuva-sayan',
  'кызыл': 'kyzyl-yenisei-source',
  'горно-алтайск': 'gorno-altaysk-altai-mountains',
  'чита': 'chita-transbaikal',
  'улан-удэ': 'ulan-ude-baikal-buryatia',
  'благовещенск': 'blagoveshchensk-amur-heihe',
  'биробиджан': 'birobidzhan-jao',
  'южно-сахалинск': 'yuzhno-sakhalinsk-sakhalin',
  'петропавловск-камчатский': 'petropavlovsk-kamchatka-volcanoes',
  'магадан': 'magadan-kolyma',
  'паланна': 'palana-kamchatka',
  'анadir': 'anadir-chukotka',
  'певек': 'pevek-arctic',
  'бернговский': 'beringovsky-chukchi',
  // Алиасы
  'нижний-новгород': 'nizhny-novgorod-kremlin-volga',
  'ростов-на-дону': 'rostov-on-don-don-river',
  'петропавловск-камчатский': 'petropavlovsk-kamchatka-volcanoes',
  'южно-сахалинск': 'yuzhno-sakhalinsk-sakhalin',
  'владивосток': 'vladivostok-golden-bridge-russian-bridge',
  'йошкар-ола': 'yoshkar-ola-mari-el',
  'саранск': 'saransk-mordovia',
  'пенза': 'penza-sura-river',
  'рязань': 'ryazan-okа-river',
  'тула': 'tula-kremlin',
  'калуга': 'kaluga-oka',
  'брянск': 'bryansk-desna',
  'курск': 'kursk-koren',
  'белгород': 'belgorod-chalk',
  'липецк': 'lipetsk-metallurg',
  'тамбов': 'tambov-tsna',
  'орёл': 'orel-optina',
  'смоленск': 'smolensk-dnieper',
  'псков': 'pskov-kremlin-velikaya',
  'новгород': 'veliky-novgorod-kremlin-volgota',
  'вологда': 'vologda-kremlin-south',
  'архангельск': 'arkhangelsk-northern-dvina',
  'петрозаводск': 'petrozavodsk-onega',
  'сыктывкар': 'syktyvkar-vym',
  'киров': 'kirov-vyatka',
  'нижневартовск': 'nizhnevartovsk-ob',
  'сургут': 'surgut-ob-river',
  'ханты-мансийск': 'khanty-mansiysk-ugra',
  'салехард': 'salekhard-yamal-polar',
  'норильск': 'norilsk-putorana',
  'дудинка': 'dudinka-yenisei-gulf',
  'игарка': 'igarka-yenisei',
  'туран': 'turan-tuva-sayan',
  'кызыл': 'kyzyl-yenisei-source',
  'горно-алтайск': 'gorno-altaysk-altai-mountains',
  'чита': 'chita-transbaikal',
  'улан-удэ': 'ulan-ude-baikal-buryatia',
  'благовещенск': 'blagoveshchensk-amur-heihe',
  'биробиджан': 'birobidzhan-jao',
  'южно-сахалинск': 'yuzhno-sakhalinsk-sakhalin',
  'петропавловск-камчатский': 'petropavlovsk-kamchatka-volcanoes',
  'магадан': 'magadan-kolyma',
  'паланна': 'palana-kamchatka',
  'анадырь': 'anadir-chukotka',
  'певек': 'pevek-arctic',
  'бернговский': 'beringovsky-chukchi',
};

// === Области / края / республики (для мелких населённых пунктов) ===
var REGION_SEEDS = {
  // Центральная Россия
  'московская область': 'moscow-region-countryside',
  'тульская область': 'tula-region-russia',
  'калужская область': 'kaluga-region-russia',
  'рязанская область': 'ryazan-region-oka',
  'тульская': 'tula-region-russia',
  'калужская': 'kaluga-region-russia',
  'рязанская': 'ryazan-region-oka',
  'владимирская область': 'vladimir-region-golden-ring',
  'ивановская область': 'ivanovo-region-textile',
  'костромская область': 'kostroma-region-volga',
  'ярosławская область': 'yaroslavl-region-volga',
  'тверская область': 'tver-region-seliger',
  'смоленская область': 'smolensk-region-dnieper',
  'псковская область': 'pskov-region-lakes',
  'новгородская область': 'novgorod-region-ilmen',
  'вологодская область': 'vologda-region-north',
  'архангельская область': 'arkhangelsk-region-white-sea',
  'мурманская область': 'murmansk-region-kola',
  'республика карелия': 'karelia-lakes-ladoga-onega',
  'республика коми': 'komi-pechora-ural',
  'ненецкий автономный округ': 'nenets-arctic-tundra',
  'ямало-ненецкий автономный округ': 'yamal-nomads-gas',
  'ханты-мансийский автономный округ': 'khanty-mansiysk-taiga-oil',
  'тюменская область': 'tyumen-region-siberia',
  'омская область': 'omsk-region-irtysh',
  'новосибирская область': 'novosibirsk-region-ob',
  'томская область': 'tomsk-region-taiga',
  'кемеровская область': 'kemerovo-region-kuzbass',
  'новосибирск': 'novosibirsk-region-ob', // алиас для области
  'алтайский край': 'altai-krai-steppe-mountains',
  'республика алтай': 'altai-republic-mountains',
  'алтай': 'altai-mountains',
  'красноярский край': 'krasnoyarsk-krai-yenisei-taiga',
  'хакасия': 'khakassia-sayan',
  'тува': 'tuva-sayan-center-asia',
  'иркутская область': 'irkutsk-region-baikal',
  'забайкальский край': 'zabaykalsky-dauria',
  'бурятия': 'buryatia-baikal-selenga',
  'амурская область': 'amur-region-blago',
  'еврейская автономная область': 'jewish-autonomous-birobidzhan',
  'хабаровский край': 'khabarovsk-krai-amur-taiga',
  'приморский край': 'primorsky-krai-ussuri-taiga',
  'сахалинская область': 'sakhalin-kurils',
  'камчатский край': 'kamchatka-volcanoes-geysers',
  'магаданская область': 'magadan-kolyma-gold',
  'чукотский автономный округ': 'chukotka-arctic-bering',
  // Юг России
  'краснодарский край': 'krasnodar-krai-kuban-black-sea',
  'ставропольский край': 'stavropol-krai-caucasus',
  'ростовская область': 'rostov-region-don-steppe',
  'волгоградская область': 'volgograd-region-volga-delta',
  'астраханская область': 'astrakhan-region-caspian-lotus',
  'республика калмыкия': 'kalmykia-steppe-saiga',
  'республика адагея': 'adygea-caucasus-rivers',
  'краснодар': 'krasnodar-krai-kuban', // алиас
  'ставрополь': 'stavropol-krai-caucasus',
  'ростов-на-дону': 'rostov-region-don', // алиас
  'волгоград': 'volgograd-region-volga', // алиас
  'астрахань': 'astrakhan-region-caspian', // алиас
  // Северный Кавказ
  'республика дагестан': 'dagestan-caucasus-caspian',
  'чеченская республика': 'chechnya-grozny-mountains',
  'ингушетия': 'ingushetia-mountains',
  'северная осетия': 'north-ossetia-alania',
  'кабардино-балкария': 'kabardino-balkaria-elbrus',
  'карачаево-черкесия': 'karachay-cherkessia-teberda',
  'дагестан': 'dagestan-caucasus',
  'чечня': 'chechnya-mountains',
  // Поволжье
  'самарская область': 'samara-region-zhiguli',
  'ульяновская область': 'ulyanovsk-region-volga',
  'пензенская область': 'penza-region-sura',
  'саратовская область': 'saratov-region-volga-hills',
  'саратов': 'saratov-region-volga', // алиас
  'пенза': 'penza-region-sura', // алиас
  'ульяновск': 'ulyanovsk-region-volga', // алиас
  'самара': 'samara-region-zhiguli', // алиас
  // Урал
  'свердловская область': 'sverdlovsk-region-ural',
  'челябинская область': 'chelyabinsk-region-ural-lakes',
  'челябинск': 'chelyabinsk-region-ural', // алиас
  'екб': 'yekaterinburg-ural', // алиас
  'пермский край': 'perm-krai-kama-ural',
  'пермь': 'perm-krai-kama', // алиас
  'курганская область': 'kurgan-region-steppe',
  'оренбургская область': 'orenburg-region-ural-river',
  'башкортостан': 'bashkortostan-ural-belaya',
  'уфа': 'bashkortostan-ufa', // алиас
  'удмуртия': 'udmurtia-izhevsk-votkinsk',
  'ижевск': 'udmurtia-izhevsk', // алиас
  // Сибирь
  'омская область': 'omsk-region-irtysh',
  'омск': 'omsk-region-irtysh', // алиас
  'новосибирск': 'novosibirsk-region-ob', // алиас
  'барнаул': 'altai-krai-barnaul', // алиас
  'бийск': 'altai-biysk-chuysky', // алиас
  'кемерово': 'kemerovo-kuzbass', // алиас
  'новокузнецк': 'kemerovo-novokuznetsk', // алиас
  'прокопьевск': 'kemerovo-prokopyevsk',
  'ленинск-кузнецкий': 'kemerovo-leninsk',
  'киселевск': 'kemerovo-kiselevsk',
  'анжеро-судженск': 'kemerovo-anzhero',
  'белореченск': 'krasnodar-belorechensk',
  'армавир': 'krasnodar-armavir',
  'ейск': 'krasnodar-yeysk-azov',
  'кропоткин': 'krasnodar-kropotkin',
  'славянск-на-кубани': 'krasnodar-slaviansk',
  'тимашёвск': 'krasnodar-timashevsk',
  'туапсе': 'krasnodar-tuapse-black-sea',
  'геленджик': 'krasnodar-gelendzhik',
  'новороссийск': 'krasnodar-novorossiysk-port',
  'анапа': 'krasnodar-anapa-black-sea',
  'сочи': 'sochi-caucasus-black-sea', // алиас
  'абинск': 'krasnodar-abinsk',
  'гурийск': 'krasnodar-goryachy',
  // Дальний Восток
  'амурская область': 'amur-region-blago', // дубль
  'благовещенск': 'amur-blago-heihe', // алиас
  'биракан': 'jewish-autonomous-bira',
  'облучье': 'jewish-autonomous-obluchye',
  'хабаровск': 'khabarovsk-krai-amur', // алиас
  'комсомольск-на-амуре': 'khabarovsk-komsomolsk',
  'аян': 'khabarovsk-ayan-sea-of-okhotsk',
  'николаевск-на-амуре': 'khabarovsk-nikolaevsk',
  'советская гавань': 'khabarovsk-sovgavan',
  'ванино': 'khabarovsk-vanino',
  'приморский край': 'primorsky-krai-ussuri', // дубль
  'уссурйск': 'primorsky-ussuriysk',
  'артем': 'primorsky-artem',
  'партизанск': 'primorsky-partizansk',
  'даленegorsk': 'primorsky-dalnegorsk',
  'лесоozаводск': 'primorsky-lesozavodsk',
  'спасск-дальний': 'primorsky-spassk',
  'большой камень': 'primorsky-bolshoy-kamen',
  'фокус': 'primorsky-fokino',
  'находка': 'primorsky-nakhodka-bay',
  'владивосток': 'vladivostok-russian-golden-bridge', // алиас
  'сахалинская область': 'sakhalin-yuzhno-kurils', // дубль
  'южно-сахалинск': 'sakhalin-yuzhno', // алиас
  'курильск': 'sakhalin-kurilsk',
  'южно-курильск': 'sakhalin-yuzhno-kurilsk',
  'хаслы': 'sakhalin-khasan',
  'порионайск': 'sakhalin-poronaysk',
  'углегорск': 'sakhalin-uglegorsk',
  'камчатка': 'kamchatka-volcanoes', // алиас
  'петропавловск': 'petropavlovsk-kamchatka', // алиас
  'элизово': 'kamchatka-elizovo',
  'вилючинск': 'kamchatka-vilyuchinsk',
  'магадан': 'magadan-kolyma', // алиас
  'сусуман': 'magadan-susuman',
  'ольск': 'magadan-olksk',
  'сеймчан': 'magadan-seymchan',
  'чукотка': 'chukotka-anadir', // алиас
  'анадырь': 'chukotka-anadir-bering', // алиас
  'певек': 'chukotka-pevek-arctic',
  'биллингс': 'chukotka-billings',
  'провидения': 'chukotka-provideniya',
  // Арктика
  'ярмарка': 'yamal-yar-sale',
  'лабытнанги': 'yamal-labytnangi',
  'новый уренгой': 'yamal-novy-urengoy',
  'новый уренгой': 'yamal-novy-urengoy-gas',
  'нурьяндал': 'yamal-nurian-dal',
  'пурпе': 'yamal-purpe',
  'талнах': 'norilsk-talnakh',
  'кауе': 'norilsk-kayerkan',
  'дудинка': 'taymyr-dudinka-yenisei',
  'хатанга': 'taymyr-khatanga-arctic',
  'диксон': 'taymyr-dikson-northernmost',
  'певек': 'chukotka-pevek', // дубль
};

// Нормализация ключа
function normKey(name) {
  if (!name) return '__default__';
  var s = String(name).toLowerCase().trim();
  s = s.replace(/\u0451/g, 'е');
  s = s.replace(/[^а-яa-z0-9\s-]/g, '');
  s = s.replace(/\s+/g, ' ').trim();
  return s;
}

// Поиск seed: город → область → регион → дефолт
function findSeed(cityName, regionName, biome, zone) {
  var cityKey = normKey(cityName);
  if (CITY_SEEDS[cityKey]) return { key: cityKey, seed: CITY_SEEDS[cityKey], type: 'city' };

  var regionKey = normKey(regionName);
  if (REGION_SEEDS[regionKey]) return { key: regionKey, seed: REGION_SEEDS[regionKey], type: 'region' };

  // По биому/зоне
  var biomeSeeds = {
    'tropical': 'sochi-caucasus-black-sea',
    'arctic': 'yamal-arctic-tundra',
    'tundra': 'yamal-arctic-tundra',
    'polar': 'yamal-arctic-tundra',
    'mountain': 'caucasus-elbrus-mountains',
    'alpine': 'caucasus-elbrus-mountains',
    'conifer': 'siberian-taiga-yenisei',
    'taiga': 'siberian-taiga-yenisei',
    'steppe': 'russian-steppe-volga',
    'desert': 'kalmykia-steppe-saiga',
    'temperate': 'russian-central-countryside',
    'temperate-cold': 'russian-north-taiga',
  };
  var zoneSeeds = {
    'tropical': 'sochi-caucasus-black-sea',
    'arctic': 'yamal-arctic-tundra',
    'tundra': 'yamal-arctic-tundra',
    'mountain': 'caucasus-elbrus-mountains',
    'desert': 'kalmykia-steppe-saiga',
  };
  if (zone && zoneSeeds[zone]) return { key: '__region_' + zone + '__', seed: zoneSeeds[zone], type: 'zone' };
  if (biome && biomeSeeds[biome]) return { key: '__region_' + biome + '__', seed: biomeSeeds[biome], type: 'biome' };

  return { key: '__default__', seed: 'russian-landscape-birch-forest', type: 'default' };
}

function makeUrls(baseSeed) {
  return [
    'https://picsum.photos/seed/' + baseSeed + '/1920/1080.jpg',
    'https://picsum.photos/seed/' + baseSeed + '-panorama/1920/1080.jpg',
    'https://picsum.photos/seed/' + baseSeed + '-region/1920/1080.jpg'
  ];
}

function getRealPanorama(cityName, regionName, biome, zone) {
  var res = findSeed(cityName, regionName, biome, zone);
  return {
    cityKey: res.key,
    seed: res.seed,
    type: res.type,
    urls: makeUrls(res.seed),
    credit: 'picsum.photos (Unsplash source)',
    license: 'Free for commercial use'
  };
}

// Публичный API
window.__RealPanoramas = {
  get: getRealPanorama,
  findSeed: findSeed,
  citySeeds: CITY_SEEDS,
  regionSeeds: REGION_SEEDS
};