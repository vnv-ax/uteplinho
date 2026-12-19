const m = require('./harness.js');
const place = {name:'Москва', lat:55.75, lon:37.62, display:'Москва'};
function metar(tempC, windMs, opts={}){
  const kind = opts.kind || 'none';
  return {ts:Date.UTC(2025,11,19,9,0,0), tempC, dewC: tempC-4, windMs, gustMs:NaN,
    visM:10000, cover: opts.cover==null?0.5:opts.cover,
    wx:{precip:{kind, rate: kind==='none'?0:0.5}, thunder:false, fog:false, mist:false, text:[]},
    pressureHpa:1013, raw:'', clouds:[]};
}
function run(tempC, windMs, activity, duration, extra={}){
  const rec = m.Pg({weather:metar(tempC,windMs,extra), forecast:[], place, person:{age:30,gender:'m',activity,duration}, date:new Date(Date.UTC(2025,11,19,9))});
  const fmt = v => v.adult.items.filter(i=>i.layerGroup==='torso').sort((a,b)=>a.layerIndex-b.layerIndex).map(i=>i.name.split(' /')[0]);
  return {z:+rec.perceived.toFixed(1), feels:+rec.feels.toFixed(1), l:rec.variants.map(v=>v.id+':'+fmt(v).join('+')), legs:rec.variants[1].adult.items.filter(i=>i.layerGroup==='legs').map(i=>i.name.split(' /')[0]), boots:rec.variants[1].adult.items.filter(i=>i.slot==='feet').map(i=>i.name)};
}
const temps=[30,25,20,15,10,5,2,0,-3,-6,-10,-15,-20,-25];
for(const act of ['walk','stroll','run','sit']){
  console.log('=== '+act);
  for(const t of temps){
    const r = run(t, 3.1, act, 60);
    console.log(String(t).padStart(4), 'z='+String(r.z).padStart(6), '|', r.l.join('  |  '), '|', r.boots.join(','));
  }
}
