/* Story things that stand on 0 0. `on` goes from 0 in the storm to 1 in the sun. */
import { TAU, ease, lerp, random, times, wrap } from './math';
import {
  at,
  closed,
  curve,
  ink,
  oval,
  roundBox,
  shape,
  type Ctx,
  type Tones,
} from './paint';
import { drawTufts } from './plants';
import type { DrawFigure } from './figures-valley';

/** Seconds from one ring of the phone to the next, and how long it rings. */
const RING_EVERY = 2.6;
const RING_FOR = 1.4;
/** Foot of a feeler, and its eye. */
const FEELERS = [
  { foot: 48, eye: 44 },
  { foot: 62, eye: 80 },
] as const;
const SHELL_TURNS = 30;

const handset = (g: Ctx, c: Tones, lift: number, turn: number): void =>
  at(g, -10, -94 - lift, turn, 0.92, () =>
    shape(
      g,
      c.b,
      closed(
        [-38, 9],
        [-43, -24, 43, -24, 38, 9],
        [18, 11],
        [18, -2, 14, -4, 0, -4],
        [-14, -4, -18, -2, -18, 11],
      ),
      4,
      c.k,
    ),
  );

/** A snail with a phone on its shell: asleep in the storm, ringing in the sun. */
export const snail: DrawFigure = (g, c, { t, on, storm }) => {
  const ringing = on > 0.9 && wrap(t, RING_EVERY) < RING_FOR;
  const ring = ringing ? 1 : 0;
  const crawl = Math.sin(t * 2) * 2.5;
  const rise = ease(on);
  g.save();
  g.translate(ring * Math.sin(t * 24) * 1.3, 0);
  for (const { foot, eye } of FEELERS) {
    const x = eye + crawl - storm * 16;
    const y = lerp(-80, -106, rise);
    ink(g, c.f, 6, curve([foot, -58], [foot, -72, x, y]));
    oval(g, c.f, x, y - 3, 10.5, 10.5, 3, c.k);
    if (rise > 0.5) {
      oval(g, c.k, x + 1, y - 3, 6);
      oval(g, c.f, x + 2, y - 3, 2.6);
    } else {
      ink(g, c.k, 3, curve([x - 6, y - 3], [x, y + 2, x + 6, y - 3]));
    }
  }
  shape(
    g,
    c.f,
    closed(
      [-80 - crawl, 0],
      [-52, -3, -42, -22, -14, -22],
      [18, -22],
      [38, -22, 30, -69, 54, -69],
      [76, -69, 77, -46, 69, -32],
      [61, -18, 64, 0, 44, 0],
    ),
    3.5,
    c.k,
  );
  oval(g, c.a, -10, -44, 40, 39, 4, c.k);
  ink(g, c.k, 4.2, (p) =>
    times(SHELL_TURNS, (i) => {
      const turn = i * 0.42;
      const r = 2 + i * 0.98;
      p[i ? 'lineTo' : 'moveTo'](
        -10 + Math.cos(turn) * r,
        -44 + Math.sin(turn) * r,
      );
    }),
  );
  if (ringing) ink(g, c.k, 3, (p) => p.ellipse(63, -45, 4, 5, 0, 0, TAU));
  else ink(g, c.k, 3, curve([56, -46], [62, -41, 69, -47]));
  shape(g, c.f, roundBox(-24, -93, 28, 12, 4), 3, c.k);
  handset(
    g,
    c,
    Math.abs(Math.sin(t * 12)) * 9 * ring,
    Math.sin(t * 16) * 0.1 * ring,
  );
  g.restore();
  if (!ringing) return;
  ink(g, c.f, 4.5, (p) => {
    for (const turn of [-1.05, -0.6, 0, 0.45])
      curve(
        [-10 + Math.sin(turn) * 40, -108 - Math.cos(turn) * 30],
        [-10 + Math.sin(turn) * 62, -108 - Math.cos(turn) * 50],
      )(p);
  });
};

type Guard = 'round' | 'square' | 'petal';

