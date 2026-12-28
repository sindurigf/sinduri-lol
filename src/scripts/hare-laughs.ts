/*
 * The hare laughs: three presses on the logo within a second roll its tile one
 * turn sideways and back. Loaded on demand from the logo on `/` only.
 */
const PRESSES = 3;
const WINDOW_MS = 1000;
const ROLL_MS = 3000;
const ROLL_PX = 70;
const SQUASH = 'translateY(3px) scale(1.08, 0.92)';
const LANDING_SQUASH = 'scale(1.1, 0.88)';

const away = `translateX(${ROLL_PX}px) rotate(360deg)`;
/* Offsets are fractions of ROLL_MS: squash, roll out, land, pause, roll home. */
const ROLL_FRAMES: Keyframe[] = [
  { offset: 0, transform: 'none' },
  { offset: 0.08, transform: 'none' },
  { offset: 0.14, transform: SQUASH },
  { offset: 0.4, transform: away },
  { offset: 0.46, transform: `${away} ${LANDING_SQUASH}` },
  { offset: 0.52, transform: away },
  { offset: 0.58, transform: away },
  { offset: 0.84, transform: 'translateX(0) rotate(0deg)' },
  { offset: 1, transform: 'none' },
];

const link = document.querySelector<HTMLAnchorElement>(
  'header .logo-link[data-on-demand]',
);
const tile = link?.querySelector<HTMLElement>('.logo-tile');
const motion = matchMedia('(prefers-reduced-motion: no-preference)');

let rolling: Animation | undefined;

/* Not `getAnimations()`: the tile's hover and press transitions run on every click. */
const roll = (target: HTMLElement): void => {
  if (!motion.matches || rolling?.playState === 'running') return;
  rolling = target.animate(ROLL_FRAMES, {
    duration: ROLL_MS,
    easing: 'ease-in-out',
  });
};

if (link && tile) {
  let presses: number[] = [];
  link.addEventListener('on-demand', () => {
    const now = performance.now();
    presses = [...presses.filter((at) => now - at < WINDOW_MS), now];
    if (presses.length < PRESSES) return;
    presses = [];
    roll(tile);
  });
}

export {};
