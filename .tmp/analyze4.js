const fs = require('fs');
const s = fs.readFileSync('app.js', 'utf8');
for (const t of ['function Th', 'function _h', 'snap', 'SNAP', 'data-v', 'selected', 'e3()', 'function Vo', 'function Qg', 'function Yg']) {
  let idx = 0, c = 0;
  console.log('\n######## ' + t + ' ########');
  while ((idx = s.indexOf(t, idx)) >= 0 && c < 4) {
    console.log('@' + idx + ': ' + s.slice(Math.max(0, idx - 250), idx + 800));
    idx += t.length; c++;
  }
}
