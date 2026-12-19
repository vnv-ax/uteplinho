(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const st = window.__app.st;
  const ex = window.__UteplinhoExtras;
  const out = {};
  // ensure clean recents, one city
  ex.clearRecent();
  out.recent0 = ex.recent().length;
  // type SPb, wait for fresh suggestion
  const p = document.getElementById('place');
  p.value = 'Санкт-Петербург'; p.dispatchEvent(new Event('input', { bubbles: true }));
  let btn = null;
  for (let i = 0; i < 40; i++) {
    await wait(250);
    btn = [...document.querySelectorAll('#suggest button')].find(b => /Петербург/.test(b.textContent));
    if (btn) break;
  }
  out.suggest = btn ? btn.textContent.slice(0, 60) : 'none';
  if (btn) btn.click();
  for (let i = 0; i < 60; i++) {
    await wait(300);
    if (!st.busy && st.rec && st.data && st.data.place && /Петербург/.test(st.data.place.name)) break;
  }
  await wait(400);
  out.afterSpb = { place: st.data.place.name, recent: ex.recent().map(x => x.name), chips: [...document.querySelectorAll('#recent .recent-chip')].map(b => b.textContent), stored: JSON.parse(localStorage.getItem('uteplinho.recent.v1')).map(x => x.name) };

  // click chip Москва (second)
  const chips = [...document.querySelectorAll('#recent .recent-chip')];
  const mchip = chips.find(c => /Москва/.test(c.textContent));
  if (mchip) mchip.click();
  for (let i = 0; i < 60; i++) {
    await wait(300);
    if (!st.busy && st.rec && st.data && st.data.place && st.data.place.name === 'Москва') break;
  }
  await wait(400);
  out.afterMoscow = { place: st.data.place.name, recent: ex.recent().map(x => x.name), chips: [...document.querySelectorAll('#recent .recent-chip')].map(b => b.textContent), input: document.getElementById('place').value };

  // kid mode: enable checkbox then select child
  const k = document.getElementById('kidOn');
  if (!k.checked) k.click();
  await wait(500);
  out.kidRec = !!(st.rec && st.rec.kid);
  const wb = document.querySelector('#who button[data-w="kid"]');
  if (wb) wb.click();
  await wait(500);
  const c = ex.collectShare();
  out.kidShare = { who: st.who, variantWho: c.variant.who, kid: c.kid, metaGroups: c.variant.groups, rule: c.kid && c.kid.age };
  const card = ex.buildCard();
  out.cardH = card && card.height;
  window.__kidCard = card;

  // restore adult and 1h
  const wa = document.querySelector('#who button[data-w="adult"]');
  if (wa) wa.click();
  const btns = [...document.querySelectorAll('#durs button')];
  const b1 = btns.find(b => /(^|\D)1\s*час/i.test(b.textContent) && !/2|3/.test(b.textContent));
  if (b1) b1.click();
  if (k.checked) k.click();
  await wait(500);
  return JSON.stringify(out);
})()
