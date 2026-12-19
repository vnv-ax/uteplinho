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
    if (r.result && r.result.exceptionDetails) console.log('EVAL ERR', JSON.stringify(r.result.exceptionDetails).slice(0, 400));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  await send('Page.enable'); await send('Runtime.enable');
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const nav = async (url) => { await send('Page.navigate', { url }); await wait(1500); };
  const shot = async (name, full=false) => { const s = await send('Page.captureScreenshot', { format:'png', captureBeyondViewport: full }); fs.writeFileSync('.tmp/'+name, Buffer.from(s.result.data,'base64')); };

  const theme = process.argv[2] || 'terminal';
  const w = Number(process.argv[3] || 1440), h = Number(process.argv[4] || 900);
  const out = process.argv[5] || ('shot_' + theme + '.png');
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
  await nav('http://127.0.0.1:8123/index.html');
  await evalJs(`localStorage.setItem('uteplinho.theme','${theme}'); location.reload(); true`);
  await wait(1800);
  console.log('theme:', await evalJs(`document.documentElement.getAttribute('data-theme')`));
  if (process.argv[6] === 'fill') {
    await evalJs(`(()=>{const p=document.getElementById('place'); p.value='Москва'; p.dispatchEvent(new Event('input',{bubbles:true})); return 1})()`);
    await wait(1200);
    await evalJs(`(()=>{const s=document.querySelector('#suggest button'); if(s){s.click(); return 'clicked'} return 'none'})()`);
    await wait(800);
    await evalJs(`document.getElementById('go').click(); 1`);
    await wait(6000);
  }
  if (process.argv[7] === 'full') await shot(out, true);
  else await shot(out, false);
  console.log('durs:', await evalJs(`JSON.stringify([...document.querySelectorAll('.durs button')].slice(0,2).map(b=>{const s=getComputedStyle(b); return {bg:s.backgroundColor,color:s.color,font:s.fontFamily.slice(0,20)}}))`));
  console.log('dursOn:', await evalJs(`(()=>{const b=document.querySelector('.durs button.on');if(!b)return 'no on';const s=getComputedStyle(b);return s.backgroundColor+' | '+s.color})()`));
  console.log('styles:', await evalJs(`(()=>{const ids=['top','left','center','right','glossary'];return ids.map(id=>{const e=document.getElementById(id);return e? id+':'+Math.round(e.getBoundingClientRect().top):id+':none'}).join(' ')})()`));
  ws.close();
})();
