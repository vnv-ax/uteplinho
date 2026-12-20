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
    if (r.result && r.result.exceptionDetails) console.log('EVAL ERR', JSON.stringify(r.result.exceptionDetails).slice(0, 300));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  await send('Runtime.enable'); await send('Page.enable');
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function check(theme, W, H, label) {
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: true });
    await send('Page.navigate', { url: 'http://127.0.0.1:8123/index.html' });
    await wait(1500);
    await evalJs(`localStorage.setItem('uteplinho.theme','${theme}'); location.reload(); true`);
    await wait(2800);
    const geo = await evalJs(`(()=>{
      const r = id => { const e = document.getElementById(id); if (!e) return null; const b = e.getBoundingClientRect(); return { t: Math.round(b.top + window.scrollY), w: Math.round(b.width), h: Math.round(b.height) }; };
      const c = document.getElementById('c');
      return JSON.stringify({
        mq: matchMedia('(max-width:1199px)').matches, sh: document.documentElement.scrollHeight,
        app: r('app'), left: r('left'), center: r('center'), stage: r('stage'), right: r('right'), glossary: r('glossary'),
        c: c ? { w: c.width, h: c.height } : null,
        canScroll: (()=>{document.documentElement.scrollTop=1; const ok=document.documentElement.scrollTop>0; document.documentElement.scrollTop=0; return ok})(),
        overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth
      });
    })()`);
    console.log(label, geo);
    const s = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    fs.writeFileSync('.tmp/v_' + label + '.png', Buffer.from(s.result.data, 'base64'));
  }
  await check('terminal', 1024, 1536, 'term_tab');
  await check('air', 1024, 1536, 'air_tab');
  await check('terminal', 1440, 1000, 'term_desk');
  await check('air', 390, 844, 'air_phone');
  ws.close();
})();
