const fs = require('fs');
(async () => {
  const url = process.argv[2] || 'https://weather.wf.md/';
  const list = await (await fetch('http://127.0.0.1:9333/json')).json();
  const target = list.find(t => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let id = 0; const pending = new Map();
  const logs = [], netFail = [], errors = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    if (m.method === 'Network.responseReceived') {
      const u = m.params.response.url;
      if (u.includes('yandex') || u.includes('open-meteo') || u.includes('aviationweather')) logs.push(m.params.response.status + ' ' + u.slice(0, 130));
    }
    if (m.method === 'Network.loadingFailed') netFail.push((m.params.errorText || '') + ' ' + (m.params.blockedReason || '') + ' ' + (m.params.type || ''));
    if (m.method === 'Runtime.exceptionThrown') errors.push('EXC ' + (m.params.exceptionDetails.exception ? (m.params.exceptionDetails.exception.description || '').slice(0, 250) : ''));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('CONSOLE ' + m.params.args.map(a => a.value || a.description || '').join(' ').slice(0, 250));
  };
  await new Promise(r => ws.onopen = r);
  const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJs = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result && r.result.exceptionDetails) console.log('EVAL ERR', JSON.stringify(r.result.exceptionDetails).slice(0, 400));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable');
  const wait = ms => new Promise(r => setTimeout(r, ms));
  await send('Page.navigate', { url });
  await wait(2500);
  await evalJs(`localStorage.setItem('uteplinho.theme','air'); location.reload(); true`);
  await wait(2000);
  await evalJs(`(()=>{const p=document.getElementById('place'); p.value='Москва'; p.dispatchEvent(new Event('input',{bubbles:true})); return 1})()`);
  for (let i = 0; i < 40; i++) { await wait(300); if (await evalJs(`document.querySelectorAll('#suggest button').length`)) break; }
  await evalJs(`document.querySelector('#suggest button').click(); 1`);
  for (let i = 0; i < 50; i++) { await wait(400); if (await evalJs(`!!(window.__app.st.rec && !window.__app.st.busy)`)) break; }
  await wait(5000);
  const state = await evalJs(`(()=>{
    const t = window.__UteplinhoTheme;
    const air = t && t.air();
    const cv = document.getElementById('cAir');
    let px = null;
    if (cv && cv.width) {
      try {
        const ctx = cv.getContext('2d');
        const d = ctx.getImageData(0, 0, Math.min(200, cv.width), Math.min(140, cv.height)).data;
        let sum = 0, n = 0;
        for (let i = 0; i < d.length; i += 40) { sum += d[i] + d[i+1] + d[i+2]; n += 3; }
        px = Math.round(sum / n);
      } catch(e) { px = 'tainted:' + e.name; }
    }
    return JSON.stringify({
      url: location.href, theme: document.documentElement.getAttribute('data-theme'),
      airState: air ? { W: air.W, H: air.H, center: air.center, imgOk: air.imgOk, imgErr: air.imgErr, running: air.running } : null,
      canvas: cv ? { w: cv.width, h: cv.height } : null, avgPixel: px,
      place: window.__app.st.data && window.__app.st.data.place && window.__app.st.data.place.name
    });
  })()`);
  console.log('STATE', state);
  console.log('NET', JSON.stringify(logs.slice(0, 12)));
  console.log('FAIL', JSON.stringify(netFail.slice(0, 12)));
  console.log('ERRORS', JSON.stringify(errors.slice(0, 12)));
  ws.close();
})();
