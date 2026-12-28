/* Story things that stand on 0 0. `on` goes from 0 in the storm to 1 in the sun. */
import { TAU, clamp, ease, lerp, times } from './math';
import {
  at,
  box,
  closed,
  curve,
  ink,
  oval,
  roundBox,
  shape,
  star,
  type Ctx,
  type Tones,
} from './paint';
import { createBed } from './plants';

export interface Mood {
  readonly t: number;
  /** 0 in the storm, 1 in the sun. */
  readonly on: number;
  /** 0 in the sun, 1 in the storm. */
  readonly storm: number;
  /** How far the rabbit is into its laugh, 0 to 1. */
  readonly laugh: number;
}

export type DrawFigure = (g: Ctx, c: Tones, mood: Mood) => void;

const DOOR = { x: -10, y: -46, r: 37 } as const;
/** Radians a wide open door has turned. */
const DOOR_SWING = 1.9;
const HILL_WINDOWS = [
  { x: 72, y: -36, s: 1 },
  { x: -92, y: -26, s: 0.72 },
] as const;
const HILL_STALKS = [
  [-100, -66, -0.3],
  [-72, -90, -0.2],
  [-36, -109, -0.1],
  [18, -115, 0.1],
  [98, -72, 0.3],
  [118, -48, 0.35],
] as const;

/** A round door in a grassy hill, with a smoking chimney. */
export const hill: DrawFigure = (g, c, { t, on, storm }) => {
  const open = ease((on - 0.45) * 2);
  shape(
    g,
    c.f,
    closed(
      [-150, 0],
      [-112, -66, -66, -118, 0, -118],
      [70, -118, 114, -64, 150, 0],
    ),
  );
  shape(g, c.f, (p) => {
    p.rect(52, -130, 17, 40);
    p.rect(47, -136, 27, 9);
  });
  at(g, 60, -140, 0, 0.45 + storm * 0.55, () => {
    const drift = (k: number): number =>
      Math.sin(t * 1.4 + k) * 6 + storm * k * 26;
    ink(
      g,
      c.f,
      6,
      curve(
        [0, 0],
        [drift(0.6), -16, drift(1.1) - 8, -26, 2 + drift(1.6), -40],
        [10 + drift(2), -52, drift(2.6) - 2, -60, 6 + drift(3.1), -74],
      ),
    );
  });

  oval(g, c.k, DOOR.x, DOOR.y, 47);
  oval(g, c.f, DOOR.x, DOOR.y, 40.5);
  if (open > 0.02) oval(g, c.calm ? c.k : c.a, DOOR.x, DOOR.y, DOOR.r);
  const turned = Math.cos(open * DOOR_SWING);
  const seen = Math.abs(turned);
  g.save();
  g.translate(
    DOOR.x -
      DOOR.r * (1 - seen) * (open > 0 ? 1 : 0) -
      (turned < 0 ? 2 * DOOR.r * seen : 0),
    DOOR.y,
  );
  g.scale(Math.max(0.06, seen), 1);
  oval(g, c.a, 0, 0, DOOR.r, DOOR.r, 3, c.k);
  ink(g, c.k, 3, (p) => {
    for (const x of [-22, -7.5, 7.5, 22]) {
      const half = Math.sqrt(DOOR.r * DOOR.r - x * x);
      p.moveTo(x, -half);
      p.lineTo(x, half);
    }
  });
  oval(g, c.k, 0, 0, 6.5);
  g.restore();

  for (const { x, y, s } of HILL_WINDOWS) {
    const r = 17 * s;
    oval(g, c.k, x, y, r);
    ink(g, c.f, 3.4, (p) => {
      p.moveTo(x, y - r);
      p.lineTo(x, y + r);
      p.moveTo(x - r, y);
      p.lineTo(x + r, y);
    });
  }
  const bed = createBed(g);
  for (const [x, y, lean] of HILL_STALKS)
    bed.stem(
      x,
      y,
      34,
      34 * clamp(lean + Math.sin(t * 1.3 + x) * 0.05 + storm * 0.7, -0.9, 0.9),
      0.24,
      { color: c.f, bud: c.a },
    );
  bed.flush();
};

