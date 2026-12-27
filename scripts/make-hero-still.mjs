#!/usr/bin/env node
/*
 * Renders dark mode's reduced-motion hero to the WebP stills shown when
 * scripting is off (src/styles/components/home-dark.css). Each is wider than
 * any window of its layout, and the page puts its sun where the text expects it.
 *
 *   npm run build && npm run hero-still
 */

import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { THEME_STORAGE_KEY } from '../src/lib/theme.ts';

const PORT = 4399;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const SERVER_START_MS = 10_000;
/* The rabbit's outlines are parsed and the resized hero is drawn again. */
const SETTLE_MS = 1500;
const WEBP_QUALITY = 60;
const WEBP_EFFORT = 6;

/* Drawing units, one CSS px each here. `sunX` and `width` must agree with home-dark.css. */
const FRAMES = [
  {
    file: 'src/assets/hero-still-wide.webp',
    width: 2200,
    height: 676,
    sunX: 1400,
    radius: 350,
    scale: 1.5,
  },
  {
    file: 'src/assets/hero-still-tall.webp',
    width: 620,
    height: 634,
    sunX: 320,
    radius: 200,
    scale: 2,
  },
];
/* Any height that holds the header and the hero. */
const VIEWPORT_HEIGHT = 1000;

const pinned = ({ height, sunX, radius }) => `
  :root:not(.light) .v-column.gold-column {
    --hero-u: 1px;
    --hero-tall: ${height};
    --hero-r: ${radius}px;
    --hero-sun-x: ${sunX}px;
  }`;

const waitForServer = async () => {
  const deadline = Date.now() + SERVER_START_MS;
  while (Date.now() < deadline) {
    try {
      if ((await fetch(ORIGIN)).ok) return;
    } catch {
      /* Not listening yet: retry until the deadline. */
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(
    `make-hero-still: no server on ${ORIGIN}. Run npm run build first.`,
  );
};

const drawnFrame = () => {
  const layers = [...document.querySelectorAll('.hero-field-layer')];
  const [widest] = layers.toSorted((a, b) => b.width - a.width);
  return widest.toDataURL('image/png').split(',')[1];
};

const server = spawn('node', ['scripts/preview-static.mjs'], {
  env: { ...process.env, PORT: String(PORT) },
  stdio: 'ignore',
});
const browser = await chromium.launch();
try {
  await waitForServer();
  for (const frame of FRAMES) {
    const context = await browser.newContext({
      viewport: { width: frame.width, height: VIEWPORT_HEIGHT },
      deviceScaleFactor: frame.scale,
      reducedMotion: 'reduce',
      colorScheme: 'dark',
      // For the pinned geometry below.
      bypassCSP: true,
    });
    // Scripting off always shows the dark theme, so the still is drawn in it.
    await context.addInitScript(
      ([key, value]) => localStorage.setItem(key, value),
      [THEME_STORAGE_KEY, 'dark'],
    );
    const page = await context.newPage();
    const rabbit = page.waitForResponse(/hero-rabbit-poses/);
    await page.goto(ORIGIN);
    await page.addStyleTag({ content: pinned(frame) });
    await rabbit;
    await page.waitForTimeout(SETTLE_MS);
    const png = Buffer.from(await page.evaluate(drawnFrame), 'base64');
    const { width } = await sharp(png).metadata();
    if (width !== frame.width * frame.scale)
      throw new Error(`make-hero-still: ${frame.file} is ${width}px wide.`);
    writeFileSync(
      frame.file,
      await sharp(png)
        .webp({ quality: WEBP_QUALITY, effort: WEBP_EFFORT })
        .toBuffer(),
    );
    console.log(`make-hero-still: wrote ${frame.file}`);
    await context.close();
  }
} finally {
  await browser.close();
  server.kill();
}
