#!/usr/bin/env node
/*
 * Writes the site's mark, the laughing rabbit on its gold tile, as the
 * logo, the share cards' logo and the app icons, the leaping rabbit as the
 * roundel and footer rabbit, and the running rabbit as the tab icon.
 * From artwork/rabbit-open.json and artwork/rabbit-leap.json, Canva AI traced
 * with Potrace, and artwork/rabbit-run.json, a flat shape drawn after them.
 *
 *   npm run mark && npm run rabbit-light
 */

import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { cssColorToken } from '../src/lib/css-token.ts';
import { relative } from './svg-paths.mjs';

const INK = cssColorToken('--color-background');
const GOLD = cssColorToken('--color-block-gold');
const RED = cssColorToken('--color-red');
const WHITE = cssColorToken('--color-hero-fur');

const trace = (name) =>
  JSON.parse(readFileSync(`artwork/rabbit-${name}.json`, 'utf8'));

/** The trace with its paths in relative commands. */
const short = (art) =>
  Object.fromEntries(
    Object.entries(art).map(([part, d]) => [part, relative(d)]),
  );
const OPEN = trace('open');
const LEAP = trace('leap');
const RUN = trace('run');

/* The header's tile in CSS px: `size-12`, `rounded-nav`, `--lift-mark`, `rotate-3`. */
const TILE = { size: 48, radius: 14, lift: 8, turn: 3 };

/* The trace point each rabbit is placed by: the laughing one's nose, the leaping one's middle. */
const NOSE = { x: 11900, y: 8500 };
const MIDDLE = { x: 4500, y: 8800 };

/** The matrix that puts the trace point `from` on (x, y). */
const placed = (from, { x, y, scale, turn = 0 }) => {
  const angle = (turn * Math.PI) / 180;
  const [a, b] = [Math.cos(angle) * scale, Math.sin(angle) * scale];
  return {
    a,
    b,
    c: -b,
    g: a,
    e: x - a * from.x + b * from.y,
    f: y - b * from.x - a * from.y,
  };
};

const edge = (color, line) =>
  line
    ? ` stroke="${color}" stroke-width="${line}" stroke-linejoin="round"`
    : '';
const path = (d, color, line = 0) =>
  `<path d="${d}" fill="${color}" fill-rule="evenodd"${edge(color, line)}/>`;

/** The rabbit, its ink outline grown by `line` drawing units. */
const rabbit = (art, m, line = 0) =>
  `<g transform="matrix(${[m.a, m.b, m.c, m.g, m.e, m.f].map((n) => +n.toFixed(5)).join(' ')})">${path(art.ink, INK, Math.round((2 * line) / Math.hypot(m.a, m.b)))}${path(art.white, WHITE)}${path(art.red, RED)}</g>`;

const tileRect = (offset, color, grow = 0) =>
  `<rect x="${offset - grow}" y="${offset - grow}" width="${TILE.size + 2 * grow}" height="${TILE.size + 2 * grow}" rx="${TILE.radius + grow}" fill="${color}"/>`;
const tile = tileRect(TILE.lift, RED) + tileRect(0, GOLD);

/* Free above the tile's middle, inside the tile below it. */
const HALF = TILE.size / 2;
const STRAIGHT = TILE.size - TILE.radius;
const inTile = (body) =>
  `<clipPath id="t"><path d="M-99-99H99V${HALF}H${TILE.size}V${STRAIGHT}A${TILE.radius} ${TILE.radius} 0 0 1 ${STRAIGHT} ${TILE.size}H${TILE.radius}A${TILE.radius} ${TILE.radius} 0 0 1 0 ${STRAIGHT}V${HALF}H-99Z"/></clipPath><g clip-path="url(#t)">${body}</g>`;
const tilted = (body) =>
  `<g transform="rotate(${TILE.turn} ${HALF} ${HALF})">${body}</g>`;

