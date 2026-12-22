// Мобильные улучшения: после запуска поиска (выбор города, Enter, недавние,
// «повторить») плавно показываем терминал на сцене, а по готовности — блок
// рекомендаций.
(() => {
  const mq = window.matchMedia('(max-width: 960px)');
  const place = document.getElementById('place');
  const overlay = document.getElementById('overlay');
  const stage = document.getElementById('stage');
  const right = document.getElementById('right');
  if (!overlay || !stage || !right) return;

  let pending = false;
  let userScrolled = false;

  const onUserScroll = () => { if (pending) userScrolled = true; };
  window.addEventListener('touchmove', onUserScroll, { passive: true });
  window.addEventListener('wheel', onUserScroll, { passive: true });

  const supported = 'scrollIntoView' in stage;

  const busy = () => {
    const app = window.__app;
    return !!(app && app.st && app.st.busy);
  };

  const check = () => {
    if (!pending) return;
    if (!overlay.hidden && overlay.querySelector('#ovRetry') && !busy()) {
      pending = false;
      return;
    }
    if (overlay.hidden && !busy()) {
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

  const onSearchStart = () => {
    if (!mq.matches || !supported) return;
    const ae = document.activeElement;
    if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) ae.blur();

    pending = true;
    userScrolled = false;

    requestAnimationFrame(() => {
      stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    setTimeout(check, 200);
  };

  // Выбор подсказки, «повторить» и недавний город — обычные клики по кнопкам.
  document.addEventListener('click', (e) => {
    if (!mq.matches) return;
    const btn = e.target && e.target.closest ? e.target.closest('button') : null;
    if (!btn) return;
    if (
      btn.closest('#suggest') ||
      btn.id === 'ovRetry' ||
      btn.classList.contains('recent-chip')
    ) onSearchStart();
  });

  // Enter в поле населённого пункта — запускает поиск.
  if (place) {
    place.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') onSearchStart();
    });
  }
})();