/** A war elephant with a small tower on its back, walking on the spot. */
export const tusker: DrawFigure = (g, c, { t, on }) => {
  const beat = t * 1.6;
  const leg = (x: number, phase: number, w: number): void => {
    const step = Math.sin(beat + phase) * 9;
    const lift = Math.max(0, Math.cos(beat + phase)) * 7;
    shape(
      g,
      c.f,
      closed(
        [x - w, -84],
        [x - w + step * 0.3, -40, x - w + 2 + step, -lift],
        [x + w - 1 + step, -lift],
        [x + w + step * 0.3, -40, x + w, -84],
      ),
      3,
      c.k,
    );
    ink(g, c.k, 2.4, (p) => {
      for (const toe of [-7, 0, 7])
        curve(
          [x + toe + step - 3, -lift - 1],
          [x + toe + step, -lift - 7, x + toe + step + 3, -lift - 1],
        )(p);
    });
  };

  leg(-58, 2, 15);
  leg(34, 5, 15);
  const sway = Math.sin(beat) * 0.018 + (1 - on) * Math.sin(t * 4) * 0.02;
  at(g, 0, 0, sway, 1, () => {
    ink(g, c.f, 5, curve([-94, -112], [-114, -96, -108, -62]));
    shape(
      g,
      c.f,
      closed([-108, -64], [-116, -50, -108, -42], [-100, -50, -108, -64]),
    );
    shape(
      g,
      c.f,
      closed(
        [-94, -76],
        [-104, -136, -62, -160, -6, -160],
        [40, -160, 70, -146, 72, -108],
        [72, -72, 40, -60, -10, -60],
        [-60, -60, -90, -62, -94, -76],
      ),
      3,
      c.k,
    );
    shape(
      g,
      c.b,
      closed(
        [-62, -152],
        [-20, -168, 30, -154],
        [36, -128, 32, -104],
        [-10, -94, -60, -104],
        [-66, -130, -62, -152],
      ),
      3.5,
      c.k,
    );
    ink(g, c.k, 3, curve([-60, -116], [-10, -106, 32, -116]));
    ink(g, c.k, 3, (p) => {
      for (const x of [-48, -32, -16, 0, 16])
        curve([x, -113], [x + 8, -126], [x + 16, -113])(p);
    });
    shape(g, c.a, box(-52, -206, 74, 46), 3.5, c.k);
    ink(g, c.k, 3, (p) => {
      for (const x of [-33.5, -15, 3.5]) curve([x, -204], [x, -178])(p);
      curve([-52, -178], [22, -178])(p);
    });
    shape(
      g,
      c.f,
      closed(
        [-66, -204],
        [-40, -218, -15, -240],
        [10, -218, 36, -204],
        [-15, -198, -66, -204],
      ),
      3.5,
      c.k,
    );
    const flag = Math.sin(t * lerp(8, 3, on)) * 4;
    ink(g, c.f, 4, curve([-15, -236], [-15, -268]));
    shape(
      g,
      c.b,
      closed(
        [-15, -268],
        [-30, -270 + flag, -48, -258 + flag],
        [-32, -252 + flag, -15, -250],
      ),
      2.5,
      c.k,
    );
  });
  leg(-34, 5, 17);
  leg(56, 2, 17);

  at(g, 82, -122, Math.sin(t * 1.3) * 0.03, 1, () => {
    const lift = Math.sin(t * 1.3) * 10 + on * 14;
    ink(
      g,
      c.k,
      31,
      curve(
        [34, 12],
        [52, 54, 60, 82, 84, 74],
        [104, 66, 98, 38 - lift, 86, 34 - lift],
      ),
    );
    ink(g, c.f, 24, curve([34, 12], [52, 54, 60, 82, 84, 74]));
    ink(g, c.f, 17, curve([80, 75], [102, 68, 98, 40 - lift, 87, 35 - lift]));
    shape(
      g,
      c.f,
      closed(
        [-26, -20],
        [-14, -48, 26, -50, 44, -22],
        [56, 0, 52, 26, 34, 36],
        [10, 44, -20, 30, -26, -20],
      ),
      3,
      c.k,
    );
    for (const { x, s } of [
      { x: 30, s: 0.9 },
      { x: 22, s: 1 },
    ])
      at(g, x, 26, 0, s, () =>
        shape(
          g,
          c.f,
          closed(
            [-6, 0],
            [0, 44, 46, 78, 98, 40],
            [58, 58, 24, 36, 12, -6],
            [4, -10, -4, -8, -6, 0],
          ),
          3.5,
          c.k,
        ),
      );
    oval(g, c.k, 24, -12, 4.4, 5);
    ink(g, c.k, 3, curve([15, -22], [24, -27, 33, -20]));
    at(g, -14, -26, Math.sin(t * 2) * 0.1, 1, () => {
      shape(
        g,
        c.f,
        closed(
          [0, -4],
          [-40, -18, -58, 14, -44, 52],
          [-32, 66, -14, 44, 6, 30],
          [16, 14, 14, 2, 0, -4],
        ),
        3.5,
        c.k,
      );
      ink(g, c.k, 2.6, curve([-8, 8], [-32, 6, -36, 34]));
    });
  });
};

