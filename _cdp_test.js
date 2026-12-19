// CDP-тест страницы: тема air, заполнение формы, запрос погоды, клик по одежде.
const fs = require('fs');

async function main() {
  let list;
  for (let i = 0; i < 40; i++) {
    try { list = await (await fetch('http://127.0.0.1:9222/json')).json(); if (list.length) break; } catch (e) {}
    await new Promise(r => setTimeout(r, 300));
  }
  const target = list.find(t => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let id = 0; const pending = new Map();
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  };
  await new Promise(r => ws.onopen = r);
  const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJs = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result && r.result.exceptionDetails) console.log('EVAL ERR', JSON.stringify(r.result.exceptionDetails).slice(0, 400));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.navigate', { url: 'http://127.0.0.1:8080/index.html' });
  await new Promise(r => setTimeout(r, 1500));
  await evalJs(`localStorage.setItem('uteplinho.theme','air'); location.reload(); true`);
  await new Promise(r => setTimeout(r, 2500));
  console.log('theme:', await evalJs(`document.documentElement.getAttribute('data-theme')`));
  console.log('doll visible:', await evalJs(`!document.getElementById('doll-section').hidden`));

  // заполняем форму
  const res = await evalJs(`(async () => {
    const place = document.getElementById('place');
    place.value = 'Москва';
    place.dispatchEvent(new Event('input', { bubbles: true }));
    place.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise(r => setTimeout(r, 1200));
    const go = document.getElementById('go');
    go.click();
    return 'clicked';
  })()`);
  console.log('form:', res);
  await new Promise(r => setTimeout(r, 9000));
  console.log('outfit items:', await evalJs(`document.querySelectorAll('#outfit .item').length`));
  console.log('headline:', await evalJs(`(document.getElementById('headline').textContent||'').slice(0,120)`));
  console.log('stats:', await evalJs(`(document.getElementById('hudTL')||{}).textContent||''`));

  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  fs.writeFileSync('_air_full.png', Buffer.from(shot.result.data, 'base64'));

  const dims = await evalJs(`JSON.stringify({w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight})`);
  console.log('dims:', dims);

  // клик по вещи (одеваем куклу)
  await evalJs(`(() => { const it = document.querySelector('#outfit .item'); if (it) it.click(); return true; })()`);
  await new Promise(r => setTimeout(r, 400));
  console.log('doll clothes:', await evalJs(`document.getElementById('doll-clothes').innerHTML.length`));

  const shot2 = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  fs.writeFileSync('_air_full2.png', Buffer.from(shot2.result.data, 'base64'));

  // мобильная ширина
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise(r => setTimeout(r, 600));
  const shot3 = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  fs.writeFileSync('_air_mobile.png', Buffer.from(shot3.result.data, 'base64'));
  console.log('mobile overflow:', await evalJs(`document.documentElement.scrollWidth + ' > ' + window.innerWidth`));

  // терминальная тема
  await send('Emulation.clearDeviceMetricsOverride');
  await evalJs(`localStorage.setItem('uteplinho.theme','terminal'); location.reload(); true`);
  await new Promise(r => setTimeout(r, 2500));
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await new Promise(r => setTimeout(r, 500));
  const shot4 = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('_terminal.png', Buffer.from(shot4.result.data, 'base64'));

  ws.close();
  process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });
