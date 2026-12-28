/* On `/` a plain press on the logo scrolls to the top instead of reloading, so presses can add up (hare-laughs.ts). */
const link = document.querySelector<HTMLAnchorElement>('header .logo-link');
const motion = matchMedia('(prefers-reduced-motion: no-preference)');

link?.addEventListener('click', (event) => {
  if (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  event.preventDefault();
  scrollTo({ top: 0, behavior: motion.matches ? 'smooth' : 'auto' });
});

export {};
