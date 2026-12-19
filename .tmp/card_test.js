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
    if (r.result && r.result.exceptionDetails) console.log('EVAL ERR', JSON.stringify(r.result.exceptionDetails).slice(0, 900));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  await send('Runtime.enable');
  const data = await evalJs(`(async()=>{ try { await document.fonts.ready; const info = window.__UteplinhoExtras.collectShare(); const c = window.__UteplinhoExtras.buildCard(); return JSON.stringify({info: info, w: c && c.width, h: c && c.height, png: c && c.toDataURL('image/png')}); } catch(e) { return 'ERR '+e.stack; } })()`);
  if (!data || data.startsWith('ERR')) { console.log(data); ws.close(); return; }
  const j = JSON.parse(data);
  console.log('card', j.w, 'x', j.h);
  console.log('info', JSON.stringify(Object.assign({}, j.info, { endForecast: j.info.endForecast && Object.assign({}, j.info.endForecast) }), null, 1));
  fs.writeFileSync('.tmp/card.png', Buffer.from(j.png.split(',')[1], 'base64'));
  // click share with download interception
  const dl = await evalJs(`(async()=>{
    const orig = HTMLAnchorElement.prototype.click;
    let captured = null;
    HTMLAnchorElement.prototype.click = function(){ captured = { name: this.download, href: String(this.href).slice(0, 20) }; };
    window.__clickLog = [];
    try {
      document.getElementById('shareBtn').click();
      for (let i=0;i<40 && !captured;i++) await new Promise(r=>setTimeout(r,100));
    } finally { HTMLAnchorElement.prototype.click = orig; }
    await new Promise(r=>setTimeout(r,150));
    return JSON.stringify({captured, label: document.querySelector('#shareBtn span').textContent, disabled: document.getElementById('shareBtn').disabled, share: typeof navigator.share, canShare: typeof navigator.canShare});
  })()`);
  console.log('share click:', dl);
  ws.close();
})();