/** Three swords in their sheaths, leaning together. One is white. */
export const swords: DrawFigure = (g, c, { t, storm }) => {
  const sword = (
    x: number,
    lean: number,
    body: string,
    line: string,
    guard: Guard,
  ): void =>
    at(g, x, 0, lean + Math.sin(t * 5 + x) * 0.05 * storm, 1, () => {
      shape(
        g,
        body,
        closed(
          [-7, 0],
          [-10, -52, -5, -104],
          [7, -104],
          [2, -52, 6, 0],
          [0, 6, -7, 0],
        ),
        3.5,
        line,
      );
      ink(g, line, 3, (p) => {
        curve([-8, -84], [5, -86])(p);
        curve([-8, -76], [4, -78])(p);
      });
      if (guard === 'round') oval(g, body, 1, -107, 17, 6, 3.5, line);
      else if (guard === 'square')
        shape(g, body, roundBox(-14, -113, 30, 10, 3), 3.5, line);
      else
        shape(
          g,
          body,
          (p) => {
            for (const side of [-1, 0, 1]) {
              p.moveTo(9 + side * 11, -107);
              p.ellipse(1 + side * 11, -107, 8, 6, 0, 0, TAU);
            }
          },
          3.5,
          line,
        );
      shape(g, body, roundBox(-5, -158, 12, 46, 5), 3.5, line);
      ink(g, line, 2.6, (p) => {
        for (const y of [-124, -135, -146]) {
          curve([-4, y - 5], [6, y + 5])(p);
          curve([6, y - 5], [-4, y + 5])(p);
        }
      });
    });
  sword(-13, -0.34, c.a, c.k, 'round');
  sword(13, 0.34, c.b, c.k, 'square');
  sword(0, 0.02, c.calm ? c.k : c.f, c.calm ? c.f : c.k, 'petal');
};

const PUFFS = 4;
/** Center and radius of each wheel. */
const WHEELS = [
  [-126, 17],
  [-64, 17],
  [6, 25],
  [62, 19],
  [100, 19],
] as const;

/** A steam train that runs through the meadow. */
export const seaTrain: DrawFigure = (g, c, { t, on }) => {
  const spin = t * 3.2;
  times(PUFFS, (i) => {
    const u = (t * 0.32 + i / PUFFS) % 1;
    const swell = u * Math.sin(u * Math.PI);
    oval(
      g,
      c.f,
      78 - u * lerp(150, 96, on),
      -146 - u * lerp(26, 70, on),
      9 + swell * 19,
      8 + swell * 15,
    );
  });
  g.save();
  g.translate(0, Math.sin(t * 9) * 0.8);
  shape(g, c.a, roundBox(-150, -92, 112, 70, 8), 4, c.k);
  shape(g, c.f, closed([-160, -90], [-94, -122, -28, -90]), 4, c.k);
  for (const x of [-140, -106, -72]) shape(g, c.k, roundBox(x, -82, 24, 25, 5));
  ink(g, c.k, 3, curve([-148, -46], [-40, -46]));
  ink(g, c.f, 7, curve([-40, -30], [-14, -30]));
  shape(g, c.f, roundBox(-20, -118, 50, 96, 6), 4, c.k);
  shape(g, c.b, closed([-32, -114], [5, -146, 42, -114]), 4, c.k);
  shape(g, c.k, roundBox(-9, -104, 28, 28, 5));
  shape(g, c.f, roundBox(28, -90, 98, 62, 14), 4, c.k);
  ink(g, c.k, 3, (p) => {
    for (const x of [52, 78]) curve([x, -88], [x, -31])(p);
  });
  shape(
    g,
    c.b,
    closed([66, -88], [68, -110, 60, -126], [96, -126], [88, -110, 90, -88]),
    4,
    c.k,
  );
  shape(g, c.f, roundBox(56, -136, 44, 12, 4), 3.5, c.k);
  shape(
    g,
    c.a,
    closed([38, -88], [38, -104, 48, -104], [58, -104, 58, -88]),
    3.5,
    c.k,
  );
  oval(g, c.a, 126, -59, 15, 30, 4, c.k);
  oval(g, c.k, 128, -60, 6, 13);
  shape(g, c.f, closed([112, -32], [150, -28, 162, -2], [116, -2]), 4, c.k);
  ink(g, c.k, 3, (p) => {
    for (const x of [124, 135]) curve([x, -26], [x + 6, -5])(p);
  });
  g.restore();

  for (const [x, r] of WHEELS) {
    oval(g, c.f, x, -r, r, r, 3.5, c.k);
    ink(g, c.k, 3, (p) =>
      times(3, (i) => {
        const turn = spin + (i * TAU) / 6;
        const dx = Math.cos(turn) * r * 0.72;
        const dy = Math.sin(turn) * r * 0.72;
        curve([x - dx, -r - dy], [x + dx, -r + dy])(p);
      }),
    );
    oval(g, c.k, x, -r, r * 0.22);
  }
  const cos = Math.cos(spin);
  const sin = Math.sin(spin);
  ink(
    g,
    c.calm ? c.k : c.a,
    5,
    curve([6 + cos * 13, -25 + sin * 13], [62 + cos * 11, -19 + sin * 11]),
  );
};

