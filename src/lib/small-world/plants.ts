/*
 * Stalks, buds, wheat and leaves. A bed gathers every plant of one color and
 * width into one path, so a whole meadow is a few strokes and fills.
 */
import { TAU, clamp, lerp, times } from './math';
import type { Ctx, WorldColors } from './paint';

type Kind = 'bud' | 'wheat' | 'umbel' | 'leaf' | 'blade';

export interface PlantStyle {
  readonly color: string;
  readonly bud: string;
  readonly kind?: Kind;
  /** Radians the head turns away from the stalk. */
  readonly nod?: number;
}

export interface Bed {
  stem(
    x: number,
    y: number,
    height: number,
    lean: number,
    thick: number,
    style: PlantStyle,
  ): void;
  leaf(
    color: string,
    x: number,
    y: number,
    length: number,
    width: number,
    turn: number,
  ): void;
  /** What a plant of this kind has under the ground, `length` deep and straight down when `turn` is 0. */
  root(
    x: number,
    y: number,
    length: number,
    turn: number,
    color: string,
    kind?: Kind,
  ): void;
  /** Draws everything gathered so far. */
  flush(): void;
}

/** Leaves on a budded stalk: least height, how many, the share of the stalk between them. */
const TIERS = [
  { least: 200, count: 5, apart: 0.1 },
  { least: 92, count: 3, apart: 0.15 },
  { least: 42, count: 2, apart: 0.19 },
] as const;
const GRAINS = 7;
const RAYS = 7;
/** Share of the stalk, side of the leaf. */
const LEAF_PLACES = [
  [0.2, 1],
  [0.36, -1],
  [0.54, 1],
] as const;
const SIDES = [-1, 1] as const;

const ROOT_LINE = 1.8;
/** Side roots of a budded stalk: share of the depth, side, length as a share of the depth. */
const SIDE_ROOTS = [
  [0.2, -1, 0.36],
  [0.4, 1, 0.34],
  [0.6, -1, 0.24],
] as const;
/** Wheat's fan of roots: radians off straight down, share of the depth. */
const FAN = [
  [-0.75, 0.6],
  [-0.36, 0.88],
  [0, 1],
  [0.36, 0.84],
  [0.75, 0.62],
] as const;
/** Hairs under a bulb, in radians off straight down. */
const HAIRS = [-0.4, 0, 0.4] as const;

/** A stalk leaning further than this share of its height would lie down. */
const MOST_LEAN = 0.94;

const cubic = (f: number, a: number, b: number, c: number, d: number) => {
  const m = 1 - f;
  return m * m * m * a + 3 * m * m * f * b + 3 * m * f * f * c + f * f * f * d;
};

const addSeed = (
  p: Path2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  turn: number,
): void => {
  p.moveTo(x + rx * Math.cos(turn), y + rx * Math.sin(turn));
  /* The way round `addLeaf` goes: against it, an overlap of the two is a hole. */
  p.ellipse(x, y, rx, ry, turn, TAU, 0, true);
};

/** A pointed leaf from x y toward `turn` (0 is up), its tip pushed sideways by `bend`. */
const addLeaf = (
  p: Path2D,
  x: number,
  y: number,
  length: number,
  width: number,
  turn: number,
  bend = 0,
): void => {
  const dx = Math.sin(turn);
  const dy = -Math.cos(turn);
  const tipX = x + dx * length - dy * bend;
  const tipY = y + dy * length + dx * bend;
  const midX = x + dx * length * 0.5;
  const midY = y + dy * length * 0.5;
  p.moveTo(x, y);
  p.quadraticCurveTo(midX - dy * width, midY + dx * width, tipX, tipY);
  p.quadraticCurveTo(midX + dy * width, midY - dx * width, x, y);
};

