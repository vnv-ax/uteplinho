const fs = require('fs');
const s = fs.readFileSync('app.js', 'utf8');
for (const tok of ['"activity"', '.feel', 'cg=', 'Co[', 'Object.values(Co)', 'hh[', 'season:']) {
  let i = s.indexOf(tok);
  console.log('\n=== ' + tok + ' @ ' + i + ' ===');
  if (i >= 0) console.log(s.slice(Math.max(0, i - 350), i + 600));
}
const c = fs.readFileSync('style.css', 'utf8');
for (const tok of ['.hud.tl', '[data-theme="air"] .hud']) {
  let i = c.indexOf(tok);
  console.log('\n=== CSS ' + tok + ' @ ' + i + ' ===');
  if (i >= 0) console.log(c.slice(Math.max(0, i - 600), i + 1400));
}
