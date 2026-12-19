const fs = require('fs');
const s = fs.readFileSync('app.js', 'utf8');
function show(tok, before = 500, after = 1200, max = 6) {
  let idx = 0, c = 0;
  console.log('\n######## ' + tok + ' ########');
  while ((idx = s.indexOf(tok, idx)) >= 0 && c < max) {
    console.log('@' + idx + ': ' + s.slice(Math.max(0, idx - before), idx + after));
    idx += tok.length; c++;
  }
}
show('function Pg', 200, 3600, 1);
show('function Lg', 200, 2000, 1);
show('function gg', 100, 1200, 1);
show('function Xo', 100, 1500, 1);
show('function li', 100, 1600, 1);
show('function pr', 200, 2400, 1);
show('Rh', 200, 900, 3);
