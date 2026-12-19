const fs = require('fs');
const j = JSON.parse(fs.readFileSync('.tmp/state.json', 'utf8'));
const p = j.tafPeriods || [];
console.log(p.map(x => ({ from: new Date(x.fromTs).toISOString(), to: new Date(x.toTs).toISOString(), change: x.change, prob: x.prob, tempC: x.tempC, windMs: x.windMs, gust: x.gustMs, precip: x.wx && x.wx.precip, text: x.wx && x.wx.text })));