const svg = ({ x, y, width, height }, body, size = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg"${size} viewBox="${x} ${y} ${width} ${height}">${body}</svg>\n`;
const square = (x, y, side) => ({ x, y, width: side, height: side });
const sized = (box, body, scale = 1) =>
  svg(
    box,
    body,
    ` width="${box.width * scale}" height="${box.height * scale}"`,
  );

/* Trace units are tenths of the drawing's, tile px 0.013 of them. */
const OPEN_POSE = { x: 24, y: 25.4, scale: 0.013 };
const LEAP_POSE = { x: 24, y: 22.1, scale: 0.0113, turn: -10 };

/*
 * The header draws the tile, so the logo is the rabbit alone; `.logo-clip` cuts
 * it at the tile's foot. Its corner is `--logo-inset`.
 */
const LOGO_BOX = { x: -3, y: -25, width: 61, height: 83 };
const logo = sized(LOGO_BOX, rabbit(short(OPEN), placed(NOSE, OPEN_POSE)));
writeFileSync('src/assets/logo-rabbit-open.svg', logo);

/* The share cards draw the tile at 7x (TILE_SCALE in scripts/make-og.mjs), at 2x density. */
const OG_LOGO_SCALE = 14;
await sharp(
  Buffer.from(
    sized(
      LOGO_BOX,
      inTile(rabbit(short(OPEN), placed(NOSE, OPEN_POSE))),
      OG_LOGO_SCALE,
    ),
  ),
)
  .png()
  .toFile('artwork/logo-rabbit-og.png');

/* The leaping rabbit alone: its ink edge keeps its shape on a gold block and on a photo. */
const LEAP_EDGE = 0.7;
const leaping = rabbit(short(LEAP), placed(MIDDLE, LEAP_POSE), LEAP_EDGE);
/* Roundel.astro tilts its box, bled an eighth past each side. */
writeFileSync(
  'src/assets/roundel-rabbit-leap.svg',
  sized(square(-9, -8, 72), leaping),
);
/* `height` over `width` as --size-footer-rabbit; its foot is the block's. */
writeFileSync(
  'src/assets/bunny-footer-leap.svg',
  sized({ x: -11, y: -8, width: 75, height: 70 }, tilted(leaping)),
);

/* A tab shows it at 16px: flat shapes in a wide ink edge, with no tile. */
const oval = ({ x, y, rx, ry, turn = 0 }, color, line = 0) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}"${edge(color, line)}${turn ? ` transform="rotate(${turn} ${x} ${y})"` : ''}/>`;
const runner =
  oval(RUN.tail, INK, RUN.line) +
  path(RUN.body, INK, RUN.line) +
  path(RUN.body, GOLD) +
  oval(RUN.tail, WHITE) +
  oval(RUN.ear, RED) +
  oval(RUN.eye, INK) +
  path(RUN.sparkle, WHITE) +
  oval(RUN.glint, WHITE);
const tab = svg(
  RUN.box,
  `<g transform="rotate(${RUN.turn.angle} ${RUN.turn.x} ${RUN.turn.y})">${runner}</g>`,
);
writeFileSync('public/favicon.svg', tab);

/* Drawn at SUPERSAMPLE times its size and scaled down once. */
const SUPERSAMPLE = 4;
const SVG_DENSITY = 72;
const png = async (source, side, size) =>
  sharp(Buffer.from(source), {
    density: (SVG_DENSITY * size * SUPERSAMPLE) / side,
  })
    .resize(size, size, { kernel: 'lanczos3' })
    .png()
    .toBuffer();

const TAB_FRAMES = [16, 32, 48];
const frames = [];
for (const size of TAB_FRAMES) {
  const frame = await png(tab, RUN.box.width, size);
  writeFileSync(`artwork/favicon-${size}x${size}.png`, frame);
  frames.push(frame);
}
writeFileSync('public/favicon-96x96.png', await png(tab, RUN.box.width, 96));

/* App icons: the rabbit on full-bleed gold, standing on the icon's foot. */
const APP = 100;
const APP_POSE = { x: 50, y: 61, scale: 0.0245 };
/* Smaller, so the ears stay in the middle 80% a launcher keeps. */
const MASKABLE_POSE = { x: 51, y: 61, scale: 0.0185 };
const onGold = (pose) =>
  svg(
    square(0, 0, APP),
    `<rect width="${APP}" height="${APP}" fill="${GOLD}"/>${rabbit(short(OPEN), placed(NOSE, pose))}`,
  );
for (const [file, pose, size] of [
  ['apple-touch-icon', APP_POSE, 180],
  ['android-chrome-192x192', APP_POSE, 192],
  ['android-chrome-512x512', APP_POSE, 512],
  ['maskable-icon-512x512', MASKABLE_POSE, 512],
])
  writeFileSync(`public/${file}.png`, await png(onGold(pose), APP, size));

/* ICO with PNG frames: ICONDIR, one 16-byte ICONDIRENTRY per frame, then the PNGs. */
const HEADER = 6;
const ENTRY = 16;
const head = Buffer.alloc(HEADER + ENTRY * TAB_FRAMES.length);
head.writeUInt16LE(0, 0);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(TAB_FRAMES.length, 4);
let offset = head.length;
TAB_FRAMES.forEach((size, i) => {
  const at = HEADER + i * ENTRY;
  head.writeUInt8(size, at);
  head.writeUInt8(size, at + 1);
  head.writeUInt16LE(1, at + 4);
  head.writeUInt16LE(32, at + 6);
  head.writeUInt32LE(frames[i].length, at + 8);
  head.writeUInt32LE(offset, at + 12);
  offset += frames[i].length;
});
writeFileSync('public/favicon.ico', Buffer.concat([head, ...frames]));
