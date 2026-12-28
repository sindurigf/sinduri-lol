#!/usr/bin/env node
/*
 * Writes the laughing rabbit on /about's Lepus Ridet tile from
 * artwork/rabbit-laugh.json (Canva AI traced with Potrace), with the site
 * tokens.
 *
 *   node scripts/make-logo.mjs
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { shipped } from './svg-paths.mjs';
import { cssColorToken } from '../src/lib/css-token.ts';

const INK = cssColorToken('--color-block-ink');
const RED = cssColorToken('--color-red');
const EAR = cssColorToken('--color-ear');
const WHITE = cssColorToken('--color-light-block-ink');

/* Two outlines, `cut` and `sil`: ARCHITECTURE.md#the-favicon-set. */
const LAUGH = JSON.parse(readFileSync('artwork/rabbit-laugh.json', 'utf8'));
/* The rabbit is `h` units tall, in a die-cut rim, then a red block behind it whose back face has an ink edge. */
const LEPUS = {
  h: 100,
  rim: 5.2326,
  edge: 0.81395,
  depth: 7.55814,
  backEdge: 1.74419,
  steps: 24,
  line: 0.6,
};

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

const fill = (d, color, stroke = 0) =>
  `<path d="${d}" fill="${color}"${stroke ? ` stroke="${color}" stroke-width="${stroke}" stroke-linejoin="round"` : ''}/>`;

const ear = (d) => `<path d="${d}" fill="${EAR}" data-ear=""/>`;

/**
 * The die-cut, drawn under the art in its own mirrored units `u`:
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

/** Mirrored to face right, its drawing's center at the origin. */
function lepusArt() {
  const b = bbox(LAUGH.cut);
  const k = LEPUS.h / (b.y1 - b.y0);
  const u = 1 / k;
  const transform = `scale(${-k} ${k}) translate(${-(b.x0 + b.x1) / 2} ${-(b.y0 + b.y1) / 2})`;
  return `<defs><path id="cut" d="${LAUGH.cut}"/><path id="sil" d="${LAUGH.sil}"/></defs><g transform="${transform}">${dieCut(LEPUS, u)}
${fill(LAUGH.sil, WHITE)}${ear(LAUGH.pink)}${fill(LAUGH.line, INK, LEPUS.line * u)}</g>`;
}

const svg = (viewBox, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${body}</svg>\n`;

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
