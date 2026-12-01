// A CSS-first opening and one live logo: image readiness never skips a cold launch.
(() => {
  const root = document.documentElement;
  const header = document.querySelector('.portal > header');
  const apps = document.querySelector('.apps');
  const logo = header?.querySelector('.mobile-logo');
  const navigation = performance.getEntriesByType('navigation')[0];
  const revealPage = () => root.classList.remove('launch-pending');
  if (!header || !apps || !logo || navigation?.type === 'back_forward' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches || !header.animate) { revealPage(); return; }
  try { if (document.referrer && new URL(document.referrer).origin === location.origin) { revealPage(); return; } } catch {}
  let ended = false, visibilityResolve;
  const animations = [];
  const initialWidth = innerWidth;
  const onResize = () => { if (Math.abs(innerWidth - initialWidth) > 2) finish(); };
  const onVisibility = () => { if (!document.hidden && visibilityResolve) { visibilityResolve(); visibilityResolve = null; } };
  const finish = () => {
    if (ended) return;
    ended = true; clearTimeout(watchdog);
    animations.forEach(animation => animation.cancel());
    apps.style.removeProperty('visibility');
    header.style.removeProperty('will-change');
    apps.inert = false; revealPage();
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pagehide', finish);
    document.removeEventListener('visibilitychange', onVisibility);
    if (visibilityResolve) visibilityResolve();
  };
  const watchdog = setTimeout(finish, 15000);
  window.addEventListener('resize', onResize);
  window.addEventListener('pagehide', finish, { once: true });
  document.addEventListener('visibilitychange', onVisibility);
  apps.style.visibility = 'hidden'; apps.inert = true;
  (async () => {
    try {
      // First installation can be slower than 1.5 seconds. Wait rather than skipping motion.
      await logo.decode();
      await document.fonts.ready;
      if (document.hidden) await new Promise(resolve => { visibilityResolve = resolve; });
      if (ended) return;
      await new Promise(resolve => requestAnimationFrame(resolve));
      if (ended) return;
      const initial = header.getBoundingClientRect();
      // All of this happens before paint: measure normal layout then apply its inverse.
      revealPage();
      const target = header.getBoundingClientRect();
      const x = initial.left + initial.width / 2 - (target.left + target.width / 2);
      const y = initial.top + initial.height / 2 - (target.top + target.height / 2);
      header.style.willChange = 'transform';
      const movement = header.animate([
        { transform: `translate(${x}px, ${y}px)` },
        { transform: 'translate(0, 0)' }
      ], { duration: 1400, delay: 500, easing: 'cubic-bezier(.45,0,.18,1)', fill: 'both' });
      animations.push(movement);
      await movement.finished;
      if (ended) return;
      const reveal = [...apps.children].map((tile, index) => tile.animate([
        { opacity: 0, transform: 'translateY(10px)' },
        { opacity: 1, transform: 'translateY(0)' }
      ], { duration: 500, delay: index * 40, easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'both' }));
      animations.push(...reveal);
      apps.style.removeProperty('visibility');
      await Promise.all(reveal.map(animation => animation.finished));
      finish();
    } catch { finish(); }
  })();
})();
