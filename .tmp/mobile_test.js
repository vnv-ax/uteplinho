const fs = require('fs');
(async () => {
  const theme = process.argv[2] || 'air';
  const w = Number(process.argv[3] || 390), h = Number(process.argv[4] || 844);
  const list = await (await fetch('http://127.0.0.1:9333/json')).json();
  const target = list.find(t => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let id = 0; const pending = new Map();
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
  await new Promise(r => ws.onopen = r);
  const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJs = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result && r.result.exceptionDetails) console.log('EVAL ERR', JSON.stringify(r.result.exceptionDetails).slice(0, 700));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url: 'http://127.0.0.1:8123/index.html' });
  await wait(1600);
  await evalJs(`localStorage.setItem('uteplinho.theme','${theme}'); location.reload(); true`);
  await wait(1800);
  await evalJs(`(()=>{const p=document.getElementById('place'); p.value='Москва'; p.dispatchEvent(new Event('input',{bubbles:true})); return 1})()`);
  for (let i = 0; i < 30; i++) { await wait(300); const n = await evalJs(`document.querySelectorAll('#suggest button').length`); if (n) break; }
  await evalJs(`(()=>{const s=document.querySelector('#suggest button'); if(s) s.click(); return !!s})()`);
  for (let i = 0; i < 60; i++) { await wait(400); const ok = await evalJs(`!!(window.__app && window.__app.st.rec && !window.__app.st.busy)`); if (ok) break; }
  await wait(700);
  const layout = await evalJs(`(()=>{
    const vw = document.documentElement.clientWidth;
    const over = [];
    document.querySelectorAll('body *').forEach(e => {
      const r = e.getBoundingClientRect();
      if (r.width > 0 && (r.right > vw + 1 || r.left < -1)) {
        const cs = getComputedStyle(e);
        if (cs.position !== 'absolute' && cs.position !== 'fixed' && e.id !== 'cAir' && e.closest('#stage') === null)
          over.push({tag:e.tagName, id:e.id, cls:String(e.className).slice(0,30), l:Math.round(r.left), r:Math.round(r.right)});
      }
    });
    const box = id => { const e = document.getElementById(id); const r = e.getBoundingClientRect(); return { hidden: e.hidden, w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top) }; };
    return JSON.stringify({ iw: innerWidth, vw, sw: document.documentElement.scrollWidth, over: over.slice(0, 15), recent: box('recent'), recentText: document.getElementById('recent').innerText, fe: box('forecastEnd'), feText: document.getElementById('forecastEnd').innerText, share: box('shareRow'), glNext: box('glNext') });
  })()`);
  console.log(layout);
  await evalJs(`document.getElementById('right').scrollIntoView(); 1`);
  await wait(300);
  let s = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`.tmp/m_${theme}_right.png`, Buffer.from(s.result.data, 'base64'));
  await evalJs(`document.getElementById('glossary').scrollIntoView(); 1`);
  await wait(300);
  s = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`.tmp/m_${theme}_gloss.png`, Buffer.from(s.result.data, 'base64'));
  ws.close();
})();
