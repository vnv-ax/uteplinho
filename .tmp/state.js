const fs = require('fs');
(async () => {
  const list = await (await fetch('http://127.0.0.1:9333/json')).json();
  const target = list.find(t => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let id = 0; const pending = new Map();
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
  await new Promise(r => ws.onopen = r);
  const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJs = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result && r.result.exceptionDetails) console.log('EVAL ERR', JSON.stringify(r.result.exceptionDetails).slice(0, 800));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  const out = await evalJs(`(() => {
    const st = window.__app.st;
    const d = st.data, rec = st.rec;
    return JSON.stringify({
      keysData: Object.keys(d),
      place: d.place,
      station: d.station,
      metar: { ts: d.metar.ts, tempC: d.metar.tempC, windMs: d.metar.windMs, wx: d.metar.wx },
      tafKeys: d.taf && Object.keys(d.taf),
      tafPeriods: d.taf && d.taf.periods && d.taf.periods.slice(0, 4),
      recKeys: rec && Object.keys(rec),
      plan: rec && rec.plan,
      variant: st.variant,
      who: st.who,
      variants: rec && rec.variants.map(v => ({ id: v.id, title: v.title, adultKeys: Object.keys(v.adult), adult: { torsoLayers: v.adult.torsoLayers, legLayers: v.adult.legLayers, items: v.adult.items, accessories: v.adult.accessories }, child: v.child && { torsoLayers: v.child.torsoLayers, items: v.child.items, rule: v.child.rule } })),
      kid: rec && rec.kid
    });
  })()`);
  fs.writeFileSync('.tmp/state.json', out);
  console.log(out.slice(0, 2000));
  ws.close();
})();
