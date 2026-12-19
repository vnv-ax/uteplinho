const s = require('fs').readFileSync('app.js', 'utf8');
function show(tok, before = 100, after = 2200, max = 1) {
  let idx = 0, c = 0;
  console.log('\n######## ' + tok + ' ########');
  while ((idx = s.indexOf(tok, idx)) >= 0 && c < max) {
    console.log('@' + idx + ': ' + s.slice(Math.max(0, idx - before), idx + after));
    idx += tok.length; c++;
  }
}
show('function Lg', 100, 3000, 1);
show('function Ug', 100, 1800, 1);
show('function gg', 100, 1800, 1);
