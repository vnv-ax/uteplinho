(async () => {
  const list = await (await fetch('http://127.0.0.1:9333/json')).json();
  const target = list.find(t => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let id = 0; const pending = new Map();
  const errors = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errors.push('EXC ' + (m.params.exceptionDetails.exception ? (m.params.exceptionDetails.exception.description || '').slice(0, 300) : ''));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('CONSOLE ' + m.params.args.map(a => a.value || a.description || '').join(' ').slice(0, 300));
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
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: 'http://127.0.0.1:8123/index.html' });
  await wait(1500);
  await evalJs(`localStorage.setItem('uteplinho.theme','terminal'); location.reload(); true`);
  await wait(2500);
  const state = await evalJs(`(()=>{
    const r = id => { const e = document.getElementById(id); if (!e) return null; const b = e.getBoundingClientRect(); const s = getComputedStyle(e); return { t: Math.round(b.top), l: Math.round(b.left), w: Math.round(b.width), h: Math.round(b.height), disp: s.display, pos: s.position, ov: s.overflow, clip: (s.clipPath||'').slice(0,30) }; };
    const c = document.getElementById('c');
    let px = null;
    if (c && c.width) { try { const ctx = c.getContext('2d'); const d = ctx.getImageData(0, 0, Math.min(100, c.width), Math.min(100, c.height)).data; let s2 = 0, n2 = 0; for (let i = 0; i < d.length; i += 4) { s2 += d[i] + d[i+1] + d[i+2]; n2 += 3; } px = Math.round(s2 / n2); } catch (e) { px = 'err'; } }
    return JSON.stringify({
      iw: innerWidth, ih: innerHeight,
      theme: document.documentElement.getAttribute('data-theme'),
      app: r('app'), top: r('top'), left: r('left'), center: r('center'), right: r('right'), stage: r('stage'), holder: r('holder'), glossary: r('glossary'),
      canvasC: c ? { w: c.width, h: c.height, style: c.style.cssText, px: px, parent: c.parentElement && c.parentElement.id } : null,
      appCS: (()=>{const s=getComputedStyle(document.getElementById('app')); return {display:s.display, gridTemplate:s.gridTemplate, gridCols:s.gridTemplateColumns, gridRows:s.gridTemplateRows, height:s.height, overflow:s.overflow}})(),
      bodyCS: (()=>{const s=getComputedStyle(document.body); return {overflow:s.overflow, height:s.height}})(),
      htmlCS: (()=>{const s=getComputedStyle(document.documentElement); return {overflow:s.overflowY}})(),
      iconsNow: document.querySelectorAll('#outfit pre.ico').length,
      ticker: r('ticker')
    });
  })()`);
  console.log('STATE', state);
  console.log('ERRORS', JSON.stringify(errors.slice(0, 10)));
  ws.close();
})();
