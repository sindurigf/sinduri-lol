/*
 * Small World: a gold sun stands still over a round world that turns under the
 * rabbit. In the sun it is calm; the storm flows around it. Lengths are drawing
 * units, times are seconds, x 0 y 0 is the hero's top left corner.
 */
import { ROOM, drawRoom } from './burrow';
import {
  compass,
  hatPeek,
  seaTrain,
  snail,
  stone,
  swords,
} from './figures-sea';
import {
  hill,
  reforged,
  starDoor,
  starGlass,
  tusker,
  type DrawFigure,
} from './figures-valley';
import { TAU, clamp, ease, lerp, random, times, wrap } from './math';
import {
  at,
  calmTones,
  circle,
  clip,
  ink,
  shape,
  stormTones,
  type Ctx,
  type Path,
  type Tones,
  type WorldColors,
} from './paint';
import { createBed, plantAt, type Bed } from './plants';
import type { DrawRabbit } from './rabbit';
import { createWalk, type Step, type Stop } from './walk';

/** Where the page puts the sun and its text (home-dark.css). */
export interface WorldView {
  readonly large: boolean;
  readonly width: number;
  readonly height: number;
  readonly sun: { readonly x: number; readonly y: number; readonly r: number };
  /** The box the name and roles fill: leaves fade out before they reach it. */
  readonly text: { readonly right: number; readonly bottom: number };
}

export interface World {
  /** A moment of the big laugh, for reduced motion. */
  readonly still: number;
  draw(g: Ctx, t: number, rabbit: DrawRabbit | null): void;
  /** LEPUS and RIDET at this moment. */
  pops(t: number): readonly Pop[];
}

interface Figure {
  readonly draw: DrawFigure;
  /** Half the width, where no grass grows. */
  readonly half: number;
  /** Moves a drawing whose middle is not its foot. */
  readonly shift?: number;
  readonly large: number;
  readonly small: number;
}

const FIGURES = {
  reforged: { draw: reforged, half: 96, large: 0.96, small: 0.56 },
  seaTrain: { draw: seaTrain, half: 168, large: 0.8, small: 0.4 },
  hill: { draw: hill, half: 152, large: 0.92, small: 0.44 },
  snail: { draw: snail, half: 88, large: 1.06, small: 0.58 },
  tusker: { draw: tusker, half: 176, shift: -26, large: 0.78, small: 0.4 },
  compass: { draw: compass, half: 84, large: 0.92, small: 0.52 },
  starGlass: { draw: starGlass, half: 98, large: 0.96, small: 0.56 },
  swords: { draw: swords, half: 64, large: 1.02, small: 0.58 },
  starDoor: { draw: starDoor, half: 100, large: 0.98, small: 0.5 },
  stone: { draw: stone, half: 100, large: 0.98, small: 0.56 },
  hatPeek: { draw: hatPeek, half: 114, large: 1.2, small: 0.6 },
} as const satisfies Record<string, Figure>;

/** What stands left and right of the rabbit at each rest; the last one is alone with it. */
const REST_PAIRS: readonly (readonly [Figure | null, Figure])[] = [
  [FIGURES.reforged, FIGURES.seaTrain],
  [FIGURES.hill, FIGURES.snail],
  [FIGURES.tusker, FIGURES.compass],
  [FIGURES.starGlass, FIGURES.swords],
  [FIGURES.starDoor, FIGURES.stone],
  [null, FIGURES.hatPeek],
];

const GROW = 1.1;

const LARGE = {
  groundTop: 538,
  worldRadius: 2700,
  rabbit: 172,
  /** Room for the rabbit between two things, and open meadow between two rests. */
  side: 70,
  gap: 300,
  hop: 140,
  pace: 420,
  /** Stalks: how many over `usual`, and the tallest. */
  meadow: { count: 112, tall: 92 },
  usual: 3250,
  thin: 0.3,
  /** The room under a rest: ground over it, and its size. */
  room: { roof: 22, size: 1 },
  leaves: { count: 150, lanes: 7, lane: 70, apart: 44, size: 1 },
  edge: { sun: 21, rim: 11, land: 6, shadow: 14 },
} as const;

type Setup = {
  readonly [K in keyof typeof LARGE]: (typeof LARGE)[K] extends number
    ? number
    : { readonly [P in keyof (typeof LARGE)[K]]: number };
};

const SMALL: Setup = {
  groundTop: 422,
  worldRadius: 800,
  rabbit: 98,
  side: 34,
  gap: 190,
  hop: 78,
  pace: 250,
  meadow: { count: 66, tall: 56 },
  usual: 1587,
  thin: 0.25,
  room: { roof: 13, size: 0.7 },
  leaves: { count: 56, lanes: 6, lane: 44, apart: 30, size: 0.8 },
  edge: { sun: 14, rim: 7, land: 4, shadow: 9 },
};

