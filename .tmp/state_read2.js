const fs = require('fs');
const j = JSON.parse(fs.readFileSync('.tmp/state.json', 'utf8'));
console.log('plan keys:', Object.keys(j.plan));
for (const k of Object.keys(j.plan)) {
  const v = j.plan[k];
  console.log(' ', k, '=', JSON.stringify(v).slice(0, 300));
}
console.log('\nvariants keys:', Object.keys(j.variants[0].adult));
const v = j.variants.find(x => x.id === 'optimal') || j.variants[1];
console.log('adult items:', v.adult.items.map(i => ({ id: i.id, slot: i.slot, lg: i.layerGroup, li: i.layerIndex, name: i.name })));
console.log('adult accessories:', JSON.stringify(v.adult.accessories).slice(0, 600));
console.log('adult P:', JSON.stringify(v.adult.P).slice(0, 400));
console.log('child:', v.child && { keys: Object.keys(v.child), items: v.child.items && v.child.items.map(i => ({ slot: i.slot, lg: i.layerGroup, name: i.name })), acc: v.child.accessories });
