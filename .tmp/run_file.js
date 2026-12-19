const fs = require('fs');
(async () => {
  const code = fs.readFileSync(process.argv[2], 'utf8');
  const list = await (await fetch('http://127.0.0.1:9333/json')).json();
  const target = list.find(t => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let id = 0; const pending = new Map();
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
  await new Promise(r => ws.onopen = r);
  const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  const r = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true });
  if (r.result && r.result.exceptionDetails) console.log('ERR', JSON.stringify(r.result.exceptionDetails).slice(0, 900));
  console.log(r.result && r.result.result && r.result.result.value);
  ws.close();
})();
