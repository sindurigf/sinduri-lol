import { expect, test, type Page } from './test';
import { gotoSettled } from './settle';
import { AA_LARGE } from './contrast';
import { expectLettersReadable } from './letter-contrast';

/**
 * SC 1.4.3 for the homepage name and stickers: the hare may hop past text but
 * never rests on it, so no frame the pause control can stop on puts it there,
 * and no meadow pixel lies under the name. Frames are pumped by hand, so page
 * time does not depend on the machine's speed.
 */
const HERO_ROUTE = '/';
const NAME = '.hero-plate h1';
const HERO_PAUSE_NAME = /pause the hero animation/i;
const HERO_PLAY_NAME = /play the hero animation/i;

/** `MAX_FRAME_RATE` in src/scripts/hero-meadow.ts. */
const FRAME_RATE = 30;

/** Frames run before each pause. At 740x360 the hare passes behind "Ridet" from frame 1180 to 1330. */
const PAUSE_AT_FRAMES = [150, 600, 1000, 1270, 2000] as const;

/** 740x360 is the window the hare crosses a sticker in; the others are a landscape phone, a desktop and a phone. */
const CROSSING_VIEWPORT = { width: 740, height: 360 } as const;
const VIEWPORTS = [
  CROSSING_VIEWPORT,
  { width: 844, height: 390 },
  { width: 1440, height: 900 },
  { width: 375, height: 812 },
] as const;

/** Reduced motion draws one still frame; these add the other landscape phone. */
const STILL_VIEWPORTS = [...VIEWPORTS, { width: 667, height: 375 }] as const;

/** `drawImage` with a source rectangle, as `drawRabbit` in src/lib/hero-field-rabbit.ts calls it. */
const ATLAS_CUT_ARGS = 9;
const PROBE_OPTIONS = {
  frameRate: FRAME_RATE,
  atlasCutArgs: ATLAS_CUT_ARGS,
} as const;

/** `waitForFunction` polls by requestAnimationFrame unless given an interval, and the probe stubs that. */
const PROBE_POLL_MS = 50;

/** The near canvas is blurred by CSS; its ink spreads about twice the radius. */
const BLUR_REACH = 2;

interface HeroProbe {
  pumpFrames: (count: number) => void;
  rabbitOnly: HTMLCanvasElement | null;
  rabbitDrawn: boolean;
}

/**
 * Hand-pumped animation frames, and a copy of every rabbit draw on the middle
 * canvas onto a canvas of its own, so the rabbit's pixels are known exactly.
 */
const installProbe = (page: Page) =>
  page.addInitScript(({ frameRate, atlasCutArgs }) => {
    const probe = window as unknown as HeroProbe;
    const queue = new Map<number, FrameRequestCallback>();
    let nextId = 0;
    let now = 0;
    window.requestAnimationFrame = (callback) => {
      nextId += 1;
      queue.set(nextId, callback);
      return nextId;
    };
    window.cancelAnimationFrame = (id) => {
      queue.delete(id);
    };
    /* `start()` in motion-loop.ts reads it; the real clock would skip frames on a slow machine. */
    performance.now = () => now;

    /*
     * Only a pump's last frame paints: `draw` in hero-field.ts returns on a null
     * context and drawing fills only caches, so the paused frame is the same.
     */
    let painting = true;
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: Parameters<HTMLCanvasElement['getContext']>
    ) {
      if (!painting && this.classList.contains('hero-field-layer')) return null;
      return Reflect.apply(getContext, this, args);
    } as HTMLCanvasElement['getContext'];

    probe.pumpFrames = (count) => {
      for (let frame = 0; frame < count; frame += 1) {
        now += 1000 / frameRate;
        painting = frame === count - 1;
        const due = [...queue.entries()];
        for (const [id] of due) queue.delete(id);
        for (const [, callback] of due) callback(now);
      }
      painting = true;
    };

    probe.rabbitOnly = null;
    probe.rabbitDrawn = false;
    const middle = () =>
      document.querySelectorAll<HTMLCanvasElement>(
        'canvas.hero-field-layer',
      )[1];
    const copyFor = (target: HTMLCanvasElement) => {
      probe.rabbitOnly ??= document.createElement('canvas');
      const copy = probe.rabbitOnly;
      if (copy.width !== target.width) copy.width = target.width;
      if (copy.height !== target.height) copy.height = target.height;
      return copy.getContext('2d')!;
    };

    const { clearRect, drawImage } = CanvasRenderingContext2D.prototype;
    CanvasRenderingContext2D.prototype.clearRect = function (x, y, w, h) {
      if (this.canvas === middle()) {
        const copy = copyFor(this.canvas);
        copy.resetTransform();
        clearRect.call(copy, 0, 0, copy.canvas.width, copy.canvas.height);
      }
      clearRect.call(this, x, y, w, h);
    };
    /* The rabbit is the one atlas cut (nine arguments) the middle layer draws; its shadow is a whole sprite. */
    CanvasRenderingContext2D.prototype.drawImage = function (
      this: CanvasRenderingContext2D,
      ...args: Parameters<CanvasRenderingContext2D['drawImage']>
    ) {
      if (this.canvas === middle() && args.length === atlasCutArgs) {
        const copy = copyFor(this.canvas);
        copy.setTransform(this.getTransform());
        Reflect.apply(drawImage, copy, args);
        probe.rabbitDrawn = true;
      }
      Reflect.apply(drawImage, this, args);
    } as CanvasRenderingContext2D['drawImage'];
  }, PROBE_OPTIONS);