const GLOBE_Y = -112;

/** A needle in a glass ball: it spins in the storm and finds its way in the sun. */
export const compass: DrawFigure = (g, c, { t, on }) => {
  const seek = lerp(
    t * 3.2,
    -1.2 + Math.sin(t * 1.4) * 0.12,
    ease((on - 0.4) * 2),
  );
  shape(g, c.a, roundBox(-72, -20, 144, 20, 7), 4, c.k);
  ink(g, c.k, 3, curve([-56, -10], [56, -10]));
  shape(g, c.b, roundBox(-46, -42, 92, 21, 7), 4, c.k);
  oval(g, c.f, 0, GLOBE_Y, 74, 74, 3, c.k);
  oval(g, c.k, 0, GLOBE_Y, 66);
  ink(
    g,
    c.f,
    6,
    curve([-50, GLOBE_Y - 16], [-46, GLOBE_Y - 40, -22, GLOBE_Y - 50]),
  );
  oval(g, c.f, -8, GLOBE_Y - 53, 4.4);
  ink(g, c.f, 3, curve([0, GLOBE_Y - 66], [0, GLOBE_Y]));
  ink(g, c.f, 3, (p) => p.ellipse(0, GLOBE_Y + 40, 40, 9, 0, 0, TAU));
  at(g, 0, GLOBE_Y + 4, seek, 1, () => {
    shape(
      g,
      c.calm ? c.f : c.b,
      closed([-15, 4], [0, -58], [15, 4], [0, -6]),
      2.5,
      c.k,
    );
    shape(g, c.f, closed([-9, 2], [0, 40], [9, 2]), 2.5, c.k);
    oval(g, c.f, 0, 0, 7, 7, 3, c.k);
  });
};

/** Loose straws at the brim: from x y, by dx dy. */
const STRAWS = [
  [-84, 2, -12, 3],
  [-70, 10, -9, 8],
  [82, 2, 13, 5],
  [66, 11, 9, 8],
  [-20, 15, -3, 9],
] as const;

/** The middle of the brim is 0 0. */
const drawHat = (g: Ctx, c: Tones): void => {
  ink(g, c.a, 4, (p) => {
    for (const [x, y, dx, dy] of STRAWS) curve([x, y], [x + dx, y + dy])(p);
  });
  shape(
    g,
    c.a,
    closed(
      [-90, -1],
      [-84, -19, -44, -22, 0, -22],
      [44, -22, 84, -19, 90, -1],
      [74, 14, 34, 18, 0, 18],
      [-34, 18, -74, 14, -90, -1],
    ),
    3.5,
    c.k,
  );
  ink(g, c.k, 2.6, (p) => {
    curve([-76, 0], [-50, 10, 0, 11], [50, 10, 76, 0])(p);
    for (const x of [-62, -44, -24, 0, 24, 44, 62]) {
      const y = 10 - (x * x) / 620;
      curve([x, y], [x * 1.06, y + 5])(p);
    }
  });
  shape(
    g,
    c.a,
    closed(
      [-48, -12],
      [-52, -48, -36, -72, 0, -72],
      [36, -72, 52, -48, 48, -12],
      [24, 3, -24, 3, -48, -12],
    ),
    3.5,
    c.k,
  );
  ink(g, c.k, 2.6, (p) => {
    curve([-45, -44], [0, -31, 45, -44])(p);
    curve([-34, -59], [0, -49, 34, -59])(p);
    for (const x of [-26, -9, 9, 26])
      curve(
        [x, -39 + Math.abs(x) * 0.06],
        [x * 0.92, -52 + Math.abs(x) * 0.08],
      )(p);
  });
  shape(
    g,
    c.calm ? c.k : c.b,
    closed(
      [-48, -12],
      [-49.5, -31],
      [-24, -18, 24, -18, 49.5, -31],
      [48, -12],
      [24, 3, -24, 3, -48, -12],
    ),
    c.calm ? 5 : 3.5,
    c.calm ? c.f : c.k,
  );
};

