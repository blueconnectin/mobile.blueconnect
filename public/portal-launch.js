// Prepare the image and initial transform before revealing the single live header.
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
  let ended = false, readyTimer;
  const animations = [];
  const initialWidth = innerWidth;
  const onResize = () => { if (Math.abs(innerWidth - initialWidth) > 2) finish(); };
  const finish = () => {
    if (ended) return;
    ended = true;
    clearTimeout(watchdog); clearTimeout(readyTimer);
    animations.forEach(animation => animation.cancel());
    apps.style.removeProperty('visibility');
    header.style.removeProperty('will-change');
    apps.inert = false;
    revealPage();
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pagehide', finish);
  };
  const watchdog = setTimeout(finish, 5500);
  window.addEventListener('resize', onResize);
  window.addEventListener('pagehide', finish, { once: true });
  apps.style.visibility = 'hidden'; apps.inert = true;
  const open = async () => {
    try {
      const ready = await Promise.race([
        logo.decode().then(() => true, () => false),
        new Promise(resolve => { readyTimer = setTimeout(() => resolve(false), 1500); })
      ]);
      clearTimeout(readyTimer);
      if (ended) return;
      if (!ready || document.hidden) { finish(); return; }
      // Defer geometry until loaded images/fonts have settled; CSS kept the final header off-screen.
      await document.fonts.ready;
      if (ended) return;
      const box = header.getBoundingClientRect();
      const x = innerWidth / 2 - (box.left + box.width / 2);
      const y = innerHeight / 2 - (box.top + box.height / 2);
      header.style.willChange = 'transform';
      const movement = header.animate([
        { transform: `translate(${x}px, ${y}px) scale(1.3)` },
        { transform: 'translate(0, 0) scale(1)' }
      ], { duration: 1400, delay: 400, easing: 'cubic-bezier(.45,0,.18,1)', fill: 'both' });
      animations.push(movement);
      // The filled animation is in place before removing the initial visibility guard.
      revealPage();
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
  };
  open();
})();
