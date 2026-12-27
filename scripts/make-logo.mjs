#!/usr/bin/env node
/*
 * Renders light mode's logo rabbit and the roundel rabbit from
 * artwork/rabbit-jump.json (the jumping rabbit, Canva AI traced with
 * Potrace), and the laughing rabbit on /about's Lepus Ridet tile from
 * artwork/rabbit-laugh.json, in Chromium with the site tokens.
 *
 *   node scripts/make-logo.mjs
 *
 * Prints the rabbit's box in the logo tile; `--logo-rabbit-*` in
 * src/styles/global.css must match it.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { shipped } from './svg-paths.mjs';
import { cssColorToken } from '../src/lib/css-token.ts';
import { inLightColors } from '../src/lib/rabbit-modes.ts';

const INK = cssColorToken('--color-block-ink');
const RED = cssColorToken('--color-red');
const EAR = cssColorToken('--color-ear');
const WHITE = cssColorToken('--color-light-block-ink');

/* Two outlines, `cut` and `sil`: ARCHITECTURE.md#the-favicon-set. */
const TRACE = JSON.parse(readFileSync('artwork/rabbit-jump.json', 'utf8'));
/* The header tile, Header.astro: 48px, `edge-block`, `rounded-nav`. */
const TILE = 48;
const BORDER = 4;
/* In tile px, inside the border: the rabbit's height, tilt and where its box sits. */
const LOGO_POSE = { h: 52, rotate: -12, left: 10, bottom: 36 };
/* Hairline die-cut: ink edge, white rim, ink rim edge, ink throw. */
const STICKER = { edge: 1, rim: 1.2, rimEdge: 1, throw: 3, line: 0.2 };

/* The hero roundel in a 100-unit box: a die-cut rim, then a red block behind the rabbit whose back face has an ink edge. */
const ROUNDEL = {
  h: 86,
  /* The rabbit's center in the box, right of 50 so the drawing and its block sit centered. */
  cx: 55,
  rotate: -12,
  rim: 4.5,
  edge: 0.7,
  depth: 6.5,
  backEdge: 1.5,
  steps: 24,
  line: 0.6,
};
/* The laughing rabbit on /about's Lepus Ridet tile, LEPUS_H units tall, with the roundel's die-cut scaled to that height. */
const LAUGH = JSON.parse(readFileSync('artwork/rabbit-laugh.json', 'utf8'));
const LEPUS_H = 100;
const toLepus = (units) => (units * LEPUS_H) / ROUNDEL.h;
const LEPUS = {
  h: LEPUS_H,
  rim: toLepus(ROUNDEL.rim),
  edge: toLepus(ROUNDEL.edge),
  depth: toLepus(ROUNDEL.depth),
  backEdge: toLepus(ROUNDEL.backEdge),
  steps: ROUNDEL.steps,
  line: ROUNDEL.line,
};

/* Trace units: the open mouth's box, and its scale about the top of that box; full size reads heavy in the roundel. */
const MOUTH_BOX = { x0: 280, y0: 1270, x1: 610, y1: 1540 };
const MOUTH_SCALE = 0.7;
/* The art bleeds an eighth past each side of the box, as the image's wrapper does in Roundel.astro. */
const ROUNDEL_BLEED = 100 / 8;
const ROUNDEL_PX = 400;

const SPECK = 35;
const subpaths = (d) =>
  d
    .split(/(?=M)/)
    .map((p) => p.trim())
    .filter(Boolean);
const bbox = (d) => {
  const n = d.match(/-?\d+(\.\d+)?/g).map(Number);
  const xs = n.filter((_, i) => i % 2 === 0);
  const ys = n.filter((_, i) => i % 2 === 1);
  return {
    x0: Math.min(...xs),
    y0: Math.min(...ys),
    x1: Math.max(...xs),
    y1: Math.max(...ys),
  };
};
const area = (d) => {
  const b = bbox(d);
  return (b.x1 - b.x0) * (b.y1 - b.y0);
};
const largest = (d) => subpaths(d).sort((a, b) => area(b) - area(a))[0];
/* Specks under SPECK trace units are under half a pixel in the header. */
const line = subpaths(TRACE.line)
  .filter((p) => {
    const b = bbox(p);
    return Math.max(b.x1 - b.x0, b.y1 - b.y0) > SPECK;
  })
  .join(' ');

/** Mirrored to face right, scaled to `h`, turned, its box at (left, bottom). */
const placement = ({ h, rotate, left, bottom }) => {
  const b = bbox(TRACE.cut);
  const k = h / (b.y1 - b.y0);
  const w = (b.x1 - b.x0) * k;
  const transform = `translate(${left + w / 2} ${bottom - h / 2}) rotate(${rotate}) scale(${-k} ${k}) translate(${-(b.x0 + b.x1) / 2} ${-(b.y0 + b.y1) / 2})`;
  return { k, transform };
};

const fill = (d, color, stroke = 0) =>
  `<path d="${d}" fill="${color}"${stroke ? ` stroke="${color}" stroke-width="${stroke}" stroke-linejoin="round"` : ''}/>`;

