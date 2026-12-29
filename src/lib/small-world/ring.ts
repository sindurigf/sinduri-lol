/*
 * The One Ring: a band turned around its upright axis, plain while cool, with
 * invented letters inside and out while it glows.
 */
import { TAU, lerp, times } from './math';
import { closed, shape, type Ctx } from './paint';

type Spot = [number, number];

/** Radius, width along the axis and thickness, in units. */
export const RING = { r: 166, wide: 62, wall: 15 } as const;
const RUNES = 34;
const QUARTER = Math.PI / 2;
const LINE = 4;
/** Never edge on, where it would vanish. */
const THINNEST = 0.04;

export interface RingColors {
  readonly band: string;
  readonly inner: string;
  readonly face: string;
  readonly rune: string;
  readonly runeInside: string;
  readonly ink: string;
  readonly flash: string;
}

export interface RingState {
  readonly yaw: number;
  /** How bright a letter is, from its place around the ring, both 0 to 1. */
  readonly lit: (around: number) => number;
  /** Rays around the ring, 1 fresh to 0 gone. */
  readonly flash: number;
}

const bow = (
  u: number,
  v: number,
  r: number,
  from: number,
  to: number,
): Spot[] =>
  times(9, (i) => {
    const a = lerp(from, to, i / 8);
    return [u + Math.cos(a) * r, v + Math.sin(a) * r * 0.62];
  });

/** Strokes of made-up letters: u runs along the band, v across it, both from -1 to 1. */
const LETTERS: readonly (readonly Spot[])[][] = [
  [
    [
      [-0.62, -0.95],
      [-0.62, 0.4],
    ],
    bow(-0.12, 0.1, 0.5, Math.PI, TAU + 1.2),
    [
      [0.1, -0.62],
      [0.3, -0.8],
    ],
  ],
  [
    [
      [0.45, -0.3],
      [0.45, 0.95],
    ],
    bow(-0.05, 0.06, 0.5, 0.1, Math.PI * 1.9),
  ],
  [
    [
      [-0.7, -0.3],
      [-0.7, 0.95],
    ],
    bow(-0.35, 0.1, 0.35, Math.PI, TAU),
    bow(0.35, 0.1, 0.35, Math.PI, TAU + 1.3),
  ],
  [
    bow(-0.1, 0.1, 0.5, -0.6, Math.PI * 1.35),
    [
      [-0.3, -0.6],
      [-0.1, -0.8],
    ],
    [
      [0.1, -0.6],
      [0.3, -0.8],
    ],
  ],
  [
    [
      [0.6, -0.95],
      [0.6, 0.4],
    ],
    bow(0.15, 0.1, 0.45, 0.2, Math.PI * 1.9),
    [
      [-0.35, 0.75],
      [0.2, 0.75],
    ],
  ],
  [
    bow(-0.3, 0.1, 0.32, 0.6, TAU),
    bow(0.32, 0.1, 0.32, Math.PI, TAU + 1.6),
    [
      [-0.1, -0.62],
      [0.1, -0.62],
    ],
  ],
];

