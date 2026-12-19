const fs = require('fs');
let s = fs.readFileSync('app.js', 'utf8');
const a = 'cg=["stroll","walk","run","bike","ski","sit","play"]';
console.log('cg found', s.includes(a));
const b = '" · ").concat(hh[t.season],"</div>")';
console.log('season found', s.includes(b), s.indexOf(b));
const i = s.indexOf(b);
if (i >= 0) console.log(JSON.stringify(s.slice(i - 140, i + 80)));