export const createBed = (g: Ctx): Bed => {
  const lines = new Map<string, { color: string; width: number; p: Path2D }>();
  const fills = new Map<string, Path2D>();

  const lineOf = (color: string, wide: number): Path2D => {
    const width = Number(wide.toFixed(1));
    const key = `${color}|${width}`;
    const found = lines.get(key) ?? { color, width, p: new Path2D() };
    lines.set(key, found);
    return found.p;
  };
  const fillOf = (color: string): Path2D => {
    const found = fills.get(color) ?? new Path2D();
    fills.set(color, found);
    return found;
  };

  return {
    stem: (
      x,
      y,
      height,
      lean,
      thick,
      { color, bud, kind = 'bud', nod = 0 },
    ) => {
      const most = height * MOST_LEAN;
      const l = clamp(lean, -most, most);
      const h = Math.sqrt(height * height - l * l);
      const k = 0.55 + thick * 3.3;
      const w = Math.max(1.1, (0.55 + thick * 3.1) * 0.55);
      const tipX = x + l;
      const tipY = y - h;

      if (kind === 'blade') {
        const p = fillOf(color);
        p.moveTo(x - k * 1.1, y);
        p.quadraticCurveTo(x + l * 0.2 - k * 0.9, y - h * 0.6, tipX, tipY);
        p.quadraticCurveTo(x + l * 0.2 + k * 1.1, y - h * 0.55, x + k * 1.1, y);
        p.closePath();
        return;
      }

      const on = (f: number): [number, number] => [
        cubic(f, x, x + l * 0.18, x + l * 0.62, tipX),
        cubic(f, y, y - h * 0.45, y - h * 0.8, tipY),
      ];
      const turnAt = (f: number): number => {
        const [ax, ay] = on(Math.max(0, f - 0.04));
        const [bx, by] = on(Math.min(1, f + 0.04));
        return Math.atan2(bx - ax, ay - by);
      };
      const stalk = lineOf(color, w);
      const head = fillOf(bud);
      const tip = turnAt(1);
      stalk.moveTo(x, y);
      stalk.bezierCurveTo(
        x + l * 0.18,
        y - h * 0.45,
        x + l * 0.62,
        y - h * 0.8,
        tipX,
        tipY,
      );

      if (kind === 'wheat') {
        const awn = lineOf(bud, Math.max(0.9, w * 0.5));
        const share = Math.min(0.34, (k * 26) / height);
        times(GRAINS, (i) => {
          const f = 1 - share * (1 - i / GRAINS);
          const [a, b] = on(f);
          const turn = turnAt(f) + nod * (i / GRAINS);
          for (const side of SIDES) {
            const grain = turn + side * 0.42;
            const hair = turn + side * 0.26;
            addLeaf(head, a, b, k * 6.4, k * 2.1, grain);
            awn.moveTo(
              a + Math.sin(grain) * k * 6,
              b - Math.cos(grain) * k * 6,
            );
            awn.lineTo(
              a + Math.sin(hair) * k * 13,
              b - Math.cos(hair) * k * 13,
            );
          }
        });
        addLeaf(head, tipX, tipY, k * 7, k * 2.1, tip);
        return;
      }

      if (kind === 'umbel') {
        const ray = lineOf(color, Math.max(0.9, w * 0.6));
        times(RAYS, (i) => {
          const step = i - (RAYS - 1) / 2;
          const turn = tip + nod + step * 0.36;
          const length = k * (8.6 - Math.abs(step) * 0.5);
          const a = tipX + Math.sin(turn) * length;
          const b = tipY - Math.cos(turn) * length;
          ray.moveTo(tipX, tipY);
          ray.lineTo(a, b);
          addSeed(head, a, b, k * 1.5, k * 1.5, 0);
        });
        return;
      }

      if (kind === 'leaf') {
        for (const [f, side] of LEAF_PLACES)
          addLeaf(
            fillOf(color),
            ...on(f),
            height * 0.24,
            k * 2.2,
            turnAt(f) + side * 0.75 + nod,
            side * height * 0.05,
          );
      } else {
        const tier = TIERS.find(({ least }) => height > least);
        times(tier?.count ?? 0, (i) => {
          const f = 0.55 + tier!.apart * i;
          const side = i % 2 ? 1 : -1;
          addLeaf(
            head,
            ...on(f),
            k * 9.4,
            k * 4.2,
            turnAt(f) + side * 0.62 + nod,
          );
        });
      }
      addSeed(
        head,
        tipX + Math.sin(tip) * k * 4,
        tipY - Math.cos(tip) * k * 4,
        Math.max(1, k * 2.7),
        Math.max(1.7, k * 5.2),
        tip + nod,
      );
    },
    root: (x, y, length, turn, color, kind = 'bud') => {
      const line = lineOf(color, ROOT_LINE);
      /** A place `down` under the plant and `across` to its right. */
      const under = (across: number, down: number): [number, number] => [
        x + across * Math.cos(turn) - down * Math.sin(turn),
        y + across * Math.sin(turn) + down * Math.cos(turn),
      ];
      const strand = (down: number, angle: number, reach: number): void => {
        const out = Math.sin(angle) * reach;
        const deep = Math.cos(angle) * reach;
        line.moveTo(...under(0, down));
        line.quadraticCurveTo(
          ...under(out * 0.8, down + deep * 0.4),
          ...under(out, down + deep),
        );
      };

      if (kind === 'wheat' || kind === 'blade') {
        for (const [angle, share] of FAN) strand(0, angle, length * share);
        return;
      }

      const body = fillOf(color);
      /* A wild carrot has these seed heads. */
      if (kind === 'umbel') {
        const half = length * 0.16;
        const top = length * 0.1;
        const tip = length * 0.8;
        body.moveTo(...under(-half, top));
        body.quadraticCurveTo(...under(-half, tip * 0.5), ...under(0, tip));
        body.quadraticCurveTo(...under(half, tip * 0.5), ...under(half, top));
        body.quadraticCurveTo(...under(0, -top), ...under(-half, top));
        strand(tip * 0.95, 0, length * 0.24);
        return;
      }
      if (kind === 'leaf') {
        const r = length * 0.2;
        addSeed(body, ...under(0, length * 0.32), r, r * 1.2, turn);
        strand(0, 0, length * 0.2);
        for (const angle of HAIRS) strand(length * 0.5, angle, length * 0.46);
        return;
      }
      line.moveTo(...under(0, 0));
      line.bezierCurveTo(
        ...under(-length * 0.08, length * 0.35),
        ...under(length * 0.1, length * 0.65),
        ...under(0, length),
      );
      for (const [share, side, reach] of SIDE_ROOTS)
        strand(length * share, side * 0.8, length * reach);
    },
    leaf: (color, x, y, length, width, turn) =>
      addLeaf(fillOf(color), x, y, length, width, turn),
    flush: () => {
      g.save();
      g.lineCap = 'round';
      g.lineJoin = 'round';
      for (const { color, width, p } of lines.values()) {
        g.strokeStyle = color;
        g.lineWidth = width;
        g.stroke(p);
      }
      for (const [color, p] of fills) {
        g.fillStyle = color;
        g.fill(p);
      }
      g.restore();
      lines.clear();
      fills.clear();
    },
  };
};

