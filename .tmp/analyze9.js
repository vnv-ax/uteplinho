const s = require('fs').readFileSync('app.js', 'utf8');
const i = s.indexOf('function jo');
console.log(s.slice(i, i + 2600));
console.log('\n---- Dg / ph / names ----');
for (const t of ['ph=', 'function Dg', 'rainboots', 'sneakers', 'winterboots']) {
  const k = s.indexOf(t);
  console.log(t, k, k >= 0 ? s.slice(Math.max(0, k - 300), k + 500) : '');
}
