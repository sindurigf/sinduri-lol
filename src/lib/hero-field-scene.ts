/*
 * Canvas-only simulation, deterministic per seed and box. CSS pixels; every
 * size derives from the projection, so the scene tuned against a 1440x780 comp
 * scales as one. A root lands at `horizon + projection / z`; no horizon line.
 */

/** Read from `--color-*` at runtime: check-tokens.mjs forbids raw hex here. */
export interface HeroPalette {
  /** `--color-hero-stalk`. */
  readonly stalk: string;
  /** `--color-hero-fill`: the buds, inside an outline. */
  readonly fill: string;
  /** `--color-hero-outline`. */
  readonly outline: string;
  /** `--color-background`: under a bud's fill, so a faded bud hides the stalks behind it. */
  readonly background: string;
  /** `--color-hero-shadow`, or empty: the rabbit's ground shadow. */
  readonly shadow: string;
  /** `--color-text`: the ear-copter blade, against the gold stalks. */
  readonly blade: string;
}

export interface HeroField {
  /** CSS pixels. Call on first paint and on resize. */
  layout(width: number, height: number): void;
  /** CSS pixels; scales with the projection. */
  nearBlur(): number;
  /** Once per animation frame, not per layer. */
  step(seconds: number, delta: number): void;
  back(ctx: CanvasRenderingContext2D, seconds: number): void;
  mid(ctx: CanvasRenderingContext2D, seconds: number): void;
  near(ctx: CanvasRenderingContext2D, seconds: number): void;
  /** Hops the rabbit to `x`, CSS pixels, from `seconds` and parks it there; `animate` false places it at once. */
  hopTo(x: number, seconds: number, animate: boolean): void;
}

export const REFERENCE_HEIGHT = 780;
export const REFERENCE_WIDTH = 1440;
export const REFERENCE_ASPECT = REFERENCE_WIDTH / REFERENCE_HEIGHT;

/** Hero width over height, rounded up, at 1280x720: the widest desktop hero. */
const WIDEST_DESKTOP_ASPECT = 3;

/*
 * Stem density is the box aspect over REFERENCE_ASPECT, so without a cap a
 * landscape phone's short hero sows several desktops' worth.
 */
export const DENSITY_CAP = WIDEST_DESKTOP_ASPECT / REFERENCE_ASPECT;

const HORIZON_RATIO = 340 / REFERENCE_HEIGHT;

const GROUND_RATIO = 930 / REFERENCE_HEIGHT;

export const GROUND_SPAN = GROUND_RATIO - HORIZON_RATIO;

/** Focal length times eye height at the reference box. */
export const REFERENCE_PROJECTION = GROUND_SPAN * REFERENCE_HEIGHT;

/*
 * Depth rooted on the bottom edge. The horizon derives from it, not reverse,
 * so a portrait frame keeps full ground and the spare height becomes sky.
 */
export const BOTTOM_DEPTH = GROUND_SPAN / (1 - HORIZON_RATIO);

/*
 * Floor on the aspect factor scaling the projection for narrow frames: lower
 * leaves a tablet's sky empty, higher fills the screen with the hare. Also the
 * nearest stem depth, since `z = projection / span`.
 */
export const FIELD_OF_VIEW_FLOOR = 0.68;

export const FRONT_DEPTH = 1.55;

export const NEAR_BLUR = 1.4;

/* Deep enough that stems stand in front, so the hare passes behind cover. */
export const HARE_DEPTH = 2.45;

/** Apparent size to hare drawing scale: the comp's 1.167 at HARE_DEPTH. */
export const HARE_UNIT = 1.167 / (REFERENCE_PROJECTION / HARE_DEPTH);

export interface Stem {
  readonly z: number;
  /** `1 / z`. Drives opacity only, so fading does not change with the frame. */
  readonly scale: number;
  /** Relative to the reference box; equals `scale` at the comp's aspect. */
  readonly size: number;
  readonly x: number;
  readonly root: number;
  /** Apparent height, CSS pixels. */
  readonly height: number;
  readonly phase: number;
  readonly veil: number;
  /** Sideways offset at the tip, CSS pixels. */
  lean: number;
  leanRate: number;
}