/* The inner ear is one color in both modes; src/lib/rabbit-modes.ts skips `data-ear`. */
const ear = (d) => `<path d="${d}" fill="${EAR}" data-ear=""/>`;

const inside = (d, b) => {
  const q = bbox(d);
  return q.x0 >= b.x0 && q.y0 >= b.y0 && q.x1 <= b.x1 && q.y1 <= b.y1;
};
/** The subpaths outside and inside `box`. */
const partition = (d, box) => {
  const parts = subpaths(d);
  return [
    parts.filter((p) => !inside(p, box)).join(' '),
    parts.filter((p) => inside(p, box)).join(' '),
  ];
};

/**
 * The die-cut of the roundel and Lepus Ridet rabbits, drawn under the art in its own mirrored units `u`:
 * a red block swept down and behind with an ink back edge, then a white rim and an ink edge round `#cut` and `#sil`.
 */
const dieCut = ({ rim, edge, depth, backEdge, steps }, u) => {
  /* The drawing is mirrored, so a positive offset falls down and behind the rabbit. */
  const grown = (color, width, offset = 0, ref = 'cut') =>
    `<use href="#${ref}"${offset ? ` x="${(offset * u).toFixed(2)}" y="${(offset * u).toFixed(2)}"` : ''} fill="${color}" stroke="${color}" stroke-width="${(2 * width * u).toFixed(2)}" stroke-linejoin="round"/>`;
  const offsets = Array.from(
    { length: steps },
    (_, i) => (depth * (steps - i)) / steps,
  );
  /* The ink back is swept like the block, from one edge width in, so it edges the block's far side evenly and never shows past its near side. */
  const back = offsets
    .filter((d) => d >= backEdge)
    .map((d) => grown(INK, rim + backEdge, d))
    .join('');
  const block = offsets.map((d) => grown(RED, rim, d)).join('');
  return `${back}${block}${grown(WHITE, rim)}${grown(INK, edge, 0, 'sil')}`;
};

function roundelArt() {
  const b = bbox(TRACE.cut);
  const k = ROUNDEL.h / (b.y1 - b.y0);
  const u = 1 / k;
  const transform = `translate(${ROUNDEL.cx} 50) rotate(${ROUNDEL.rotate}) scale(${-k} ${k}) translate(${-(b.x0 + b.x1) / 2} ${-(b.y0 + b.y1) / 2})`;
  const [face, mouthLine] = partition(line, MOUTH_BOX);
  const [red, tongue] = partition(TRACE.pink, MOUTH_BOX);
  const mx = (MOUTH_BOX.x0 + MOUTH_BOX.x1) / 2;
  const mouth = `<g transform="translate(${mx} ${MOUTH_BOX.y0}) scale(${MOUTH_SCALE}) translate(${-mx} ${-MOUTH_BOX.y0})">${ear(tongue)}${fill(mouthLine, INK, ROUNDEL.line * u)}</g>`;
  return `<defs><path id="cut" d="${TRACE.cut}"/><path id="sil" d="${TRACE.sil}"/></defs><g transform="${transform}">${dieCut(ROUNDEL, u)}
${fill(TRACE.sil, WHITE)}${ear(red)}${fill(face, INK, ROUNDEL.line * u)}${mouth}${fill(TRACE.eye, INK)}${fill(TRACE.shine, WHITE)}</g>`;
}

/** Mirrored to face right, its drawing's center at the origin. */
function lepusArt() {
  const b = bbox(LAUGH.cut);
  const k = LEPUS.h / (b.y1 - b.y0);
  const u = 1 / k;
  const transform = `scale(${-k} ${k}) translate(${-(b.x0 + b.x1) / 2} ${-(b.y0 + b.y1) / 2})`;
  return `<defs><path id="cut" d="${LAUGH.cut}"/><path id="sil" d="${LAUGH.sil}"/></defs><g transform="${transform}">${dieCut(LEPUS, u)}
${fill(LAUGH.sil, WHITE)}${ear(LAUGH.pink)}${fill(LAUGH.line, INK, LEPUS.line * u)}</g>`;
}

function sticker() {
  const { k, transform } = placement({
    ...LOGO_POSE,
    left: LOGO_POSE.left + BORDER,
    bottom: LOGO_POSE.bottom + BORDER,
  });
  const u = 1 / k;
  const outer = (STICKER.edge + 2 * STICKER.rim + 2 * STICKER.rimEdge) * u;
  const use = (ref, color, stroke = 0, offset = 0) =>
    `<use href="#${ref}"${offset ? ` x="${offset.toFixed(2)}" y="${offset.toFixed(2)}"` : ''} fill="${color}"${stroke ? ` stroke="${color}" stroke-width="${stroke.toFixed(2)}" stroke-linejoin="round"` : ''}/>`;
  return `<defs><path id="cut" d="${TRACE.cut}"/><path id="sil" d="${TRACE.sil}"/></defs><g transform="${transform}">
${use('cut', INK, outer, STICKER.throw * u)}
${use('cut', INK, outer)}${use('cut', WHITE, (STICKER.edge + 2 * STICKER.rim) * u)}${use('sil', INK, STICKER.edge * u)}${use('sil', WHITE)}
${ear(TRACE.pink)}${fill(line, INK, STICKER.line * u)}${fill(TRACE.eye, INK)}${fill(TRACE.shine, WHITE)}</g>`;
}

