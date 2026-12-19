const fs = require('fs');
const s = fs.readFileSync('app.js', 'utf8');
function slice(a, b) { console.log(s.slice(a, b)); }
console.log('=== Pg tail 612000-614800 ===');
slice(611800, 615000);
console.log('\n=== snapshot 639800-642400 ===');
slice(639600, 642400);
