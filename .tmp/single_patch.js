const fs = require('fs');
let h = fs.readFileSync('single.html', 'utf8');
const add = '\n/* одежда без иконок */\npre.ico{display:none!important}\n[data-theme="air"] .item-ico{display:none!important}\n';
if (!h.includes('/* одежда без иконок */')) {
  const k = h.indexOf('</style>');
  if (k < 0) throw new Error('no </style>');
  h = h.slice(0, k) + add + h.slice(k);
  fs.writeFileSync('single.html', h, 'utf8');
  console.log('patched single.html');
} else console.log('already');
