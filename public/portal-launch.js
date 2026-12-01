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
  const initialWidth = innerWidth, initialHeight = innerHeight;
  const onResize = () => { if (Math.abs(innerWidth - initialWidth) > 2 || Math.abs(innerHeight - initialHeight) > 160) finish(); };
  const finish = () => {
    if (ended) return;
    ended = true; clearTimeout(watchdog);
    animations.forEach(animation => animation.cancel());
    document.body.classList.remove('is-launching'); apps.inert = false; cover.remove();
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pagehide', finish);
  };
  const watchdog = setTimeout(finish, 3600);
  window.addEventListener('resize', onResize);
  window.addEventListener('pagehide', finish, { once: true });
  try {
    const box = header.getBoundingClientRect();
    const x = innerWidth / 2 - (box.left + box.width / 2);
    const y = innerHeight / 2 - (box.top + box.height / 2);
    const start = `translate(${x}px, ${y}px) scale(1.3)`;
    // Hold and travel have separate timing: easing must not compress the actual movement.
    const movement = header.animate([
      { transform: start },
      { transform: 'translate(0, 0) scale(1)' }
    ], { duration: 1600, delay: 500, easing: 'cubic-bezier(.45,0,.18,1)', fill: 'both' });
    animations.push(movement);
    animations.push(cover.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 1300, delay: 700, easing: 'ease-in-out', fill: 'both'
    }));
    // Keep the menu hidden until individual icons are ready; reveal them with a small stagger.
    animations.push(apps.animate([{ opacity: 1 }, { opacity: 1 }], {duration: 2300, fill: 'both'}));
    [...apps.children].forEach((tile, index) => {
      animations.push(tile.animate([
        { opacity: 0, transform: 'translateY(16px) scale(.97)' },
        { opacity: 1, transform: 'translateY(0) scale(1)' }
      ], { duration: 700, delay: 1350 + index * 45, easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'both' }));
    });
    // Remove animation layers only after every element reaches its final position.
    Promise.all(animations.map(animation => animation.finished)).then(finish, finish);
  } catch { finish(); }
})();