/** The mix of a meadow: mostly budded stalks, some wheat, a few leaves and seed heads. `pick` is 0 to 1. */
export const plantAt = (
  pick: number,
  { gold, pink, light }: WorldColors,
): PlantStyle => {
  if (pick < 0.42) return { color: gold, bud: gold };
  if (pick < 0.58) return { color: gold, bud: pink };
  if (pick < 0.8) return { color: gold, bud: gold, kind: 'wheat' };
  if (pick < 0.9) return { color: gold, bud: pink, kind: 'leaf' };
  return { color: gold, bud: light, kind: 'umbel' };
};

/** x, height, lean when it is calm. */
type Tuft = readonly [number, number, number];

const TUFT_THICK = 0.24;
const TUFT_LEAN = 0.9;

/** The few stalks at the foot of a story thing. */
export const drawTufts = (
  g: Ctx,
  tufts: readonly Tuft[],
  t: number,
  on: number,
  style: PlantStyle,
): void => {
  const bed = createBed(g);
  for (const [x, height, lean] of tufts) {
    const sway = lerp(0.62, lean, on) + Math.sin(t * 1.3 + x) * 0.05;
    bed.stem(
      x,
      4,
      height,
      height * clamp(sway, -TUFT_LEAN, TUFT_LEAN),
      TUFT_THICK,
      style,
    );
  }
  bed.flush();
};
