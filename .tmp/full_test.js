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
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('CONSOLE ' + m.params.args.map(a => a.value || a.description || '').join(' ').slice(0, 200));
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
  const nav = async (url) => { await send('Page.navigate', { url }); await wait(1500); };
  async function pickCity(city, re) {
    await evalJs(`(()=>{const p=document.getElementById('place'); p.value='${city}'; p.dispatchEvent(new Event('input',{bubbles:true})); return 1})()`);
    for (let i = 0; i < 40; i++) { await wait(250); if (await evalJs(`document.querySelectorAll('#suggest button').length`)) break; }
    await evalJs(`document.querySelector('#suggest button').click(); 1`);
    for (let i = 0; i < 50; i++) { await wait(350); if (await evalJs(`!!(window.__app.st.rec && !window.__app.st.busy && window.__app.st.data && /${re}/.test(window.__app.st.data.place.name))`)) break; }
    await wait(400);
  }

  // ── 1. air theme, local site
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await nav('http://127.0.0.1:8123/index.html');
  await evalJs(`localStorage.setItem('uteplinho.theme','air'); location.reload(); true`);
  await wait(1800);
  await pickCity('Москва', 'Москва');
  await wait(3500);
  const airState = await evalJs(`(()=>{
    const air = window.__UteplinhoTheme.air();
    const lab = document.querySelector('#left .lab-row');
    return JSON.stringify({
      theme: 'air',
      icons: document.querySelectorAll('#outfit .item-ico svg').length,
      asciiIco: document.querySelectorAll('#outfit pre.ico').length,
      items: document.querySelectorAll('#outfit .item').length,
      labRow: lab ? lab.innerText.replace(/\\n/g, ' ') : null,
      labRowHtml: lab ? lab.innerHTML.replace(/<[^>]*>/g, ' ').replace(/\s+/g,' ').trim() : null,
      chipFont: (()=>{const c=document.querySelector('.recent-chip'); if(!c) return null; const s=getComputedStyle(c); return s.fontFamily.slice(0,20)+' / '+s.fontSize+' / '+s.letterSpacing+' / '+s.textTransform})(),
      recentHidden: document.getElementById('recent').hidden,
      map: { provider: air.provider, imgOk: air.imgOk, imgErr: air.imgErr, center: air.center, url: (air.imgUrl||'').slice(0,80) },
      glNext: !!document.getElementById('glNext'),
      fe: document.getElementById('forecastEnd').innerText.replace(/\\n/g,' | ').slice(0,120),
      shareHidden: document.getElementById('shareRow').hidden
    });
  })()`);
  console.log('AIR', airState);

  // ── 2. add Kazan, check chips
  await pickCity('Казань', 'Казань');
  await wait(3000);
  const chips = await evalJs(`JSON.stringify({labRow: document.querySelector('#left .lab-row').innerText.replace(/\\n/g, ' '), chips: [...document.querySelectorAll('.recent-chip')].map(c=>c.textContent), map: (()=>{const a=window.__UteplinhoTheme.air(); return {provider:a.provider, imgOk:a.imgOk, url:(a.imgUrl||'').slice(0,80)}})()})`);
  console.log('CHIPS', chips);

  // ── 3. block yandex → esri fallback
  await send('Network.setBlockedURLs', { urls: ['*static-maps.yandex.ru*'] });
  await pickCity('Санкт-Петербург', 'Петербург');
  await wait(6000);
  const fbState = await evalJs(`(()=>{const a=window.__UteplinhoTheme.air(); let px=null; try{const ctx=document.getElementById('cAir').getContext('2d'); const d=ctx.getImageData(0,0,150,100).data; let s=0,n=0; for(let i=0;i<d.length;i+=40){s+=d[i]+d[i+1]+d[i+2]; n+=3} px=Math.round(s/n)}catch(e){px='tainted'}; return JSON.stringify({provider:a.provider, imgOk:a.imgOk, imgErr:a.imgErr, url:(a.imgUrl||'').slice(0,110), avgPixel:px})})()`);
  console.log('FALLBACK', fbState);
  await send('Network.setBlockedURLs', { urls: [] });

  // ── 4. terminal theme
  await evalJs(`localStorage.setItem('uteplinho.theme','terminal'); location.reload(); true`);
  await wait(1800);
  await pickCity('Москва', 'Москва');
  await wait(3500);
  const termState = await evalJs(`(()=>{
    const lab = document.querySelector('#left .lab-row');
    return JSON.stringify({
      theme: document.documentElement.getAttribute('data-theme'),
      asciiIco: document.querySelectorAll('#outfit pre.ico').length,
      svgIco: document.querySelectorAll('#outfit .item-ico').length,
      labRow: lab ? lab.innerText.replace(/\\n/g, ' ') : null,
      chipFont: (()=>{const c=document.querySelector('.recent-chip'); if(!c) return null; const s=getComputedStyle(c); return s.fontFamily.slice(0,20)+' / '+s.fontSize+' / '+s.letterSpacing})(),
      mapProvider: window.__UteplinhoTheme.air() ? 'unused-in-terminal' : null,
      sceneCanvas: (()=>{const c=document.getElementById('c'); return c ? c.width+'x'+c.height : null})()
    });
  })()`);
  console.log('TERM', termState);

  console.log('ERRORS', JSON.stringify(errors.slice(0, 8)));
  ws.close();
})();
