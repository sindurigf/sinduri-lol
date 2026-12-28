/** What moves in the hero: the meadow in light mode, the small world in dark mode. hero-field.ts runs it. */
export interface HeroScene {
  /** The moment shown under reduced motion, in seconds. */
  still(): number;
  readonly maxFrameRate: number;
  /** Fits the canvases to the hero, CSS pixels. The caller draws next. */
  layout(width: number, height: number): void;
  draw(seconds: number, delta: number): void;
  /** Moves the rabbit to `x`, CSS pixels; `animate` false places it at once. */
  hopTo?(x: number, seconds: number, animate: boolean): void;
  /** Undoes what the scene set on the page, before the other theme draws. */
  leave?(): void;
  /** Loads the rabbit when the page is idle, then asks for a new layout. */
  loadRabbit(relayout: () => void): void;
}

export interface HeroCanvases {
  readonly host: HTMLElement;
  readonly back: HTMLCanvasElement;
  readonly mid: HTMLCanvasElement;
  readonly near: HTMLCanvasElement;
}

/** Null when a color is missing: draw nothing rather than black on black. */
export type CreateHeroScene = (canvases: HeroCanvases) => HeroScene | null;

/** Longest wait for an idle moment before the rabbit joins the hero. */
const IDLE_MS = 1000;

export const whenIdle = (task: () => void): void => {
  if (typeof window.requestIdleCallback === 'function')
    window.requestIdleCallback(task, { timeout: IDLE_MS });
  else setTimeout(task, 0);
};

/** Reads tokens from the hero, not the root: light mode sets some on <main>. */
export const readColors = <Name extends string>(
  host: HTMLElement,
  tokens: Readonly<Record<Name, string>>,
): Readonly<Record<Name, string>> | null => {
  const style = getComputedStyle(host);
  const colors = Object.fromEntries(
    Object.entries<string>(tokens).map(([name, token]) => [
      name,
      style.getPropertyValue(token).trim(),
    ]),
  ) as Record<Name, string>;
  const missing = Object.entries(colors)
    .filter(([, value]) => !value)
    .map(([name]) => name);
  if (missing.length === 0) return colors;
  console.error(`Hero not drawn: no color for ${missing.join(', ')}.`);
  return null;
};
