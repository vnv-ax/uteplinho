const h = require('fs').readFileSync('single.html', 'utf8');
for (const k of ['extras.js', 'glNext', 'forecastEnd', 'data-theme="air"', 'decorateOutfit', 'glossary.js', 'themeToggle', 'snap-btn', 'id="snap"', 'item-ico', 'gl-def']) {
  const i = h.indexOf(k);
  console.log(k, i);
}
const i = h.indexOf('decorateOutfit');
if (i >= 0) console.log(h.slice(i, i + 700));
