/*
 * Curtain Call: the first time a deck reaches its last slide, a copy of the
 * logo rabbit steps into the slide's bottom corner and bows, a THE END button
 * drops on it, lifts, and the rabbit pops up dizzy and leaves. Decoration
 * only; slideshow.ts loads this file and dispatches the event on the slide.
 */
import { CURTAIN_CALL_EVENT } from '../lib/curtain-call';

const REDUCED_MOTION = matchMedia('(prefers-reduced-motion: reduce)');
const TOTAL_MS = 4500;

/* Milestones in ms from the start; every keyframe below is placed by them. */
const ENTER_END = 520;
const SETTLE_END = 660;
const LEAN_BACK_END = 860;
const BOW_DOWN_END = 1500;
const BOW_HOLD_END = 1760;
const BOW_UP_END = 2000;
const DROP_START = 1840;
const IMPACT = 2160;
const HOLD_END = 3100;
const LIFT_DIP_END = 3180;
const LIFT_END = 3520;
const POP_END = 3500;
const DIZZY_END = 4060;
const EXIT_END = TOTAL_MS;

/* Rabbit height as a share of the slide's height, clamped in px. */
const RABBIT_SHARE = 0.2;
const RABBIT_MIN = 48;
const RABBIT_MAX = 140;
/* Rabbit width over height, from the logo art. */
const FALLBACK_ASPECT = 0.8;
/* Gap from the slide's inner edge, as a share of the rabbit's height. */
const INSET_SHARE = 0.25;
/* Button width and height as multiples of the rabbit's height. */
const BUTTON_WIDTH = 2.2;
const BUTTON_HEIGHT = 0.62;
/* Font size as a share of the button's height. */
const BUTTON_FONT = 0.36;
/* Height of the flattened rabbit, as a share of its height. */
const FLAT = 0.18;
const FLAT_WIDE = 1.55;
/* Bow depth in degrees, and the lean back before it. */
const BOW_DEG = 62;
const LEAN_DEG = 7;
/* Hop height while stepping in and out, as a share of the rabbit's height. */
const HOP_SHARE = 0.35;
/* The exit is one bigger hop. */
const EXIT_HOP = 1.4;
const ARC_STEPS = 16;
/* Dizzy sway in degrees, damped over its swings. */
const DIZZY_DEG = 12;
const DIZZY_SWINGS = 4;

type Corner = 'right' | 'left';
type Box = { left: number; top: number; right: number; bottom: number };

let played = false;
let running: { stop: () => void } | undefined;

const timed = (frames: [number, Keyframe][]): Keyframe[] =>
  frames.map(([ms, frame]) => ({ ...frame, offset: ms / TOTAL_MS }));

const overlaps = (a: Box, b: Box): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/* The slide's text, measured relative to its padding box. */
const textBoxes = (slide: HTMLElement): Box[] => {
  const origin = slide.getBoundingClientRect();
  const left = origin.left + slide.clientLeft;
  const top = origin.top + slide.clientTop;
  return [...slide.children].flatMap((child) =>
    [...child.getClientRects()].map((rect) => ({
      left: rect.left - left,
      top: rect.top - top + slide.scrollTop,
      right: rect.right - left,
      bottom: rect.bottom - top + slide.scrollTop,
    })),
  );
};

/* A hop along the floor: x linear, y a sine arc, sampled so the steps read as a curve. */
const hop = (fromX: number, toX: number, height: number, hops: number) =>
  Array.from({ length: ARC_STEPS + 1 }, (_, step) => {
    const t = step / ARC_STEPS;
    const y = -height * Math.abs(Math.sin(Math.PI * hops * t));
    return { t, translate: `${fromX + (toX - fromX) * t}px ${y}px` };
  });

const build = (slide: HTMLElement, logo: HTMLImageElement) => {
  const width = slide.clientWidth;
  const height = slide.clientHeight;
  const rabbitH = Math.min(
    Math.max(height * RABBIT_SHARE, RABBIT_MIN),
    RABBIT_MAX,
  );
  const aspect = logo.naturalHeight
    ? logo.naturalWidth / logo.naturalHeight
    : FALLBACK_ASPECT;
  const rabbitW = rabbitH * aspect;
  const inset = rabbitH * INSET_SHARE;
  const buttonW = rabbitH * BUTTON_WIDTH;
  const buttonH = rabbitH * BUTTON_HEIGHT;
  const floor = slide.scrollTop + height - inset;

  const placeFor = (corner: Corner) => {
    const reach = (buttonW - rabbitW) / 2 + inset;
    const rabbitLeft = corner === 'right' ? width - reach - rabbitW : reach;
    return { corner, rabbitLeft };
  };
  const texts = textBoxes(slide);
  const place = (['right', 'left'] as const)
    .map(placeFor)
    .find(({ rabbitLeft }) => {
      const centre = rabbitLeft + rabbitW / 2;
      const area = {
        left: centre - buttonW / 2,
        right: centre + buttonW / 2,
        top: floor - rabbitH,
        bottom: floor,
      };
      return !texts.some((box) => overlaps(area, box));
    });
  if (!place) return undefined;
  return { rabbitH, rabbitW, buttonW, buttonH, floor, ...place };
};

