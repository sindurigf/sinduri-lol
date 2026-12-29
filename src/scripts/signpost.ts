/*
 * Lost at the Signpost: on the 404 page the rabbit runs past a signpost on the
 * Cheshire Cat's card, spins its boards, and sits down. Under reduced motion it
 * sits there from the start. Loaded by src/scripts/on-view.ts.
 */
import { clamp } from '../lib/small-world/math';
import { place, smiling } from '../lib/small-world/moves';
import { closed, roundBox, shape } from '../lib/small-world/paint';
import { createRabbit } from '../lib/small-world/rabbit';
import { createWalk, type Stop } from '../lib/small-world/walk';
import { playShow, showPoses, type Frame } from './show';

/* At most 5 seconds: longer needs a pause control (SC 2.2.2). */
const SECONDS = 5;
const SEATED = 4.1;
const TALL = 150;
const HOP_SECONDS = 0.36;
const REST = 5;
const POST_TALL = 364;
const STAGE_TALL = 395;
/** Units from the post to the seat on its left and to the turn on its right. */
const SEAT = { wide: -149, narrow: -149 } as const;
const TURN = { wide: 135, narrow: 135 } as const;
const OUTSIDE = 80;
/** Units the scene needs beside the White Rabbit's card, and on a phone. */
const ROOM = { wide: 520, narrow: 440 } as const;
const NARROW_SCALE = 0.62;
/** Units between the White Rabbit's card and the seat. */
const SEAT_ROOM = 102;
const FACE_STEP = 0.005;

/** Word, height, the way it points, and turns of half a circle per pass. */
const BOARDS = [
  ['HOME', -330, 1, 4],
  ['BLOG', -272, -1, 5],
  ['ABOUT', -214, 1, 3],
] as const;

const canvas = document.querySelector<HTMLCanvasElement>('.signpost');
const cat = canvas?.parentElement;
const whiteRabbit = cat?.previousElementSibling;
const sideBySide = matchMedia('(width >= 64rem)');

const measure = () => {
  const card = cat!.getBoundingClientRect();
  const beside = sideBySide.matches;
  const left = beside
    ? whiteRabbit!.getBoundingClientRect().right
    : card.left + cat!.clientLeft;
  const room = card.right - left;
  const scale = beside
    ? Math.min(1, room / ROOM.wide)
    : Math.min(NARROW_SCALE, room / ROOM.narrow);
  const post = beside
    ? (SEAT_ROOM - SEAT.wide) * scale
    : room / 2 - ((SEAT.narrow + TURN.narrow) / 2) * scale;
  canvas!.style.left = `${left - card.left - cat!.clientLeft}px`;
  canvas!.style.visibility = 'visible';
  return {
    scale,
    post,
    width: document.documentElement.clientWidth - left,
    height: STAGE_TALL * scale,
  };
};

const start = async (): Promise<void> => {
  if (!canvas || !whiteRabbit) return;
  const poses = await showPoses();
  let at = measure();
  const from = (at.width - at.post) / at.scale + OUTSIDE;
  const size = sideBySide.matches ? 'wide' : 'narrow';
  const seat = SEAT[size];
  const turn = TURN[size];
  const stops: Stop[] = [
    { x: from, y: 0, rest: 0.1 },
    { x: turn, y: 0, rest: 0.1 },
    { x: seat, y: 0, rest: 0.25 },
    { x: turn + 5, y: 0, rest: 0.25 },
    { x: seat, y: 0, rest: REST },
    { x: seat + TALL, y: 0, rest: 0.1 },
    { x: seat + 2 * TALL, y: 0, rest: 0.1 },
  ];
  const run = stops.slice(0, stops.findIndex(({ rest }) => rest === REST) + 1);
  const far = run
    .slice(1)
    .reduce((sum, { x }, i) => sum + Math.abs(x - run[i]!.x), 0);
  const still = run.slice(0, -1).reduce((sum, { rest }) => sum + rest, 0);
  const walk = createWalk(
    stops,
    far / (SEATED - still - HOP_SECONDS * (run.length - 1)),
  );
  const step = (t: number) => walk.at(clamp(t, 0, SECONDS));

  const passes: { t: number; face: number }[] = [];
  for (let t = FACE_STEP; t < SEATED; t += FACE_STEP) {
    const now = step(t);
    if (step(t - FACE_STEP).x * now.x < 0) passes.push({ t, face: now.face });
  }
  const spin = SECONDS - (passes.at(-1)?.t ?? 0);
  const family = getComputedStyle(document.body).fontFamily;

  playShow({
    canvas,
    seconds: SECONDS,
    keep: true,
    layout: (): Frame => {
      at = measure();
      return { ...at, x: at.post, y: at.height };
    },
    prepare: (colors) => {
      const rabbit = createRabbit(poses, colors);
      const board =
        (t: number, [word, y, side, halves]: (typeof BOARDS)[number]) =>
        (g: CanvasRenderingContext2D) => {
          const turn = passes.reduce((sum, pass) => {
            const left = 1 - clamp((t - pass.t) / spin);
            return sum + pass.face * Math.PI * halves * (1 - left ** 3);
          }, 0);
          const wide = Math.cos(turn) * side;
          place(g, 0, y, 0, wide, 1, () =>
            shape(
              g,
              side < 0 ? colors.pink : colors.story,
              closed([-70, -24], [74, -24], [102, 0], [74, 24], [-70, 24]),
              4,
              colors.night,
            ),
          );
          place(g, 10 * wide, y, 0, Math.max(0.02, Math.abs(wide)), 1, () => {
            g.fillStyle = colors.isLight ? colors.cream : colors.ink;
            g.font = `900 29px ${family}`;
            g.textAlign = 'center';
            g.fillText(word, 0, 10.5);
          });
        };
      return (g, t) => {
        shape(g, colors.light, roundBox(-8, -POST_TALL, 16, POST_TALL, 4));
        for (const each of BOARDS) board(t, each)(g);
        const hold = smiling(step(t));
        rabbit(g, hold.keys, hold.u, hold.x, hold.y, TALL, hold);
      };
    },
  });
};

start().catch(reportError);
