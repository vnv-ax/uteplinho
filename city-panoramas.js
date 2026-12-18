// Иллюстрированные панорамы городов — рисуются на Canvas 2D
// В духе минималистических векторных пейзажей (magnific.com style)
(function (w) {
  'use strict';

  // Утилиты
  var TAU = Math.PI * 2;
  function css(c, a) { a = a == null ? 1 : a; return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function shade(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }
  function clamp(v, mn, mx) { return v < mn ? mn : v > mx ? mx : v; }
  function roundRect(ctx, x, y, w, h, r) {
    var rr = r || 4;
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }
  function oval(ctx, x, y, w, h, style) {
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(w / 2, h / 2);
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fillStyle = style; ctx.fill();
    ctx.restore();
  }

  // Палитры для разных условий
  var SKY_PALETTES = {
    day:     { top: [60, 140, 210], mid: [120, 190, 240], bot: [180, 220, 245], sun: [255, 230, 120], sunGlow: [255, 240, 180], moon: [200, 210, 220] },
    overcast:{ top: [100, 120, 140], mid: [140, 155, 170], bot: [170, 180, 190], sun: [200, 200, 200], sunGlow: [200, 200, 200], moon: [150, 160, 170] },
    rain:    { top: [70, 90, 110],   mid: [100, 120, 140], bot: [130, 145, 160], sun: [180, 180, 180], sunGlow: [180, 180, 180], moon: [120, 130, 140] },
    snow:    { top: [120, 140, 170], mid: [160, 180, 200], bot: [200, 215, 230], sun: [220, 230, 240], sunGlow: [230, 240, 250], moon: [180, 190, 200] },
    dusk:    { top: [40, 30, 70],    mid: [120, 60, 90],   bot: [200, 120, 80],  sun: [255, 160, 60],  sunGlow: [255, 200, 120], moon: [180, 180, 200] },
    night:   { top: [10, 10, 30],    mid: [20, 20, 50],    bot: [40, 40, 80],    sun: [255, 240, 200], sunGlow: [255, 255, 220], moon: [200, 210, 220] },
    nightSnow:{top: [30, 35, 60],   mid: [50, 60, 90],    bot: [80, 95, 130],   sun: [220, 230, 240], sunGlow: [230, 240, 250], moon: [200, 210, 220] }
  };

  function pickPalette(desc) {
    var isNight = desc.isNight || desc.sunElev < -6;
    var hasPrecip = desc.precip && desc.precip.rate > 0.1;
    var precipKind = desc.precip && desc.precip.kind;
    var isSnow = precipKind === 'snow' || precipKind === 'sleet' || (desc.snowCover && desc.tempC < 1);
    var overcast = desc.cover > 0.85 && !isNight;

    if (isNight && isSnow) return SKY_PALETTES.nightSnow;
    if (isNight) return SKY_PALETTES.night;
    if (hasPrecip && isSnow) return SKY_PALETTES.snow;
    if (hasPrecip) return SKY_PALETTES.rain;
    if (overcast) return SKY_PALETTES.overcast;
    if (desc.sunElev < 15 && desc.sunElev > -6) return SKY_PALETTES.dusk;
    return SKY_PALETTES.day;
  }

  // Силуэты зданий для известных городов
  // Каждый город: массив {x, w, h, type, details}
  var CITY_SKYLINES = {
    'москва': [
      // Кремль - характерные башни и стены
      {x: 0.15, w: 0.35, h: 0.62, type: 'kremlin', color: [200, 190, 170]},
      {x: 0.18, w: 0.08, h: 0.72, type: 'tower', color: [180, 160, 130], dome: 'onion'},
      {x: 0.28, w: 0.06, h: 0.68, type: 'tower', color: [180, 160, 130], dome: 'onion'},
      {x: 0.42, w: 0.05, h: 0.65, type: 'tower', color: [180, 160, 130], dome: 'onion'},
      // Сталинские высотки
      {x: 0.55, w: 0.12, h: 0.75, type: 'skyscraper', color: [160, 150, 130], tiers: 5},
      {x: 0.70, w: 0.10, h: 0.68, type: 'skyscraper', color: [150, 140, 120], tiers: 4},
      // Москва-Сити
      {x: 0.82, w: 0.06, h: 0.82, type: 'modern', color: [100, 120, 150]},
      {x: 0.89, w: 0.05, h: 0.78, type: 'modern', color: [90, 110, 140]},
    ],
    'санкт-петербург': [
      // Адмиралтейство + Исаакиевский + Спас на Крови + Невская
      {x: 0.10, w: 0.25, h: 0.45, type: 'admiralty', color: [190, 195, 185], spire: true},
      {x: 0.35, w: 0.18, h: 0.60, type: 'cathedral', color: [180, 175, 165], dome: 'gold'},
      {x: 0.55, w: 0.15, h: 0.55, type: 'church', color: [160, 130, 100], domes: 5, style: 'colorful'},
      {x: 0.72, w: 0.20, h: 0.38, type: 'facade', color: [170, 165, 155], windows: 'regular'},
    ],
    'новосибирск': [
      // Театр оперы и балета — главный символ
      {x: 0.25, w: 0.35, h: 0.55, type: 'opera', color: [170, 160, 140], columns: true, dome: 'large'},
      {x: 0.62, w: 0.12, h: 0.50, type: 'modern', color: [120, 130, 150]},
    ],
    'екатеринбург': [
      // Вешний пирог / Городской пруд / Высотки
      {x: 0.20, w: 0.15, h: 0.65, type: 'tower', color: [140, 130, 120], top: 'pyramid'},
      {x: 0.40, w: 0.25, h: 0.45, type: 'dam', color: [100, 120, 140]},
      {x: 0.70, w: 0.10, h: 0.70, type: 'skyscraper', color: [110, 120, 140]},
    ],
    'казань': [
      {x: 0.15, w: 0.40, h: 0.55, type: 'kremlin', color: [190, 180, 160], towers: 4, mosque: true},
      {x: 0.60, w: 0.12, h: 0.62, type: 'modern', color: [120, 130, 150]},
    ],
    'нижний новгород': [
      {x: 0.18, w: 0.35, h: 0.50, type: 'kremlin', color: [180, 160, 130], towers: 5, walls: true},
      {x: 0.60, w: 0.15, h: 0.55, type: 'stairs', color: [140, 130, 120]}, // Чкаловская
    ],
    'красноярск': [
      {x: 0.20, w: 0.25, h: 0.55, type: 'church', color: [170, 150, 120], dome: 'blue'},
      {x: 0.50, w: 0.20, h: 0.40, type: 'bridge', color: [80, 100, 130]},
      {x: 0.75, w: 0.12, h: 0.65, type: 'modern', color: [100, 120, 150]},
    ],
    'владивосток': [
      {x: 0.15, w: 0.30, h: 0.45, type: 'bridge', color: [70, 90, 120], suspension: true}, // Русский
      {x: 0.50, w: 0.25, h: 0.55, type: 'hills', color: [100, 130, 100], layered: true},
      {x: 0.80, w: 0.10, h: 0.60, type: 'modern', color: [90, 110, 140]},
    ],
    'сочи': [
      {x: 0.15, w: 0.12, h: 0.55, type: 'palm', color: [80, 140, 80]},
      {x: 0.30, w: 0.25, h: 0.45, type: 'resort', color: [200, 200, 180], columns: true},
      {x: 0.60, w: 0.15, h: 0.50, type: 'mountains', color: [100, 120, 140], snow: true},
    ],
    'калининград': [
      {x: 0.15, w: 0.25, h: 0.50, type: 'cathedral', color: [150, 120, 90], dome: 'copper'},
      {x: 0.45, w: 0.20, h: 0.35, type: 'gate', color: [140, 120, 100]},
      {x: 0.70, w: 0.12, h: 0.55, type: 'modern', color: [110, 120, 140]},
    ],
  };

  // Схемы для типов городов по биому/региону
  var REGION_SKYLINES = {
    'tropical': [
      {x: 0.12, w: 0.10, h: 0.55, type: 'palm', color: [60, 140, 70]},
      {x: 0.25, w: 0.15, h: 0.45, type: 'hut', color: [180, 160, 120]},
      {x: 0.45, w: 0.20, h: 0.40, type: 'resort', color: [200, 200, 180]},
      {x: 0.70, w: 0.12, h: 0.50, type: 'modern', color: [110, 130, 150]},
    ],
    'desert': [
      {x: 0.15, w: 0.12, h: 0.50, type: 'minaret', color: [190, 170, 130]},
      {x: 0.35, w: 0.20, h: 0.40, type: 'flat', color: [200, 180, 140]},
      {x: 0.60, w: 0.15, h: 0.45, type: 'modern', color: [130, 140, 150]},
    ],
    'mountain': [
      {x: 0.10, w: 0.15, h: 0.55, type: 'chalet', color: [140, 110, 80], roof: 'steep'},
      {x: 0.30, w: 0.25, h: 0.50, type: 'church', color: [130, 100, 70], tower: true},
      {x: 0.65, w: 0.12, h: 0.45, type: 'modern', color: [100, 110, 130]},
    ],
    'taiga': [
      {x: 0.15, w: 0.18, h: 0.50, type: 'izba', color: [110, 90, 70], carved: true},
      {x: 0.40, w: 0.20, h: 0.45, type: 'church', color: [100, 80, 60], dome: 'wooden'},
      {x: 0.70, w: 0.10, h: 0.40, type: 'modern', color: [90, 100, 120]},
    ],
    'steppe': [
      {x: 0.20, w: 0.20, h: 0.35, type: 'yurt', color: [180, 170, 150]},
      {x: 0.50, w: 0.15, h: 0.40, type: 'admin', color: [150, 140, 130]},
      {x: 0.75, w: 0.10, h: 0.50, type: 'modern', color: [110, 120, 140]},
    ],
    'arctic': [
      {x: 0.15, w: 0.12, h: 0.35, type: 'station', color: [140, 150, 170]},
      {x: 0.35, w: 0.18, h: 0.40, type: 'dome', color: [160, 180, 200]},
      {x: 0.65, w: 0.10, h: 0.35, type: 'modern', color: [120, 140, 160]},
    ],
    'default': [
      {x: 0.15, w: 0.18, h: 0.48, type: 'house', color: [140, 130, 110], roof: 'gable'},
      {x: 0.38, w: 0.22, h: 0.42, type: 'admin', color: [130, 120, 110]},
      {x: 0.65, w: 0.14, h: 0.52, type: 'tower', color: [120, 110, 100]},
      {x: 0.82, w: 0.10, h: 0.55, type: 'modern', color: [110, 120, 140]},
    ]
  };

  // Выбор скайлайна по городу или региону
  function pickSkyline(cityNorm, biome, zone) {
    if (CITY_SKYLINES[cityNorm]) return CITY_SKYLINES[cityNorm];
    // По биому/зоне
    if (zone === 'tropical' || biome === 'tropical') return REGION_SKYLINES.tropical;
    if (zone === 'arctic' || zone === 'tundra') return REGION_SKYLINES.arctic;
    if (zone === 'desert') return REGION_SKYLINES.desert;
    if (zone === 'mountain' || biome === 'alpine') return REGION_SKYLINES.mountain;
    if (biome === 'conifer' || biome === 'taiga') return REGION_SKYLINES.taiga;
    if (biome === 'steppe') return REGION_SKYLINES.steppe;
    return REGION_SKYLINES.default;
  }

  // Рисование типов зданий
  function drawBuilding(ctx, x, y, w, h, bld, pal, night) {
    var baseColor = bld.color || [120, 110, 100];
    var c = night ? shade(baseColor, 0.45) : baseColor;
    var darker = shade(c, 0.75);
    var lighter = mix(c, [255, 255, 255], night ? 0.08 : 0.18);

    ctx.save();
    ctx.translate(x, y);

    switch (bld.type) {
      case 'kremlin':
        // Стена с зубчиками
        ctx.fillStyle = css(c);
        ctx.fillRect(0, 0, w, h);
        // Зубчики
        var m = Math.max(3, Math.floor(w / 14));
        for (var i = 0; i < m; i++) {
          var bx = (i + 0.5) * w / m;
          ctx.fillRect(bx - 3, -8, 6, 10);
        }
        // Башни
        if (bld.towers) {
          for (var t = 0; t < bld.towers; t++) {
            var tx = (t + 0.5) * w / bld.towers;
            ctx.fillStyle = css(darker);
            ctx.fillRect(tx - w * 0.06, -h * 0.18, w * 0.12, h * 0.22);
            // Шатерная глава
            ctx.beginPath();
            ctx.moveTo(tx, -h * 0.18);
            ctx.lineTo(tx - w * 0.08, -h * 0.32);
            ctx.lineTo(tx + w * 0.08, -h * 0.32);
            ctx.closePath();
            ctx.fillStyle = css(bld.dome === 'gold' ? [220, 190, 60] : [160, 120, 80]);
            ctx.fill();
          }
        }
        if (bld.mosque) {
          // Мечеть Кул-Шариф
          ctx.fillStyle = css(darker);
          ctx.fillRect(w * 0.5 - w * 0.08, -h * 0.25, w * 0.16, h * 0.3);
          ctx.beginPath();
          ctx.arc(w * 0.5, -h * 0.25, w * 0.08, Math.PI, 0);
          ctx.fillStyle = css([100, 180, 120]);
          ctx.fill();
        }
        break;

      case 'cathedral':
      case 'church':
        ctx.fillStyle = css(c);
        ctx.fillRect(0, 0, w, h * 0.75);
        // Купол
        var domeColor = bld.dome === 'gold' ? [220, 190, 60] : (bld.dome === 'blue' ? [70, 120, 200] : (bld.dome === 'copper' ? [160, 90, 50] : [140, 100, 70]));
        if (night) domeColor = shade(domeColor, 0.5);
        oval(ctx, w * 0.5 - w * 0.18, -h * 0.25, w * 0.36, h * 0.28, css(domeColor));
        // Крест
        ctx.strokeStyle = css(night ? [120, 120, 100] : [80, 80, 60]);
        ctx.lineWidth = Math.max(1, w * 0.015);
        ctx.beginPath();
        ctx.moveTo(w * 0.5, -h * 0.35);
        ctx.lineTo(w * 0.5, -h * 0.2);
        ctx.moveTo(w * 0.42, -h * 0.28);
        ctx.lineTo(w * 0.58, -h * 0.28);
        ctx.stroke();
        // Дополнительные главы
        if (bld.domes) {
          for (var d = 1; d < bld.domes; d++) {
            var dx = w * (0.2 + 0.6 * d / bld.domes);
            oval(ctx, dx - w * 0.06, -h * 0.12, w * 0.12, h * 0.1, css(domeColor));
          }
        }
        break;

      case 'skyscraper':
      case 'modern':
        var tiers = bld.tiers || 1;
        ctx.fillStyle = css(c);
        ctx.fillRect(0, 0, w, h);
        // Окна
        ctx.fillStyle = css(night ? [80, 100, 140] : [40, 50, 80], night ? 0.6 : 0.35);
        var rows = Math.max(4, Math.floor(h / 14));
        var cols = Math.max(2, Math.floor(w / 12));
        for (var r = 0; r < rows; r++) {
          for (var cl = 0; cl < cols; cl++) {
            if (Math.random() > (night ? 0.3 : 0.65)) continue;
            ctx.fillRect(w * 0.1 + cl * w * 0.8 / cols, r * h / rows + 2, w * 0.6 / cols, h / rows * 0.5);
          }
        }
        // Крыша
        if (bld.type === 'skyscraper') {
          ctx.fillStyle = css(darker);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(w * 0.5, -h * 0.08);
          ctx.lineTo(w, 0);
          ctx.fill();
        }
        break;

      case 'tower':
        ctx.fillStyle = css(c);
        ctx.fillRect(0, 0, w, h);
        // Верх
        if (bld.top === 'pyramid') {
          ctx.fillStyle = css(darker);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(w * 0.5, -h * 0.15);
          ctx.lineTo(w, 0);
          ctx.fill();
        } else if (bld.dome === 'onion') {
          // Луковый купол
          oval(ctx, w * 0.5 - w * 0.22, -h * 0.22, w * 0.44, h * 0.28, css([160, 120, 80]));
          ctx.strokeStyle = css([200, 180, 100]);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(w * 0.5, -h * 0.08, w * 0.2, 0, Math.PI);
          ctx.stroke();
        }
        break;

      case 'opera':
        // Колоннада
        ctx.fillStyle = css(c);
        ctx.fillRect(0, 0, w, h * 0.65);
        var cols = 8;
        ctx.fillStyle = css(lighter);
        for (var ccol = 0; ccol < cols; ccol++) {
          ctx.fillRect(ccol * w / cols + w * 0.03, h * 0.15, w * 0.08, h * 0.5);
        }
        // Пьедестал купола
        if (bld.dome === 'large') {
          oval(ctx, w * 0.5 - w * 0.22, -h * 0.2, w * 0.44, h * 0.25, css([160, 140, 110]));
        }
        break;

      case 'admiralty':
        ctx.fillStyle = css(c);
        ctx.fillRect(0, 0, w, h);
        if (bld.spire) {
          ctx.fillStyle = css([200, 200, 180]);
          ctx.beginPath();
          ctx.moveTo(w * 0.5, -h * 0.3);
          ctx.lineTo(w * 0.5 - w * 0.06, 0);
          ctx.lineTo(w * 0.5 + w * 0.06, 0);
          ctx.fill();
          // Шпиль
          ctx.strokeStyle = css([180, 160, 80]);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(w * 0.5, -h * 0.3);
          ctx.lineTo(w * 0.5, -h * 0.5);
          ctx.stroke();
        }
        break;

      case 'bridge':
        // Висловой/подвесной мост
        ctx.strokeStyle = css(darker);
        ctx.lineWidth = Math.max(2, w * 0.015);
        ctx.beginPath();
        ctx.moveTo(0, h * 0.3);
        ctx.bezierCurveTo(w * 0.25, h * 0.05, w * 0.75, h * 0.05, w, h * 0.3);
        ctx.stroke();
        // Опоры
        ctx.fillStyle = css(darker);
        ctx.fillRect(w * 0.1 - 4, 0, 8, h * 0.35);
        ctx.fillRect(w * 0.9 - 4, 0, 8, h * 0.35);
        break;

      case 'palm':
        ctx.strokeStyle = css([60, 110, 60]);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(w * 0.5, h);
        ctx.lineTo(w * 0.5, -h * 0.1);
        ctx.stroke();
        // Листья
        ctx.fillStyle = css([60, 140, 70]);
        for (var ang = -0.8; ang <= 0.8; ang += 0.4) {
          ctx.save();
          ctx.translate(w * 0.5, -h * 0.15);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.ellipse(0, 0, h * 0.25, h * 0.06, 0, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
        break;

      case 'mountains':
        // Слой гор
        var layers = bld.layered ? 3 : 2;
        for (var ly = 0; ly < layers; ly++) {
          var lyColor = mix(baseColor, [255, 255, 255], 0.15 + ly * 0.1);
          if (night) lyColor = shade(lyColor, 0.5);
          ctx.fillStyle = css(lyColor);
          ctx.beginPath();
          ctx.moveTo(0, h);
          for (var px = 0; px <= w; px += w / 6) {
            var py = h - (ly + 1) * h / layers * 0.7 + Math.sin(px * 0.02 + ly) * h * 0.08;
            ctx.lineTo(px, py);
          }
          ctx.lineTo(w, h);
          ctx.lineTo(0, h);
          ctx.fill();
        }
        if (bld.snow) {
          ctx.fillStyle = css([240, 245, 250]);
          ctx.beginPath();
          ctx.moveTo(0, h * 0.4);
          for (var px = 0; px <= w; px += w / 8) {
            var py = h * 0.4 + Math.sin(px * 0.03) * h * 0.05;
            ctx.lineTo(px, py);
          }
          ctx.lineTo(w, h * 0.5);
          ctx.lineTo(0, h * 0.5);
          ctx.fill();
        }
        break;

      case 'hills':
        ctx.fillStyle = css(c);
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (var px = 0; px <= w; px += w / 8) {
          ctx.lineTo(px, h - Math.abs(Math.sin(px * 0.02)) * h * 0.6);
        }
        ctx.lineTo(w, h);
        ctx.fill();
        break;

      case 'dam':
        ctx.fillStyle = css(c);
        ctx.fillRect(0, h * 0.4, w, h * 0.6);
        // Тура
        ctx.fillStyle = css(darker);
        ctx.fillRect(w * 0.3, 0, w * 0.4, h * 0.45);
        break;

      case 'stairs':
        ctx.fillStyle = css(c);
        var steps = 12;
        for (var s = 0; s < steps; s++) {
          ctx.fillRect(0, h - s * h / steps, w, h / steps * 0.85);
        }
        break;

      case 'chalet':
        ctx.fillStyle = css(c);
        ctx.fillRect(0, 0, w, h * 0.6);
        // Крыша
        ctx.fillStyle = css([100, 70, 50]);
        ctx.beginPath();
        ctx.moveTo(-w * 0.1, h * 0.6);
        ctx.lineTo(w * 0.5, -h * 0.15);
        ctx.lineTo(w * 1.1, h * 0.6);
        ctx.fill();
        break;

      case 'izba':
        ctx.fillStyle = css(c);
        ctx.fillRect(0, 0, w, h * 0.65);
        // Резьба
        ctx.strokeStyle = css([80, 60, 40]);
        ctx.lineWidth = 1;
        for (var cx = w * 0.15; cx < w * 0.85; cx += w * 0.2) {
          ctx.beginPath();
          ctx.moveTo(cx, h * 0.1);
          ctx.lineTo(cx, h * 0.55);
          ctx.stroke();
        }
        break;

      case 'yurt':
        ctx.fillStyle = css(c);
        ctx.beginPath();
        ctx.arc(w * 0.5, h, w * 0.5, Math.PI, 0);
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.fill();
        // Дверь
        ctx.fillStyle = css([80, 50, 30]);
        ctx.fillRect(w * 0.5 - 6, h * 0.6, 12, h * 0.4);
        break;

      case 'house':
        ctx.fillStyle = css(c);
        ctx.fillRect(0, 0, w, h * 0.6);
        if (bld.roof === 'gable') {
          ctx.fillStyle = css([100, 80, 60]);
          ctx.beginPath();
          ctx.moveTo(-w * 0.05, h * 0.6);
          ctx.lineTo(w * 0.5, h * 0.15);
          ctx.lineTo(w * 1.05, h * 0.6);
          ctx.fill();
        }
        break;

      case 'admin':
        ctx.fillStyle = css(c);
        ctx.fillRect(0, 0, w, h);
        // Симметричные окна
        ctx.fillStyle = css(night ? [60, 80, 120] : [30, 40, 70], night ? 0.5 : 0.3);
        var rws = Math.max(3, Math.floor(h / 16));
        for (var rw = 0; rw < rws; rw++) {
          ctx.fillRect(w * 0.1, rw * h / rws + 3, w * 0.35, h / rws * 0.4);
          ctx.fillRect(w * 0.55, rw * h / rws + 3, w * 0.35, h / rws * 0.4);
        }
        break;

      default:
        ctx.fillStyle = css(c);
        ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  // Основной класс панорамы
  function CityPanorama(canvas, holder) {
    this.canvas = canvas;
    this.holder = holder;
    this.ctx = canvas.getContext('2d');
    this.W = 0; this.H = 0; this.dpr = 1;
    this.desc = {};
    this.pal = SKY_PALETTES.day;
    this.skyline = REGION_SKYLINES.default;
    this.cityKey = '__default__';
    this.t = 0;
    this.staticLevel = 0;
    this.running = false;
    this.visible = true;
    this.skyCache = null;
    this.cityCache = null;
    this.panoramaImg = null;        // загруженное реальное фото
    this.panoramaLoadState = 0;     // 0=idle, 1=loading, 2=loaded, 3=error
    this._gen = 0; this._loopOn = false; this._throttle = 0;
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

  CityPanorama.prototype.resize = function () {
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
    this.skyCache = document.createElement('canvas');
    this.skyCache.width = this.canvas.width; this.skyCache.height = this.canvas.height;
    this.cityCache = document.createElement('canvas');
    this.cityCache.width = this.canvas.width; this.cityCache.height = this.canvas.height;
    this.dirty = true;
    if (this.W) this.draw();
  };

  CityPanorama.prototype.setDescriptor = function (d) {
    this.desc = d || {};
    this.pal = pickPalette(this.desc);
    // Город из дескриптора (place.name)
    var city = (this.desc.place && this.desc.place.name) || '';
    var biome = this.desc.biome;
    var zone = this.desc.zone;
    if (w.__RealPanoramas && w.__RealPanoramas.get) {
      var res = w.__RealPanoramas.get(city, biome, zone);
      this.cityKey = res.cityKey;
      this._loadRealPanorama(res.data);
    } else if (w.__PanoramaMap && w.__PanoramaMap.norm) {
      this.cityKey = w.__PanoramaMap.norm(city);
      this.skyline = pickSkyline(this.cityKey, biome, zone);
    } else {
      this.cityKey = '__default__';
      this.skyline = REGION_SKYLINES.default;
    }
    this.dirty = true;
    if (this.W) this.draw();
  };

  CityPanorama.prototype._loadRealPanorama = function (data) {
    if (!data || !data.urls || !data.urls.length) {
      this.panoramaLoadState = 3;
      return;
    }
    // Берём первое доступное фото
    var url = data.urls[0];
    this.panoramaLoadState = 1;
    var self = this;
    var img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = function () {
      self.panoramaImg = img;
      self.panoramaLoadState = 2;
      self.dirty = true;
      if (self.W) self.draw();
    };
    img.onerror = function () {
      // Пробуем следующую ссылку
      if (data.urls.length > 1) {
        var nextData = { urls: data.urls.slice(1) };
        self._loadRealPanorama(nextData);
      } else {
        self.panoramaLoadState = 3;
        self.dirty = true;
        if (self.W) self.draw();
      }
    };
    img.src = url;
  };

  CityPanorama.prototype.setCast = function (c) { this.cast = c || null; };
  CityPanorama.prototype.setStatic = function (v) { this.staticTarget = v ? 1 : 0; };

  CityPanorama.prototype._paintSky = function (cv, W, H, pal) {
    var g = cv.getContext('2d');
    var dpr = this.dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    var hz = H * 0.57;
    var gr = g.createLinearGradient(0, 0, 0, hz * 1.15);
    gr.addColorStop(0, css(pal.top));
    gr.addColorStop(0.55, css(pal.mid));
    gr.addColorStop(1, css(pal.bot));
    g.fillStyle = gr;
    g.fillRect(0, 0, W, hz * 1.2);

    // Солнце/луна
    var e = this.desc.sunElev;
    var isNight = this.desc.isNight || e < -6;
    if (e > -9 && !isNight) {
      var prog = clamp((e + 6) / 66, 0, 1);
      var sx = W * (0.12 + 0.76 * prog);
      var sy = hz - (0.12 + Math.sin(prog * Math.PI) * 0.48) * hz;
      var r = clamp(Math.min(W, H) * 0.05, 14, 36);
      var vis = clamp((e + 9) / 8, 0, 1) * (1 - this.desc.over * 0.7);
      if (vis > 0.03) {
        var rg = g.createRadialGradient(sx, sy, r * 0.2, sx, sy, r * 4);
        rg.addColorStop(0, css(pal.sunGlow, 0.45 * vis));
        rg.addColorStop(0.5, css(pal.sunGlow, 0.12 * vis));
        rg.addColorStop(1, css(pal.sunGlow, 0));
        g.fillStyle = rg; g.beginPath(); g.arc(sx, sy, r * 4, 0, TAU); g.fill();
        g.fillStyle = css(pal.sun, 0.95 * vis); g.beginPath(); g.arc(sx, sy, r, 0, TAU); g.fill();
      }
    } else {
      // Луна
      var moonA = clamp((0.3 - (isNight ? 0 : 1)) / 0.3, 0, 1) * (1 - this.desc.over * 0.4);
      if (moonA > 0.03) {
        var mx = W * 0.78, my = hz * 0.28, mr = clamp(Math.min(W, H) * 0.04, 12, 28);
        var mg = g.createRadialGradient(mx, my, mr * 0.3, mx, my, mr * 4);
        mg.addColorStop(0, css([230, 235, 240], 0.22 * moonA));
        mg.addColorStop(0.5, css([200, 210, 220], 0.06 * moonA));
        mg.addColorStop(1, css([200, 210, 220], 0));
        g.fillStyle = mg; g.beginPath(); g.arc(mx, my, mr * 4, 0, TAU); g.fill();
        g.fillStyle = css(pal.moon, 0.9 * moonA); g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill();
        // Серп
        g.fillStyle = css(pal.bot, 0.9); g.beginPath(); g.arc(mx + mr * 0.45, my - mr * 0.12, mr * 0.85, 0, TAU); g.fill();
      }
    }

    // Звёзды
    if (isNight && this.desc.cover < 0.9) {
      g.fillStyle = css([245, 244, 235], 0.7);
      for (var i = 0; i < 60; i++) {
        var px = (i * 127 % W), py = (i * 311 % (hz * 0.8));
        if ((i * 17) % 7 < 2) { g.fillRect(px, py, 1.2, 1.2); }
      }
    }
  };

  CityPanorama.prototype._paintCity = function (cv, W, H, pal) {
    var g = cv.getContext('2d');
    var dpr = this.dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);

    var hz = H * 0.57;
    var groundY = hz * 1.02;
    var night = this.desc.isNight || this.desc.sunElev < -6;
    var snow = this.desc.snowCover || (this.desc.precip && this.desc.precip.kind === 'snow');

    // Снег на земле
    if (snow) {
      g.fillStyle = css([245, 248, 252], night ? 0.6 : 0.9);
      g.fillRect(0, groundY, W, H - groundY);
    }

    // Рисуем реальную панораму, если загружена
    if (this.panoramaLoadState === 2 && this.panoramaImg) {
      var img = this.panoramaImg;
      var iw = img.width, ih = img.height;
      // Масштабируем под ширину экрана, сохраняя пропорции
      var targetH = H * 0.65; // панорама занимает ~65% высоты
      var targetW = (iw / ih) * targetH;
      var x = (W - targetW) / 2;
      var y = groundY - targetH;
      // Тёмный оверлей сверху для плавного перехода в небо
      var grad = g.createLinearGradient(0, y, 0, y + targetH * 0.4);
      grad.addColorStop(0, css(pal.bot, 0));
      grad.addColorStop(1, css(pal.bot, 0.35));
      g.drawImage(img, x, y, targetW, targetH);
      g.fillStyle = grad;
      g.fillRect(x, y, targetW, targetH * 0.4);
    } else {
      // Фолбэк: генерируемые здания
      var scale = Math.min(W, H) * 0.0012;
      var maxH = H * 0.55;
      for (var i = 0; i < this.skyline.length; i++) {
        var b = this.skyline[i];
        var bw = W * b.w;
        var bh = Math.min(maxH * b.h, H * 0.6);
        var bx = W * b.x;
        var by = groundY - bh;
        drawBuilding(g, bx, by, bw, bh, b, pal, night);
      }
    }

    // Деревья/растения на переднем плане (небольшие)
    if (!night && this.desc.cover < 0.8) {
      g.fillStyle = css([60, 110, 70], 0.6);
      for (var t = 0; t < 12; t++) {
        var tx = (t * 37 + this.t * 30) % (W + 100) - 50;
        var ty = groundY + 10 + (t * 13) % 40;
        g.beginPath();
        g.moveTo(tx, ty);
        g.lineTo(tx - 12, ty - 30);
        g.lineTo(tx + 12, ty - 30);
        g.fill();
      }
    }
  };

  CityPanorama.prototype.draw = function () {
    if (!this.W || !this.H) return;
    if (this.dirty) {
      this._paintSky(this.skyCache, this.W, this.H, this.pal);
      this._paintCity(this.cityCache, this.W, this.H, this.pal);
      this.dirty = false;
    }
    var g = this.ctx, W = this.W, H = this.H;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.drawImage(this.skyCache, 0, 0, W, H);
    g.drawImage(this.cityCache, 0, 0, W, H);

    // Погода поверх
    this.drawWeather(g, W, H, this.t);

    // Статичное затемнение при загрузке
    if (this.staticLevel > 0.03) {
      g.fillStyle = css(this.pal.bot, 0.08 * this.staticLevel);
      g.fillRect(0, 0, W, H);
    }
  };

  // Упрощённые погодные эффекты поверх панорамы
  CityPanorama.prototype.drawWeather = function (g, W, H, t) {
    var hz = H * 0.57;
    var precip = this.desc.precip;
    var isNight = this.desc.isNight || this.desc.sunElev < -6;

    if (precip && precip.rate > 0.05) {
      var kind = precip.kind || 'rain';
      var intensity = clamp(precip.rate / 3, 0.1, 1);
      var drops = Math.floor(200 * intensity * (this.mobile ? 0.6 : 1));
      if (kind === 'snow' || kind === 'sleet') {
        g.fillStyle = css([255, 255, 255], isNight ? 0.7 : 0.85);
        for (var i = 0; i < drops; i++) {
          var x = ((i * 149 + t * 40) % W);
          var y = ((i * 211 + t * 120) % H);
          var r = 1.2 + (i % 3) * 0.6;
          g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
        }
      } else {
        g.strokeStyle = css([180, 200, 220], isNight ? 0.4 : 0.55);
        g.lineWidth = 1;
        for (var i = 0; i < drops; i++) {
          var x = ((i * 163 + t * 180) % W);
          var y = ((i * 229 + t * 300) % H);
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x - 6, y + 18);
          g.stroke();
        }
      }
    }
    // Туман
    if (this.desc.fog && this.desc.cover > 0.5) {
      var fogA = clamp(this.desc.cover * 0.3, 0.05, 0.35);
      var fg = g.createLinearGradient(0, hz * 0.9, 0, H);
      fg.addColorStop(0, css(this.pal.bot, 0));
      fg.addColorStop(1, css(this.pal.bot, fogA));
      g.fillStyle = fg; g.fillRect(0, hz * 0.9, W, H - hz * 0.9);
    }
  };

  CityPanorama.prototype.frame = function (dt) {
    if (!(dt > 0)) dt = 0.016;
    this.t += Math.min(dt, 0.1);
    this.staticLevel += (this.staticTarget - this.staticLevel) * Math.min(1, dt * 6);
    this.draw();
  };

  CityPanorama.prototype._beginLoop = function () {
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
  CityPanorama.prototype._endLoop = function () { this._loopOn = false; this._gen = (this._gen || 0) + 1; };
  CityPanorama.prototype._setVisible = function (v) {
    v = !!v; if (this.visible === v) return; this.visible = v;
    if (v) { if (this.running) { if (this.W) this.draw(); if (!this._loopOn) this._beginLoop(); } }
    else if (this._loopOn) this._endLoop();
  };
  CityPanorama.prototype.start = function () {
    if (this.running) { if (this.visible && !this._loopOn) this._beginLoop(); return; }
    this.running = true; if (this.visible) this._beginLoop();
  };
  CityPanorama.prototype.stop = function () { this.running = false; if (this._loopOn) this._endLoop(); };
  CityPanorama.prototype.advance = function (t, step) { step = step || 1/30; for (var x=0; x<t; x+=step) this.frame(step); };
  CityPanorama.prototype.snapshot = function () { this.draw(); try { return this.canvas.toDataURL('image/png'); } catch(e){ return ''; } };

  w.__CityPanorama = CityPanorama;
})(window);