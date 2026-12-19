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
    if (r.result && r.result.exceptionDetails) console.log('EVAL ERR', JSON.stringify(r.result.exceptionDetails).slice(0, 500));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  await send('Page.enable'); await send('Runtime.enable');
  const nav = async (url) => { await send('Page.navigate', { url }); await new Promise(r => setTimeout(r, 1800)); };
  const shot = async (name, full=false) => { const s = await send('Page.captureScreenshot', { format:'png', captureBeyondViewport: full }); fs.writeFileSync('.tmp/'+name, Buffer.from(s.result.data,'base64')); };

  // terminal first (clear theme)
  await nav('http://127.0.0.1:8123/index.html');
  await evalJs(`localStorage.setItem('uteplinho.theme','terminal'); location.reload(); true`);
  await new Promise(r => setTimeout(r, 1800));
  console.log('terminal theme:', await evalJs(`document.documentElement.getAttribute('data-theme')`));
  console.log('cAir display (terminal):', await evalJs(`getComputedStyle(document.getElementById('cAir')||document.body).display`));
  console.log('glossary term:', await evalJs(`document.getElementById('glTerm').textContent`));
  console.log('glossary def len:', await evalJs(`document.getElementById('glDef').textContent.length`));
  console.log('glossary rect:', await evalJs(`JSON.stringify(document.getElementById('glossary').getBoundingClientRect())`));
  console.log('glossary rows:', await evalJs(`getComputedStyle(document.getElementById('app')).gridTemplateRows`));
  await shot('shot_terminal.png');

  // air theme
  await evalJs(`localStorage.setItem('uteplinho.theme','air'); location.reload(); true`);
  await new Promise(r => setTimeout(r, 2000));
  console.log('air theme:', await evalJs(`document.documentElement.getAttribute('data-theme')`));
  console.log('order:', await evalJs(`['top','left','center','right','glossary'].map(id=>{const e=document.getElementById(id);return id+':'+Math.round(e.getBoundingClientRect().top)}).join(' ')`));
  console.log('cAir display (air):', await evalJs(`getComputedStyle(document.getElementById('cAir')).display`));
  console.log('durs on color:', await evalJs(`(()=>{const b=document.querySelector('.durs button.on'); const s=getComputedStyle(b); const bs=getComputedStyle(b.querySelector('b')); return s.backgroundImage.slice(0,60)+' | color '+s.color+' | b '+bs.color})()`));
  console.log('seg on color:', await evalJs(`(()=>{const b=document.querySelector('.seg button.on'); const s=getComputedStyle(b); return s.backgroundImage.slice(0,60)+' | '+s.color})()`));
  // fill form + weather
  await evalJs(`(async()=>{const p=document.getElementById('place'); p.value='Москва'; p.dispatchEvent(new Event('input',{bubbles:true})); await new Promise(r=>setTimeout(r,1000)); p.dispatchEvent(new Event('change',{bubbles:true})); document.getElementById('go').click(); return 1;})()`);
  await new Promise(r => setTimeout(r, 7000));
  console.log('outfit items:', await evalJs(`document.querySelectorAll('#outfit .item').length`));
  console.log('headline:', await evalJs(`document.getElementById('headline').textContent.slice(0,140)`));
  console.log('hud bg:', await evalJs(`getComputedStyle(document.getElementById('hudTL')).backgroundColor`));
  console.log('stage cursor:', await evalJs(`getComputedStyle(document.getElementById('stage')).cursor`));
  await shot('shot_air_full.png', true);
  // map click capture
  await evalJs(`window.__opened=null; window.open=function(u){window.__opened=u; return null;}; document.getElementById('holder').click(); 1`);
  console.log('map click opened:', await evalJs(`window.__opened`));
  // glossary visible
  console.log('glossary air rect:', await evalJs(`JSON.stringify(document.getElementById('glossary').getBoundingClientRect())`));
  ws.close();
})();
