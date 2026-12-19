const s = require('fs').readFileSync('app.js', 'utf8');
function show(tok, before = 100, after = 1800, max = 1) {
  let idx = 0, c = 0;
  console.log('\n######## ' + tok + ' ########');
  while ((idx = s.indexOf(tok, idx)) >= 0 && c < max) {
    console.log('@' + idx + ': ' + s.slice(Math.max(0, idx - before), idx + after));
    idx += tok.length; c++;
  }
}
show('function ko', 100, 1600, 1);
show('function r3', 100, 2400, 1);
show('function er', 100, 900, 1);
show('function Un', 100, 500, 1);
show('function Zi', 100, 500, 1);
show('function kt', 100, 400, 1);
show('function Do', 100, 1200, 1);
