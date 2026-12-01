// Animate the actual header into position, instead of swapping two different logos.
(() => {
  const header = document.querySelector('.portal > header');
  const apps = document.querySelector('.apps');
  const logo = header?.querySelector('.mobile-logo');
  const nav = performance.getEntriesByType('navigation')[0];
  if (!header || !apps || !logo || nav?.type === 'back_forward' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches || !header.animate) return;
  // Returning from another Blueconnect screen should show the launcher immediately.
  try { if (document.referrer && new URL(document.referrer).origin === location.origin) return; } catch {}
  const cover = document.createElement('div');
  cover.className = 'launch-cover'; cover.setAttribute('aria-hidden', 'true');
  document.body.append(cover);
  document.body.classList.add('is-launching'); apps.inert = true;
  let ended = false, animations = [];
  const finish = () => {
    if (ended) return;
    ended = true; clearTimeout(watchdog);
    animations.forEach(animation => animation.cancel());
    document.body.classList.remove('is-launching'); apps.inert = false; cover.remove();
    window.removeEventListener('resize', finish);
    window.removeEventListener('pagehide', finish);
  };
  const watchdog = setTimeout(finish, 2400);
  window.addEventListener('resize', finish, { once: true });
  window.addEventListener('pagehide', finish, { once: true });
  try {
    const box = header.getBoundingClientRect();
    const x = innerWidth / 2 - (box.left + box.width / 2);
    const y = innerHeight / 2 - (box.top + box.height / 2);
    const start = `translate(${x}px, ${y}px) scale(1.3)`;
    const movement = header.animate([
      { transform: start, offset: 0 },
      { transform: start, offset: .38 },
      { transform: 'translate(0, 0) scale(1)', offset: 1 }
    ], { duration: 1350, easing: 'cubic-bezier(.22,.7,.2,1)', fill: 'both' });
    animations.push(movement);
    animations.push(cover.animate([{ opacity: 1 }, { opacity: 0 }], {duration: 600, delay: 650, fill: 'both'}));
    animations.push(apps.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 500, delay: 850, fill: 'both' }));
    movement.finished.then(finish, finish);
  } catch { finish(); }
})();
