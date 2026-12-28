/*
 * One picture in each room under the meadow: Vienna, the way to the mountain
 * of fire, and a ship at sea. A room is ROOM in burrow.ts; 0 0 is the middle
 * of its floor.
 */
import { TAU, times, wrap } from './math';
import {
  at,
  box,
  circle,
  clip,
  closed,
  curve,
  ink,
  roundBox,
  shape,
  star,
  type Ctx,
  type Path,
  type Tones,
} from './paint';

export interface ViewTones extends Tones {
  /** Everything far away. */
  readonly far: string;
}

export interface View {
  /** Painted once. */
  still(g: Ctx, tones: ViewTones): void;
  /** Painted over `still` in every frame. */
  moving(g: Ctx, tones: ViewTones, t: number): void;
}

type Spot = readonly [number, number];

/** Keeps shapes of one color apart. */
const EDGE = 2.6;
const FINE_EDGE = 2;

const put = (
  g: Ctx,
  { k }: ViewTones,
  color: string,
  path: Path,
  edge = EDGE,
): void => shape(g, color, path, edge, k);

const drawStars = (g: Ctx, { f }: ViewTones, places: readonly Spot[]): void => {
  for (const [x, y] of places) shape(g, f, star(x, y, 3.2, 4, 0.35));
};

/** Left edge, width, height. */
const HOUSES = [
  [-150, 26, 26],
  [-124, 22, 34],
  [-36, 26, 32],
  [-10, 24, 25],
  [14, 20, 36],
  [98, 24, 28],
  [122, 30, 36],
] as const;

const drawHouses = (g: Ctx, { far, k }: ViewTones): void => {
  for (const [x, w, h] of HOUSES) {
    shape(g, far, box(x, -h, w - 1.5, h + 12));
    times(4, (i) => {
      const left = x + 5 + (i % 2) * (w - 15);
      shape(g, k, box(left, -h + 6 + Math.floor(i / 2) * 11, 4, 5.5));
    });
  }
};

const archWindow = (x: number, foot: number, h: number, half: number): Path =>
  closed(
    [x - half, foot],
    [x - half, foot - h],
    [x, foot - h - 5, x + half, foot - h],
    [x + half, foot],
  );

/** St. Stephen's: one tall spire and a steep roof with a zigzag of tiles. */
const drawCathedral = (g: Ctx, tones: ViewTones): void => {
  const { f, k, a } = tones;
  put(
    g,
    tones,
    f,
    closed([-88, 6], [-88, -40], [-70, -54], [-46, -40], [-46, 6]),
  );
  const roof = closed([-88, -26], [-80, -50], [-50, -50], [-42, -26]);
  put(g, tones, a, roof);
  clip(g, roof, () => {
    times(21, (i) => {
      const x = -92 + (i % 7) * 8;
      const y = -30 - Math.floor(i / 7) * 8;
      ink(g, k, 2, curve([x, y], [x + 4, y - 6], [x + 8, y]));
    });
  });
  put(
    g,
    tones,
    f,
    closed(
      [-103, 6],
      [-103, -34],
      [-100, -46],
      [-94.5, -80],
      [-89, -46],
      [-86, -34],
      [-86, 6],
    ),
  );
  for (const foot of [-25, -9]) shape(g, k, archWindow(-94.5, foot, 7, 3));
  for (const x of [-76, -66, -56]) shape(g, k, archWindow(x, -6, 9, 2.6));
};

const WHEEL = { x: 62, y: -40, r: 33, cabins: 12, speed: 0.12 } as const;

/** The giant wheel of the Prater. */
const drawWheel = (g: Ctx, tones: ViewTones, t: number): void => {
  const { x, y, r, cabins, speed } = WHEEL;
  const { f, a, b } = tones;
  const on = (step: number): Spot => {
    const angle = t * speed + (step / cabins) * TAU;
    return [x + Math.cos(angle) * r, y + Math.sin(angle) * r];
  };
  ink(g, a, 3, circle(x, y, r));
  ink(g, a, 1.6, circle(x, y, r - 6));
  times(cabins, (i) => ink(g, a, 1.4, curve([x, y], on(i))));
  times(cabins, (i) => {
    const [left, top] = on(i + 0.5);
    put(g, tones, b, roundBox(left - 5, top - 3.6, 10, 8, 2));
  });
  put(g, tones, f, circle(x, y, 4.5));
};

