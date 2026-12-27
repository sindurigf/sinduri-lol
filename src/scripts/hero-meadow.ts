import heroRabbitLight from '../assets/hero-rabbit-light.svg';
import { createHeroField } from '../lib/hero-field';
import { MAX_PIXEL_RATIO } from '../lib/image-densities';
import { readColors, whenIdle, type CreateHeroScene } from './hero-scene';

/** Any fixed time; this one falls in the hare's first rest. */
const STILL_SECONDS = 3.4;

/* Each frame repaints three canvases, so 60fps would double main-thread cost for motion this slow. */
const MAX_FRAME_RATE = 30;

export const createScene: CreateHeroScene = ({ host, back, mid, near }) => {
  const required = readColors(host, {
    stalk: '--color-hero-stalk',
    fill: '--color-hero-fill',
    outline: '--color-hero-outline',
    background: '--color-background',
    blade: '--color-text',
  });
  if (!required) return null;
  const palette = {
    ...required,
    shadow: getComputedStyle(host)
      .getPropertyValue('--color-hero-shadow')
      .trim(),
  };

  let field = createHeroField(palette, null);
  let boxWidth = 0;
  let boxHeight = 0;
  let ratio = 1;
  let shown = 0;
  /** Where a press parked the rabbit, as a share of the width; kept across rebuilds. */
  let spot: number | null = null;

  const contextOf = (
    canvas: HTMLCanvasElement,
  ): CanvasRenderingContext2D | null => {
    const ctx = canvas.getContext('2d');
    ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx?.clearRect(0, 0, boxWidth, boxHeight);
    return ctx;
  };

  return {
    still: () => STILL_SECONDS,
    maxFrameRate: MAX_FRAME_RATE,
    layout: (width, height) => {
      boxWidth = width;
      boxHeight = height;
      ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1);
      for (const canvas of [back, mid, near]) {
        canvas.width = Math.max(1, Math.round(width * ratio));
        canvas.height = Math.max(1, Math.round(height * ratio));
      }
      field.layout(width, height);
      /* CSS filter, not `ctx.filter`: canvas blur blows the frame budget on a throttled phone. */
      near.style.filter = `blur(${field.nearBlur()}px)`;
      if (spot !== null) field.hopTo(spot * width, shown, false);
    },
    draw: (seconds, delta) => {
      const backCtx = contextOf(back);
      const midCtx = contextOf(mid);
      const nearCtx = contextOf(near);
      if (!backCtx || !midCtx || !nearCtx) return;
      shown = seconds;
      if (delta > 0) field.step(seconds, delta);
      field.back(backCtx, seconds);
      field.mid(midCtx, seconds);
      field.near(nearCtx, seconds);
    },
    hopTo: (x, seconds, animate) => {
      spot = x / boxWidth;
      field.hopTo(x, seconds, animate);
    },
    loadRabbit: (relayout) => {
      const atlas = new Image();
      atlas.src = heroRabbitLight.src;
      atlas
        .decode()
        .then(() =>
          /* The first draw rasterises the vector atlas, tens of ms: when the page is idle, not mid-load. */
          whenIdle(() => {
            field = createHeroField(palette, atlas);
            relayout();
          }),
        )
        .catch((error: unknown) => {
          console.error('The hero rabbit image did not load.', error);
        });
    },
  };
};
