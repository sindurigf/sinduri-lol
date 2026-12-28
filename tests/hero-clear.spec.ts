import { expect, test, type Page } from './test';
import { gotoSettled } from './settle';
import { AA_LARGE } from './contrast';
import { expectLettersReadable } from './letter-contrast';

/**
 * SC 1.4.3 for the homepage name, read from pixels at moments the pause control
 * can stop on. Frames are pumped by hand, so page time does not depend on the
 * machine's speed.
 */
const HERO_ROUTE = '/';
const THEMES = ['dark', 'light'] as const;
const NAME = '.hero-plate h1';
const HERO_PAUSE_NAME = /pause the hero animation/i;
const HERO_PLAY_NAME = /play the hero animation/i;

/** Pumped frames per second of page time, under `MAX_FRAME_RATE` in src/scripts/hero-world.ts so none is skipped. */
const FRAME_RATE = 30;

/** Two landscape phones, a desktop and a phone. */
const VIEWPORTS = [
  { width: 740, height: 360 },
  { width: 844, height: 390 },
  { width: 1440, height: 900 },
  { width: 375, height: 812 },
] as const;

/** Reduced motion draws one still frame; these add the other landscape phone. */
const STILL_VIEWPORTS = [...VIEWPORTS, { width: 667, height: 375 }] as const;

interface HeroProbe {
  pumpFrames: (count: number) => void;
}

/** Hand-pumped animation frames. */
const installProbe = (page: Page) =>
  page.addInitScript((frameRate) => {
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
  }, FRAME_RATE);

/** Moments of one turn of the world, in frames, each with other things by the sun. */
const PAUSE_AT_FRAMES = [30, 240, 700, 1300] as const;

for (const theme of THEMES)
  test.describe(`the homepage name stays readable over the sun in ${theme} mode (SC 1.4.3)`, () => {
    test.use({ colorScheme: theme });

    const openHero = async (
      page: Page,
      viewport: { width: number; height: number },
    ) => {
      await page.setViewportSize(viewport);
      await gotoSettled(page, HERO_ROUTE);
      await expect(page.locator('.hero-field')).toHaveAttribute(
        'data-hero-drawn',
        theme,
      );
    };

    for (const viewport of VIEWPORTS)
      test(`every paused frame leaves the name readable at ${viewport.width}x${viewport.height}`, async ({
        page,
      }) => {
        await installProbe(page);
        await openHero(page, viewport);
        let pumped = 0;
        for (const frame of PAUSE_AT_FRAMES) {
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
        await openHero(page, viewport);
        await expectLettersReadable(
          page,
          NAME,
          AA_LARGE,
          'in the reduced-motion frame',
        );
      });
  });
