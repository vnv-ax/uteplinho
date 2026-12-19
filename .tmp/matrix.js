const m = require('./harness.js');
const place = {name:'Москва', lat:55.75, lon:37.62, display:'Москва'};
function metar(tempC, windMs, opts={}){
  const kind = opts.kind || 'none';
  return {ts:Date.UTC(2025,11,19,opts.hour==null?9:opts.hour,0,0), tempC, dewC: tempC-4, windMs, gustMs:NaN,
    visM:10000, cover: opts.cover==null?0.5:opts.cover,
    wx:{precip:{kind, rate: kind==='none'?0:0.5}, thunder:false, fog:false, mist:false, text:[]},
    pressureHpa:1013, raw:'', clouds:[]};
}
function run(opt){
  const o = Object.assign({tempC:0, windMs:3.1, activity:'walk', duration:60, age:30, gender:'m', cover:0.5, hour:9, kind:'none'}, opt);
  const rec = m.Pg({weather:metar(o.tempC,o.windMs,o), forecast:[], place, person:{age:o.age,gender:o.gender,activity:o.activity,duration:o.duration}, date:new Date(Date.UTC(2025,11,19,o.hour))});
  const item = (v, grp) => v.adult.items.filter(i=>i.layerGroup===grp).sort((a,b)=>a.layerIndex-b.layerIndex).map(i=>i.name.split(' /')[0].split(' (')[0]);
  const v = rec.variants.find(v=>v.id==='optimal');
  return {z:rec.perceived, feels:rec.feels, torso:item(v,'torso').join('+'), legs:item(v,'legs').join('+'),
    feet:v.adult.items.filter(i=>i.slot==='feet').map(i=>i.name).join('+'),
    head:v.adult.items.filter(i=>i.slot==='head'||i.slot==='neck'||i.slot==='hands').map(i=>i.name).join('+')};
}
function line(tag, r){ console.log(tag.padEnd(34), 'z='+r.z.toFixed(1).padStart(6), '|', r.torso.padEnd(42), '|', r.legs.padEnd(26), '|', r.feet.padEnd(24), '|', r.head); }

for (const act of ['stroll','walk','run','bike','ski','sit','play']) {
  console.log('\n===== ' + act);
  for (const t of [30,25,20,15,10,5,2,0,-3,-6,-10,-15,-20,-25]) line('t='+t, run({activity:act, tempC:t}));
}
