const fs = require('fs');
(async () => {
  const list = await (await fetch('http://127.0.0.1:9333/json')).json();
  const target = list.find(t => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let id = 0; const pending = new Map();
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
  await new Promise(r => ws.onopen = r);
  const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJs = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result && r.result.exceptionDetails) console.log('ERR', JSON.stringify(r.result.exceptionDetails).slice(0,300)); return r.result && r.result.result ? r.result.result.value : undefined; };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url:'http://127.0.0.1:8123/index.html' });
  await new Promise(r => setTimeout(r, 1600));
  // ensure air loaded with weather stored, then toggle to terminal via button
  console.log('theme now:', await evalJs(`document.documentElement.getAttribute('data-theme')`));
  console.log('cAir before toggle:', await evalJs(`(()=>{const c=document.getElementById('cAir'); return c? getComputedStyle(c).display : 'none-exists'})()`));
  await evalJs(`document.getElementById('themeToggle').click(); 1`);
  await new Promise(r => setTimeout(r, 1200));
  console.log('theme after toggle:', await evalJs(`document.documentElement.getAttribute('data-theme')`));
  console.log('cAir after toggle:', await evalJs(`(()=>{const c=document.getElementById('cAir'); return c? getComputedStyle(c).display : 'no-node'})()`));
  console.log('c canvas display:', await evalJs(`getComputedStyle(document.getElementById('c')).display`));
  const s = await send('Page.captureScreenshot', { format:'png' });
  fs.writeFileSync('.tmp/shot_terminal2.png', Buffer.from(s.result.data,'base64'));
  ws.close();
})();