/** End of a branch and the size of its curl. */
const DOOR_BRANCHES = [
  [72, -132, 9],
  [58, -156, 9],
  [36, -186, 8],
] as const;

/** A stone door with stars and two trees that curl over it. */
export const starDoor: DrawFigure = (g, c, { t, on }) => {
  const shine = ease(on);
  const width = 3 + shine * 0.8;
  shape(
    g,
    c.f,
    closed(
      [-86, 0],
      [-92, -90, -88, -120],
      [-80, -186, -40, -214, 0, -216],
      [40, -214, 80, -186, 88, -120],
      [92, -90, 86, 0],
    ),
  );
  ink(g, c.k, width, (p) => {
    curve(
      [-46, -4],
      [-46, -112],
      [-46, -152, -22, -170, 0, -172],
      [22, -170, 46, -152, 46, -112],
      [46, -4],
    )(p);
    curve([0, -4], [0, -108])(p);
    for (const side of [-1, 1]) {
      curve([side * 66, -4], [side * 66, -96])(p);
      curve([side * 58, -4], [side * 58, -100])(p);
    }
  });
  ink(g, c.k, 3, (p) => {
    for (const side of [-1, 1]) {
      for (const [x, y, r] of DOOR_BRANCHES) {
        curve([side * 62, -100], [side * (x + 6), y + 16, side * x, y])(p);
        p.moveTo(side * x + r * 0.6, y);
        p.arc(side * x, y, r * 0.6, 0, TAU * 0.8);
      }
      curve([side * 30, -14], [side * 14, -14])(p);
      curve([side * 9, -62], [side * 9, -50])(p);
    }
  });
  shape(
    g,
    c.k,
    star(
      0,
      -130,
      23 * (0.9 + shine * 0.14 + Math.sin(t * 1.5) * 0.05),
      8,
      0.36,
    ),
  );
  times(7, (i) => {
    const turn = (i - 3) * 0.24;
    shape(g, c.k, star(Math.sin(turn) * 60, -138 - Math.cos(turn) * 58, 5.6));
  });
};

/** Heights of the cuts between the pieces of the blade, left and right edge. */
const CUTS = [
  [-22, -20],
  [-58, -50],
  [-90, -96],
  [-128, -122],
  [-164, -164],
] as const;
/** Where each piece floats in the storm: x, y, turn. */
const SHARDS = [
  [-22, 16, -0.5],
  [20, 4, 0.42],
  [-26, -2, -0.35],
  [24, -8, 0.5],
] as const;
const BLADE_TOP = 164;
/** Depth of the notch where two pieces meet. */
const NOTCH = 7;