const run = (slide: HTMLElement): void => {
  const logo = document.querySelector<HTMLImageElement>('.logo-rabbit');
  if (played || running || REDUCED_MOTION.matches || !logo) return;
  played = true;
  const plan = build(slide, logo);
  if (!plan) return;
  const { rabbitH, rabbitW, buttonW, buttonH, corner, rabbitLeft } = plan;
  const floor = plan.floor - slide.scrollTop;
  /* Toward the slide's middle is forward: the bow leans that way. */
  const bowSign = corner === 'right' ? -1 : 1;

  const stage = document.createElement('div');
  stage.className = 'curtain-call print:hidden';
  stage.setAttribute('aria-hidden', 'true');
  /* Beside the slide, not in it: its children are content that must clear the full-screen controls. */
  const frame = slide.getBoundingClientRect();
  Object.assign(stage.style, {
    position: 'fixed',
    left: `${frame.left + slide.clientLeft}px`,
    top: `${frame.top + slide.clientTop}px`,
    width: `${slide.clientWidth}px`,
    height: `${slide.clientHeight}px`,
    overflow: 'hidden',
    pointerEvents: 'none',
    zIndex: '1',
  });

  const rabbit = document.createElement('div');
  Object.assign(rabbit.style, {
    position: 'absolute',
    left: `${rabbitLeft}px`,
    top: `${floor - rabbitH}px`,
    width: `${rabbitW}px`,
    height: `${rabbitH}px`,
  });
  const body = logo.cloneNode() as HTMLImageElement;
  body.removeAttribute('class');
  body.alt = '';
  Object.assign(body.style, {
    display: 'block',
    width: '100%',
    height: '100%',
    maxWidth: 'none',
    transformOrigin: '50% 100%',
  });
  rabbit.append(body);

  const button = document.createElement('div');
  button.textContent = 'THE END';
  const buttonTop = floor - rabbitH * FLAT - buttonH;
  Object.assign(button.style, {
    position: 'absolute',
    left: `${rabbitLeft + rabbitW / 2 - buttonW / 2}px`,
    top: `${buttonTop}px`,
    width: `${buttonW}px`,
    height: `${buttonH}px`,
    display: 'grid',
    placeItems: 'center',
    boxSizing: 'border-box',
    background: 'var(--color-gold)',
    color: 'var(--color-gold-text)',
    border: 'var(--block-edge) solid var(--color-gold-border)',
    boxShadow: 'var(--shadow-brick)',
    fontWeight: 'var(--font-weight-black)',
    letterSpacing: 'var(--tracking-label)',
    fontSize: `${buttonH * BUTTON_FONT}px`,
    lineHeight: '1',
    whiteSpace: 'nowrap',
    transformOrigin: '50% 100%',
    translate: `0 ${-(buttonTop + buttonH * 2)}px`,
  });

  stage.append(rabbit, button);
  slide.after(stage);

  /* Just past the slide's edge on the rabbit's side: where it enters from and leaves to. */
  const edgeX =
    corner === 'right'
      ? slide.clientWidth - rabbitLeft
      : -(rabbitLeft + rabbitW);
  const hopH = rabbitH * HOP_SHARE;

  const moveFrames = timed([
    ...hop(edgeX, 0, hopH, 2).map(
      ({ t, translate }) =>
        [t * ENTER_END, { translate }] as [number, Keyframe],
    ),
    [DIZZY_END, { translate: '0px 0px' }],
    ...hop(0, edgeX, hopH * EXIT_HOP, 1)
      .slice(1)
      .map(
        ({ t, translate }) =>
          [DIZZY_END + t * (EXIT_END - DIZZY_END), { translate }] as [
            number,
            Keyframe,
          ],
      ),
  ]);

  const flat = `scale(${FLAT_WIDE}, ${FLAT})`;
  const dizzy = Array.from({ length: DIZZY_SWINGS }, (_, swing) => {
    const ms =
      POP_END + ((swing + 1) * (DIZZY_END - POP_END)) / (DIZZY_SWINGS + 1);
    const deg = DIZZY_DEG * (swing % 2 ? -1 : 1) * (1 - swing / DIZZY_SWINGS);
    return [ms, { transform: `rotate(${deg}deg)`, easing: 'ease-in-out' }] as [
      number,
      Keyframe,
    ];
  });
  const bodyFrames = timed([
    [0, { transform: 'none' }],
    [ENTER_END - 60, { transform: 'none', easing: 'ease-out' }],
    [ENTER_END, { transform: 'scale(1.15, 0.85)', easing: 'ease-out' }],
    [SETTLE_END, { transform: 'none', easing: 'ease-in-out' }],
    [
      LEAN_BACK_END,
      {
        transform: `rotate(${-bowSign * LEAN_DEG}deg) scale(0.97, 1.03)`,
        easing: 'ease-in-out',
      },
    ],
    [
      BOW_DOWN_END,
      { transform: `rotate(${bowSign * BOW_DEG}deg) scale(1.04, 0.94)` },
    ],
    [
      BOW_HOLD_END,
      {
        transform: `rotate(${bowSign * BOW_DEG}deg) scale(1.04, 0.94)`,
        easing: 'ease-out',
      },
    ],
    [BOW_UP_END, { transform: 'scale(0.96, 1.05)' }],
    [IMPACT - 20, { transform: 'scale(0.96, 1.05)', easing: 'ease-out' }],
    [IMPACT + 70, { transform: flat }],
    [HOLD_END, { transform: flat }],
    [
      LIFT_DIP_END,
      {
        transform: `scale(${FLAT_WIDE * 1.05}, ${FLAT * 0.9})`,
        easing: 'ease-out',
      },
    ],
    [
      LIFT_DIP_END + 160,
      { transform: 'scale(0.82, 1.25)', easing: 'ease-in-out' },
    ],
    [
      LIFT_DIP_END + 260,
      { transform: 'scale(1.08, 0.92)', easing: 'ease-in-out' },
    ],
    [POP_END, { transform: 'none', easing: 'ease-in-out' }],
    ...dizzy,
    [DIZZY_END, { transform: 'scale(1.12, 0.88)', easing: 'ease-out' }],
    [DIZZY_END + 120, { transform: 'scale(0.92, 1.1)' }],
    [EXIT_END, { transform: 'scale(0.92, 1.1)' }],
  ]);

  const high = `0 ${-(buttonTop + buttonH * 2)}px`;
  const buttonFrames = timed([
    [0, { translate: high, transform: 'none' }],
    [
      DROP_START,
      {
        translate: high,
        transform: 'scale(0.94, 1.08)',
        easing: 'cubic-bezier(0.55, 0, 1, 0.45)',
      },
    ],
    [
      IMPACT,
      { translate: '0 0', transform: 'scale(0.94, 1.08)', easing: 'ease-out' },
    ],
    [
      IMPACT + 70,
      {
        translate: '0 0',
        transform: 'scale(1.1, 0.86)',
        easing: 'ease-in-out',
      },
    ],
    [
      IMPACT + 190,
      {
        translate: '0 0',
        transform: 'scale(0.98, 1.03)',
        easing: 'ease-in-out',
      },
    ],
    [IMPACT + 300, { translate: '0 0', transform: 'none' }],
    [HOLD_END, { translate: '0 0', transform: 'none', easing: 'ease-out' }],
    [
      LIFT_DIP_END,
      {
        translate: `0 ${buttonH * 0.08}px`,
        transform: 'scale(1.04, 0.95)',
        easing: 'cubic-bezier(0.5, 0, 0.75, 0)',
      },
    ],
    [LIFT_END, { translate: high, transform: 'scale(0.95, 1.06)' }],
    [TOTAL_MS, { translate: high, transform: 'none' }],
  ]);

  const timing = { duration: TOTAL_MS, fill: 'forwards' } as const;
  const animations = [
    rabbit.animate(moveFrames, timing),
    body.animate(bodyFrames, timing),
    button.animate(buttonFrames, timing),
  ];
  const leave = new MutationObserver(() => {
    if (!slide.hasAttribute('data-current')) stop();
  });
  const stop = (): void => {
    animations.forEach((animation) => animation.cancel());
    stage.remove();
    leave.disconnect();
    slide.removeEventListener('scroll', stop);
    removeEventListener('beforeprint', stop);
    removeEventListener('resize', stop);
    document.removeEventListener('fullscreenchange', stop);
    REDUCED_MOTION.removeEventListener('change', stop);
    running = undefined;
  };
  running = { stop };
  leave.observe(slide, { attributeFilter: ['data-current'] });
  slide.addEventListener('scroll', stop);
  /* Sizes are measured once, so a new frame size or print ends the run. */
  addEventListener('beforeprint', stop);
  addEventListener('resize', stop);
  document.addEventListener('fullscreenchange', stop);
  REDUCED_MOTION.addEventListener('change', stop);
  Promise.all(animations.map((animation) => animation.finished)).then(
    stop,
    () => {
      /* Cancelled by stop(), which has already cleaned up. */
    },
  );
};

document.addEventListener(CURTAIN_CALL_EVENT, (event) => {
  if (event.target instanceof HTMLElement) run(event.target);
});
