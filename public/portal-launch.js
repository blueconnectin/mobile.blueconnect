// One header, one background: complete logo travel before revealing launcher tiles.
(() => {
  const header = document.querySelector('.portal > header');
  const apps = document.querySelector('.apps');
  const logo = header?.querySelector('.mobile-logo');
  const navigation = performance.getEntriesByType('navigation')[0];
  if (!header || !apps || !logo || navigation?.type === 'back_forward' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches || !header.animate) return;
  try { if (document.referrer && new URL(document.referrer).origin === location.origin) return; } catch {}
  let ended = false;
  const animations = [];
  const initialWidth = innerWidth, initialHeight = innerHeight;
  const onResize = () => {
    if (Math.abs(innerWidth - initialWidth) > 2 || Math.abs(innerHeight - initialHeight) > 160) finish();
  };
  const finish = () => {
    if (ended) return;
    ended = true;
    clearTimeout(watchdog);
    animations.forEach(animation => animation.cancel());
    apps.style.removeProperty('visibility');
    apps.inert = false;
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pagehide', finish);
  };
  const watchdog = setTimeout(finish, 4000);
  window.addEventListener('resize', onResize);
  window.addEventListener('pagehide', finish, { once: true });
  apps.style.visibility = 'hidden';
  apps.inert = true;
  const open = async () => {
    try {
      const box = header.getBoundingClientRect();
      const x = innerWidth / 2 - (box.left + box.width / 2);
      const y = innerHeight / 2 - (box.top + box.height / 2);
      const movement = header.animate([
        { transform: `translate(${x}px, ${y}px) scale(1.3)` },
        { transform: 'translate(0, 0) scale(1)' }
      ], { duration: 1400, delay: 350, easing: 'cubic-bezier(.45,0,.18,1)', fill: 'both' });
      animations.push(movement);
      await movement.finished;
      if (ended) return;
      // Header now rests at its final position; menu cannot overlap its travel.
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