/** A broken sword whose pieces join in the sun. */
export const reforged: DrawFigure = (g, c, { t, on }) => {
  const whole = ease((on - 0.35) / 0.6);
  const apart = 1 - whole;
  shape(
    g,
    c.f,
    closed([-74, 0], [-66, -18, -40, -26, -10, -28], [26, -30, 62, -20, 74, 0]),
  );
  ink(g, c.k, 3, (p) => {
    curve([-46, -8], [-30, -16, -12, -14])(p);
    curve([24, -10], [38, -14, 50, -6])(p);
  });

  g.save();
  g.translate(0, Math.sin(t * 1.5) * 3 * (0.3 + apart) - 2);
  SHARDS.forEach(([dx, dy, turn], i) => {
    const [left0, right0] = CUTS[i]!;
    const [left1, right1] = CUTS[i + 1]!;
    const mid = (left0 + left1) / 2;
    const half = (y: number): number => 11 + (-y / BLADE_TOP) * 4;
    const first = i === 0;
    const last = i === SHARDS.length - 1;
    at(
      g,
      dx * apart,
      mid + dy * apart,
      turn * apart + Math.sin(t * 1.3 + i) * 0.06 * apart,
      1,
      () => {
        shape(
          g,
          c.f,
          (p) => {
            p.moveTo(-half(left0), left0 - mid);
            if (!first) p.lineTo(0, (left0 + right0) / 2 - mid + NOTCH);
            p.lineTo(half(right0), right0 - mid);
            p.lineTo(half(right1), right1 - mid);
            p.lineTo(0, (left1 + right1) / 2 - mid + (last ? 0 : NOTCH));
            p.lineTo(-half(left1), left1 - mid);
            p.closePath();
          },
          3,
          c.k,
        );
        ink(g, c.k, 2.6, curve([0, left0 - mid - 6], [0, left1 - mid + 12]));
      },
    );
  });
  for (const x of [-50, 50]) oval(g, c.a, x, -173, 10, 10, 3.5, c.k);
  shape(g, c.a, roundBox(-45, -180, 90, 14, 4), 3.5, c.k);
  shape(g, c.b, roundBox(-7, -226, 14, 46, 5), 3.5, c.k);
  ink(g, c.k, 2.6, (p) => {
    for (const y of [-218, -208, -198]) curve([-6, y + 4], [6, y - 4])(p);
  });
  oval(g, c.a, 0, -234, 12, 12, 3.5, c.k);
  shape(g, c.k, star(0, -234, 6.4));
  g.restore();

  if (whole <= 0.6) return;
  ink(g, c.f, 4, (p) => {
    for (const turn of [-1.2, -0.72, 0.72, 1.2]) {
      const k = 0.86 + Math.sin(t * 1.6 + turn * 4) * 0.08;
      curve(
        [Math.sin(turn) * 54, -120 - Math.cos(turn) * 34],
        [Math.sin(turn) * 86 * k, -120 - Math.cos(turn) * 62 * k],
      )(p);
    }
  });
};

const GLASS_RAYS = 14;
const GLASS_Y = -62;

/** A star shining in a stoppered bottle. */
export const starGlass: DrawFigure = (g, c, { t, on }) => {
  const glow = 0.9 + Math.sin(t * 1.4) * 0.08;
  const reach = lerp(0.7, 1, on);
  ink(g, c.f, 4.5, (p) =>
    times(GLASS_RAYS, (i) => {
      const turn = (i / GLASS_RAYS) * TAU + 0.224;
      const near = 62;
      const far = near + (i % 2 ? 16 : 34) * glow * reach;
      const behindNeck = turn < 0.4 || turn > TAU - 0.4;
      if (behindNeck || Math.abs(turn - Math.PI) < 0.5) return;
      curve(
        [Math.sin(turn) * near, GLASS_Y - Math.cos(turn) * near],
        [Math.sin(turn) * far, GLASS_Y - Math.cos(turn) * far],
      )(p);
    }),
  );
  shape(
    g,
    c.f,
    closed(
      [-10, -196],
      [-10, -152],
      [-10, -112, -46, -100, -46, -52],
      [-46, -20, -24, 0, 0, 0],
      [24, 0, 46, -20, 46, -52],
      [46, -100, 10, -112, 10, -152],
      [10, -196],
    ),
    3,
    c.k,
  );
  shape(
    g,
    c.k,
    closed(
      [-4, -186],
      [-4, -150],
      [-4, -106, -37, -96, -37, -52],
      [-37, -26, -19, -9, 0, -9],
      [19, -9, 37, -26, 37, -52],
      [37, -96, 4, -106, 4, -150],
      [4, -186],
    ),
  );
  ink(g, c.f, 2.6, (p) => {
    curve([-31, -62], [0, -30], [31, -62])(p);
    curve([0, -30], [0, -10])(p);
    curve([-23, -92], [-10, -100])(p);
    curve([23, -92], [10, -100])(p);
  });
  shape(
    g,
    c.f,
    star(0, -70, 23 * glow, 8, 0.36, Math.sin(t * 0.5) * 0.3),
    2.5,
    c.k,
  );
  shape(
    g,
    c.a,
    closed([-15, -200], [-13, -190], [13, -190], [15, -200]),
    3,
    c.k,
  );
  shape(g, c.b, closed([-13, -202], [0, -232], [13, -202]), 3.5, c.k);
  ink(g, c.k, 2.4, curve([0, -226], [-3, -204]));
};
