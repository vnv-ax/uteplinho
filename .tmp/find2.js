const fs = require('fs');
const s = fs.readFileSync('app.js', 'utf8');
for (const tok of ['data-a', 'class="act', 'acts', 'cg.forEach', 'cg.map', 'cg)']) {
  let idx = 0;
  let count = 0;
  console.log('\n=== ' + tok + ' ===');
  while ((idx = s.indexOf(tok, idx)) >= 0 && count < 6) {
    console.log('@' + idx + ': ' + s.slice(Math.max(0, idx - 220), idx + 380).replace(/\n/g, ' '));
    idx += tok.length; count++;
  }
}