const vienna: View = {
  still: (g, tones) => {
    drawStars(g, tones, [
      [-126, -48],
      [-34, -70],
      [8, -58],
      [112, -66],
      [-104, -66],
    ]);
    drawHouses(g, tones);
    drawCathedral(g, tones);
    const { x, y } = WHEEL;
    put(
      g,
      tones,
      tones.f,
      closed(
        [x - 3, y],
        [x + 3, y],
        [x + 25, 6],
        [x + 19, 6],
        [x, y + 9],
        [x - 19, 6],
        [x - 25, 6],
      ),
    );
  },
  moving: drawWheel,
};

const WALKER_SIZE = 0.63;

const drawWalker = (
  g: Ctx,
  tones: ViewTones,
  color: string,
  x: number,
  pack: boolean,
): void =>
  at(g, x, -1, 0, WALKER_SIZE, () => {
    const cloak = closed(
      [-7, 1],
      [-8, -14, -3.5, -20],
      [3.5, -20],
      [8, -14, 7, 1],
    );
    put(g, tones, color, cloak, FINE_EDGE);
    put(g, tones, color, circle(0.5, -24, 5.2), FINE_EDGE);
    if (pack) put(g, tones, color, roundBox(-13, -20, 8, 13, 3), FINE_EDGE);
  });

/** Two friends walk to the mountain of fire; the eye on the dark tower looks for them. */
const mountain: View = {
  still: (g, tones) => {
    const { f, k, a, b, far } = tones;
    drawStars(g, tones, [
      [-28, -68],
      [-122, -50],
      [6, -50],
      [-46, -44],
    ]);
    shape(
      g,
      far,
      closed(
        [-150, 12],
        [-150, -14],
        [-128, -26],
        [-110, -12],
        [-60, -20],
        [-40, -8],
        [-10, -16],
        [20, 12],
      ),
    );
    shape(
      g,
      far,
      closed(
        [-14, 12],
        [10, -20],
        [28, -36],
        [44, -62],
        [78, -62],
        [92, -40],
        [116, -20],
        [150, 0],
        [150, 14],
      ),
    );
    put(
      g,
      tones,
      b,
      closed(
        [44, -63],
        [78, -63],
        [72, -56],
        [70, -40, 84, -30],
        [92, -20, 88, -6],
        [82, -20, 72, -27],
        [64, -34, 63, -52],
        [58, -40, 50, -34],
        [38, -24, 36, -10],
        [32, -26, 44, -38],
        [52, -46, 50, -56],
      ),
    );
    put(
      g,
      tones,
      f,
      closed(
        [-98, 8],
        [-94, -30],
        [-97, -46],
        [-104, -62],
        [-93, -53],
        [-85, -53],
        [-74, -62],
        [-81, -46],
        [-84, -30],
        [-80, 8],
      ),
    );
    for (const y of [-34, -22, -10]) ink(g, k, 2, curve([-94, y], [-84, y]));
    put(g, tones, k, closed([-60, 14], [-20, -8, 24, 14]));
    ink(g, far, 3, curve([-58, 12], [-20, -9, 22, 12]));
    drawWalker(g, tones, a, -26, false);
    drawWalker(g, tones, f, -9, true);
  },
  moving: (g, { k, a, b }, t) => {
    shape(
      g,
      b,
      closed(
        [48, -62],
        [52, -74 - Math.sin(t * 3) * 2, 57, -66],
        [61, -82 - Math.sin(t * 4) * 2, 65, -66],
        [70, -75 - Math.cos(t * 3) * 2, 74, -62],
      ),
    );
    const eye = closed(
      [-101, -65],
      [-89, -78, -77, -65],
      [-89, -52, -101, -65],
    );
    shape(g, a, eye, 2.4, k);
    const look = Math.sin(t * 0.7) * 3;
    shape(g, k, (p) => p.ellipse(look - 89, -65, 1.9, 5.4, 0, 0, TAU));
  },
};

