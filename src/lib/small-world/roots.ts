/*
 * What each plant of the meadow has under the ground: a fan for wheat, a
 * carrot for a seed head, branches for the rest. All of them are a few strokes.
 */
import { clamp, lerp, times } from './math';
import type { Ctx } from './paint';
import type { PlantStyle } from './plants';

export interface Root {
  readonly x: number;
  readonly y: number;
  /** 0 is straight down. */
  readonly turn: number;
  readonly depth: number;
  /** 0 to 1: the way it drifts. */
  readonly pick: number;
  readonly phase: number;
  readonly kind?: PlantStyle['kind'];
}

export interface RootBed {
  add(root: Root): void;
  /** Draws everything gathered so far. */
  flush(): void;
}

const WIDTHS = { thick: 3.2, mid: 2.2, fine: 1.5 } as const;
const THINNEST = 1.2;
/** Wheat's fan: radians off straight down, share of the depth. */
const FAN = [
  [-0.62, 0.62],
  [-0.3, 0.86],
  [0, 1],
  [0.28, 0.9],
  [0.6, 0.66],
] as const;
/** The parts of a main root, thinner as it goes down: shares of the depth. */
const TAPER = [
  ['thick', 0, 0.42],
  ['mid', 0.4, 0.75],
  ['fine', 0.73, 1],
] as const;
const BENDS = 5;
const LONGEST_TWIG = 17;

const twigCount = (depth: number): number => {
  if (depth > 46) return 4;
  return depth > 24 ? 3 : 2;
};

export const createRootBed = (
  g: Ctx,
  color: string,
  scale: number,
): RootBed => {
  const lines = {
    thick: new Path2D(),
    mid: new Path2D(),
    fine: new Path2D(),
  };
  const bodies = new Path2D();

  return {
    add: ({ x, y, turn, depth, pick, phase, kind }) => {
      const { mid, fine } = lines;
      const cos = Math.cos(turn);
      const sin = Math.sin(turn);
      /** A place `down` under the plant and `across` to its right. */
      const under = (across: number, down: number): [number, number] => [
        x + across * cos - down * sin,
        y + across * sin + down * cos,
      ];
      const way = phase > Math.PI ? 1 : -1;

      if (kind === 'wheat') {
        for (const [angle, share] of FAN) {
          const out = Math.sin(angle) * depth * share;
          const deep = Math.cos(angle) * depth * share;
          mid.moveTo(...under(0, 0));
          mid.quadraticCurveTo(
            ...under(out * 0.9, deep * 0.35),
            ...under(out, deep * 0.7),
          );
          fine.moveTo(...under(out, deep * 0.7));
          fine.lineTo(...under(out * 1.02 + way * 1.5, deep));
        }
        return;
      }

      if (kind === 'umbel') {
        const half = clamp(depth * 0.12, 3.4, 8);
        const tip = Math.min(depth * 0.72, half * 6);
        bodies.moveTo(...under(-half, 3));
        bodies.quadraticCurveTo(...under(-half, tip * 0.5), ...under(0, tip));
        bodies.quadraticCurveTo(...under(half, tip * 0.5), ...under(half, 3));
        bodies.quadraticCurveTo(...under(0, -4), ...under(-half, 3));
        fine.moveTo(...under(0, tip * 0.95));
        fine.quadraticCurveTo(
          ...under(way * 3, lerp(tip, depth, 0.5)),
          ...under(0, depth),
        );
        return;
      }

      const drift = (pick - 0.5) * depth * 0.3;
      const on = (share: number): [number, number] => [
        drift * share + Math.sin(share * 5 + phase) * depth * 0.05,
        depth * share,
      ];
      for (const [width, from, to] of TAPER) {
        lines[width].moveTo(...under(...on(from)));
        times(BENDS, (i) =>
          lines[width].lineTo(...under(...on(lerp(from, to, (i + 1) / BENDS)))),
        );
      }
      const twigs = twigCount(depth);
      times(twigs, (i) => {
        const [across, down] = on(0.18 + (i / twigs) * 0.62);
        const reach =
          (i % 2 ? way : -way) *
          Math.min(LONGEST_TWIG, depth * lerp(0.3, 0.16, i / twigs));
        const fall = depth * 0.14;
        mid.moveTo(...under(across, down));
        mid.quadraticCurveTo(
          ...under(across + reach * 0.75, down + fall * 0.2),
          ...under(across + reach, down + fall),
        );
        fine.moveTo(...under(across + reach, down + fall));
        fine.quadraticCurveTo(
          ...under(across + reach * 1.1, down + fall * 1.4),
          ...under(across + reach * 1.12, down + fall * 1.8),
        );
        fine.moveTo(...under(across + reach * 0.6, down + fall * 0.38));
        fine.lineTo(...under(across + reach * 0.52, down + fall * 1.15));
      });
    },
    flush: () => {
      g.save();
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.strokeStyle = color;
      g.fillStyle = color;
      for (const width of ['thick', 'mid', 'fine'] as const) {
        g.lineWidth = Math.max(THINNEST, WIDTHS[width] * scale);
        g.stroke(lines[width]);
      }
      g.fill(bodies);
      g.restore();
    },
  };
};
