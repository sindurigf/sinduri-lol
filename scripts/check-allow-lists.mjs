/* Allow-lists the check scripts and their self-tests share. */

/* False positives, each with its reason; an entry that no longer matches fails. */
export const TOKEN_EXCEPTIONS = [];

/*
 * `file:property` for a declaration css-tree does not know but a browser does,
 * each with its reason. An entry that no longer matches fails.
 */
export const CSS_PROPERTY_EXCEPTIONS = new Map();

/*
 * Classes that exist only for a test or script to select. An entry that no
 * longer matches fails.
 */
export const CLASS_HOOKS = new Map();

/*
 * `GHSA package` for an advisory with no safe fix, each with its reason. An
 * entry npm no longer reports fails.
 */
export const AUDIT_EXCEPTIONS = new Map([]);

/*
 * Each entry names what reads the original. An entry that no longer matches
 * fails.
 */
export const SERVED_AS_IS = new Map([
  ...[
    'lepus-rabbit.svg',
    'lepus-rabbit-light.svg',
    'logo-rabbit-open.svg',
    'logo-rabbit-open-light.svg',
    'roundel-rabbit-leap.svg',
    'roundel-rabbit-leap-light.svg',
    'bunny-footer-leap.svg',
    'bunny-footer-leap-light.svg',
  ].map((name) => [
    name,
    'a vector from scripts/make-logo.mjs, scripts/make-mark.mjs or the rabbit trace, drawn sharp at every size as it is.',
  ]),
  ...['minerva', 'rudra', 'hela']
    .flatMap((cat) => [
      `about-cats-${cat}.avif`,
      `about-cats-${cat}-light.avif`,
    ])
    .map((name) => [
      name,
      'the About cats draw their frames from it with SVG <image>; it is an AVIF atlas already.',
    ]),
  ...['hero-rabbit-climb.webp', 'hero-rabbit-climb-light.webp'].map((name) => [
    name,
    "Let It Fall's climbing rabbit draws its poses from it by offset; a lossless WebP from scripts/make-climb-atlas.mjs already.",
  ]),
  [
    'hero-rabbit-poses.json',
    "the hero script fetches the rabbit's outlines from it.",
  ],
  ...['logo-rabbit-moving.svg', 'logo-rabbit-moving-light.svg'].map((name) => [
    name,
    'src/lib/moving-rabbit.ts draws the moving copies of the logo from it.',
  ]),
  [
    'hero-still-tall.webp',
    'home-dark.css links it as the hero background under `scripting: none`; ' +
      'scripts/make-hero-still.mjs writes it as WebP already.',
  ],
  [
    'hero-still-wide.webp',
    'home-dark.css links it as the hero background under `scripting: none`; ' +
      'scripts/make-hero-still.mjs writes it as WebP already.',
  ],
  [
    'social-icons.svg',
    'the footer imports it with `?url` and every page links it as a <use> sprite.',
  ],
]);

/*
 * Each entry names why the text stays as written. An entry that no longer
 * matches fails.
 */
export const TITLE_CASE_ALLOWED = [
  {
    route: '/talks/open-source-is-not-just-code/',
    kind: 'heading',
    text: 'Example: curl',
    reason: 'curl writes its own name in lower case.',
  },
  {
    route: '/blog/open-source-is-not-just-code/',
    kind: 'heading',
    text: 'What Happened at curl',
    reason: 'curl writes its own name in lower case.',
  },
];

/*
 * Lines check:wording lets through: `file` is a path or a RegExp, `text` a
 * RegExp the line must match. An entry that no longer matches fails.
 */
export const WORDING_EXCEPTIONS = [
  {
    file: /\.(?:astro|md|json)$/,
    rule: 'she-her',
    text: /\b(?:alt|imageAlt)\s*[:=]|"alt":|!\[/,
    reason: 'alt text describes the person in the photo.',
  },
  {
    file: 'src/pages/about.astro',
    rule: 'name',
    text: /^\s*alt:/,
    reason: 'alt text describes the person in the photo.',
  },
  {
    file: 'src/pages/about.astro',
    rule: 'she-her',
    text: /^\s*role:/,
    reason: 'a cat bio; the cats are female.',
  },
  {
    file: 'src/lib/about-cats-moves.ts',
    rule: 'she-her',
    text: /The queen/,
    reason: 'Minerva, a cat.',
  },
  {
    file: 'tests/about-cats.spec.ts',
    rule: 'she-her',
    text: /./,
    reason: 'the About cats are female.',
  },
  {
    file: 'docs/VOICE.md',
    rule: 'she-her',
    text: /Minerva/,
    reason: 'quotes the Minerva bio as a voice example.',
  },
  {
    file: 'src/lib/feed-excerpt.ts',
    rule: 'em-dash',
    text: /mdash:/,
    reason:
      'the HTML entity table decodes the em dash entity in feed excerpts.',
  },
];

/*
 * Canvas letters that are pure decoration, which SC 1.4.5 allows: each canvas
 * is aria-hidden and says nothing the page does not. An entry that draws no
 * text fails.
 */
export const DECORATIVE_LETTERS = new Map([
  ['src/scripts/show-letters.ts', "copies the page's own HTML letters"],
  ['src/scripts/signpost.ts', 'board names; the header links the same pages'],
  ['src/scripts/curtain-call.ts', 'THE END on the last slide of a talk'],
]);