/** Draws the far half, behind whatever runs through the ring, or the near half. */
export const drawRing = (
  g: Ctx,
  c: RingColors,
  half: 'far' | 'near',
  { yaw, lit, flash }: RingState,
): void => {
  const turned = ((((yaw + QUARTER) % Math.PI) + Math.PI) % Math.PI) - QUARTER;
  const mirrored = turned < 0;
  const near = (half === 'near') !== mirrored;
  const cos = Math.max(THINNEST, Math.cos(turned));
  const reach = (RING.wide / 2) * Math.abs(Math.sin(turned));
  const { r } = RING;
  const hole = r - RING.wall;

  g.save();
  if (mirrored) g.scale(-1, 1);

  /* `a` is 0 at the far right side and PI at the near left side. */
  const on = (a: number, radius: number, side: number): Spot => [
    Math.cos(a) * radius * cos + reach * side,
    Math.sin(a) * radius,
  ];
  const arc = (from: number, to: number, radius: number, side: number) =>
    times(49, (i) => on(lerp(from, to, i / 48), radius, side));
  const fill = (color: string, spots: Spot[], edge = 0): void =>
    shape(g, color, closed(spots[0]!, ...spots.slice(1)), edge, c.ink);
  const line = (color: string, width: number, spots: readonly Spot[]): void =>
    shape(
      g,
      null,
      (p) => spots.forEach((s, i) => p[i ? 'lineTo' : 'moveTo'](...s)),
      width,
      color,
    );
  /* Light on the top of the front edge, thin at both ends. */
  const shine = (from: number, to: number): void => {
    const thick = (a: number): number =>
      Math.max(
        0,
        3.4 *
          Math.cos(
            ((a > Math.PI ? a - QUARTER * 3 : a + QUARTER) / 0.95) * QUARTER,
          ),
      );
    const edge = (sign: 1 | -1) =>
      times(25, (i) => {
        const a = lerp(from, to, (sign > 0 ? i : 24 - i) / 24);
        return on(a, (r + hole) / 2 + sign * thick(a), 1);
      });
    fill(c.face, [...edge(1), ...edge(-1)]);
  };
  const runes = (
    from: number,
    to: number,
    radius: number,
    size: number,
    color: string,
  ): void => {
    const spread = (Math.PI / RUNES) * 0.82;
    for (let i = 0; i < RUNES; i += 1) {
      const middle = ((i + 0.5) / RUNES) * TAU - QUARTER;
      const glow = lit(i / RUNES);
      if (middle < from || middle > to || glow < 0.03) continue;
      for (const stroke of LETTERS[(i * 7) % LETTERS.length]!)
        line(
          color,
          (size + 0.9) * glow,
          stroke.map(([u, v]) => on(middle + u * spread, radius, v * 0.74)),
        );
    }
  };

  if (!near) {
    /* The inside of the band, then its front edge. */
    fill(
      c.inner,
      [...arc(-QUARTER, QUARTER, hole, 1), ...arc(QUARTER, -QUARTER, hole, -1)],
      LINE,
    );
    runes(-QUARTER, QUARTER, hole, 1.9, c.runeInside);
    fill(c.band, [
      ...arc(-QUARTER - 0.02, QUARTER + 0.02, r, 1),
      ...arc(QUARTER + 0.02, -QUARTER - 0.02, hole, 1),
    ]);
    shine(-QUARTER - 0.02, -QUARTER + 0.95);
    line(c.ink, LINE, arc(-QUARTER, QUARTER, r, 1));
    line(c.ink, LINE, arc(-QUARTER, QUARTER, hole, 1));
  } else {
    /* The outside of the band, then its front edge. */
    const END = QUARTER * 3;
    fill(
      c.band,
      [...arc(QUARTER, END, r, -1), ...arc(END, QUARTER, r, 1)],
      LINE,
    );
    fill(c.inner, [
      ...arc(QUARTER + 0.02, QUARTER + 0.62, r, -0.94),
      ...arc(QUARTER + 0.3, QUARTER + 0.02, r, 0.94),
    ]);
    for (const [from, to] of [
      [2.45, 2.54],
      [2.585, 2.615],
    ] as const)
      fill(c.face, [
        ...arc(QUARTER * from, QUARTER * to, r, -0.93),
        ...arc(QUARTER * to, QUARTER * from, r, 0.93),
      ]);
    runes(QUARTER, END, r, 2.5, c.rune);
    fill(c.band, [
      ...arc(QUARTER - 0.02, END + 0.02, r, 1),
      ...arc(END + 0.02, QUARTER - 0.02, hole, 1),
    ]);
    shine(END - 0.95, END + 0.02);
    line(c.ink, LINE, arc(QUARTER, END, r, 1));
    line(c.ink, LINE, arc(QUARTER, END, hole, 1));
    line(c.ink, LINE + 1, arc(QUARTER, END, r, -1));
  }

  if (flash > 0 && half === 'far') {
    const RAYS = 20;
    times(RAYS, (i) => {
      const a = (i / RAYS) * TAU;
      const from = r + 22 + (1 - flash) * 46;
      const to = from + 40 * flash * (i % 2 ? 0.6 : 1);
      line(c.flash, 6, [
        [Math.cos(a) * from * (cos + 0.12), Math.sin(a) * from],
        [Math.cos(a) * to * (cos + 0.12), Math.sin(a) * to],
      ]);
    });
  }
  g.restore();
};
