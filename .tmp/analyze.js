const fs = require('fs');
const g = fs.readFileSync('glossary.js', 'utf8');
console.log('GLOSSARY TAIL:\n' + g.slice(-4000));
const s = fs.readFileSync('app.js', 'utf8');
for (const t of ['window.__app', '__app=', '__app =', 'rec.selected', 'selected=', 'go.addEventListener', 'addEventListener("click"', 'localStorage.setItem("uteplinho.v1"', 'uteplinho.v1', 'function Qg', '#variants', 'variants', 'whyBody']) {
  let i = s.indexOf(t);
  console.log('\n=== ' + t + ' @ ' + i + ' ===');
  if (i >= 0) console.log(s.slice(Math.max(0, i - 300), i + 700));
}