/*
 * Counts at the reference width; `spread` is clump spread in reference units.
 * `HARE` straddles the hare's depth so it
 * brushes stems. `NEAR.near` is set in `layout` from the aspect factor.
 */
export const BANDS = {
  FAR: { count: 44, near: 4.2, far: 62, height: [0.6, 0.75], spread: 150 },
  GRASS: { count: 110, near: 9, far: 62, height: [0.2, 0.52], spread: 105 },
  MIDDLE: { count: 45, near: 2.6, far: 4.2, height: [0.58, 0.72], spread: 190 },
  HARE: { count: 63, near: 1.7, far: 2.9, height: [0.34, 0.6], spread: 190 },
  NEAR: { count: 8, near: 0, far: 1.7, height: [0.78, 0.6], spread: 0 },
} as const;

/** Clump centers at the reference width. */
export const CLUMP_COUNT = 24;
/** Share of stems placed anywhere, not in a clump. */
export const STRAY_ODDS = 0.26;
/** Reference units. */
export const CLUMP_SPREAD = 140;
/** The near band covers the left of the field only; reference units. */
export const NEAR_BAND_LEFT = -140;
export const NEAR_BAND_WIDTH = 245;

export const NEAR_VEIL = 0.72;

/*
 * Underdamped: a brushed stem leans past the breeze's sway and overshoots,
 * which is what reads as being brushed.
 */
export const SPRING = { stiffness: 42, damping: 5, impulse: 9 } as const;

/** Fraction of the hare's depth. */
export const REACH_DEPTH = 0.34;

export const REACH_BEHIND = 1.35;
export const REACH_AHEAD = 0.7;

/** Caps lean on a pathological dt. */
export const LEAN_LIMIT_RATIO = 110 / REFERENCE_PROJECTION;

/** Faster than this is the route wrapping edge to edge. */
export const SPEED_LIMIT_RATIO = 900 / REFERENCE_PROJECTION;

export interface Segment {
  readonly kind: 'hop' | 'rest';
  readonly duration: number;
  readonly x0: number;
  readonly x1: number;
  readonly hop: number;
  start: number;
}

export interface RoutePoint {
  readonly x: number;
  /** 0 to 1. */
  readonly cycle: number;
  /** 0 to 1. */
  readonly sit: number;
  readonly hop: number;
}

export interface Route {
  readonly segments: readonly Segment[];
  readonly total: number;
}

/** `odds` is cumulative. */
export const HOPS = [
  { odds: 0.22, distance: 74, height: 30 },
  { odds: 0.66, distance: 122, height: 56 },
  { odds: 0.9, distance: 172, height: 82 },
  { odds: 1, distance: 228, height: 118 },
] as const;

/** Seconds per hop: a base plus the distance at this speed (units per second). */
export const HOP_BASE_SECONDS = 0.34;
export const HOP_SPEED = 420;

export const REST_ODDS = 0.26;
export const REST_MIN_HOPS = 3;
export const REST_LONG_ODDS = 0.42;
export const REST_LONG = 2.4;
export const REST_SHORT = 1;

/** Reference units. */
export const ROUTE_MARGIN = 170;

/* Fixed, so the field is identical on every load and screenshot. */
export const FIELD_SEED = 4211;
/** A second sowing, this share of every band, on its own seed so the first keeps its places. */
export const EXTRA_STEMS = 0.3;
export const EXTRA_SEED = 7537;
export const ROUTE_SEED = 8171;

/** Numerical Recipes' LCG. */
export const random = (seed: number): (() => number) => {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
};

/** Explicit cubic, `f` root to tip: buds need points a path cannot give. */
/** Bezier control points: lean and rise fractions, shared by drawing and buds. */
export const STEM_CURVE = {
  lean1: 0.18,
  rise1: 0.45,
  lean2: 0.62,
  rise2: 0.8,
} as const;

export const stemPoint = (
  x: number,
  root: number,
  height: number,
  lean: number,
  f: number,
): readonly [number, number] => {
  const m = 1 - f;
  const x1 = x + lean * STEM_CURVE.lean1;
  const y1 = root - height * STEM_CURVE.rise1;
  const x2 = x + lean * STEM_CURVE.lean2;
  const y2 = root - height * STEM_CURVE.rise2;
  return [
    m * m * m * x +
      3 * m * m * f * x1 +
      3 * m * f * f * x2 +
      f * f * f * (x + lean),
    m * m * m * root +
      3 * m * m * f * y1 +
      3 * m * f * f * y2 +
      f * f * f * (root - height),
  ];
};