const openHero = async (
  page: Page,
  viewport: { width: number; height: number },
) => {
  await installProbe(page);
  await page.setViewportSize(viewport);
  await gotoSettled(page, HERO_ROUTE);
  await page.waitForFunction(
    () => (window as unknown as HeroProbe).rabbitDrawn,
    undefined,
    { timeout: 10_000, polling: PROBE_POLL_MS },
  );
};

interface Clearance {
  /** Text the rabbit is drawn over and that does not hide it. */
  onText: string[];
  /** Stickers the rabbit is behind, each on top and opaque there. */
  behindSticker: string[];
  /** Canvas layers with ink under a line of the name. */
  underName: string[];
}

/** Where this frame's rabbit and meadow fall against the name and the visible stickers. */
const clearance = (page: Page): Promise<Clearance> =>
  page.evaluate((blurReach) => {
    const probe = window as unknown as HeroProbe;
    const layers = [
      ...document.querySelectorAll<HTMLCanvasElement>(
        'canvas.hero-field-layer',
      ),
    ];
    const middle = layers[1];
    const rabbit = probe.rabbitOnly?.getContext('2d');
    if (!middle || !rabbit)
      throw new Error('the hero has no middle layer or no rabbit drawn.');
    const box = middle.getBoundingClientRect();
    const scale = middle.width / box.width;
    const marks = document
      .querySelector('.hero-marks')
      ?.getBoundingClientRect();
    if (!marks) throw new Error('the hero has no .hero-marks.');

    type Rect = { left: number; top: number; right: number; bottom: number };
    const pixelsIn = (rect: Rect, pad = 0) => {
      const x0 = Math.max(0, Math.floor((rect.left - pad - box.left) * scale));
      const y0 = Math.max(0, Math.floor((rect.top - pad - box.top) * scale));
      const x1 = Math.min(
        middle.width,
        Math.ceil((rect.right + pad - box.left) * scale),
      );
      const y1 = Math.min(
        middle.height,
        Math.ceil((rect.bottom + pad - box.top) * scale),
      );
      return x1 > x0 && y1 > y0 ? { x0, y0, w: x1 - x0, h: y1 - y0 } : null;
    };
    const inkPoints = (ctx: CanvasRenderingContext2D, rect: Rect, pad = 0) => {
      const area = pixelsIn(rect, pad);
      if (!area) return [];
      const { data } = ctx.getImageData(area.x0, area.y0, area.w, area.h);
      const points: { x: number; y: number }[] = [];
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] === 0) continue;
        const pixel = (i - 3) / 4;
        points.push({
          x: box.left + (area.x0 + (pixel % area.w) + 0.5) / scale,
          y: box.top + (area.y0 + Math.floor(pixel / area.w) + 0.5) / scale,
        });
      }
      return points;
    };

    const result: Clearance = { onText: [], behindSticker: [], underName: [] };
    const nameLines = [
      ...document.querySelectorAll<HTMLElement>('.hero-plate h1 > span'),
    ];
    const blur = Number.parseFloat(
      /blur\(([\d.]+)px\)/.exec(layers[2]?.style.filter ?? '')?.[1] ?? '0',
    );
    for (const line of nameLines) {
      const word = line.textContent?.trim() ?? '';
      const rect = line.getBoundingClientRect();
      if (inkPoints(rabbit, rect).length > 0) result.onText.push(word);
      layers.forEach((layer, index) => {
        const pad = index === layers.length - 1 ? blurReach * blur : 0;
        if (inkPoints(layer.getContext('2d')!, rect, pad).length > 0)
          result.underName.push(`${word} over layer ${index}`);
      });
    }

    /* Hit-testing follows paint order once the canvases take pointer events. */
    for (const layer of layers) layer.style.pointerEvents = 'auto';
    for (const sticker of document.querySelectorAll<HTMLElement>(
      '.hero-sticker',
    )) {
      const word = sticker.textContent?.trim() ?? '';
      const own = sticker.getBoundingClientRect();
      const shown = {
        left: Math.max(own.left, marks.left),
        top: Math.max(own.top, marks.top),
        right: Math.min(own.right, marks.right),
        bottom: Math.min(own.bottom, marks.bottom),
      };
      if (shown.right <= shown.left || shown.bottom <= shown.top) continue;
      const points = inkPoints(rabbit, shown);
      if (points.length === 0) continue;
      const style = getComputedStyle(sticker);
      const opaque =
        style.opacity === '1' &&
        !/rgba\([^)]*,\s*0?\.\d+\)/.test(style.backgroundColor);
      /* The box of a tilted sticker has corners the sticker does not cover. */
      const stacks = points
        .map(({ x, y }) => document.elementsFromPoint(x, y))
        .filter((stack) => stack.some((el) => sticker.contains(el)));
      if (stacks.length === 0) continue;
      const hidden = stacks.every(
        (stack) =>
          stack.findIndex((el) => sticker.contains(el)) < stack.indexOf(middle),
      );
      if (opaque && hidden) result.behindSticker.push(word);
      else result.onText.push(word);
    }
    for (const layer of layers) layer.style.pointerEvents = '';
    return result;
  }, BLUR_REACH);