const MANE = 9;

const drawShip = (g: Ctx, tones: ViewTones): void => {
  const { f, k, a, b } = tones;
  ink(g, f, 3, curve([-12, -18], [-12, -72]));
  ink(g, f, 3, curve([16, -18], [16, -62]));
  put(
    g,
    tones,
    f,
    closed(
      [-32, -66],
      [-12, -72, 9, -66],
      [15, -48, 9, -32],
      [-12, -38, -32, -32],
      [-38, -48, -32, -66],
    ),
  );
  ink(g, b, 4, curve([-24, -66], [-24, -36]));
  ink(g, b, 4, curve([-12, -67.6], [-12, -37.5]));
  ink(g, b, 4, curve([0, -66], [0, -36]));
  put(
    g,
    tones,
    f,
    closed(
      [10, -57],
      [20, -60, 32, -57],
      [36, -45, 32, -34],
      [20, -38, 10, -34],
      [5, -45, 10, -57],
    ),
  );
  shape(g, b, closed([-12, -72], [-12, -80], [-26, -77], [-20, -76]));
  put(
    g,
    tones,
    a,
    closed([-44, -22], [-30, -20], [30, -20], [42, -24], [34, 2], [-34, 2]),
  );
  ink(g, k, 2.4, curve([-39, -12], [37, -12]));
  for (const x of [-18, 0, 18]) shape(g, k, circle(x, -5, 2.6));
  /* A smiling lion leads it. */
  times(MANE, (i) => {
    const angle = (i / MANE) * TAU;
    const x = 48 + Math.cos(angle) * 8.5;
    shape(g, b, circle(x, Math.sin(angle) * 8.5 - 27, 4));
  });
  put(g, tones, f, circle(48, -27, 7));
  for (const x of [46, 51]) shape(g, k, circle(x, -28, 1.2));
  ink(g, k, 1.4, curve([45, -25], [48.5, -22.5, 52, -25]));
};

const WAVE = 30;

const drawWaves = (
  g: Ctx,
  tones: ViewTones,
  color: string,
  top: number,
  drift: number,
): void =>
  put(g, tones, color, (p) => {
    const from = wrap(drift, WAVE) - 190;
    p.moveTo(-190, WAVE);
    p.lineTo(-190, top);
    times(13, (i) => {
      const x = from + i * WAVE;
      p.quadraticCurveTo(x + 2, top + 6, x + WAVE / 2, top);
      p.quadraticCurveTo(x + 17, top + 4.2, x + WAVE, top);
    });
    p.lineTo(220, WAVE);
    p.closePath();
  });

/** Palm leaves from the top of the trunk: across, down. */
const PALM = [
  [-20, -2],
  [-13, -11],
  [8, -12],
  [17, -3],
  [12, 6],
] as const;

const sea: View = {
  still: (g, tones) => {
    const { far } = tones;
    drawStars(g, tones, [
      [-116, -58],
      [-66, -70],
      [60, -70],
      [122, -50],
    ]);
    shape(g, far, circle(86, -30, 26));
    shape(g, far, closed([-140, 8], [-118, -16, -84, 8]));
    ink(g, far, 4, curve([-114, -6], [-116, -28, -108, -44]));
    at(g, -108, -44, 0, 1, () => {
      for (const [x, y] of PALM)
        shape(
          g,
          far,
          closed([0, 0], [x * 0.5, y - 5, x, y + 5], [x * 0.4, y + 2, 0, 0]),
        );
    });
  },
  moving: (g, tones, t) => {
    drawWaves(g, tones, tones.far, -6, t * -5);
    const rise = 2 + Math.sin(t * 1.4) * 1.6;
    at(g, -4, rise, Math.sin(t * 1.1) * 0.035, 1, () => drawShip(g, tones));
    drawWaves(g, tones, tones.f, 0, t * 5);
  },
};

export const VIEWS = [vienna, mountain, sea] as const;