/** Someone under a straw hat, who looks out while the rabbit laughs. */
export const hatPeek: DrawFigure = (g, c, { t, on, laugh }) => {
  const calm = ease((on - 0.3) * 1.6);
  const look = calm * laugh;
  const hop = (1 - calm) * Math.abs(Math.sin(t * 3)) * 22;
  const turn = (1 - calm) * Math.sin(t * 3) * 0.3 - look * 0.13;
  const dart = Math.sin(t * 1.9) * 3;
  const face = c.calm ? c.k : c.f;
  const line = c.calm ? c.f : c.k;
  const peeking = look > 0.05;
  if (peeking) {
    const side = -30 - look * 30;
    const top = -44 - look * 30;
    const nose = look * -9;
    shape(
      g,
      face,
      closed(
        [-50, 0],
        [-58, side, -30, top, 0, top],
        [30, top, 58, side, 50, 0],
      ),
      5,
      line,
    );
    for (const x of [-19, 19]) {
      oval(g, line, x, -10 - look * 12, 10.5, 12.5);
      oval(g, face, x + 3 + dart, -14 - look * 12, 4.4, 5);
    }
    shape(
      g,
      line,
      closed(
        [-5.5, nose - 7],
        [0, nose - 10, 5.5, nose - 7],
        [0, nose + 1, -5.5, nose - 7],
      ),
    );
  }
  at(g, 0, -18 - hop - look * 46, turn, 1.12, () => drawHat(g, c));
  if (!peeking) return;
  for (const x of [-50, 50]) {
    oval(g, face, x, -7, 15, 10, 4.5, line);
    ink(g, line, 3, (p) => {
      curve([x - 4, -9], [x - 4, -2])(p);
      curve([x + 4, -9], [x + 4, -2])(p);
    });
  }
};

const LETTER_COLUMNS = 4;
const LETTER_ROWS = 5;
const LETTER_STROKES = 3;
/** Points of a letter lie on a grid of this many by this many. */
const LETTER_GRID = 3;
const LETTER_SEED = 48271;
/** Letters light up one after the other; this many beats pass before the first again. */
const LETTER_PAUSE = 9;

/** Made up signs: three strokes each, on a small grid. */
const LETTERS = (() => {
  const next = random(LETTER_SEED);
  const point = (): [number, number] => [
    Math.floor(next() * LETTER_GRID),
    Math.floor(next() * LETTER_GRID),
  ];
  return times(LETTER_COLUMNS * LETTER_ROWS, () =>
    times(LETTER_STROKES, () => {
      const from = point();
      const to = point();
      const same = from[0] === to[0] && from[1] === to[1];
      return {
        from,
        to: same ? ([(from[0] + 1) % LETTER_GRID, from[1]] as const) : to,
      };
    }),
  );
})();

const STONE_TUFTS = [
  [-84, 58, -0.2],
  [-70, 40, 0.1],
  [-56, 30, -0.1],
  [52, 34, 0.1],
  [70, 62, 0.15],
  [86, 44, 0.3],
] as const;

/** A block of stone with old letters that light up in the sun. */
export const stone: DrawFigure = (g, c, { t, on }) => {
  const lit = on > 0.5 ? (t * 5) % (LETTERS.length + LETTER_PAUSE) : -1;
  at(g, 0, 0, -0.07 + (1 - on) * Math.sin(t * 6) * 0.012, 1, () => {
    shape(
      g,
      c.f,
      closed(
        [-74, 8],
        [-78, -128],
        [-48, -160],
        [84, -166],
        [86, -24],
        [62, 8],
      ),
      4,
      c.k,
    );
    ink(g, c.k, 3.5, (p) => {
      curve([-77, -128], [60, -132], [84, -165])(p);
      curve([60, -132], [62, 8])(p);
    });
    LETTERS.forEach((strokes, i) => {
      const x = -64 + (i % LETTER_COLUMNS) * 30;
      const y = -120 + Math.floor(i / LETTER_COLUMNS) * 25;
      const near = Math.max(0, 1 - Math.abs(i - lit) / 3);
      ink(g, c.k, 3.4 + near * 2.4, (p) => {
        for (const { from, to } of strokes)
          curve(
            [x + from[0] * 8, y + from[1] * 7],
            [x + to[0] * 8, y + to[1] * 7],
          )(p);
      });
    });
    ink(g, c.k, 2.8, (p) => {
      times(4, (i) => {
        const y = -114 + i * 27;
        curve([68, y - 4], [78, y - 16])(p);
        curve([69, y + 5], [76, y - 3])(p);
      });
      curve([-40, -146], [-10, -142, 14, -150])(p);
    });
  });
  drawTufts(g, STONE_TUFTS, t, on, { color: c.f, bud: c.a });
};