test.describe('the homepage hare and meadow keep clear of text in light mode (SC 1.4.3)', () => {
  test.use({ colorScheme: 'light' });

  for (const viewport of VIEWPORTS)
    test(`no paused frame rests the hare on text at ${viewport.width}x${viewport.height}`, async ({
      page,
    }) => {
      test.slow();
      await openHero(page, viewport);
      const field = page.locator('.hero-field');
      let pumped = 0;
      let crossings = 0;
      for (const frame of PAUSE_AT_FRAMES) {
        await page.evaluate(
          (count) => (window as unknown as HeroProbe).pumpFrames(count),
          frame - pumped,
        );
        pumped = frame;
        await page.getByRole('button', { name: HERO_PAUSE_NAME }).click();
        await expect(field).toHaveAttribute('data-hero-motion', 'paused');

        const { onText, behindSticker, underName } = await clearance(page);
        expect(
          onText,
          `paused at frame ${frame}, the hare is drawn over text it does not sit behind; only behind an opaque sticker may it overlap one.`,
        ).toEqual([]);
        expect(
          underName,
          `paused at frame ${frame}, the meadow paints under the name, so its contrast is no longer the gold's.`,
        ).toEqual([]);
        crossings += behindSticker.length;

        await page.getByRole('button', { name: HERO_PLAY_NAME }).click();
        await expect(field).toHaveAttribute('data-hero-motion', 'running');
      }
      if (viewport === CROSSING_VIEWPORT)
        expect(
          crossings,
          'no paused frame falls where the hare passes behind a sticker; PAUSE_AT_FRAMES no longer covers the crossing.',
        ).toBeGreaterThan(0);
    });

  for (const viewport of STILL_VIEWPORTS)
    test(`the reduced-motion frame keeps the hare off text at ${viewport.width}x${viewport.height}`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await openHero(page, viewport);
      const { onText, behindSticker, underName } = await clearance(page);
      expect(
        [...onText, ...behindSticker],
        'the reduced-motion frame draws the hare over the name or a sticker.',
      ).toEqual([]);
      expect(
        underName,
        'the reduced-motion frame paints the meadow under the name.',
      ).toEqual([]);
    });
});

/** Moments of one turn of the world, in frames, each with other things by the sun. */
const DARK_PAUSE_AT_FRAMES = [30, 240, 700, 1300] as const;

test.describe('the homepage name stays readable over the sun in dark mode (SC 1.4.3)', () => {
  const openDark = async (
    page: Page,
    viewport: { width: number; height: number },
  ) => {
    await page.setViewportSize(viewport);
    await gotoSettled(page, HERO_ROUTE);
    await expect(page.locator('.hero-field')).toHaveAttribute(
      'data-hero-drawn',
      'dark',
    );
  };

  for (const viewport of VIEWPORTS)
    test(`every paused frame leaves the name readable at ${viewport.width}x${viewport.height}`, async ({
      page,
    }) => {
      await installProbe(page);
      await openDark(page, viewport);
      let pumped = 0;
      for (const frame of DARK_PAUSE_AT_FRAMES) {
        await page.evaluate(
          (count) => (window as unknown as HeroProbe).pumpFrames(count),
          frame - pumped,
        );
        pumped = frame;
        await page.getByRole('button', { name: HERO_PAUSE_NAME }).click();
        await expectLettersReadable(
          page,
          NAME,
          AA_LARGE,
          `paused at frame ${frame}`,
        );
        await page.getByRole('button', { name: HERO_PLAY_NAME }).click();
      }
    });

  for (const viewport of STILL_VIEWPORTS)
    test(`the reduced-motion frame leaves the name readable at ${viewport.width}x${viewport.height}`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await openDark(page, viewport);
      await expectLettersReadable(
        page,
        NAME,
        AA_LARGE,
        'in the reduced-motion frame',
      );
    });
});
