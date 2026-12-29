import type { Key } from './rabbit';
import type { Step } from './walk';
import type { Ctx } from './paint';
import { clamp } from './math';

/** Draws `f` around its own origin, moved, turned and scaled on each axis. */
export const place = (
  g: Ctx,
  x: number,
  y: number,
  turn: number,
  scaleX: number,
  scaleY: number,
  f: () => void,
): void => {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.scale(scaleX, scaleY);
  f();
  g.restore();
};

/** Share of a beat that starts at `from` and lasts `long` seconds. */
export const part = (t: number, from: number, long: number): number =>
  clamp((t - from) / long);

/** From 0 to 1 past its mark and back, `soft` damping and `fast` swings. */
export const spring = (seconds: number, soft: number, fast: number): number =>
  seconds < 0 ? 0 : 1 - Math.exp(-seconds * soft) * Math.cos(seconds * fast);

const LOUD: ReadonlySet<string> = new Set(['back', 'giggle']);

/** A rest with a smile in place of the big laugh. */
export const smiling = (step: Step): Step => ({
  ...step,
  keys: step.keys.map(([when, pose]): Key => [
    when,
    LOUD.has(pose) ? 'smile' : pose,
  ]),
  ha: 0,
  glee: 0,
});
