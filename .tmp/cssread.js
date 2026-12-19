const s = require('fs').readFileSync('style.css', 'utf8');
const keys = [
  '.outfit{', '.outfit .grp2', '.outfit .gt{', '.outfit .gt em', '.items{', '.item{',
  '.item .nm', '.item .ly', '.item pre', '.item.acc', '.item.acc .nm', '.items.accs',
  '[data-theme="air"] .outfit{', '[data-theme="air"] .outfit .grp2', '[data-theme="air"] .outfit .gt',
  '[data-theme="air"] .items{', '[data-theme="air"] .item{', '[data-theme="air"] .item .nm',
  '[data-theme="air"] .item .ly', '[data-theme="air"] .item pre', '[data-theme="air"] .item.acc',
  '[data-theme="air"] .item-ico'
];
for (const k of keys) {
  let i = s.indexOf(k);
  console.log('\n==== ' + k + ' @' + i);
  if (i >= 0) console.log(s.slice(i, i + 420));
}
