const s = require('fs').readFileSync('style.css', 'utf8');
const keys = ['[data-theme="air"] .go', '[data-theme="air"] #right{', '[data-theme="air"] #left{'];
for (const k of keys) {
  const i = s.indexOf(k);
  console.log('\n====', k, i);
  if (i >= 0) console.log(s.slice(i, i + 900));
}
