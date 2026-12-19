const s = require('fs').readFileSync('app.js', 'utf8');
function show(tok, before = 300, after = 900, max = 1) {
  let idx = 0, c = 0;
  console.log('\n######## ' + tok + ' ########');
  while ((idx = s.indexOf(tok, idx)) >= 0 && c < max) {
    console.log('@' + idx + ': ' + s.slice(Math.max(0, idx - before), idx + after));
    idx += tok.length; c++;
  }
}
show('function gh', 600, 900, 1);
show('function Zi', 500, 400, 1);
show('Zi=', 100, 400, 2);
show('function mh', 100, 400, 1);
show('function Ch', 100, 400, 1);
show('function Aa', 100, 400, 1);
show('const Co', 100, 600, 1);
show('Co=', 100, 800, 1);
show('function Ih', 100, 600, 1);
show('function At', 100, 600, 1);
show('function er', 100, 600, 1);
show('er=', 100, 600, 1);
