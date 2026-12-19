(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const st = window.__app.st;
  const ex = window.__UteplinhoExtras;
  const out = {};
  const icon = document.querySelector('link[rel="icon"]');
  out.icon = icon && icon.getAttribute('href');
  out.iconLoaded = await new Promise(res => { const im = new Image(); im.onload = () => res(im.naturalWidth + 'x' + im.naturalHeight); im.onerror = () => res('error'); im.src = 'favicon.png'; });
  ex.clearRecent();
  async function pick(city, re) {
    const p = document.getElementById('place');
    p.value = city; p.dispatchEvent(new Event('input', { bubbles: true }));
    for (let i = 0; i < 50; i++) {
      await wait(250);
      const ok = await eval((s) => { const st = window.__app.st; return !!(st.suggestions && st.suggestions[0] && new RegExp(s).test(st.suggestions[0].name) && !document.getElementById('suggest').hidden); }, re.source);
      if (ok) break;
    }
    const clicked = await eval(() => { const b = document.querySelector('#suggest button[data-i="0"]'); if (b) { const t = b.textContent.slice(0, 40); b.click(); return t; } return 'none'; });
    for (let i = 0; i < 60; i++) {
      await wait(300);
      const done = await eval(() => { const st = window.__app.st; return !st.busy && !!st.rec && !!st.data && !!st.data.place; });
      if (done) break;
    }
    await wait(400);
    return clicked;
  }
  function eval(fn, arg) { return Promise.resolve(window.__evalTmp ? null : null); }
  // simpler inline polling helpers using eval via Function not needed; use direct loops
  async function addCity(city, re) {
    const p = document.getElementById('place');
    p.value = city; p.dispatchEvent(new Event('input', { bubbles: true }));
    for (let i = 0; i < 50; i++) {
      await wait(250);
      const s = st.suggestions;
      if (s && s[0] && re.test(s[0].name) && !document.getElementById('suggest').hidden) break;
    }
    const b = document.querySelector('#suggest button[data-i="0"]');
    if (b) b.click();
    for (let i = 0; i < 60; i++) {
      await wait(300);
      if (!st.busy && st.rec && st.data && st.data.place && re.test(st.data.place.name) && document.getElementById('place').value.indexOf(st.data.place.name) === 0) break;
    }
    await wait(400);
  }
  await addCity('Москва', /Москва/);
  out.first = { place: st.data.place.name, recent: ex.recent().map(x => x.name), chips: [...document.querySelectorAll('#recent .recent-chip')].map(b => b.textContent) };
  await addCity('Санкт-Петербург', /Петербург/);
  out.second = { place: st.data.place.name, recent: ex.recent().map(x => x.name), chips: [...document.querySelectorAll('#recent .recent-chip')].map(b => b.textContent) };
  // click Москва chip
  const mchip = [...document.querySelectorAll('#recent .recent-chip')].find(c => /Москва/.test(c.textContent));
  if (mchip) mchip.click();
  for (let i = 0; i < 60; i++) {
    await wait(300);
    if (!st.busy && st.rec && st.data && st.data.place && st.data.place.name === 'Москва') break;
  }
  await wait(500);
  out.afterChip = { place: st.data.place.name, input: document.getElementById('place').value, recent: ex.recent().map(x => x.name), chips: [...document.querySelectorAll('#recent .recent-chip')].map(b => b.textContent), stored: JSON.parse(localStorage.getItem('uteplinho.recent.v1')).map(x => x.name) };
  return JSON.stringify(out);
})()
