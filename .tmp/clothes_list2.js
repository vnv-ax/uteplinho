const s = require('fs').readFileSync('app.js', 'utf8');
const a = s.indexOf('var bg={');
const b = s.indexOf('},ph={', a);
const bgSrc = s.slice(a + 'var bg='.length, b + 1);
const bg = eval('(' + bgSrc + ')');
const slots = { torso: 'ВЕРХ (torso)', legs: 'НИЗ (legs)', feet: 'ОБУВЬ (feet)', socks: 'НОСКИ (socks)', head: 'ГОЛОВА (head)', neck: 'ШЕЯ (neck)', hands: 'РУКИ (hands)', acc: 'С АКСЕССУАРЫ / С СОБОЙ (acc)' };
const groups = {};
for (const [id, it] of Object.entries(bg)) {
  (groups[it.slot] = groups[it.slot] || []).push({ id, name: it.name, noRender: !!it.noRender });
}
let total = 0;
for (const [slot, list] of Object.entries(groups)) {
  console.log('\n## ' + (slots[slot] || slot) + ' — ' + list.length);
  for (const it of list) { console.log('- ' + it.name + '  [id: ' + it.id + (it.noRender ? ', noRender' : '') + ']'); total++; }
}
console.log('\nTOTAL', total);
// child name overrides
const c = s.indexOf('ph={', b);
const d = s.indexOf('},Tg=[', c);
console.log('\nCHILD NAMES:\n' + s.slice(c + 3, d + 1));
