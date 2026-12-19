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
    if (r.result && r.result.exceptionDetails) console.log('EVAL ERR', JSON.stringify(r.result.exceptionDetails).slice(0, 800));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  await send('Runtime.enable');
  const wait = ms => new Promise(r => setTimeout(r, ms));

  // 1. glossary next button
  console.log('glossary:', await evalJs(`(async()=>{
    const g = document.getElementById('glossary'), t = document.getElementById('glTerm'), b = document.getElementById('glNext');
    let n = 0; const mo = new MutationObserver(()=>n++); mo.observe(t, {childList:true, characterData:true, subtree:true});
    b.click(); await new Promise(r=>setTimeout(r,120)); const nNext = n; n = 0;
    g.click(); await new Promise(r=>setTimeout(r,120)); const nBox = n; n = 0;
    b.focus(); b.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})); b.click(); await new Promise(r=>setTimeout(r,120)); const nKey = n;
    mo.disconnect();
    return JSON.stringify({nNext, nBox, nKey, term: t.textContent.slice(0,40)});
  })()`));

  // 2. add second city via input+suggest
  await evalJs(`(()=>{const p=document.getElementById('place'); p.value='Санкт-Петербург'; p.dispatchEvent(new Event('input',{bubbles:true})); return 1})()`);
  for (let i = 0; i < 30; i++) { await wait(300); if (await evalJs(`document.querySelectorAll('#suggest button').length`)) break; }
  console.log('suggest click:', await evalJs(`(()=>{const s=document.querySelector('#suggest button'); if(s){s.click(); return s.textContent.slice(0,50)} return 'none'})()`));
  for (let i = 0; i < 50; i++) { await wait(400); if (await evalJs(`!!(window.__app.st.rec && !window.__app.st.busy && window.__app.st.data && window.__app.st.data.place && window.__app.st.data.place.name.indexOf('Петербург')>=0)`)) break; }
  await wait(500);
  console.log('after second city:', await evalJs(`JSON.stringify({place: __app.st.data.place.name, recent: __app.st.recent().map(p=>p.name), chips: [...document.querySelectorAll('#recent .recent-chip')].map(b=>b.textContent), fe: document.getElementById('forecastEnd').innerText.replace(/\\n/g,' | ')})`));

  // 3. click first chip (should be SPb currently, clicking second = Москва)
  console.log('chip click:', await evalJs(`(()=>{const chips=document.querySelectorAll('#recent .recent-chip'); chips[chips.length-1].click(); return chips[chips.length-1].textContent})()`));
  for (let i = 0; i < 50; i++) { await wait(400); if (await evalJs(`!!(window.__app.st.rec && !window.__app.st.busy && window.__app.st.data && window.__app.st.data.place && window.__app.st.data.place.name==='Москва' && document.getElementById('place').value.indexOf('Москва')===0)`)) break; }
  await wait(500);
  console.log('after chip click:', await evalJs(`JSON.stringify({place: __app.st.data.place.name, recent: __app.st.recent().map(p=>p.name), chips: [...document.querySelectorAll('#recent .recent-chip')].map(b=>b.textContent)})`));

  // 4. duration change
  console.log('dur 2h:', await evalJs(`(async()=>{
    const btns=[...document.querySelectorAll('#durs button')];
    const b2=btns.find(b=>/2\\s*час/i.test(b.textContent)) || btns[3];
    b2.click(); await new Promise(r=>setTimeout(r,500));
    const fe2=document.getElementById('forecastEnd').innerText.replace(/\\n/g,' | ');
    const f2=window.__UteplinhoExtras.forecastAt();
    const b15=btns.find(b=>/15/.test(b.textContent)); b15.click(); await new Promise(r=>setTimeout(r,500));
    const fe15=document.getElementById('forecastEnd').innerText.replace(/\\n/g,' | ');
    const b3=btns.find(b=>/3\\+/.test(b.textContent)) || btns[4]; b3.click(); await new Promise(r=>setTimeout(r,500));
    const fe3=document.getElementById('forecastEnd').innerText.replace(/\\n/g,' | ');
    btns.find(b=>/1\\s*час/i.test(b.textContent) && !/2/.test(b.textContent))?.click();
    await new Promise(r=>setTimeout(r,500));
    return JSON.stringify({f2, fe2, fe15, fe3});
  })()`));

  // 5. variants & kid
  console.log('variant/kid:', await evalJs(`(async()=>{
    const v=[...document.querySelectorAll('#variants .var')].find(b=>b.dataset.v==='light'); v.click(); await new Promise(r=>setTimeout(r,400));
    const c1=window.__UteplinhoExtras.collectShare();
    const k=document.getElementById('kidOn'); if(!k.checked) k.click(); await new Promise(r=>setTimeout(r,600));
    const c2=window.__UteplinhoExtras.collectShare();
    const card=window.__UteplinhoExtras.buildCard();
    return JSON.stringify({light:{title:c1.variant.title, groups:c1.variant.groups}, kid:{who:c2.kid && c2.variant.who, kidObj:c2.kid, groups:c2.variant.groups, metaKid:c2.kid && c2.kid.age}, cardH: card && card.height});
  })()`));

  // 6. fallback without TAF
  console.log('no taf:', await evalJs(`(async()=>{
    const st=window.__app.st; const saved=st.data.taf; st.data.taf=null; st.data.live=false;
    window.__app.compute(); await new Promise(r=>setTimeout(r,400));
    const f=window.__UteplinhoExtras.forecastAt();
    const fe=document.getElementById('forecastEnd').innerText.replace(/\\n/g,' | ');
    st.data.taf=saved; st.data.live=true; window.__app.compute(); await new Promise(r=>setTimeout(r,400));
    return JSON.stringify({f, fe, restored: document.getElementById('forecastEnd').innerText.replace(/\\n/g,' | ')});
  })()`));
  ws.close();
})();
