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
  for (let i = 0; i < part.length; i += 1) {
    const dx = from[i * 2]! - x;
    const dy = from[i * 2 + 1]! - y;
    const d = dx * dx + dy * dy + OWN_SOFT;
    const v = 1 / (d * d * d);
    own[part[i]!]! += v;
    sum += v;
    weights[i] = d;
  }
  const hear = LISTEN.map((_, p) => {
    let heard = 0;
    for (let q = 0; q < COUNT; q += 1)
      heard += (own[q]! / sum) * LISTEN[q]![p]!;
    return heard;
  });
  for (let i = 0; i < part.length; i += 1) {
    const d = weights[i]! + WEIGHT_SOFT;
    weights[i] = hear[part[i]!]! / (d * Math.sqrt(d));
  }
};

/** What the marks count at one point: its offset from their middle, their spread, then a share and a weighted offset for each mark. */
type Learned = Float32Array;
const HEAD_SIZE = 3;
const PER_MARK = 3;

const learn = (
  source: Float64Array,
  part: readonly number[],
  x: number,
  y: number,
): Learned => {
  const n = part.length;
  const weights = new Float64Array(n);
  weigh(source, part, x, y, weights);
  let sum = 0;
  let px = 0;
  let py = 0;
  for (let i = 0; i < n; i += 1) {
    const v = weights[i]!;
    sum += v;
    px += v * source[i * 2]!;
    py += v * source[i * 2 + 1]!;
  }
  px /= sum;
  py /= sum;
  const learned = new Float32Array(HEAD_SIZE + n * PER_MARK);
  let spread = 0;
  for (let i = 0; i < n; i += 1) {
    const share = weights[i]! / sum;
    const dx = source[i * 2]! - px;
    const dy = source[i * 2 + 1]! - py;
    spread += share * (dx * dx + dy * dy);
    const at = HEAD_SIZE + i * PER_MARK;
    learned[at] = share;
    learned[at + 1] = share * dx;
    learned[at + 2] = share * dy;
  }
  learned.set([x - px, y - py, spread]);
  return learned;
};

/** What a rabbit has learned so far, by drawing. Megabytes, so it goes when its rabbit goes. */
export type Memory = Map<string, Learned[]>;

/**
 * `memo` names a fixed list of points that is always asked for in the same
 * order: a drawing's points never move, so each is learned once.
 */
export const bender = (
  from: Marks,
  to: Marks,
  kept: Memory,
  memo: string,
): Bend => {
  const names = Object.keys(to).filter((name) => from[name] && to[name]);
  const flat = (marks: Marks): Float64Array =>
    Float64Array.from(names.flatMap((name) => [...marks[name]!]));
  const source = flat(from);
  const target = flat(to);
  const part = names.map(partOf);
  const id = `${memo} ${names.join()}`;
  const points = kept.get(id) ?? [];
  kept.set(id, points);
  let turn = 0;

  return (x, y) => {
    const learned = (points[turn] ??= learn(source, part, x, y));
    turn += 1;
    let qx = 0;
    let qy = 0;
    let a = 0;
    let b = 0;
    for (let i = 0; i < part.length; i += 1) {
      const at = HEAD_SIZE + i * PER_MARK;
      const tx = target[i * 2]!;
      const ty = target[i * 2 + 1]!;
      const dx = learned[at + 1]!;
      const dy = learned[at + 2]!;
      qx += learned[at]! * tx;
      qy += learned[at]! * ty;
      a += dx * tx + dy * ty;
      b += dx * ty - dy * tx;
    }
    const grow = 1 / Math.sqrt((Math.hypot(a, b) || 1) * learned[2]!);
    const c = a * grow;
    const s = b * grow;
    const ox = learned[0]!;
    const oy = learned[1]!;
    return [qx + c * ox - s * oy, qy + s * ox + c * oy];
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
