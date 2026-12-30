import { TAU, times } from './math';

export type Ctx = CanvasRenderingContext2D;
type PathTarget = Pick<
  Ctx,
  | 'moveTo'
  | 'lineTo'
  | 'quadraticCurveTo'
  | 'bezierCurveTo'
  | 'arc'
  | 'ellipse'
  | 'rect'
  | 'roundRect'
  | 'closePath'
>;
export type Path = (p: PathTarget) => void;

/** A line's end, or its control points followed by its end. */
type Point =
  | readonly [number, number]
  | readonly [number, number, number, number]
  | readonly [number, number, number, number, number, number];

/** The site's colors, read from `--color-*`: check-tokens.mjs forbids raw hex here. */
export interface WorldColors {
  readonly night: string;
  /** The sun, and cut lines inside it. */
  readonly gold: string;
  /** The sun's rim, the edge of the land, and every stem. */
  readonly rim: string;
  /** Most buds and leaves, and the lanterns. */
  readonly bud: string;
  /** The sun's shadow, and the second accent of a story thing. */
  readonly pink: string;
  /** Other buds and leaves. */
  readonly accent: string;
  /** The first accent of a story thing. */
  readonly story: string;
  /** The rabbit's outline, and everything inside the sun. */
  readonly line: string;
  readonly light: string;
  readonly fur: string;
  readonly ear: string;
  /** The roots and the burrow, quieter than the gold above them. */
  readonly root: string;
}

/** What one story thing is drawn in. */
export interface Tones {
  /** The figure. */
  readonly f: string;
  /** Cut lines and eyes. */
  readonly k: string;
  /** Accents. */
  readonly a: string;
  readonly b: string;
  /** Inside the sun everything is a night figure cut with gold. */
  readonly calm: boolean;
}

export const stormTones = (c: WorldColors): Tones => ({
  f: c.light,
  k: c.night,
  a: c.story,
  b: c.pink,
  calm: false,
});

export const calmTones = (c: WorldColors): Tones => ({
  f: c.line,
  k: c.gold,
  a: c.line,
  b: c.line,
  calm: true,
});

/** Fills a path, then draws its edge on top when `edge` is set. */
export const shape = (
  g: Ctx,
  color: string | null,
  path: Path,
  edge = 0,
  line = '',
): void => {
  g.beginPath();
  path(g);
  if (color) {
    g.fillStyle = color;
    g.fill();
  }
  if (!edge) return;
  g.lineWidth = edge;
  g.strokeStyle = line;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.stroke();
};

export const ink = (g: Ctx, color: string, width: number, path: Path): void =>
  shape(g, null, path, width, color);

/** Draws `f` around its own origin, moved, turned and scaled. */
export const at = (
  g: Ctx,
  x: number,
  y: number,
  turn: number,
  scale: number,
  f: () => void,
): void => {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.scale(scale, scale);
  f();
  g.restore();
};

export const oval = (
  g: Ctx,
  color: string,
  x: number,
  y: number,
  rx: number,
  ry = rx,
  edge = 0,
  line = '',
): void =>
  shape(g, color, (p) => p.ellipse(x, y, rx, ry, 0, 0, TAU), edge, line);

export const circle =
  (x: number, y: number, r: number): Path =>
  (p) =>
    p.ellipse(x, y, r, r, 0, 0, TAU);

export const curve =
  (start: readonly [number, number], ...rest: Point[]): Path =>
  (p) => {
    p.moveTo(...start);
    for (const point of rest) {
      if (point.length === 2) p.lineTo(...point);
      else if (point.length === 4) p.quadraticCurveTo(...point);
      else p.bezierCurveTo(...point);
    }
  };

export const closed =
  (start: readonly [number, number], ...rest: Point[]): Path =>
  (p) => {
    curve(start, ...rest)(p);
    p.closePath();
  };

export const box =
  (x: number, y: number, w: number, h: number): Path =>
  (p) =>
    p.rect(x, y, w, h);

export const roundBox =
  (x: number, y: number, w: number, h: number, r: number): Path =>
  (p) =>
    p.roundRect(x, y, w, h, r);

export const star =
  (x: number, y: number, r: number, points = 5, waist = 0.44, turn = 0): Path =>
  (p) => {
    times(points * 2, (i) => {
      const angle = turn + (i / (points * 2)) * TAU;
      const reach = i % 2 ? r * waist : r;
      p[i ? 'lineTo' : 'moveTo'](
        x + Math.sin(angle) * reach,
        y - Math.cos(angle) * reach,
      );
    });
    p.closePath();
  };

export const clip = (
  g: Ctx,
  path: Path,
  f: () => void,
  rule: CanvasFillRule = 'nonzero',
): void => {
  g.save();
  g.beginPath();
  path(g);
  g.clip(rule);
  f();
  g.restore();
};
