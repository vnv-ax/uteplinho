const s = require('fs').readFileSync('app.js', 'utf8');
// find item database object: look for 'sandals:{slot:"feet"'
const anchor = s.indexOf('sandals:{slot:"feet"');
console.log('anchor', anchor);
// find start of containing object: search backwards for '={'
let start = s.lastIndexOf('={', anchor);
console.log('start candidate', start, s.slice(start - 80, start + 60));
// print chunk around db
console.log(s.slice(start - 60, start + 6000));
