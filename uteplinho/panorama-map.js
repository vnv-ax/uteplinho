// Карта панорам для городов — ключи нормализованы (lowercase, ё→е)
var PANORAMA_MAP = {
  // Крупнейшие города — узнаваемые символы
  'москва':           { src: 'panoramas/moscow-kremlin.webp',   credit: 'Кремль, Москва',          illustrator: true },
  'санкт-петербург':  { src: 'panoramas/spb-embankment.webp',   credit: 'Набережная Невы, СПб',    illustrator: true },
  'новосибирск':      { src: 'panoramas/novosibirsk-opera.webp',credit: 'Театр оперы, Новосибирск',illustrator: true },
  'екатеринбург':     { src: 'panoramas/ekb-city.webp',         credit: 'Центр Екатеринбурга',       illustrator: true },
  'казань':           { src: 'panoramas/kazan-kremlin.webp',    credit: 'Казанский кремль',         illustrator: true },
  'нижний новгород':  { src: 'panoramas/nn-kremlin.webp',       credit: 'Нижегородский кремль',     illustrator: true },
  'челябинск':        { src: 'panoramas/chelyabinsk.webp',      credit: 'Челябинск',                illustrator: true },
  'омск':             { src: 'panoramas/omsk.webp',             credit: 'Омск',                     illustrator: true },
  'самара':           { src: 'panoramas/samara-embankment.webp',credit: 'Самарская набережная',      illustrator: true },
  'ростов-на-дону':   { src: 'panoramas/rostov.webp',           credit: 'Ростов-на-Дону',           illustrator: true },
  'уфа':              { src: 'panoramas/ufa.webp',              credit: 'Уфа',                      illustrator: true },
  'красноярск':       { src: 'panoramas/krasnoyarsk.webp',      credit: 'Красноярск',               illustrator: true },
  'пермь':            { src: 'panoramas/perm.webp',             credit: 'Пермь',                    illustrator: true },
  'воронеж':          { src: 'panoramas/voronezh.webp',         credit: 'Воронеж',                  illustrator: true },
  'волгоград':        { src: 'panoramas/volgograd.webp',        credit: 'Волгоград',                illustrator: true },
  'краснодар':        { src: 'panoramas/krasnodar.webp',        credit: 'Краснодар',                illustrator: true },
  'саратов':          { src: 'panoramas/saratov.webp',          credit: 'Саратов',                  illustrator: true },
  'тюмень':           { src: 'panoramas/tyumen.webp',           credit: 'Тюмень',                   illustrator: true },
  'тольятти':         { src: 'panoramas/tolyatti.webp',         credit: 'Тольятти',                 illustrator: true },
  'ижевск':           { src: 'panoramas/izhevsk.webp',          credit: 'Ижевск',                   illustrator: true },
  'барабинск':        { src: 'panoramas/barabinsk.webp',        credit: 'Барабинск',                illustrator: true },
  'коломна':          { src: 'panoramas/kolomna.webp',          credit: 'Коломна',                  illustrator: true },
  'сергиев посад':    { src: 'panoramas/sergiev-posad.webp',    credit: 'Сергиев Посад',           illustrator: true },
  ' владимир':        { src: 'panoramas/vladimir.webp',         credit: 'Владимир',                 illustrator: true },
  'суздаль':          { src: 'panoramas/suzdal.webp',           credit: 'Суздаль',                  illustrator: true },
  'рязань':           { src: 'panoramas/ryazan.webp',           credit: 'Рязань',                   illustrator: true },
  'тула':             { src: 'panoramas/tula.webp',             credit: 'Тула',                     illustrator: true },
  'калуга':           { src: 'panoramas/kaluga.webp',           credit: 'Калуга',                   illustrator: true },
  'брянск':           { src: 'panoramas/bryansk.webp',          credit: 'Брянск',                   illustrator: true },
  'курск':            { src: 'panoramas/kursk.webp',            credit: 'Курск',                    illustrator: true },
  'белгород':         { src: 'panoramas/belgorod.webp',         credit: 'Белгород',                 illustrator: true },
  'липецк':           { src: 'panoramas/lipetsk.webp',          credit: 'Липецк',                   illustrator: true },
  'тамбов':           { src: 'panoramas/tambov.webp',           credit: 'Тамбов',                   illustrator: true },
  'орёл':             { src: 'panoramas/orel.webp',             credit: 'Орёл',                     illustrator: true },
  'смоленск':         { src: 'panoramas/smolensk.webp',         credit: 'Смоленск',                 illustrator: true },
  'псков':            { src: 'panoramas/pskov.webp',            credit: 'Псков',                    illustrator: true },
  'новгород':         { src: 'panoramas/novgorod.webp',         credit: 'Великий Новгород',          illustrator: true },
  'вologda':          { src: 'panoramas/vologda.webp',          credit: 'Вологда',                  illustrator: true },
  'архангельск':      { src: 'panoramas/arkhangelsk.webp',      credit: 'Архангельск',              illustrator: true },
  'мурманск':         { src: 'panoramas/murmansk.webp',         credit: 'Мурманск',                 illustrator: true },
  'петрозаводск':     { src: 'panoramas/petrozavodsk.webp',     credit: 'Петрозаводск',           illustrator: true },
  'сыктывкар':        { src: 'panoramas/syktyvkar.webp',        credit: 'Сыктывкар',               illustrator: true },
  'киров':            { src: 'panoramas/kirov.webp',            credit: 'Киров',                    illustrator: true },
  'нижневартовск':    { src: 'panoramas/nizhnevartovsk.webp',   credit: 'Нижневартовск',           illustrator: true },
  'сургут':           { src: 'panoramas/surgut.webp',           credit: 'Сургут',                  illustrator: true },
  'ханты-мансийск':   { src: 'panoramas/khanty.webp',           credit: 'Ханты-Мансийск',          illustrator: true },
  'салехард':         { src: 'panoramas/salekhard.webp',        credit: 'Салехард',                illustrator: true },
  'ямало-ненецкий':   { src: 'panoramas/yamal.webp',            credit: 'Ямал',                    illustrator: true },
  'норильск':         { src: 'panoramas/norilsk.webp',          credit: 'Норильск',                illustrator: true },
  'красноярский край': { src: 'panoramas/krasnoyarsk-kray.webp',credit: 'Красноярский край',      illustrator: true },
  'иркутск':          { src: 'panoramas/irkutsk.webp',          credit: 'Иркутск',                 illustrator: true },
  'барабинск':        { src: 'panoramas/barabinsk.webp',        credit: 'Барабинск',               illustrator: true },
  'кемерово':         { src: 'panoramas/kemerovo.webp',         credit: 'Кемерово',                illustrator: true },
  'новая':            { src: 'panoramas/novaya.webp',           credit: 'Новая',                   illustrator: true },
  'барнаул':          { src: 'panoramas/barnaul.webp',          credit: 'Барнаул',                 illustrator: true },
  'бийск':            { src: 'panoramas/biysk.webp',            credit: 'Бийск',                   illustrator: true },
  'рудный':           { src: 'panoramas/rudny.webp',            credit: 'Рудный',                  illustrator: true },
  'абакан':           { src: 'panoramas/abakan.webp',           credit: 'Абакан',                  illustrator: true },
  'кызыл':            { src: 'panoramas/kzyl.webp',             credit: 'Кызыл',                   illustrator: true },
  'горно-алтайск':    { src: 'panoramas/gorno.webp',            credit: 'Горно-Алтайск',           illustrator: true },
  'чуита':            { src: 'panoramas/chita.webp',            credit: 'Чита',                    illustrator: true },
  'улан-удэ':         { src: 'panoramas/ulan-ude.webp',         credit: 'Улан-Удэ',                illustrator: true },
  'благовещенск':     { src: 'panoramas/blagoveshchensk.webp',  credit: 'Благовещенск',            illustrator: true },
  'хабаровск':        { src: 'panoramas/khabarovsk.webp',       credit: 'Хабаровск',               illustrator: true },
  'владивосток':      { src: 'panoramas/vladivostok.webp',      credit: 'Владивосток',             illustrator: true },
  'находка':          { src: 'panoramas/nakhodka.webp',         credit: 'Находка',                 illustrator: true },
  'южно-сахалинск':   { src: 'panoramas/yuzhno.webp',           credit: 'Южно-Сахалинск',          illustrator: true },
  'петропавловск-камчатский': { src: 'panoramas/petropavlovsk.webp', credit: 'Петропавловск-Камчатский', illustrator: true },
  'магадан':          { src: 'panoramas/magadan.webp',          credit: 'Магадан',                 illustrator: true },
  'якутск':           { src: 'panoramas/yakutsk.webp',          credit: 'Якутск',                  illustrator: true },
  'нерюнгри':         { src: 'panoramas/neryungri.webp',        credit: 'Нерюнгри',                illustrator: true },
  'мирный':           { src: 'panoramas/mirny.webp',            credit: 'Мирный',                  illustrator: true },

  // По умолчанию — обобщённая российская пейзажная иллюстрация
  '__default__':      { src: 'panoramas/default-russia.webp',   credit: 'Русский пейзаж',          illustrator: true }
};

// Нормализация имени города
function normCity(name) {
  if (!name) return '__default__';
  var s = String(name).toLowerCase().trim();
  s = s.replace(/\u0451/g, 'е');
  s = s.replace(/[^а-яa-z0-9\s-]/g, '');
  s = s.replace(/\s+/g, ' ').trim();
  return PANORAMA_MAP[s] ? s : '__default__';
}

function getPanorama(cityName) {
  var key = normCity(cityName);
  return PANORAMA_MAP[key] || PANORAMA_MAP.__default__;
}

// Публичный API
window.__PanoramaMap = {
  get: getPanorama,
  norm: normCity,
  map: PANORAMA_MAP
};