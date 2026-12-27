/*
 * Moving least squares, close to rigid: every line of the rabbit follows the
 * marks near it. A line listens to its own body part first, to joined parts a
 * little, and hardly to parts that only happen to lie close.
 */

export type Pair = readonly [number, number];
export type Marks = Readonly<Record<string, Pair | null>>;
export type Bend = (x: number, y: number) => Pair;
/** Points of the outline and the push each still needs: x, y, dx, dy, flat. */
type Ties = readonly number[];

const PARTS = [
  /^earL/,
  /^earR/,
  /^(top|eye|nose|mouth|cheek|chin|jaw)/,
  /^tail/,
  /^(back|rump|knee|belly|chest)/,
  /^(paw|arm|shoulder)/,
  /^(toe|heel|hock)/,
] as const;
const COUNT = PARTS.length;

/** Indexes into PARTS that hang together. */
const JOINED: readonly Pair[] = [
  [0, 2],
  [1, 2],
  [2, 4],
  [3, 4],
  [4, 5],
  [4, 6],
];
const APART = 0.5;

const partOf = (name: string): number =>
  PARTS.findIndex((test) => test.test(name));

const joined = (a: number, b: number): boolean =>
  a === b ||
  JOINED.some(([p, q]) => (p === a && q === b) || (p === b && q === a));

const LISTEN = Array.from({ length: COUNT }, (_, a) =>
  Array.from({ length: COUNT }, (_, b) => (joined(a, b) ? 1 : APART)),
);

/** Keeps a point on a mark from weighing infinitely much. */
const OWN_SOFT = 12;
const WEIGHT_SOFT = 18;

/** Fills `weights`: how much each mark in `from` (flat, x y) counts at a point. */
const weigh = (
  from: Float64Array,
  part: readonly number[],
  x: number,
  y: number,
  weights: Float64Array,
): void => {
  const own = new Float64Array(COUNT);
  let sum = 0;
  part.forEach((p, i) => {
    const dx = from[i * 2]! - x;
    const dy = from[i * 2 + 1]! - y;
    const d = dx * dx + dy * dy + OWN_SOFT;
    const v = 1 / (d * d * d);
    own[p]! += v;
    sum += v;
    weights[i] = d;
  });
  part.forEach((p, i) => {
    let hear = 0;
    for (let q = 0; q < COUNT; q += 1) hear += (own[q]! / sum) * LISTEN[q]![p]!;
    const d = weights[i]! + WEIGHT_SOFT;
    weights[i] = hear / (d * Math.sqrt(d));
  });
};

export const bender = (from: Marks, to: Marks): Bend => {
  const names = Object.keys(to).filter((name) => from[name] && to[name]);
  const n = names.length;
  const source = Float64Array.from(names.flatMap((name) => [...from[name]!]));
  const target = Float64Array.from(names.flatMap((name) => [...to[name]!]));
  const weights = new Float64Array(n);
  const part = names.map(partOf);

  return (x, y) => {
    weigh(source, part, x, y, weights);
    let sum = 0;
    let px = 0;
    let py = 0;
    let qx = 0;
    let qy = 0;
    for (let i = 0; i < n; i += 1) {
      const v = weights[i]!;
      sum += v;
      px += v * source[i * 2]!;
      py += v * source[i * 2 + 1]!;
      qx += v * target[i * 2]!;
      qy += v * target[i * 2 + 1]!;
    }
    px /= sum;
    py /= sum;
    qx /= sum;
    qy /= sum;
    let a = 0;
    let b = 0;
    let spread = 0;
    for (let i = 0; i < n; i += 1) {
      const v = weights[i]!;
      const dx = source[i * 2]! - px;
      const dy = source[i * 2 + 1]! - py;
      const ex = target[i * 2]! - qx;
      const ey = target[i * 2 + 1]! - qy;
      a += v * (dx * ex + dy * ey);
      b += v * (dx * ey - dy * ex);
      spread += v * (dx * dx + dy * dy);
    }
    const length = Math.hypot(a, b) || 1;
    const grow = Math.sqrt(length / spread);
    const c = (a / length) * grow;
    const s = (b / length) * grow;
    return [qx + c * (x - px) - s * (y - py), qy + s * (x - px) + c * (y - py)];
  };
};

const PULL_NEAR = 160;
const PULL_FAINT = 0.0002;
const PULL_REACH = 6400;
const PULL_GAIN = 60;

/** A second, small bend that lays an outline onto the points it is tied to. */
export const pull =
  (ties: Ties): Bend =>
  (x, y) => {
    let sum = PULL_FAINT;
    let a = 0;
    let b = 0;
    for (let i = 0; i < ties.length; i += 4) {
      const dx = ties[i]! - x;
      const dy = ties[i + 1]! - y;
      const d = dx * dx + dy * dy;
      if (d > PULL_REACH) continue;
      const v = PULL_GAIN / ((d + PULL_NEAR) * (d + PULL_NEAR));
      sum += v;
      a += v * ties[i + 2]!;
      b += v * ties[i + 3]!;
    }
    return [x + a / sum, y + b / sum];
  };
