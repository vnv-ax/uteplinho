const s = require('fs').readFileSync('app.js', 'utf8');
for (const t of ['snap', 'hidden']) {
  let i = 0, c = 0;
  console.log('--- ' + t);
  while ((i = s.indexOf(t, i)) >= 0 && c < 10) { console.log(i, s.slice(Math.max(0, i - 150), i + 250)); i += t.length; c++; }
}
