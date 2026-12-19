var c3 = Object.defineProperty, d3 = Object.defineProperties, p3 = Object.getOwnPropertyDescriptors;
var $h = Object.getOwnPropertySymbols, f3 = Object.prototype.hasOwnProperty, m3 = Object.prototype.propertyIsEnumerable;
var Kh=(ii,Nt,Kt)=>Nt in ii?c3(ii,Nt,{enumerable:!0,configurable:!0,writable:!0,value:Kt}):(ii[Nt]=Kt);
var At=(ii,Nt)=>{for(var Kt in Nt||(Nt={}))f3.call(Nt,Kt)&&Kh(ii,Kt,Nt[Kt]);if($h)for(var Kt of $h(Nt))m3.call(Nt,Kt)&&Kh(ii,Kt,Nt[Kt]);return ii;};
var er=(ii,Nt)=>d3(ii,p3(Nt));
var 
    hr = (e, t, i) => Math.min(i, Math.max(t, e)),
    oh = (e, t, i) => e + (t - e) * i,
    Ta = (e, t) => ((e % t) + t) % t,
    cr = Math.PI / 180;
  function uh(e, t) {
    if (t <= e[0][0]) return e[0][1];
    for (let i = 1; i < e.length; i++)
      if (t <= e[i][0]) {
        let [r, a] = e[i - 1],
          [n, s] = e[i];
        return a + ((s - a) * (t - r)) / (n - r);
      }
    return e[e.length - 1][1];
  }
  var Co = {
      stroll: {
        id: "stroll",
        label: "Неспешная прогулка",
        short: "ПРОГУЛКА",
        gain: -2,
        move: 0.8,
        speed: 0.9,
      },
      walk: {
        id: "walk",
        label: "Быстрая ходьба",
        short: "ХОДЬБА",
        gain: 0,
        move: 1.4,
        speed: 1.5,
      },
      run: {
        id: "run",
        label: "Бег",
        short: "БЕГ",
        gain: 10,
        move: 3,
        speed: 3.6,
      },
      bike: {
        id: "bike",
        label: "Велосипед",
        short: "ВЕЛИК",
        gain: 6,
        move: 5,
        speed: 5.2,
      },
      ski: {
        id: "ski",
        label: "Лыжи",
        short: "ЛЫЖИ",
        gain: 9,
        move: 4,
        speed: 3,
      },
      sit: {
        id: "sit",
        label: "Сижу на лавочке",
        short: "ЛАВОЧКА",
        gain: -5,
        move: 0,
        speed: 0,
        stationary: !0,
      },
      play: {
        id: "play",
        label: "Активные игры",
        short: "ИГРЫ",
        gain: 3,
        move: 1.5,
        speed: 1,
      },
    },
    Ro = [
      { min: 15, label: "До метро / остановки", short: "15 МИН" },
      { min: 30, label: "Полчаса", short: "30 МИН" },
      { min: 60, label: "Час", short: "1 ЧАС" },
      { min: 120, label: "Два часа", short: "2 ЧАСА" },
      { min: 180, label: "Три часа и больше", short: "3+ ЧАСА" },
    ],
    lh = (e) => (e <= 15 ? 4 : e <= 30 ? 2 : e <= 60 ? 0 : e <= 120 ? -2 : -4),
    cg = ["stroll", "walk", "run", "bike", "ski", "sit", "play"];
  function dg(e, t) {
    if (!Number.isFinite(t)) return 60;
    let i = 17.625,
      r = 243.04;
    return hr(100 * Math.exp((i * t) / (r + t) - (i * e) / (r + e)), 5, 100);
  }
  function pg(e, t) {
    if (t <= 4.8) return e;
    let i = Math.pow(t, 0.16);
    return 13.12 + 0.6215 * e - 11.37 * i + 0.3965 * e * i;
  }
  function fg(e, t) {
    let i = (e * 9) / 5 + 32;
    return (
      ((-42.379 +
        2.04901523 * i +
        10.14333127 * t -
        0.22475541 * i * t -
        0.00683783 * i * i -
        0.05481717 * t * t +
        0.00122874 * i * i * t +
        85282e-8 * i * t * t -
        199e-8 * i * i * t * t -
        32) *
        5) /
      9
    );
  }
  function mg(e, t, i) {
    let r = (t / 100) * 6.105 * Math.exp((17.27 * e) / (237.7 + e));
    return e + 0.33 * r - 0.7 * i - 4;
  }
  function Do(e, t, i) {
    let r = mg(e, t, i),
      a = pg(e, i * 3.6),
      n = Math.max(fg(e, t), e);
    return e <= 8
      ? a
      : e < 12
        ? oh(a, r, (e - 8) / 4)
        : e < 24
          ? r
          : e < 28
            ? oh(r, Math.max(n, r), (e - 24) / 4)
            : Math.max(n, r);
  }
  function gg(e, t, i) {
    let r = e.getTime() / 864e5 + 24405875e-1 - 2451545,
      a = Ta(280.46 + 0.9856474 * r, 360),
      n = Ta(357.528 + 0.9856003 * r, 360) * cr,
      s = (a + 1.915 * Math.sin(n) + 0.02 * Math.sin(2 * n)) * cr,
      o = (23.439 - 4e-7 * r) * cr,
      u = Math.asin(Math.sin(o) * Math.sin(s)),
      l = Math.atan2(Math.cos(o) * Math.sin(s), Math.cos(s)),
      h = Ta(280.46061837 + 360.98564736629 * r, 360),
      c = Ta(h + i, 360) * cr - l;
    return (
      Math.asin(
        Math.sin(t * cr) * Math.sin(u) +
          Math.cos(t * cr) * Math.cos(u) * Math.cos(c),
      ) / cr
    );
  }
  function vg(e) {
    let t = Date.UTC(e.getUTCFullYear(), 0, 0);
    return Math.floor((e.getTime() - t) / 864e5);
  }
  function _g(e, t) {
    if (Math.abs(e) < 15) return "summer";
    let i = t.getUTCMonth(),
      r =
        i === 11 || i <= 1
          ? "winter"
          : i <= 4
            ? "spring"
            : i <= 7
              ? "summer"
              : "autumn";
    return (
      e < 0 &&
        (r = {
          winter: "summer",
          summer: "winter",
          spring: "autumn",
          autumn: "spring",
        }[r]),
      r
    );
  }
  var hh = { winter: "зима", spring: "весна", summer: "лето", autumn: "осень" };
  function Mg(e, t) {
    let i = Math.abs(e),
      r = uh(
        [
          [0, 27],
          [20, 25],
          [30, 20],
          [40, 13],
          [50, 6],
          [60, 0],
          [70, -8],
          [90, -20],
        ],
        i,
      ),
      a = uh(
        [
          [0, 1.5],
          [20, 4],
          [30, 7],
          [40, 11],
          [50, 14],
          [60, 16],
          [70, 16],
          [90, 14],
        ],
        i,
      ),
      n = (2 * Math.PI * (vg(t) - 201)) / 365.25;
    return r + a * Math.cos(n) * (e >= 0 ? 1 : -1);
  }
  function xg(e) {
    let t = Math.abs(e.lat);
    return t >= 60
      ? { zone: "subarctic", label: "субарктический" }
      : t >= 45
        ? { zone: "temperate-cold", label: "умеренный, прохладный" }
        : t >= 30
          ? { zone: "temperate-warm", label: "умеренный, тёплый" }
          : t >= 15
            ? { zone: "subtropical", label: "субтропики" }
            : { zone: "tropical", label: "тропики" };
  }
  var Sg = {
      SKC: 0,
      CLR: 0,
      NSC: 0,
      NCD: 0,
      CAVOK: 0,
      FEW: 0.2,
      SCT: 0.45,
      BKN: 0.75,
      OVC: 1,
      VV: 1,
    },
    ch = (e) =>
      !Array.isArray(e) || !e.length
        ? 0
        : e.reduce((t, i) => {
            var r;
            return Math.max(
              t,
              (r = Sg[String(i.cover || "").toUpperCase()]) != null ? r : 0,
            );
          }, 0);
  function wn(e) {
    return e < 0.1
      ? "ясно"
      : e < 0.35
        ? "малооблачно"
        : e < 0.65
          ? "переменная облачность"
          : e < 0.9
            ? "облачно"
            : "пасмурно";
  }
  var Eg = {
      DZ: "морось",
      RA: "дождь",
      SN: "снег",
      SG: "снежные зёрна",
      IC: "ледяные кристаллы",
      PL: "ледяная крупа",
      GR: "град",
      GS: "мелкий град",
      UP: "осадки",
      BR: "дымка",
      FG: "туман",
      FU: "дым",
      VA: "вулканический пепел",
      DU: "пыль",
      SA: "песок",
      HZ: "мгла",
      PO: "пыльные вихри",
      SQ: "шквал",
      FC: "смерч",
      SS: "песчаная буря",
      DS: "пыльная буря",
    },
    yg = {
      MI: "неглубокий",
      BC: "клочьями",
      PR: "частичный",
      DR: "позёмок",
      BL: "метель",
      SH: "ливневый",
      TS: "гроза",
      FZ: "переохлаждённый",
    };
  function dh(e) {
    let t = {
      codes: [],
      text: [],
      precip: { kind: "none", rate: 0, freezing: !1 },
      thunder: !1,
      fog: !1,
      mist: !1,
      dust: !1,
    };
    if (!e) return t;
    let i = 0,
      r = 0,
      a = 0,
      n = 0,
      s = 0,
      o = !0;
    for (let u of String(e).trim().split(/\s+/)) {
      if (!u || u === "NSW") continue;
      let l =
        /^(\+|-|VC)?((?:MI|BC|PR|DR|BL|SH|TS|FZ)*)((?:DZ|RA|SN|SG|IC|PL|GR|GS|UP|BR|FG|FU|VA|DU|SA|HZ|PO|SQ|FC|SS|DS)+)?$/.exec(
          u,
        );
      if (!l) continue;
      let [, h, c, d] = l;
      t.codes.push(u);
      let p = [];
      (h === "-" && p.push("слабый"),
        h === "+" && p.push("сильный"),
        h === "VC" && p.push("вблизи"));
      let v = h === "-" ? 0.35 : h === "+" ? 1 : 0.65,
        _ = c ? c.match(/../g) : [];
      (_.includes("TS") && (t.thunder = !0),
        _.includes("SH") && (v = Math.min(1, v + 0.15)),
        _.includes("FZ") && (t.precip.freezing = !0));
      for (let f of _) (f !== "TS" || !d) && p.push(yg[f]);
      let m = d ? d.match(/../g) : [];
      for (let f of m)
        (p.push(Eg[f] || f),
          f === "RA" && (i++, (o = !1), (s = Math.max(s, v))),
          f === "DZ" && (i++, (s = Math.max(s, v * 0.5))),
          (f === "SN" || f === "SG") && (r++, (s = Math.max(s, v))),
          (f === "GR" || f === "GS") && (a++, (s = Math.max(s, v))),
          f === "PL" && (n++, (s = Math.max(s, v))),
          f === "UP" && (i++, (s = Math.max(s, v * 0.6))),
          f === "FG" && (t.fog = !0),
          (f === "BR" || f === "HZ" || f === "FU") && (t.mist = !0),
          ["DU", "SA", "DS", "SS", "PO"].includes(f) && (t.dust = !0));
      (_.includes("TS") && !d && p.push("гроза"),
        _.includes("TS") && d && p.unshift("гроза с"),
        t.text.push(p.filter(Boolean).join(" ")));
    }
    return (
      a
        ? (t.precip.kind = "hail")
        : n || (i && r)
          ? (t.precip.kind = "sleet")
          : r
            ? (t.precip.kind = "snow")
            : i && (t.precip.kind = "rain"),
      (t.precip.rate = t.precip.kind === "none" ? 0 : s || 0.5),
      t
    );
  }
  var bg = {
      tee: {
        slot: "torso",
        name: "футболка",
        icon: "tee",
        color: "#f4d35e",
        style: { sleeve: "short", len: 0, thick: 0.012 },
      },
      body: {
        slot: "torso",
        name: "хлопковое боди",
        icon: "tee",
        color: "#ffd6e0",
        style: { sleeve: "short", len: 0, thick: 0.008 },
      },
      longsleeve: {
        slot: "torso",
        name: "лонгслив",
        icon: "sleeve",
        color: "#5dade2",
        style: { sleeve: "long", len: 0, thick: 0.014 },
      },
      thermal: {
        slot: "torso",
        name: "термобельё (верх)",
        icon: "sleeve",
        color: "#8f96c0",
        style: { sleeve: "long", len: 0, thick: 0.01 },
      },
      sweater: {
        slot: "torso",
        name: "свитер / толстовка",
        icon: "sweater",
        color: "#e0654f",
        style: { sleeve: "long", len: 0.05, thick: 0.03 },
      },
      cardigan: {
        slot: "torso",
        name: "лёгкий кардиган / худи",
        icon: "sweater",
        color: "#b48ac4",
        style: { sleeve: "long", len: 0.05, thick: 0.022 },
      },
      fleece: {
        slot: "torso",
        name: "флисовая кофта",
        icon: "fleece",
        color: "#2bb5a0",
        style: { sleeve: "long", len: 0.06, thick: 0.034, zip: !0 },
      },
      windbreaker: {
        slot: "torso",
        name: "ветровка",
        icon: "jacket",
        color: "#3fa0e0",
        style: { sleeve: "long", len: 0.1, thick: 0.026, hood: !0, zip: !0 },
      },
      raincoat: {
        slot: "torso",
        name: "дождевик / мембранная куртка",
        icon: "rain",
        color: "#f5d020",
        style: { sleeve: "long", len: 0.2, thick: 0.03, hood: !0, zip: !0 },
      },
      jacket: {
        slot: "torso",
        name: "демисезонная куртка",
        icon: "jacket",
        color: "#4caf6a",
        style: { sleeve: "long", len: 0.12, thick: 0.045, hood: !0, zip: !0 },
      },
      parka: {
        slot: "torso",
        name: "зимняя куртка / пуховик",
        icon: "parka",
        color: "#e8742a",
        style: {
          sleeve: "long",
          len: 0.26,
          thick: 0.065,
          hood: !0,
          puffy: !0,
          zip: !0,
        },
      },
      shorts: {
        slot: "legs",
        name: "шорты",
        icon: "shorts",
        color: "#3d8fd1",
        style: { len: "short", thick: 0.012 },
      },
      trousers_light: {
        slot: "legs",
        name: "лёгкие брюки",
        icon: "pants",
        color: "#d2bd8a",
        style: { len: "full", thick: 0.01 },
      },
      jeans: {
        slot: "legs",
        name: "джинсы / брюки",
        icon: "pants",
        color: "#4d7cc2",
        style: { len: "full", thick: 0.014 },
      },
      trousers: {
        slot: "legs",
        name: "тёплые брюки",
        icon: "pants",
        color: "#7479a0",
        style: { len: "full", thick: 0.022 },
      },
      thermal_legs: {
        slot: "legs",
        name: "термобельё (низ)",
        icon: "pants",
        color: "#9aa0c8",
        style: { len: "full", thick: 0.008 },
      },
      insulated: {
        slot: "legs",
        name: "утеплённые штаны",
        icon: "pants2",
        color: "#5873b8",
        style: { len: "full", thick: 0.045, puffy: !0 },
      },
      overpants: {
        slot: "legs",
        name: "ветрозащитные штаны сверху",
        icon: "pants2",
        color: "#5f8aa8",
        style: { len: "full", thick: 0.055 },
      },
      sandals: {
        slot: "feet",
        name: "лёгкая открытая обувь",
        icon: "sandal",
        color: "#b08968",
        style: { shaft: 0 },
      },
      sneakers: {
        slot: "feet",
        name: "кроссовки",
        icon: "shoe",
        color: "#f0f3f5",
        style: { shaft: 0.02 },
      },
      boots: {
        slot: "feet",
        name: "демисезонные ботинки",
        icon: "boot",
        color: "#b07b55",
        style: { shaft: 0.14 },
      },
      rainboots: {
        slot: "feet",
        name: "резиновые сапоги",
        icon: "boot",
        color: "#f5a524",
        style: { shaft: 0.3 },
      },
      winterboots: {
        slot: "feet",
        name: "зимние ботинки",
        icon: "boot2",
        color: "#9a6a52",
        style: { shaft: 0.22, fur: !0 },
      },
      socks_wool: {
        slot: "socks",
        name: "шерстяные / термоноски",
        icon: "sock",
        color: "#ddd",
        noRender: !0,
      },
      panama: {
        slot: "head",
        name: "панама / шляпа от солнца",
        icon: "hat",
        color: "#f5deb3",
        style: { kind: "panama" },
      },
      cap: {
        slot: "head",
        name: "кепка",
        icon: "cap",
        color: "#e0584f",
        style: { kind: "cap" },
      },
      beanie: {
        slot: "head",
        name: "шапка",
        icon: "beanie",
        color: "#e85a5a",
        style: { kind: "beanie" },
      },
      earflap: {
        slot: "head",
        name: "тёплая шапка с ушами",
        icon: "earflap",
        color: "#b98560",
        style: { kind: "earflap" },
      },
      scarf: {
        slot: "neck",
        name: "шарф",
        icon: "scarf",
        color: "#f1c40f",
        style: { kind: "scarf" },
      },
      buff: {
        slot: "neck",
        name: "снуд / бафф (можно на лицо)",
        icon: "scarf",
        color: "#9fb0b8",
        style: { kind: "buff" },
      },
      gloves: {
        slot: "hands",
        name: "перчатки",
        icon: "glove",
        color: "#6f8fb8",
        style: { kind: "gloves" },
      },
      mittens: {
        slot: "hands",
        name: "тёплые варежки",
        icon: "mitten",
        color: "#e0584f",
        style: { kind: "mittens" },
      },
      umbrella: {
        slot: "acc",
        name: "зонт",
        icon: "umbrella",
        color: "#e84393",
        style: { kind: "umbrella" },
      },
      sunglasses: {
        slot: "acc",
        name: "солнцезащитные очки",
        icon: "glasses",
        color: "#222",
        style: { kind: "sunglasses" },
      },
      sunscreen: {
        slot: "acc",
        name: "солнцезащитный крем",
        icon: "sun",
        color: "#ffd24a",
        noRender: !0,
      },
      reflective: {
        slot: "acc",
        name: "светоотражатели / жилет",
        icon: "vestr",
        color: "#d4ff3a",
        style: { kind: "reflective" },
      },
      helmet: {
        slot: "acc",
        name: "шлем",
        icon: "helmet",
        color: "#ff5470",
        style: { kind: "helmet" },
      },
      hand_warmers: {
        slot: "acc",
        name: "химические грелки для рук",
        icon: "warm",
        color: "#ff9f43",
        noRender: !0,
      },
      thermos: {
        slot: "acc",
        name: "термос с горячим чаем",
        icon: "thermos",
        color: "#7fd1ae",
        noRender: !0,
      },
      face_cream: {
        slot: "acc",
        name: "защитный крем / гигиеничка",
        icon: "cream",
        color: "#ffe0f0",
        noRender: !0,
      },
      water: {
        slot: "acc",
        name: "вода (пить чаще)",
        icon: "bottle",
        color: "#6ec6ff",
        noRender: !0,
      },
      blanket: {
        slot: "acc",
        name: "плед / конверт в коляску",
        icon: "blanket",
        color: "#ffb7c5",
        noRender: !0,
      },
      rain_cover: {
        slot: "acc",
        name: "дождевик на коляску",
        icon: "umbrella",
        color: "#8ad0ff",
        noRender: !0,
      },
    },
    ph = {
      beanie: "шапочка",
      earflap: "шапка с завязками",
      gloves: "тонкие перчатки",
      mittens: "варежки",
      scarf: "шарфик",
      buff: "снуд (прикрыть шею и подбородок)",
      parka: "зимняя куртка / комбинезон",
      raincoat: "дождевик",
      rainboots: "резиновые сапожки",
      winterboots: "тёплые ботиночки",
      boots: "ботиночки",
      sneakers: "кроссовки",
      sweater: "тёплая кофта",
      thermal: "термокофта",
      thermal_legs: "термоколготки / лосины",
      insulated: "утеплённые штанишки",
      overpants: "зимние штаны-комбинезон",
      cardigan: "кофточка",
      jacket: "куртка",
      windbreaker: "ветровка",
      tee: "футболка",
      longsleeve: "кофточка с длинным рукавом",
      fleece: "флисовая кофта",
      jeans: "штанишки",
      trousers: "тёплые штанишки",
      panama: "панамка",
    },
    Tg = [{min:30,list:["tee"]},{min:22,list:["tee"]},{min:16,list:["longsleeve"]},{min:10,list:["longsleeve","cardigan"]},{min:2,list:["tee","sweater","jacket"]},{min:-6,list:["tee","sweater","parka"]},{min:-13,list:["longsleeve","sweater","parka"]},{min:-20,list:["thermal","sweater","parka"]},{min:-28,list:["thermal","fleece","parka"]},{min:-999,list:["thermal","fleece","parka"]}],
    Ag = [{min:30,list:["shorts"]},{min:24,list:["trousers_light"]},{min:-6,list:["jeans"]},{min:-14,list:["trousers"]},{min:-20,list:["thermal_legs","trousers"]},{min:-999,list:["thermal_legs","insulated"]}],
    fh = (e, t, i) => {
      let r = e.findIndex((a) => t >= a.min);
      return (r < 0 && (r = e.length - 1), e[hr(r + i, 0, e.length - 1)]);
    },
    wg = ["windbreaker", "raincoat", "jacket", "parka"];
  function Cg(e, t) {
    let i = [...e];
    return t
      ? (i.unshift("body"), i)
      : !i.includes("thermal") && !i.includes("tee")
        ? (i.unshift("thermal"), i)
        : i.includes("tee")
          ? (i.splice(i.indexOf("tee") + 1, 0, "longsleeve"), i)
          : (i.splice(
              Math.max(1, i.length - 1),
              0,
              i.includes("sweater") ? "fleece" : "sweater",
            ),
            i);
  }
  function Rg(e) {
    let t = [...e];
    return t.includes("thermal_legs")
      ? t.includes("insulated")
        ? (t.push("overpants"), t)
        : (t.splice(t.length - 1, 0, "insulated"), t)
      : (t.unshift("thermal_legs"), t);
  }
  function Dg(e, t = {}) {
    let i = bg[e];
    if (!i) throw new Error("unknown item " + e);
    return At(At({ id: e }, i), t);
  }
  function Lo(e, t, i = {}) {
    let {
        delta: r = 0,
        isChild: a = !1,
        ageY: n = 30,
        extraLayer: s = !1,
        stroller: o = !1,
        base: u = null,
      } = i,
      l = e - 3 * r,
      h,
      c;
    if (u) ((h = [...u.torso]), (c = [...u.legs]));
    else {
      ((h = [...fh(Tg, e, r).list]), (c = [...fh(Ag, e, r).list]));
      let S = h.some((w) => wg.includes(w));
      if (t.rain && l > 0) {
        let w = h.findIndex((z) => z === "jacket" || z === "windbreaker");
        w >= 0 ? (h[w] = "raincoat") : S || h.push("raincoat");
      } else t.windy && l >= 12 && !S && h.push("windbreaker");
      h.length > 3 && (h = [h[0], ...h.slice(-2)]);
    }
    s && ((h = Cg(h, e >= 20)), l < 8 && (c = Rg(c)));
    let d = [],
      p = [],
      v = (S) => {
        let w = Dg(S);
        return (a && ph[S] && (w.name = ph[S]), w);
      };
    (h.forEach((S, w) =>
      d.push(er(At({}, v(S)), { layerIndex: w, layerGroup: "torso" })),
    ),
      c.forEach((S, w) =>
        d.push(er(At({}, v(S)), { layerIndex: w, layerGroup: "legs" })),
      ));
    let _;
    (l >= 29
      ? (_ = "sandals")
      : l >= 16
        ? (_ = t.rain && l < 27 ? "rainboots" : "sneakers")
        : l >= -6
          ? (_ = t.rain ? "rainboots" : "boots")
          : (_ = "winterboots"),
      d.push(v(_)),
      (l < -12 || (l < -8 && t.dur >= 120)) && d.push(v("socks_wool")));
    let m = null;
    (l >= 24
      ? (m = t.day ? "panama" : "cap")
      : l >= 18 && t.sunny && t.day
        ? (m = "cap")
        : l < -14
          ? (m = "earflap")
          : l < -6 && (m = "beanie"),
      m && d.push(v(m)));
    let f = null;
    (l < -18 ? (f = "buff") : l < -10 && (f = "scarf"), f && d.push(v(f)));
    let y = a && n < 6,
      A = null;
    (l < -12 || (y && l < -6) ? (A = "mittens") : l < -4 && (A = "gloves"),
      A && d.push(v(A)),
      t.rain && !t.strongWind && p.push(v("umbrella")),
      t.sunny &&
        t.day &&
        t.sunHigh &&
        l > 10 &&
        (p.push(v("sunglasses")), p.push(v("sunscreen"))),
      t.activity === "bike" && p.push(v("helmet")),
      (t.night || t.lowVis) && p.push(v("reflective")),
      l < -9 && (t.activity === "sit" || t.dur >= 120) && p.push(v("thermos")),
      l < -14 && p.push(v("hand_warmers")),
      l < -14 && p.push(v("face_cream")),
      l >= 27 && p.push(v("water")),
      o && (l < 8 && p.push(v("blanket")), t.rain && p.push(v("rain_cover"))));
    let E = [],
      T = [];
    (m && l < 8 && T.push(m === "earflap" ? "тёплую шапку с ушами" : "шапку"),
      f && T.push(f === "buff" ? "бафф на шею и подбородок" : "шарф"));
    let C = T.length ? "надеть " + T.join(" и ") : "",
      g = A
        ? "взять " +
          (A === "mittens" ? "варежки (они теплее перчаток)" : "перчатки")
        : "";
    return (
      (C || g) &&
        E.push("Не забудьте ".concat([C, g].filter(Boolean).join(" и "), ".")),
      r > 0 &&
        l < 0 &&
        !a &&
        E.push(
          "Всё равно мёрзнете? Четвёртую кофту не надевайте — она сковывает и даёт перегрев. Лучше подденьте тонкую футболку или майку и застегните куртку под горло.",
        ),
      t.activity === "sit" &&
        l < 10 &&
        E.push(
          "Лавка холодная: подстелите сидушку, сложенный плед или шарф, иначе замёрзнете снизу.",
        ),
      l < -12 &&
        E.push(
          "Носки — шерстяные или термо, а обувь не тесная: в тесной ноги мёрзнут быстрее.",
        ),
      l < -16 &&
        E.push(
          "Прикройте лицо, смажьте щёки защитным кремом и делайте паузы в тепле.",
        ),
      t.dur >= 120 &&
        l < -4 &&
        E.push(
          "Дольше двух часов: возьмите термос и запасные сухие перчатки или носки.",
        ),
      t.dur <= 15 &&
        l < 0 &&
        !a &&
        E.push(
          "Недолго — но куртку застёгивайте полностью: мороз и ветер чувствуются сразу.",
        ),
      {
        torsoLayers: h.length,
        legLayers: c.length,
        items: d,
        accessories: p,
        tips: E,
        P: l,
        torsoIds: h,
        legIds: c,
      }
    );
  }
  function mh(e) {
    let t = Number.isFinite(e.windMs) ? e.windMs : 0;
    return Number.isFinite(e.gustMs) && e.gustMs > t
      ? t + 0.3 * (e.gustMs - t)
      : t;
  }
  var gh = (e) => 3.5 * Math.sin(((e - 9) * Math.PI * 2) / 24),
    vh = (e, t) =>
      Ta(
        new Date(e).getUTCHours() + new Date(e).getUTCMinutes() / 60 + t / 15,
        24,
      );
  function Lg(e, t, i, r = 6) {
    var c, d, p, v;
    let a = r * 36e5,
      n = (t || []).filter((_) => _.fromTs < e.ts + a && _.toTs > e.ts),
      s = {
        tempNow: e.tempC,
        tempNext: e.tempC,
        tempEstimated: !0,
        wind: mh(e),
        precip: At({}, e.wx.precip),
        thunder: e.wx.thunder,
        thunderPossible: !1,
        visM: e.visM,
        rainSoon: !1,
        rainSoonAt: null,
        cover: e.cover,
        fc: n,
      },
      o = e.ts + r * 0.5 * 36e5,
      u = e.tempC + gh(vh(o, i.lon)) - gh(vh(e.ts, i.lon)),
      l = n.find((_) => Number.isFinite(_.tempC));
    l ? ((s.tempNext = l.tempC), (s.tempEstimated = !1)) : (s.tempNext = u);
    let h = s.wind;
    for (let _ of n) {
      ((h = Math.max(h, mh(_))),
        Number.isFinite(_.visM) &&
          (s.visM = Math.min((c = s.visM) != null ? c : 1 / 0, _.visM)));
      let m = (d = _.wx) == null ? void 0 : d.precip;
      (m &&
        m.kind !== "none" &&
        (_.prob == null || _.prob >= 30) &&
        (s.precip.kind === "none" || m.rate > s.precip.rate) &&
        (s.precip.kind === "none" &&
          ((s.rainSoon = !0), (s.rainSoonAt = _.fromTs)),
        (s.precip = At({}, m))),
        (p = _.wx) != null && p.thunder && (s.thunderPossible = !0),
        (s.cover = Math.max(s.cover, (v = _.cover) != null ? v : 0)));
    }
    return (
      (s.wind = 0.6 * s.wind + 0.4 * h),
      (s.temp = 0.6 * s.tempNow + 0.4 * s.tempNext),
      s
    );
  }
  var _h = (e) =>
      e < 3 ? -1 : e < 13 ? 1.5 : e < 18 ? 1 : e < 65 ? 0 : e < 80 ? -2 : -3,
    Ng = { f: -1, m: 0, x: 0 },
    kt = (e) => (Math.round(e * 10) / 10).toString().replace("-", "−"),
    dr = (e) =>
      (e > 0 ? "+" : e < 0 ? "−" : "±") + kt(Math.abs(e)).replace("−", "");
  function Pg(e) {
    var re, Ce, Y, ie;
    let { weather: t, forecast: i = [], place: r, person: a } = e,
      n = e.date || new Date(t.ts),
      s = Co[a.activity] || Co.walk,
      o = hr(Number(a.duration) || 60, 5, 600),
      u = Lg(t, i, r, hr(o / 60 + 1, 1.5, 6)),
      l = gg(n, r.lat, r.lon),
      h = l > 0,
      c = _g(r.lat, n),
      d = xg(r),
      p = Mg(r.lat, n),
      v = dg(t.tempC, t.dewC),
      _ = Math.hypot(u.wind, s.move),
      m = Do(u.temp, v, _),
      f = Do(u.temp, v, u.wind),
      y = Math.max(t.cover, u.cover * 0.5),
      A = h ? hr(l / 35, 0, 1) * (1 - y) * 3.2 : 0,
      E = u.precip,
      T =
        E.kind === "none"
          ? 0
          : E.kind === "snow"
            ? -0.5
            : -(0.8 + 1.2 * E.rate),
      C = -hr(0.15 * (p - 10), -3, 3),
      g = _h(a.age),
      S = (re = Ng[a.gender]) != null ? re : 0,
      w = lh(o) * (s.stationary ? 1.5 : 1),
      z = m + A + T + C + s.gain + g + S + w,
      N = {
        rain: E.kind === "rain" || E.kind === "sleet" || E.kind === "hail",
        snow: E.kind === "snow",
        windy: u.wind >= 7,
        strongWind: u.wind >= 10,
        day: h,
        night: l < -3,
        sunny: y < 0.6,
        sunHigh: l > 22,
        lowVis: ((Ce = u.visM) != null ? Ce : 1e4) < 1500,
        activity: s.id,
        dur: o,
      },
      U = [
        {
          id: "light",
          title: "ЛЁГКИЙ",
          hint: "если вы редко мёрзнете",
          delta: -1,
        },
        { id: "optimal", title: "ОПТИМАЛЬНЫЙ", hint: "рекомендуем", delta: 0 },
        { id: "warm", title: "ТЁПЛЫЙ", hint: "если вы мёрзнете", delta: 1 },
      ],
      j = e.child && e.child.enabled ? e.child : null,
      D = null,
      k = j ? hr(Number(j.age) || 0, 0, 17) : 0,
      K = !!j && (j.mode === "stroller" || (j.mode == null && k < 1.5));
    if (j) {
      let pe = K ? -4 : 3,
        be = Math.hypot(u.wind, K ? 0 : 1.2);
      D = Do(u.temp, v, be) + A + T + C + pe + _h(k) + lh(o);
    }
    let H = U.map((pe) => {
        let be = Lo(z, N, {
            delta: pe.delta,
            ageY: a.age,
            isChild: a.age < 14,
          }),
          Te = null;
        return (
          j &&
            (k < 3
              ? ((Te = Lo(z, N, {
                  delta: pe.delta,
                  isChild: !0,
                  ageY: k,
                  extraLayer: !0,
                  stroller: K,
                  base: { torso: be.torsoIds, legs: be.legIds },
                })),
                (Te.rule = "до 3 лет: на 1 слой больше, чем взрослому ("
                  .concat(be.torsoLayers, " → ")
                  .concat(Te.torsoLayers, ")")))
              : ((Te = Lo(D, N, {
                  delta: pe.delta,
                  isChild: !0,
                  ageY: k,
                  stroller: !1,
                })),
                (Te.rule =
                  "ребёнок 3+: считается по своему возрасту и активности"))),
          er(At({}, pe), { adult: be, child: Te })
        );
      }),
      se = [],
      V = (pe, be) => se.push({ level: pe, text: be });
    if (
      (t.wx.thunder
        ? V(
            "danger",
            "Гроза: от прогулки на открытом месте лучше отказаться, особенно в парках, у воды и под деревьями.",
          )
        : u.thunderPossible &&
          V(
            "warn",
            "В ближайшие часы возможна гроза — держитесь ближе к укрытию.",
          ),
      f <= -28
        ? V(
            "danger",
            "Очень сильный мороз с ветром (ощущается ".concat(
              kt(f),
              "°): риск обморожения кожи за 10–30 минут. Закройте лицо и сократите время на улице.",
            ),
          )
        : f <= -15 &&
          V(
            "warn",
            "Сильный мороз: следите за носом, щеками и пальцами, делайте паузы в тепле.",
          ),
      f >= 38
        ? V(
            "danger",
            "Опасная жара (ощущается ".concat(
              kt(f),
              "°): риск теплового удара. Лучше гулять утром/вечером, в тени, с водой.",
            ),
          )
        : f >= 31 &&
          V(
            "warn",
            "Жарко: пейте воду, избегайте полуденного солнца, выбирайте светлую и дышащую одежду.",
          ),
      u.wind >= 15
        ? V(
            "danger",
            "Очень сильный ветер/порывы: держитесь подальше от деревьев и рекламных конструкций.",
          )
        : u.wind >= 10 &&
          V(
            "warn",
            "Сильный ветер: зонт сломает, берите капюшон или дождевик.",
          ),
      N.lowVis &&
        V(
          "warn",
          "Видимость снижена (".concat(
            Math.round((Y = u.visM) != null ? Y : 0),
            " м): будьте заметнее — светоотражатели, яркая одежда.",
          ),
        ),
      ((t.tempC <= 1 && t.tempC >= -4 && (E.kind !== "none" || E.freezing)) ||
        E.freezing) &&
        V(
          "warn",
          "Возможна наледь/гололёд: нужна обувь с нескользящей подошвой.",
        ),
      u.rainSoon && u.rainSoonAt)
    ) {
      let pe = new Date(u.rainSoonAt).toISOString().slice(11, 16);
      V(
        "info",
        "По прогнозу осадки начнутся примерно к "
          .concat(pe, " UTC (")
          .concat(Ig(E.kind), ")."),
      );
    }
    (N.night && V("info", "Сейчас темно: добавьте светоотражающие элементы."),
      j &&
        k < 3 &&
        z < -10 &&
        V(
          "warn",
          "Малышу до 3 лет при таком морозе прогулку лучше сократить или перенести (общий ориентир, не медицинская рекомендация).",
        ),
      j &&
        k < 1 &&
        V(
          "info",
          "Для малыша: проверяйте шею/спинку — должна быть тёплой и сухой, холодные ручки и носик — не показатель.",
        ),
      j &&
        k < 3 &&
        z > 24 &&
        V(
          "info",
          "Малышу жарко быстрее, чем кажется: избегайте перегрева, дайте воды/грудь, держите в тени.",
        ));
    let q = [
      {
        label: "Воздух (план на ближайшие часы)",
        value: "".concat(kt(u.temp), "°"),
      },
      {
        label: "Ветер "
          .concat(kt(u.wind), " м/с и влажность ")
          .concat(Math.round(v), "% → ощущается"),
        value: "".concat(kt(f), "°"),
      },
      {
        label: "Активность: ".concat(s.label.toLowerCase()),
        value: dr(s.gain) + "°",
      },
      {
        label: "Время на улице: ".concat(
          ((ie = Ro.find((pe) => pe.min === o)) == null
            ? void 0
            : ie.label.toLowerCase()) || o + " мин",
        ),
        value: w ? dr(w) + "°" : "—",
      },
      {
        label: "Ветер от собственного движения",
        value: s.move ? "".concat(kt(s.move), " м/с") : "—",
      },
      { label: "Солнце", value: A ? dr(A) + "°" : "—" },
      { label: "Осадки", value: T ? dr(T) + "°" : "—" },
      {
        label: "Регион ("
          .concat(d.label, ") и сезон (")
          .concat(hh[c], "), норма ")
          .concat(kt(p), "°"),
        value: dr(C) + "°",
      },
      { label: "Возраст ".concat(a.age), value: dr(g) + "°" },
      { label: "Пол", value: S ? dr(S) + "°" : "—" },
    ];
    return {
      perceived: z,
      feels: f,
      plan: u,
      elev: l,
      isDay: h,
      season: c,
      region: d,
      norm: p,
      adjustments: q,
      variants: H,
      selected: "optimal",
      warnings: se,
      kid: j ? { age: k, stroller: K, perceived: D } : null,
      activity: s,
      ctx: N,
      scene: Ug(t, {
        place: r,
        date: n,
        plan: u,
        elev: l,
        season: c,
        region: d,
      }),
    };
  }
  function Ig(e) {
    return (
      {
        rain: "дождь",
        snow: "снег",
        sleet: "мокрый снег",
        hail: "град",
        none: "без осадков",
      }[e] || e
    );
  }
  function Ug(
    e,
    { place: t, date: i, plan: r, elev: a, season: n, region: s },
  ) {
    var c, d, p, v;
    let o =
        (r != null && r.precip && r.precip.kind !== "none" && e.wx.precip.kind,
        e.wx.precip),
      u = Math.abs(t.lat),
      l = u < 23.5 ? "tropical" : u >= 50 ? "conifer" : "deciduous",
      h =
        (n === "winter" &&
          e.tempC <= 2 &&
          s.zone !== "tropical" &&
          s.zone !== "subtropical") ||
        (o.kind === "snow" && e.tempC <= 1);
    return {
      cover: e.cover,
      precip: At({}, o),
      thunder: e.wx.thunder,
      fog: e.wx.fog || ((c = e.visM) != null ? c : 1e4) < 1e3,
      visM: (d = e.visM) != null ? d : 1e4,
      windMs: (p = e.windMs) != null ? p : 0,
      gustMs: (v = e.gustMs) != null ? v : 0,
      tempC: e.tempC,
      season: n,
      biome: l,
      snowCover: h,
      sunElev: a,
      isNight: a < -3,
      zone: s.zone,
      hot: e.tempC >= 29,
      lat: t.lat,
      lon: t.lon,
    };
  }
  function Fg(e) {
    var i, r, a;
    let t = [];
    return (
      (r = (i = e.wx) == null ? void 0 : i.text) != null &&
        r.length &&
        t.push(...e.wx.text),
      t.push(wn((a = e.cover) != null ? a : 0)),
      t.join(", ")
    );
  }
module.exports={Pg,Lo,Tg,Ag,Do,Lg,Co,dg,mh,kt,dr};
