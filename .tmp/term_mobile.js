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
  const W = Number(process.argv[2] || 390), H = Number(process.argv[3] || 844);
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url: 'http://127.0.0.1:8123/index.html' });
  await wait(1500);
  await evalJs(`localStorage.setItem('uteplinho.theme','terminal'); location.reload(); true`);
  await wait(2500);
  const geo = await evalJs(`(()=>{
    const r = id => { const e = document.getElementById(id); if (!e) return null; const b = e.getBoundingClientRect(); const s = getComputedStyle(e); return { t: Math.round(b.top + window.scrollY), w: Math.round(b.width), h: Math.round(b.height), disp: s.display }; };
    return JSON.stringify({
      iw: innerWidth, ih: innerHeight, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight,
      canScroll: (()=>{document.documentElement.scrollTop=1; const ok=document.documentElement.scrollTop>0; document.documentElement.scrollTop=0; return ok})(),
      app: r('app'), top: r('top'), left: r('left'), center: r('center'), stage: r('stage'), right: r('right'), glossary: r('glossary'),
      appCS: (()=>{const s=getComputedStyle(document.getElementById('app')); return {disp:s.display, h:s.height, minH:s.minHeight, ov:s.overflow, cols:s.gridTemplateColumns}})(),
      htmlCS: (()=>{const s=getComputedStyle(document.documentElement); return {ovY:s.overflowY, h:s.height}})(),
      c: (()=>{const c=document.getElementById('c'); return c ? {w:c.width,h:c.height,st:c.style.cssText} : null})()
    });
  })()`);
  console.log('GEO', geo);
  const s = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  fs.writeFileSync(`.tmp/term_${W}.png`, Buffer.from(s.result.data, 'base64'));
  console.log('shot saved');
  ws.close();
})();
