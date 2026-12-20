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
    if (m.method === 'Runtime.exceptionThrown') errors.push('EXC ' + (m.params.exceptionDetails.exception ? (m.params.exceptionDetails.exception.description || '').slice(0, 300) : ''));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('CONSOLE ' + m.params.args.map(a => a.value || a.description || '').join(' ').slice(0, 300));
  };
  await new Promise(r => ws.onopen = r);
  const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJs = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result && r.result.exceptionDetails) console.log('EVAL ERR', JSON.stringify(r.result.exceptionDetails).slice(0, 500));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  await send('Runtime.enable'); await send('Page.enable');
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const shot = async (name, full) => { const s = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !!full }); fs.writeFileSync('.tmp/' + name, Buffer.from(s.result.data, 'base64')); };

  // wait for boot to finish
  await wait(9000);
  const v1 = await evalJs(`(()=>{
    const v = window.__app.view;
    const c = document.getElementById('c');
    let gl = null;
    try { gl = c.getContext('webgl2') || c.getContext('webgl'); } catch(e) {}
    return JSON.stringify({
      running: v.running, hasDesc: !!v.desc, descKeys: v.desc && Object.keys(v.desc).slice(0,8),
      canvas: { w: c.width, h: c.height, st: c.style.cssText },
      ctxType: gl ? (gl instanceof WebGL2RenderingContext ? 'webgl2' : 'webgl1') : 'none/2d',
      ticker: document.getElementById('tickerText').textContent.slice(0, 40),
      overlayHidden: document.getElementById('overlay').hidden,
      overlayText: document.getElementById('overlay').innerText.slice(0, 80)
    });
  })()`);
  console.log('VIEW', v1);
  await shot('term_boot_done.png', false);
  // scroll to stage and shoot
  await evalJs(`document.getElementById('center').scrollIntoView(); 1`);
  await wait(600);
  await shot('term_stage_boot.png', false);
  // pick city
  await evalJs(`(()=>{const p=document.getElementById('place'); p.value='Москва'; p.dispatchEvent(new Event('input',{bubbles:true})); return 1})()`);
  for (let i = 0; i < 40; i++) { await wait(300); if (await evalJs(`document.querySelectorAll('#suggest button').length`)) break; }
  await evalJs(`document.querySelector('#suggest button').click(); 1`);
  for (let i = 0; i < 60; i++) { await wait(400); if (await evalJs(`!!(window.__app.st.rec && !window.__app.st.busy)`)) break; }
  await wait(6000);
  const v2 = await evalJs(`(()=>{const v=window.__app.view; const c=document.getElementById('c'); return JSON.stringify({running:v.running, c:{w:c.width,h:c.height,st:c.style.cssText}, desc: v.desc && {lat:v.desc.lat, biome:v.desc.biome, night:v.desc.isNight}, ticker: document.getElementById('tickerText').textContent.slice(0,30), hudTL: document.getElementById('hudTL').innerText.slice(0,60)})})()`);
  console.log('VIEW2', v2);
  await evalJs(`document.getElementById('center').scrollIntoView(); 1`);
  await wait(600);
  await shot('term_stage_city.png', false);
  console.log('ERRORS', JSON.stringify(errors.slice(0, 12)));
  ws.close();
})();