const SEED = 77;
const REST = 4.3;
const HOP_WAIT = 0.15;
/** Things further out than this are not drawn. */
const OFF_STAGE = 190;
const STALK_OFF_STAGE = 80;
/** Leaves right of the text stay below this. */
const LEAF_TOP = 36;
/** Room at the right edge for the Text Size tab. */
const TAB_ROOM = 70;
/** Depth of a root over the height of its stalk. */
const ROOT_SHARE = 0.56;
/** Ground between a root and the roof of a room. */
const ROOT_AIR = 7;
/** How far a root reaches to its side. */
const ROOT_SPREAD = 14;

/* Hops of about `step` between rests; a rest or an end is never a hop's middle. */
const hopStops = (
  long: number,
  rests: readonly number[],
  step: number,
  y: number,
): readonly Stop[] => {
  const marks = [
    { x: 0, rest: 0.06 },
    ...rests.map((x) => ({ x, rest: REST })),
    { x: long, rest: 0.06 },
  ];
  return marks.flatMap(({ x, rest }, i) => {
    const next = marks[i + 1];
    if (!next) return [{ x, y, rest }];
    const hops = Math.max(1, Math.round((next.x - x) / step));
    return times(hops, (j) => ({
      x: lerp(x, next.x, j / hops),
      y,
      rest: j ? HOP_WAIT : rest,
    }));
  });
};

interface Placed {
  readonly figure: Figure;
  readonly x: number;
  readonly s: number;
}

const placeFigures = (large: boolean, side: number, gap: number) => {
  const cast: Placed[] = [];
  const stops: number[] = [];
  const sizeOf = (figure: Figure): number =>
    (large ? figure.large : figure.small) * GROW;
  let x = gap / 2;
  for (const [left, right] of REST_PAIRS) {
    const a = left ? left.half * sizeOf(left) : 0;
    const b = right.half * sizeOf(right);
    const stop = x + a * 2 + side;
    stops.push(stop);
    if (left) cast.push({ figure: left, x: stop - side - a, s: sizeOf(left) });
    cast.push({ figure: right, x: stop + side + b, s: sizeOf(right) });
    x = stop + side + b * 2 + gap;
  }
  return { cast, stops, long: x - gap / 2 };
};

/** Averages a path over 1.8 s, the middle most, so the world speeds up and slows down gently. */
const SMOOTH_SAMPLES = 15;
const SMOOTH_STEP = 0.12;
const SMOOTH_WEIGHTS = times(
  SMOOTH_SAMPLES,
  (i) =>
    (1 - Math.cos(((i + 1) / (SMOOTH_SAMPLES + 1)) * TAU)) /
    (SMOOTH_SAMPLES + 1),
);
const smooth =
  (path: (t: number) => number) =>
  (t: number): number =>
    SMOOTH_WEIGHTS.reduce(
      (sum, weight, i) =>
        sum + weight * path(t + (i - (SMOOTH_SAMPLES - 1) / 2) * SMOOTH_STEP),
      0,
    );

const laughing = ({ since }: Step): number =>
  since === null || since > REST
    ? 0
    : ease(since / 0.5) * ease((REST - since) / 0.3);

/* "Lepus Ridet", the hare laughs: two HTML stickers that jump out of the laugh, shake with it and stay long enough to read. */
const POP_AT = 1.2;
const POP_READ = 2.3;
const POP_LATE = [0, 0.24] as const;
const POP_SHAKE = 17;

/** A sticker's size, 0 when hidden, and its shake, -1 to 1. */
export interface Pop {
  readonly scale: number;
  readonly shake: number;
}

const popsAt = ({ since, glee }: Step): readonly Pop[] =>
  POP_LATE.map((late, i) => {
    const u = since === null || since > REST ? -1 : since - POP_AT;
    const v = u - late;
    if (v < 0) return { scale: 0, shake: 0 };
    const out = 1 - ease((u - POP_READ) / 0.25);
    return {
      scale: (1 - Math.exp(-v * 8) * Math.cos(v * 13)) * out,
      shake: glee * Math.sin(u * POP_SHAKE + i * 2),
    };
  });

interface Seed {
  readonly x: number;
  readonly h: number;
  /** Which plant, 0 to 1. */
  readonly k: number;
  readonly phase: number;
}

const LEAF_SIZES = [8, 12, 17, 24] as const;

