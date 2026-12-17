// Мобильные улучшения: после нажатия «Показать, надеваем» плавно показываем
// терминал на сцене, а по готовности — блок рекомендаций.
(() => {
  const mq = window.matchMedia('(max-width: 960px)');
  const go = document.getElementById('go');
  const overlay = document.getElementById('overlay');
  const stage = document.getElementById('stage');
  const right = document.getElementById('right');
  if (!go || !overlay || !stage || !right) return;

  let pending = false;
  let userScrolled = false;

  const onUserScroll = () => { if (pending) userScrolled = true; };
  window.addEventListener('touchmove', onUserScroll, { passive: true });
  window.addEventListener('wheel', onUserScroll, { passive: true });

  const go_supported = 'scrollIntoView' in stage;

  go.addEventListener('click', () => {
    if (!mq.matches || !go_supported) return;
    const ae = document.activeElement;
    if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) ae.blur();

    pending = true;
    userScrolled = false;

    requestAnimationFrame(() => {
      stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    const check = () => {
      if (!pending) return;
      if (!overlay.hidden && overlay.querySelector('#ovRetry') && !go.disabled) {
        pending = false;
        return;
      }
      if (overlay.hidden && !go.disabled) {
        pending = false;
        setTimeout(() => {
          if (mq.matches && !userScrolled) {
            right.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 300);
        return;
      }
      setTimeout(check, 150);
    };
    setTimeout(check, 200);
  });
})();
