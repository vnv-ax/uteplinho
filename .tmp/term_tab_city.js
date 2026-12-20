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
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  await send('Runtime.enable'); await send('Page.enable');
  const wait = ms => new Promise(r => setTimeout(r, ms));
  await send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 1536, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url: 'http://127.0.0.1:8123/index.html' });
  await wait(1500);
  await evalJs(`localStorage.setItem('uteplinho.theme','terminal'); location.reload(); true`);
  await wait(9000);
  await evalJs(`document.getElementById('center').scrollIntoView(); 1`);
  await wait(500);
  let s = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('.tmp/tab_idle.png', Buffer.from(s.result.data, 'base64'));
  // pick city
  await evalJs(`(()=>{const p=document.getElementById('place'); p.value='Москва'; p.dispatchEvent(new Event('input',{bubbles:true})); return 1})()`);
  for (let i = 0; i < 40; i++) { await wait(300); if (await evalJs(`document.querySelectorAll('#suggest button').length`)) break; }
  await evalJs(`document.querySelector('#suggest button').click(); 1`);
  for (let i = 0; i < 60; i++) { await wait(400); if (await evalJs(`!!(window.__app.st.rec && !window.__app.st.busy)`)) break; }
  await wait(5000);
  await evalJs(`document.getElementById('center').scrollIntoView(); 1`);
  await wait(500);
  s = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('.tmp/tab_city.png', Buffer.from(s.result.data, 'base64'));
  const geo = await evalJs(`(()=>{const s=document.getElementById('stage').getBoundingClientRect(); return JSON.stringify({top:Math.round(s.top+scrollY), w:Math.round(s.width), h:Math.round(s.height), canScroll: (()=>{document.documentElement.scrollTop=1;const ok=document.documentElement.scrollTop>0;document.documentElement.scrollTop=0;return ok})(), sh: document.documentElement.scrollHeight})})()`);
  console.log('GEO', geo);
  ws.close();
})();