export const createWorld = (view: WorldView, colors: WorldColors): World => {
  const { large, width, height, sun, text } = view;
  const setup: Setup = large ? LARGE : SMALL;
  const { groundTop, worldRadius, room, thin, edge } = setup;
  const { night, gold, rim, bud, pink, accent, light, line } = colors;
  const worldY = groundTop + worldRadius;
  const storm = stormTones(colors);
  const calm = calmTones(colors);
  const next = random(SEED);
  const sunDisc = circle(sun.x, sun.y, sun.r);

  const { cast, stops, long } = placeFigures(
    large,
    setup.side * GROW,
    setup.gap * GROW,
  );
  const path = createWalk(
    hopStops(long, stops, setup.hop, groundTop),
    setup.pace,
  );
  const way = (t: number): number =>
    Math.floor(t / path.total) * long + path.at(t).x;
  const turned = smooth(way);

  /** A place on the world that stands `x` along it, `deep` under its surface: x, y, turn. */
  const spot = (
    x: number,
    scroll: number,
    deep = 0,
  ): readonly [number, number, number] => {
    const turn = (wrap(x - scroll + long / 2, long) - long / 2) / worldRadius;
    const r = worldRadius - deep;
    return [sun.x + Math.sin(turn) * r, worldY - Math.cos(turn) * r, turn];
  };
  const stormAt = (x: number): number =>
    ease((Math.abs(x - sun.x) - sun.r * 0.66) / (sun.r * 0.55));
  const land = circle(sun.x, worldY, worldRadius);
  const open = ({ x }: Seed): boolean =>
    cast.every(({ figure, x: middle, s }) => {
      const away = Math.abs(x - middle);
      return Math.min(away, long - away) > figure.half * s;
    });

  const seeds = (count: number, all: number, tall: number): Seed[] =>
    times(count, () => ({
      x: next() * all,
      h: lerp(tall * 0.5, tall, next()),
      k: next(),
      phase: next() * TAU,
    }));
  /** Evenly apart, each a little off its place. */
  const row = ({ count, tall }: { count: number; tall: number }): Seed[] => {
    const all = Math.round((count * long) / setup.usual);
    return seeds(all, long, tall).map((seed, i) => ({
      ...seed,
      x: ((i + 0.5 + (seed.x / long - 0.5) * 0.6) * long) / all,
    }));
  };
  /** How deep a root can go at `x` and stay clear of the rooms. */
  const freeDepth = (x: number): number => {
    const away = Math.min(
      ...stops.map((stop) => {
        const d = Math.abs(x - stop);
        return Math.min(d, long - d);
      }),
    );
    const share =
      Math.max(0, away - ROOT_SPREAD) / (ROOM.half * room.size + ROOT_AIR);
    if (share >= 1) return Infinity;
    const fall = 1 - Math.sqrt(1 - share * share);
    return room.roof + fall * ROOM.high * room.size - ROOT_AIR;
  };
  const meadow = row(setup.meadow)
    .filter(open)
    .map((seed) => ({
      ...seed,
      root: Math.min(seed.h * ROOT_SHARE, freeDepth(seed.x)),
    }));

  const { leaves: leafing } = setup;
  const leaves = times(leafing.count, (i) => {
    const size =
      LEAF_SIZES[Math.floor(next() ** 1.6 * LEAF_SIZES.length)] ??
      LEAF_SIZES[0];
    return {
      x: next() * width,
      lane:
        leafing.lane +
        (i % leafing.lanes) * leafing.apart +
        (next() - 0.5) * 22,
      speed: 150 + size * 13,
      phase: next() * TAU,
      size: size * leafing.size,
      color: [bud, accent, light, bud][Math.floor(next() * 4)] ?? bud,
    };
  });

  const plantStalk = (
    bed: Bed,
    { h, k, phase }: Seed,
    x: number,
    y: number,
    turn: number,
    t: number,
    color?: string,
  ): void => {
    const m = stormAt(x);
    const gust =
      0.62 +
      0.28 * Math.sin(t * 2.2 - x * 0.006) +
      0.2 * Math.sin(t * 4.6 + phase);
    const quiet = Math.sin(t * 0.9 + phase) * 0.05 + (k - 0.5) * 0.14 + turn;
    bed.stem(x, y, h, h * clamp(lerp(quiet, gust, m), -0.9, 0.92), thin, {
      ...plantAt(k, colors),
      ...(color ? { color, bud: color } : {}),
      nod: Math.sin(t * 7 + phase) * 0.24 * m,
    });
  };
  const drawMeadow = (
    g: Ctx,
    t: number,
    scroll: number,
    color?: string,
  ): void => {
    const bed = createBed(g);
    for (const seed of meadow) {
      const [x, y, turn] = spot(seed.x, scroll);
      if (x > -STALK_OFF_STAGE && x < width + STALK_OFF_STAGE)
        plantStalk(bed, seed, x, y + 2, turn, t, color);
    }
    bed.flush();
  };
  /** Each stalk's own root, straight under it. */
  const drawRoots = (g: Ctx, scroll: number): void => {
    const bed = createBed(g);
    for (const { x: along, k, root } of meadow) {
      const [x, y, turn] = spot(along, scroll, edge.land / 2);
      if (x > -STALK_OFF_STAGE && x < width + STALK_OFF_STAGE)
        bed.root(x, y, root, turn, colors.root, plantAt(k, colors).kind);
    }
    bed.flush();
  };
  const drawRooms = (g: Ctx, t: number, scroll: number): void => {
    const floor = room.roof + ROOM.high * room.size;
    stops.forEach((stop, i) => {
      const [x, y, turn] = spot(stop, scroll, floor);
      if (x < -OFF_STAGE || x > width + OFF_STAGE) return;
      at(g, x, y, turn, room.size, () =>
        drawRoom(g, colors, i, (worldRadius - floor) / room.size, t),
      );
    });
  };

  /** The lowest y at which a leaf at `x` is on the page's text. */
  const textFloor = (x: number): number =>
    !large || x <= text.right ? text.bottom : LEAF_TOP;

  /* Leaves stream along the curve of the world, part at the sun and slide along its rim. */
  const drawLeaves = (g: Ctx, t: number): void => {
    const bed = createBed(g);
    for (const { x: from, lane, speed, phase, size, color } of leaves) {
      const along = wrap(from + t * speed, width + 120) - 60;
      const turn = (along - sun.x) / worldRadius;
      const r =
        worldRadius +
        lane +
        Math.sin(along * 0.012 + phase) * 12 +
        Math.sin(t * 2.4 + phase) * 6;
      const freeX = sun.x + Math.sin(turn) * r;
      const freeY = worldY - Math.cos(turn) * r;
      const dx = freeX - sun.x;
      const dy = freeY - sun.y;
      const away = Math.hypot(dx, dy);
      const rim = sun.r + 26 + size;
      const pushed = away < rim ? rim / away : 1;
      const x = sun.x + dx * pushed;
      const y = sun.y + dy * pushed;
      const slide = clamp((rim + 60 - away) / 60);
      const heading = lerp(
        turn,
        slide > 0 ? Math.atan2(dy, dx) + Math.PI / 2 : turn,
        slide * 0.8,
      );
      const seen =
        ease((y - textFloor(x)) / 44) *
        ease((Math.abs(x - sun.x) - sun.r * 0.5) / 60) *
        (large ? ease((width - TAB_ROOM - x) / 40) : 1);
      if (seen > 0.3)
        bed.leaf(
          color,
          x,
          y,
          size * 1.7 * seen,
          size * 0.62 * seen,
          heading + Math.PI / 2 + Math.sin(t * 3 + phase) * 0.5,
        );
    }
    bed.flush();
  };

  const drawCast = (
    g: Ctx,
    tones: Tones,
    t: number,
    scroll: number,
    laugh: number,
  ): void => {
    for (const { figure, x: along, s } of cast) {
      const [x, y, turn] = spot(along, scroll);
      if (x < -OFF_STAGE || x > width + OFF_STAGE) continue;
      const on =
        1 - ease((Math.abs(x - sun.x) - sun.r * 0.62) / (sun.r * 0.36));
      at(g, x, y + 3, turn, s, () => {
        g.translate(figure.shift ?? 0, 0);
        figure.draw(g, tones, { t, on, storm: stormAt(x), laugh });
      });
    }
  };

  const drawSun = (g: Ctx, inside: () => void): void => {
    g.save();
    g.translate(edge.shadow, edge.shadow);
    shape(g, pink, sunDisc);
    g.restore();
    shape(g, gold, sunDisc, edge.sun, night);
    shape(g, gold, sunDisc);
    clip(g, sunDisc, inside);
    ink(g, rim, edge.rim, sunDisc);
  };

  const aboveLand: Path = (p) => {
    p.rect(-50, -50, width + 100, height + 100);
    land(p);
  };

  return {
    pops: (t) => popsAt(path.at(t)),
    still: (path.rests[1] ?? 0) + 1.75,
    draw: (g, t, drawRabbit) => {
      const scroll = turned(t);
      const step = path.at(t);
      const off = way(t) - scroll;
      const laugh = laughing(step);

      drawLeaves(g, t);
      drawMeadow(g, t, scroll);
      drawCast(g, storm, t, scroll, laugh);
      shape(g, night, land);
      clip(
        g,
        aboveLand,
        () =>
          drawSun(g, () => {
            drawMeadow(g, t, scroll, line);
            drawCast(g, calm, t, scroll, laugh);
          }),
        'evenodd',
      );
      ink(g, rim, edge.land, land);
      drawRoots(g, scroll);
      drawRooms(g, t, scroll);

      drawRabbit?.(
        g,
        step.keys,
        step.u,
        sun.x + off,
        step.y + (off * off) / (2 * worldRadius),
        setup.rabbit * GROW,
        step,
      );
    },
  };
};
