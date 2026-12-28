export const TAU = Math.PI * 2;

export const clamp = (value: number, low = 0, high = 1): number =>
  Math.min(high, Math.max(low, value));

export const lerp = (from: number, to: number, share: number): number =>
  from + (to - from) * share;

/** Smoothstep; `share` is clamped to 0..1. */
export const ease = (share: number): number => {
  const u = clamp(share);
  return u * u * (3 - 2 * u);
};

/** Remainder that is never negative. */
export const wrap = (value: number, size: number): number =>
  ((value % size) + size) % size;

export const times = <T>(count: number, make: (index: number) => T): T[] =>
  Array.from({ length: count }, (_, index) => make(index));

/** Park and Miller's generator, so every visit draws the same meadow. */
export const random = (seed: number): (() => number) => {
  const MULTIPLIER = 16807;
  const MODULUS = 2147483647;
  let state = seed;
  return () => {
    state = (state * MULTIPLIER) % MODULUS;
    return state / MODULUS;
  };
};
