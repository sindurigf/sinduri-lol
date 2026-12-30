/*
 * The footer rabbit's climb onto the Let It Fall heap, drawn as the hero's rabbit:
 * it hops from stone to stone and sits up with a smile on the last.
 * Decorative and aria-hidden; let-it-fall.ts picks each landing.
 */
import { MAX_PIXEL_RATIO } from '../lib/image-densities';
import { clamp, lerp } from '../lib/small-world/math';
import { createRabbit, type Key, type Rabbit } from '../lib/small-world/rabbit';
import { readColors, showPoses } from './show';

export type Foot = { x: number; y: number };

/** CSS px: the rabbit's height at most while it climbs, the floor of --size-footer-rabbit, used from 48rem; the two must agree. */
export const CLIMB_HEIGHT = 96;
/** The sitting rabbit's box and the room its leaps draw in around its feet, in drawing units. */
export const SITTING = { w: 210, h: 312 } as const;
const ROOM = { side: 200, above: 350, below: 40 } as const;
/** `tall` for createRabbit that draws one drawing unit as one px. */
const TALL_UNITS = 300;
/** Drawing units per curve piece: 9 at the hero's size, and this rabbit is drawn at about a third of it. */
const CURVE_PIECE = 27;

/* Seconds: the beat before the first hop so the eye finds the rabbit, and a hop's parts. */
const BEAT = 0.3;
const CROUCH = 0.15;
const HOP_BASE = 0.36;
const HOP_LONGEST = 0.7;
/** px per second a longer hop adds to its time. */
const PACE = 1600;
/** On its paws after a landing, before the next hop. */
const BREATH = 0.25;
/** px of arc above the higher end of a hop, plus this share of the climb. */
const ARC = 64;
const CLIMB_ARC_SHARE = 0.35;
/** How low it gathers itself before a hop and as it lands. */
const GATHER = 0.09;
const GATHER_LANDING = 0.12;
/** An ear tip's swing after a landing, in drawing units: how far, how fast and how soon it calms. */
const EAR = { far: 16, fast: 13, calm: 4 } as const;

const SIT_UP: readonly Key[] = [
  [0, 'land'],
  [0.4, 'land'],
  [0.75, 'lower'],
  [1.05, 'smile'],
];
/** From sitting back onto its paws, before it leaps home. */
const GET_DOWN: readonly Key[] = [
  [0, 'smile'],
  [0.16, 'lower'],
  [0.3, 'land'],
];

const MS_PER_S = 1000;
/** ms of work before the page gets a turn, so a slow phone never stalls on it. */
export const SLICE_MS = 8;

/* A new fall, Put It Back or a stop cancels a running move on purpose; anything else is a real error. */
export const ignoreCancel = (error: unknown): void => {
  if (!(error instanceof DOMException && error.name === 'AbortError')) {
    reportError(error);
  }
};

const nextFrame = () =>
  new Promise((resolve) => requestAnimationFrame(resolve));

type Pose = 'paws' | 'air' | 'sitting';

const hopKeys = (crouch: number, hop: number): readonly Key[] => [
  ...(crouch
    ? ([
        [0, 'land'],
        [crouch, 'push'],
        [crouch + hop * 0.24, 'rise'],
      ] satisfies Key[])
    : []),
  [crouch && crouch + hop * 0.52, 'leap'],
  [crouch + hop * 0.8, 'down'],
  [crouch + hop, 'land'],
  [crouch + hop + BREATH, 'land'],
];

/* Every change of drawing in a climb and the leap home, in no particular place or time. */
const EVERY_MOVE = [hopKeys(CROUCH, HOP_BASE), SIT_UP, GET_DOWN] as const;

