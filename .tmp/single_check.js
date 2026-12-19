const fs = require('fs');
const s = fs.readFileSync('app.js', 'utf8');
console.log('Wg uses:', (s.match(/Wg\(/g) || []).length);
let i = 0;
while ((i = s.indexOf('Wg(', i)) >= 0) { console.log('@' + i, s.slice(Math.max(0, i - 80), i + 90)); i += 3; }
const h = fs.readFileSync('single.html', 'utf8');
console.log('single has script src app.js?', h.includes('src="app.js'), 'Wg( count', (h.match(/Wg\(/g) || []).length, 'len', h.length);
console.log('single script tags:', (h.match(/<script[^>]*src="[^"]*"/g) || []).slice(0, 20));
console.log('single has inline app start?', h.includes('Утеплиньо') ? 'yes' : 'no');
const idx = h.indexOf('function jo');
console.log('single jo @', idx, idx >= 0 ? h.slice(idx, idx + 350) : '');
