const fs = require('fs');
(async () => {
  const list = await (await fetch('http://127.0.0.1:9333/json')).json();
  const target = list.find(t => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let id = 0; const pending = new Map();
  const errors = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errors.push('EXC ' + (m.params.exceptionDetails.exception ? (m.params.exceptionDetails.exception.description || '').slice(0, 200) : ''));
  };
  await new Promise(r => ws.onopen = r);
  const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJs = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result && r.result.exceptionDetails) console.log('EVAL ERR', JSON.stringify(r.result.exceptionDetails).slice(0, 400));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  await send('Runtime.enable'); await send('Page.enable');
  const wait = ms => new Promise(r => setTimeout(r, ms));

  // currently terminal/1440 from previous run. Switch to air, mobile size.
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await evalJs(`localStorage.setItem('uteplinho.theme','air'); location.reload(); true`);
  await wait(1800);
  await wait(2000);
  // click a recent chip (list persisted from previous test)
  const pre = await evalJs(`JSON.stringify({chips: [...document.querySelectorAll('.recent-chip')].map(c=>c.textContent), place: window.__app.st.data && window.__app.st.data.place && window.__app.st.data.place.name})`);
  console.log('PRE', pre);
  const clicked = await evalJs(`(()=>{const c=document.querySelector('.recent-chip'); if(!c) return 'none'; c.click(); return c.textContent})()`);
  console.log('CLICKED', clicked);
  for (let i = 0; i < 50; i++) { await wait(350); if (await evalJs(`!!(window.__app.st.rec && !window.__app.st.busy && window.__app.st.data)`)) break; }
  await wait(3000);
  const post = await evalJs(`JSON.stringify({
    place: window.__app.st.data.place.name,
    input: document.getElementById('place').value,
    chips: [...document.querySelectorAll('.recent-chip')].map(c=>c.textContent),
    labRow: document.querySelector('#left .lab-row').innerText.replace(/\\n/g, ' '),
    icons: document.querySelectorAll('#outfit .item-ico svg').length,
    map: (()=>{const a=window.__UteplinhoTheme.air(); return {provider:a.provider, imgOk:a.imgOk, W:a.W, H:a.H}})(),
    overflowX: (()=>{const vw=document.documentElement.clientWidth; let over=[]; document.querySelectorAll('#left *').forEach(e=>{const r=e.getBoundingClientRect(); if(r.right>vw+1) over.push(e.className||e.tagName)}); return over.slice(0,5)})()
  })`);
  console.log('POST', post);
  // mobile screenshot pieces for the record
  await evalJs(`document.getElementById('stage').scrollIntoView(); 1`);
  await wait(400);
  let s = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('.tmp/mobile_air_stage.png', Buffer.from(s.result.data, 'base64'));
  await evalJs(`document.querySelector('#left').scrollIntoView(); 1`);
  await wait(400);
  s = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('.tmp/mobile_air_left.png', Buffer.from(s.result.data, 'base64'));
  console.log('ERRORS', JSON.stringify(errors.slice(0, 5)));
  ws.close();
})();