export const createHopper = (sticker: HTMLImageElement) => {
  const host = sticker.offsetParent;
  if (!(host instanceof HTMLElement)) {
    throw new Error('let-it-fall: the footer rabbit has no positioned parent.');
  }
  const feet = document.createElement('span');
  const frame = document.createElement('span');
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d');
  if (!g) throw new Error('let-it-fall: the canvas has no 2D context.');
  feet.className = 'fall-hopper';
  feet.setAttribute('aria-hidden', 'true');
  frame.className = 'fall-hopper-frame';
  frame.append(canvas);
  feet.append(frame);

  let run = 0;
  let scale = 1;
  let draw: Rabbit | null = null;
  /* Where it is drawn now, mid-flight included. */
  let at: Foot = { x: 0, y: 0 };
  let pose: Pose = 'paws';
  let face = -1;

  /* Viewport points to the host's own coordinates, which scroll with the page. */
  const local = ({ x, y }: Foot): Foot => {
    const origin = host.getBoundingClientRect();
    return { x: x - origin.left, y: y - origin.top };
  };

  const fit = () => {
    const ratio = Math.min(MAX_PIXEL_RATIO, devicePixelRatio || 1) * scale;
    const width = 2 * ROOM.side;
    const height = ROOM.above + ROOM.below;
    canvas.width = Math.ceil(width * ratio);
    canvas.height = Math.ceil(height * ratio);
    canvas.style.width = `${width * scale}px`;
    canvas.style.height = `${height * scale}px`;
    canvas.style.left = `${(SITTING.w / 2 - ROOM.side) * scale}px`;
    canvas.style.top = `${(SITTING.h - ROOM.above) * scale}px`;
    frame.style.left = `${(-SITTING.w / 2) * scale}px`;
    frame.style.top = `${-SITTING.h * scale}px`;
    frame.style.width = `${SITTING.w * scale}px`;
    frame.style.height = `${SITTING.h * scale}px`;
    g.setTransform(ratio, 0, 0, ratio, ROOM.side * ratio, ROOM.above * ratio);
  };

  const show = (keys: readonly Key[], t: number, squash = 0, ear = 0) => {
    feet.style.transform = `translate(${at.x}px, ${at.y}px)`;
    g.clearRect(
      -ROOM.side,
      -ROOM.above,
      2 * ROOM.side,
      ROOM.above + ROOM.below,
    );
    draw?.(g, keys, t, 0, 0, TALL_UNITS, { face, squash, ear, ha: 0 });
  };

  /* One move of so many seconds; false once a later move or a stop has taken over. */
  const play = (
    seconds: number,
    mine: number,
    step: (t: number) => void,
  ): Promise<boolean> =>
    new Promise((resolve) => {
      const start = performance.now();
      const tick = (now: number) => {
        if (mine !== run) return resolve(false);
        const t = clamp((now - start) / MS_PER_S / seconds) * seconds;
        step(t);
        if (t < seconds) requestAnimationFrame(tick);
        else resolve(true);
      };
      requestAnimationFrame(tick);
    });

  const hop = (to: Foot, mine: number, breath: number): Promise<boolean> => {
    const from = at;
    const crouch = pose === 'air' ? 0 : CROUCH;
    const far = Math.hypot(to.x - from.x, to.y - from.y);
    const long = Math.min(HOP_LONGEST, HOP_BASE + far / PACE);
    const high = ARC + Math.max(0, from.y - to.y) * CLIMB_ARC_SHARE;
    const keys = hopKeys(crouch, long);
    if (Math.abs(to.x - from.x) >= 1) face = to.x > from.x ? 1 : -1;
    return play(crouch + long + breath, mine, (t) => {
      const f = clamp((t - crouch) / long);
      const since = t - crouch - long;
      at = {
        x: lerp(from.x, to.x, f),
        y: lerp(from.y, to.y, f) - 4 * f * (1 - f) * high,
      };
      pose = f > 0 && f < 1 ? 'air' : 'paws';
      if (since >= 0)
        show(
          keys,
          t,
          Math.sin(clamp(since / BREATH) * Math.PI) * GATHER_LANDING,
          -Math.sin(since * EAR.fast) * Math.exp(-since * EAR.calm) * EAR.far,
        );
      else
        show(
          keys,
          t,
          crouch ? Math.sin(clamp(t / crouch) * Math.PI) * GATHER : 0,
        );
    });
  };

  const act = (keys: readonly Key[], mine: number): Promise<boolean> =>
    play(keys.at(-1)![0], mine, (t) => show(keys, t));

  const home = (): Foot => {
    const box = sticker.getBoundingClientRect();
    return local({ x: box.left + box.width / 2, y: box.bottom });
  };

  const stop = () => {
    run++;
    feet.remove();
    feet.removeAttribute('data-settled');
    sticker.removeAttribute('data-away');
  };

  return {
    local,
    stop,
    /* Leaves the sticker for the hopper and climbs the stones, in the host's coordinates from `local`, to the last; `size` scales the sitting rabbit. */
    async climb(stones: Foot[], size: number) {
      const mine = ++run;
      const poses = await showPoses();
      if (mine !== run) return;
      const rabbit = createRabbit(poses, readColors(), CURVE_PIECE);
      let slice = performance.now();
      for (const keys of EVERY_MOVE)
        for (const _ of rabbit.learnAhead(keys)) {
          if (performance.now() - slice < SLICE_MS) continue;
          await new Promise((resolve) => setTimeout(resolve));
          if (mine !== run) return;
          slice = performance.now();
        }
      draw = rabbit;
      /* Its first drawing and showing it are each slow on a phone, so they take a frame each. */
      await nextFrame();
      if (mine !== run) return;
      scale = (sticker.getBoundingClientRect().height / SITTING.h) * size;
      fit();
      at = home();
      pose = 'paws';
      face = -1;
      show(SIT_UP, 0);
      await nextFrame();
      if (mine !== run) return;
      /* The surfaces it lands on, in the host's coordinates, for tests/let-it-fall.spec.ts. */
      feet.dataset.stones = JSON.stringify(stones);
      host.append(feet);
      sticker.setAttribute('data-away', '');
      if (!(await play(BEAT, mine, () => show(SIT_UP, 0)))) return;
      for (const stone of stones) if (!(await hop(stone, mine, BREATH))) return;
      if (!(await act(SIT_UP, mine))) return;
      pose = 'sitting';
      feet.setAttribute('data-settled', '');
    },
    /* One leap home, since the heap climbs home under it at once; then the sticker is back. */
    async goHome() {
      const mine = ++run;
      feet.removeAttribute('data-settled');
      if (feet.isConnected) {
        if (pose === 'sitting' && !(await act(GET_DOWN, mine))) return;
        pose = pose === 'air' ? 'air' : 'paws';
        if (!(await hop(home(), mine, 0))) return;
      }
      if (mine === run) stop();
    },
  };
};

export type Hopper = ReturnType<typeof createHopper>;
