const s = require('fs').readFileSync('app.js', 'utf8');
for (const t of ['function jo', 'function Wg', 'Wg=']) {
  let i = 0, c = 0;
  console.log('\n######## ' + t + ' ########');
  while ((i = s.indexOf(t, i)) >= 0 && c < 3) {
    console.log('@' + i + ': ' + s.slice(Math.max(0, i - 100), i + 1400));
    i += t.length; c++;
  }
}
