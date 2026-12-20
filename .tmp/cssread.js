const s = require('fs').readFileSync('style.css', 'utf8');
const keys = ['.lab{', '.recent{', '.recent-lab', '.recent-chip{', '[data-theme="air"] .recent', '[data-theme="air"] .recent-chip'];
for (const k of keys) {
  let i = s.indexOf(k);
  console.log('\n== ' + k + ' @' + i);
  if (i >= 0) console.log(s.slice(i, i + 420));
}
