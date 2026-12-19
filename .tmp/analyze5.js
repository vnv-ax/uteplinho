const s = require('fs').readFileSync('app.js', 'utf8');
function show(tok, before = 300, after = 900, max = 3) {
  let idx = 0, c = 0;
  console.log('\n######## ' + tok + ' ########');
  while ((idx = s.indexOf(tok, idx)) >= 0 && c < max) {
    console.log('@' + idx + ': ' + s.slice(Math.max(0, idx - before), idx + after));
    idx += tok.length; c++;
  }
}
show('async function pr', 100, 3000, 1);
show('function Zg', 100, 2000, 1);
show('function Qg', 100, 2400, 1);
show('function Wo', 100, 1800, 1);
show('function i3', 100, 1800, 1);
show('function qo', 100, 600, 1);
show('Rh=', 100, 300, 2);
show('setInterval(()=>{var e;(e=Me.data', 200, 1200, 1);
