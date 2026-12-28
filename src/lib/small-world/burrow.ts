/* Small lit rooms under the rabbit's rests. 0 0 is the middle of a room's floor. */
import { times } from './math';
import {
  at,
  circle,
  clip,
  closed,
  curve,
  ink,
  roundBox,
  shape,
  type Ctx,
  type Path,
  type WorldColors,
} from './paint';

export const ROOM = { half: 106, high: 76 } as const;

type DrawThing = (g: Ctx, c: WorldColors, t: number) => void;

const CUT = 3;
const RIM = 5;

const barrel: DrawThing = (g, { line, gold }) => {
  shape(g, line, closed([-30, 1], [-18, -16], [18, -16], [30, 1]));
  shape(g, line, circle(0, -34, 32));
  ink(g, gold, CUT, circle(0, -34, 24));
  clip(g, circle(0, -34, 23), () => {
    for (const x of [-9, 9]) ink(g, gold, CUT, curve([x, -60], [x, -8]));
  });
  shape(g, gold, circle(0, -19, 4));
};

const APPLES = [
  [-22, -40],
  [0, -40],
  [22, -40],
  [-11, -54],
  [11, -54],
] as const;

const crate: DrawThing = (g, { line, gold }) => {
  for (const [x, y] of APPLES) shape(g, line, circle(x, y, 12));
  for (const x of [-11, 11])
    ink(g, line, CUT, curve([x, -64], [x + 1, -70, x + 7, -71]));
  shape(g, line, closed([-42, -40], [42, -40], [36, 1], [-36, 1]));
  ink(g, gold, CUT, curve([-39, -27], [39, -27]));
  ink(g, gold, CUT, curve([-37, -13], [37, -13]));
};

const QUILT = closed(
  [-22, -26],
  [-14, -64, 26, -58],
  [50, -48, 76, -50, 76, -26],
);

const bed: DrawThing = (g, { line, gold }) => {
  shape(g, line, roundBox(-86, -84, 13, 85, 6));
  shape(g, line, roundBox(76, -54, 12, 55, 6));
  shape(g, line, roundBox(-80, -26, 160, 16, 3));
  shape(g, line, closed([-70, -26], [-70, -50, -28, -52, -26, -26]));
  shape(g, line, QUILT);
  clip(g, QUILT, () => {
    times(8, (i) => {
      const x = i * 21 - 44;
      ink(g, gold, CUT, curve([x, -22], [x + 42, -68]));
      ink(g, gold, CUT, curve([x, -68], [x + 42, -22]));
    });
  });
};

/** Hangs from 0 0. */
const lantern: DrawThing = (g, { line, gold }, t) => {
  g.rotate(Math.sin(t * 1.1) * 0.05);
  ink(g, line, CUT, curve([0, -4], [0, 14]));
  shape(g, line, closed([-12, 22], [0, 9, 12, 22]));
  shape(g, line, roundBox(-14, 21, 28, 34, 5));
  shape(g, gold, roundBox(-9, 26, 18, 24, 4));
  const flame = 16 + Math.sin(t * 6) * 1.2;
  shape(g, line, closed([0, 47], [-7, 42, 0, 47 - flame], [7, 42, 0, 47]));
};

const COINS = 7;

const chest: DrawThing = (g, { line, gold }) => {
  shape(
    g,
    line,
    closed([-50, -46], [-56, -98, 38, -104, 50, -66], [50, -52], [-36, -42]),
  );
  ink(g, gold, CUT, curve([-36, -53], [-32, -84, 26, -86, 38, -63]));
  times(COINS, (i) => {
    const heap = Math.sin((i / (COINS - 1)) * Math.PI) * 11;
    shape(g, line, circle(i * 13 - 39, -44 - heap, 9.5));
  });
  for (const [x, y] of [
    [-21, -50],
    [0, -55],
    [20, -50],
  ] as const)
    ink(g, gold, CUT, circle(x, y, 4.6));
  shape(g, line, roundBox(-52, -40, 104, 41, 4));
  ink(g, gold, CUT, curve([-52, -26], [52, -26]));
  shape(g, gold, roundBox(-9, -33, 18, 19, 3));
  shape(g, line, circle(0, -23, 3.6));
};

/** Hangs around 0 0: an island, a trail and a cross. */
const map: DrawThing = (g, { line, gold }) => {
  shape(
    g,
    line,
    closed(
      [-62, -36],
      [-20, -30, 16, -42],
      [40, -36, 62, -40],
      [60, 34],
      [20, 28, -16, 38],
      [-40, 34, -60, 38],
    ),
  );
  ink(
    g,
    gold,
    CUT,
    closed(
      [-46, -2],
      [-44, -24, -18, -20],
      [0, -14, -12, 4],
      [-26, 14, -46, -2],
    ),
  );
  for (const [x, y] of [
    [-2, 8],
    [8, 3],
    [17, -3],
  ] as const)
    shape(g, gold, circle(x, y, 2.4));
  ink(g, gold, 5, curve([26, -20], [44, 0]));
  ink(g, gold, 5, curve([44, -20], [26, 0]));
};

/** What is in a room: where, how large, and how high it hangs if it does not stand. */
interface Placed {
  readonly draw: DrawThing;
  readonly x: number;
  readonly s: number;
  readonly hangs?: number;
}

/** A pantry, a bedroom and a treasure room, in turn. */
const ROOMS: readonly (readonly Placed[])[] = [
  [
    { draw: barrel, x: -42, s: 0.74 },
    { draw: crate, x: 40, s: 0.68 },
  ],
  [
    { draw: bed, x: -14, s: 0.6 },
    { draw: lantern, x: 58, s: 0.6, hangs: 66 },
  ],
  [
    { draw: chest, x: -42, s: 0.56 },
    { draw: map, x: 40, s: 0.54, hangs: 32 },
  ],
];

/** A dome whose floor follows the world's curve, which falls `drop` from the middle to its ends. */
const dome = (drop: number): Path => {
  const { half: h, high } = ROOM;
  return closed(
    [-h + 12, drop + 3],
    [-h - 3, drop + 4, -h, drop - 14],
    [-h + 4, -high * 0.72, -h * 0.62, -high + 1, 0, -high],
    [h * 0.62, -high + 1, h - 4, -high * 0.72, h, drop - 14],
    [h + 3, drop + 4, h - 12, drop + 3],
    [0, 1 - drop, 12 - h, drop + 3],
  );
};

/** `reach` is the world's radius in the room's own units. */
export const drawRoom = (
  g: Ctx,
  colors: WorldColors,
  which: number,
  reach: number,
  t: number,
): void => {
  shape(g, colors.gold, dome(ROOM.half ** 2 / (2 * reach)), RIM, colors.rim);
  for (const { draw, x, s, hangs } of ROOMS[which % ROOMS.length] ?? []) {
    const turn = x / reach;
    const y = hangs === undefined ? (1 - Math.cos(turn)) * reach + 1 : -hangs;
    at(g, x, y, hangs === undefined ? turn : 0, s, () => draw(g, colors, t));
  }
};
