const fs = require('fs');
let h = fs.readFileSync('single.html', 'utf8');
const patch = '\n/* одежда без иконок */\npre.ico{display:none!important}\n[data-theme="air"] .item-ico{display:none!important}\n';
if (h.includes(patch)) {
  h = h.replace(patch, '');
  fs.writeFileSync('single.html', h, 'utf8');
  console.log('reverted single.html');
} else console.log('patch not found');