/** The breeze's main wave; buds nod on it a little behind their stem. */
export const breezeWave = (x: number, phase: number, seconds: number): number =>
  x * 0.0028 + phase + seconds * 0.7;

/** Two sines at different rates, so the wind never visibly repeats. */
export const breeze = (x: number, phase: number, seconds: number): number =>
  Math.sin(breezeWave(x, phase, seconds)) +
  Math.sin(x * 0.0009 - seconds * 0.3) * 0.7;

/** Buds lag the stem's sway by `lag` radians so they do not look welded on. */
export const BUD_NOD = { lag: 0.5, amplitude: 0.16 } as const;

/** Breeze sway in reference units: a base plus a share by stem size. */
export const SWAY = { base: 3, bySize: 30 } as const;

/* Large enough to see at rest, small enough not to compete with the hare. */
export const WIND_FORCE = 30;
export const WIND_WAVE = {
  rate: 0.0016,
  phaseShare: 0.7,
  speed: 0.55,
  floor: 0.35,
} as const;

/** Seconds between the two route samples the hare's speed is taken from. */
export const SPEED_SAMPLE_SECONDS = 0.05;

/** A rest's sit, `sin(min(1, f * rate) * PI) * gain`, clamped to 0..1. */
export const SIT = { rate: 1.3, gain: 1.7 } as const;

/* About the hare's body width, so it reads as touch, not a gust. */
export const REACH = { base: 58, bySize: 110 } as const;

/** By stem height in reference units, tallest first; shorter stems get none. */
export const BUD_TIERS = [
  { above: 200, count: 5, spacing: 0.11 },
  { above: 92, count: 3, spacing: 0.16 },
  { above: 42, count: 2, spacing: 0.19 },
] as const;

export const STALK_WIDTH = { min: 0.55, bySize: 3.1 } as const;
/** Device pixels: thinner, a stalk antialiases under 7:1 on a 1x screen (measured). */
export const STALK_MIN_DEVICE_PX = 1.5;
/** Share of its traced width a stalk is drawn at, never under either minimum. */
export const STALK_WIDTH_SHARE = 0.5;
/** Line width in CSS pixels of the outline around a filled bud. */
export const FILL_OUTLINE = 1;
export const STEM_ALPHA = { base: 0.09, byScale: 0.5 } as const;
export const BUD_ALPHA = { lift: 0.16, max: 0.82 } as const;
/** Where the first bud sits, as a share of the stem from its root. */
export const BUD_START = 0.55;
/** CSS pixels: the `sm` breakpoint, under which the phone field applies. */
export const PHONE_MAX_WIDTH = 640;
/** Aspect factor on a phone: over 1 moves the camera closer to the desktop meadow. */
export const PHONE_VIEW = 1.2;
export const BUD_SIZE = { min: 0.55, bySize: 3.3 } as const;

/* Horizon grass: too small for buds. Reference units. */
export const BUD_MIN_HEIGHT = 13;

/**
 * The ear copter to a pressed spot. Phase ends are shares of `seconds`: spin
 * up, rise, cross, hover, descend, then squash. Lengths in drawing units, tilt
 * in radians, bob and spin in turns per second; `headroom` keeps the ears and
 * blade inside the canvas.
 */
export const SPOT_COPTER = {
  seconds: 3.6,
  spinUp: 0.08,
  rise: 0.28,
  cross: 0.66,
  hover: 0.8,
  descend: 0.92,
  bank: 0.05,
  lift: 130,
  headroom: 112,
  tilt: 0.22,
  bob: 4,
  bobRate: 2,
  squash: 0.22,
  bladeY: 100,
  bladeHalf: 26,
  bladeWidth: 3,
  blurAlpha: 0.35,
  spin: 7,
} as const;

/** The ring on a pressed spot: seconds shown, radii in drawing units, growth share, CSS pixel line. */
export const SPOT_RING = {
  seconds: SPOT_COPTER.seconds,
  rx: 22,
  ry: 4,
  grow: 0.6,
  width: 2,
} as const;
