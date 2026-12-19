const fs = require('fs');
const h = fs.readFileSync('single.html', 'utf8');
console.log('len', h.length);
console.log('style tags', (h.match(/<style[^>]*>/g) || []).length, 'style close', h.indexOf('</style>'), 'style open', h.indexOf('<style'));
console.log('script open', (h.match(/<script[^>]*>/g) || []).length);
const i = h.indexOf('.concat(Wg(d.icon,d.color)');
console.log('Wg jo @', i, i >= 0 ? h.slice(i - 120, i + 80) : '');
const j = h.indexOf('function decorateOutfit');
console.log('decorateOutfit @', j, h.slice(j, j + 800));
const css = fs.readFileSync('style.css', 'utf8');
const start = css.indexOf('/* ===================== ОДЕЖДА БЕЗ ИКОНОК');
console.log('css marker idx', start, 'tail len', css.length - start);
for (const v of ['--font-heading', '--font-body', '--accent-soft', '--surface-strong', '--border']) {
  console.log(v, h.indexOf(v));
}
