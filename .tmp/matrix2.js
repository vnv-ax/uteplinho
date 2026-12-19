const m = require('./harness.js');
const place = {name:'Москва', lat:55.75, lon:37.62, display:'Москва'};
function metar(tempC, windMs, opts={}){
  const kind = opts.kind || 'none';
  return {ts:Date.UTC(2025,11,19,opts.hour==null?9:opts.hour,0,0), tempC, dewC: tempC-4, windMs, gustMs:NaN,
    visM:10000, cover: opts.cover==null?0.5:opts.cover,
    wx:{precip:{kind, rate: kind==='none'?0:opts.rate==null?0.5:opts.rate}, thunder:false, fog:false, mist:false, text:[]},
    pressureHpa:1013, raw:'', clouds:[]};
}
function run(opt){
  const o = Object.assign({tempC:0, windMs:3.1, activity:'walk', duration:60, age:30, gender:'m', cover:0.5, hour:9, kind:'none', place}, opt);
  const rec = m.Pg({weather:metar(o.tempC,o.windMs,o), forecast:[], place:o.place, person:{age:o.age,gender:o.gender,activity:o.activity,duration:o.duration}, date:new Date(Date.UTC(2025,11,19,o.hour))});
  const item = (v, grp) => v.adult.items.filter(i=>i.layerGroup===grp).sort((a,b)=>a.layerIndex-b.layerIndex).map(i=>i.name.split(' /')[0].split(' (')[0]);
  const vs = {};
  for (const id of ['light','optimal','warm']) { const v=rec.variants.find(v=>v.id===id); vs[id]=item(v,'torso').join('+'); }
  const v = rec.variants.find(v=>v.id==='optimal');
  return {z:rec.perceived, L:vs.light, O:vs.optimal, W:vs.warm, legs:item(v,'legs').join('+'), feet:v.adult.items.filter(i=>i.slot==='feet').map(i=>i.name).join('+'),
    warn:rec.warnings.map(w=>w.level+':'+w.text.slice(0,30)).join(' | ')};
}
function line(tag, r){ console.log(tag.padEnd(30), 'z='+r.z.toFixed(1).padStart(6), '| L:', r.L.padEnd(34), '| O:', r.O.padEnd(36), '| W:', r.W.padEnd(42), '|', r.legs, '|', r.feet); }

console.log('--- Moscow Dec 19 09:00 UTC (day) vs 18:00 UTC (night)');
for (const t of [10,5,2,0,-3,-6,-10,-15]) {
  line('day t='+t, run({tempC:t}));
  line('night t='+t, run({tempC:t, hour:18, cover:0.9}));
}
console.log('--- wind variations walk t=0 day');
for (const w of [0,1,3.1,5,7,10,15]) line('wind='+w, run({tempC:0, windMs:w}));
console.log('--- wind variations walk t=5');
for (const w of [0,1,3.1,5,7,10,15]) line('wind='+w, run({tempC:5, windMs:w}));
console.log('--- precip t=2..10');
for (const k of ['none','rain','snow','sleet']) for (const t of [10,5,2,0]) line(k+' t='+t, run({tempC:t, kind:k, cover:0.9}));
console.log('--- duration walk t=0,5,10 (day)');
for (const t of [10,5,0]) for (const d of [15,30,60,120,180]) line('t='+t+' dur='+d, run({tempC:t, duration:d}));
console.log('--- age/gender walk t=0');
for (const age of [2,5,12,17,30,70,85]) for (const g of ['m','f']) line('age='+age+' '+g, run({tempC:0, age, gender:g}));
console.log('--- locations t=0 walk');
for (const p of [{name:'Мурманск',lat:68.97,lon:33.08},{name:'Сочи',lat:43.6,lon:39.73},{name:'Якутск',lat:62.03,lon:129.73},{name:'Дубай',lat:25.2,lon:55.27}]) line(p.name, run({tempC:0, place:p}));
console.log('--- Moscow summer vs winter at same temp 15, 0');
for (const mo of [6,11]) { /* not used */ }