const svg = (viewBox, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${body}</svg>\n`;

const browser = await chromium.launch();
const page = await browser.newPage();

/** Rasterises `source` at width×height; returns each pixel's alpha. */
const raster = (source, width, height) =>
  page.evaluate(
    async ({ source, width, height }) => {
      const url = URL.createObjectURL(
        new Blob([source], { type: 'image/svg+xml' }),
      );
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0, width, height);
      return {
        alpha: Array.from(
          context
            .getImageData(0, 0, width, height)
            .data.filter((_, i) => i % 4 === 3),
        ),
      };
    },
    { source, width, height },
  );

/** The px box of every pixel with any alpha in a `width`-wide raster. */
const alphaBox = (alpha, width) => {
  let [x0, y0, x1, y1] = [width, alpha.length / width, 0, 0];
  alpha.forEach((a, i) => {
    if (!a) return;
    const [x, y] = [i % width, Math.floor(i / width)];
    [x0, y0, x1, y1] = [
      Math.min(x0, x),
      Math.min(y0, y),
      Math.max(x1, x + 1),
      Math.max(y1, y + 1),
    ];
  });
  return [x0, y0, x1, y1];
};

/* Logo rabbit: find its box in tile px around the tile, then render that box. */
const REACH = 40;
const span = TILE + 2 * REACH;
const probe = await raster(
  svg(`${-REACH} ${-REACH} ${span} ${span}`, sticker()),
  span,
  span,
);
const [x0, y0, x1, y1] = alphaBox(probe.alpha, span);
if (x0 === 0 || y0 === 0 || x1 === span || y1 === span) {
  throw new Error('The logo rabbit reaches the probe edge; raise REACH.');
}
const box = {
  left: x0 - REACH,
  top: y0 - REACH,
  width: x1 - x0,
  height: y1 - y0,
};
writeFileSync(
  'src/assets/logo-rabbit.svg',
  inLightColors(
    shipped(
      svg(
        `${box.left} ${box.top} ${box.width} ${box.height}`,
        sticker(),
      ).replace('<svg ', `<svg width="${box.width}" height="${box.height}" `),
    ),
  ),
);
const roundelSide = 100 + 2 * ROUNDEL_BLEED;
const roundel = await raster(
  svg(
    `${-ROUNDEL_BLEED} ${-ROUNDEL_BLEED} ${roundelSide} ${roundelSide}`,
    roundelArt(),
  ),
  ROUNDEL_PX,
  ROUNDEL_PX,
);
const edgeRows = [0, ROUNDEL_PX - 1];
const touches = roundel.alpha.some((a, i) => {
  const [x, y] = [i % ROUNDEL_PX, Math.floor(i / ROUNDEL_PX)];
  return a > 0 && (edgeRows.includes(x) || edgeRows.includes(y));
});
if (touches)
  throw new Error(
    'The roundel rabbit reaches its bleed edge; widen ROUNDEL_BLEED.',
  );
writeFileSync(
  'src/assets/roundel-rabbit.svg',
  shipped(
    svg(
      `${-ROUNDEL_BLEED} ${-ROUNDEL_BLEED} ${roundelSide} ${roundelSide}`,
      roundelArt(),
    ),
  ),
);

/* The Lepus Ridet rabbit's box: its drawing's box grown by the rim and edge all round, and by the block's depth down and behind. */
{
  const b = bbox(LAUGH.cut);
  const halfW = (LEPUS.h * (b.x1 - b.x0)) / (b.y1 - b.y0) / 2;
  const halfH = LEPUS.h / 2;
  const grow = LEPUS.rim + LEPUS.backEdge;
  const fit = {
    left: Math.floor(-halfW - grow - LEPUS.depth),
    top: Math.floor(-halfH - grow),
    right: Math.ceil(halfW + grow),
    bottom: Math.ceil(halfH + grow + LEPUS.depth),
  };
  const [fw, fh] = [fit.right - fit.left, fit.bottom - fit.top];
  writeFileSync(
    'src/assets/lepus-rabbit.svg',
    shipped(
      svg(`${fit.left} ${fit.top} ${fw} ${fh}`, lepusArt()).replace(
        '<svg ',
        `<svg width="${fw}" height="${fh}" `,
      ),
    ),
  );
}

await browser.close();

/* The box as `--logo-rabbit-*`: offsets from the tile's padding box. */
console.log(
  JSON.stringify({
    left: box.left - BORDER,
    top: box.top - BORDER,
    width: box.width,
    height: box.height,
  }),
);
