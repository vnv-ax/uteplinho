const https = require('https');
const names = ['shirt', 'shirt-sport', 'jacket', 'sock', 'shoe', 'flip-flops', 'bottle', 'umbrella', 'sunglasses', 'sun', 'helmet', 'camera', 'thermometer', 'bike', 'walk', 'run', 'run-sprint', 'ski-jumping', 'ball-football', 'confetti', 'mountain', 'terminal', 'flame', 'cup', 'droplet', 'baby-carriage', 'picnic-table', 'sofa', 'chair-director', 'rocking-chair', 'hanger', 'clothes-rack', 'backpack', 'tent', 'campfire', 'snowflake', 'wind', 'cloud-rain', 'cloud-snow', 'sun-wind', 'puzzle', 'ball-basketball', 'play-football'];
function get(u) { return new Promise((res, rej) => { https.get(u, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => res(d)); }).on('error', rej); }); }
(async () => {
  const out = {};
  for (const n of names) {
    try {
      const svg = await get('https://cdn.jsdelivr.net/npm/@tabler/icons@latest/icons/outline/' + n + '.svg');
      const paths = [...svg.matchAll(/<path[^>]*d="([^"]+)"/g)].map(m => m[1]).filter(d => d !== 'M0 0h24v24H0z');
      out[n] = paths.map(d => '<path d="' + d + '"/>').join(' ');
      console.log(n + ' :: ' + out[n]);
    } catch (e) { console.log(n + ' ERR ' + e.message); }
  }
  require('fs').writeFileSync('.tmp/tabler_fetched.json', JSON.stringify(out, null, 2));
})();
