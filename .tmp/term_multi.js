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
    if (m.method === 'Runtime.exceptionThrown') errors.push('EXC ' + (m.params.exceptionDetails.exception ? (m.params.exceptionDetails.exception.description || '').slice(0, 250) : ''));
  };
  await new Promise(r => ws.onopen = r);
  const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJs = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result && r.result.exceptionDetails) console.log('EVAL ERR', JSON.stringify(r.result.exceptionDetails).slice(0, 300));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  await send('Runtime.enable'); await send('Page.enable');
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function run(W, H, dpr, label) {
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: dpr, mobile: true });
    await send('Page.navigate', { url: 'http://127.0.0.1:8123/index.html' });
    await wait(1500);
    await evalJs(`localStorage.setItem('uteplinho.theme','terminal'); location.reload(); true`);
    await wait(3000);
    const geo = await evalJs(`(()=>{
      const r = id => { const e = document.getElementById(id); if (!e) return null; const b = e.getBoundingClientRect(); return { t: Math.round(b.top + window.scrollY), w: Math.round(b.width), h: Math.round(b.height) }; };
      const c = document.getElementById('c');
      return JSON.stringify({
        iw: innerWidth, ih: innerHeight, sh: document.documentElement.scrollHeight,
        mq: matchMedia('(max-width:960px)').matches,
        app: r('app'), left: r('left'), center: r('center'), stage: r('stage'), right: r('right'), glossary: r('glossary'),
        c: c ? { w: c.width, h: c.height, st: c.style.cssText } : null,
        canScroll: (()=>{document.documentElement.scrollTop=1; const ok=document.documentElement.scrollTop>0; document.documentElement.scrollTop=0; return ok})()
      });
    })()`);
    console.log(label, geo);
    const s = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    fs.writeFileSync('.tmp/term_' + label + '.png', Buffer.from(s.result.data, 'base64'));
  }
  await run(1024, 1536, 1, 'tab');
  await run(512, 768, 2, 'phone2x');
  console.log('ERRORS', JSON.stringify(errors.slice(0, 6)));
  ws.close();
})();
