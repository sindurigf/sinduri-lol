/*
 * The hare laughs: three presses on the logo within a second wobble its tile and
 * show a "HA HA HA" bubble. Loaded on demand from the logo on `/` only.
 */
const PRESSES = 3;
const WINDOW_MS = 1000;
const WOBBLE_MS = 1000;
const BUBBLE_MS = 2000;
const WOBBLE_DEG = [0, -10, 9, -7, 5, -3, 0];
const BUBBLE_TEXT = 'HA HA HA';

const link = document.querySelector<HTMLAnchorElement>(
  'header .logo-link[data-on-demand]',
);
const tile = link?.querySelector<HTMLElement>('.logo-tile');
const motion = matchMedia('(prefers-reduced-motion: no-preference)');

const showBubble = (host: HTMLElement): void => {
  const bubble = document.createElement('span');
  bubble.className = 'hare-bubble';
  bubble.setAttribute('aria-hidden', 'true');
  bubble.textContent = BUBBLE_TEXT;
  host.append(bubble);
  setTimeout(() => bubble.remove(), BUBBLE_MS);
};

const laugh = (host: HTMLElement, target: HTMLElement): void => {
  if (host.querySelector('.hare-bubble')) return;
  showBubble(host);
  if (!motion.matches) return;
  /* The tile's resting turn is the `rotate-3` class: the wobble adds to it. */
  const rest = parseFloat(getComputedStyle(target).rotate) || 0;
  target.animate(
    WOBBLE_DEG.map((deg) => ({ rotate: `${rest + deg}deg` })),
    { duration: WOBBLE_MS, easing: 'ease-in-out' },
  );
};

if (link && tile) {
  let presses: number[] = [];
  link.addEventListener('on-demand', () => {
    const now = performance.now();
    presses = [...presses.filter((at) => now - at < WINDOW_MS), now];
    if (presses.length < PRESSES) return;
    presses = [];
    laugh(link, tile);
  });
}

export {};
