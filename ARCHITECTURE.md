# Architecture

Stack, token mechanics, content, assets, headers and test conventions for
sinduri.lol. Design rules and values are in
[docs/STYLEGUIDE.md](docs/STYLEGUIDE.md).

## Stack

| Concern     | Choice                                                                                                                |
| ----------- | --------------------------------------------------------------------------------------------------------------------- |
| Framework   | Astro 7, static output; `/contact/send/` renders on demand in the Worker                                              |
| Interactive | Plain modules; no framework islands                                                                                   |
| Styling     | Tailwind CSS 4 via `@tailwindcss/vite`                                                                                |
| Language    | TypeScript, `astro/tsconfigs/strictest`, checked with `astro check`                                                   |
| Content     | Astro Content Collections, Markdown in repo, rendered by Sätteri                                                      |
| Font        | Lexend, self-hosted through Fontsource                                                                                |
| Hosting     | Cloudflare Workers static assets, D1 (EU), Rate Limiting, Email Routing, Workers Builds                               |
| Tests       | Playwright in Chromium, Firefox and WebKit, with axe-core and AccessLint for WCAG 2.2 AA, HTML_CodeSniffer for 2.1 AA |
| Runtime     | Node.js from `.nvmrc`                                                                                                 |

- No `trailingSlash` in `astro.config.mjs`: `'always'` makes `astro preview`
  404 on `/about`.
- No `tailwind.config.mjs`. Tokens live in the `@theme static` block in
  `src/styles/global.css`. `static` keeps tokens that no utility references;
  plain `@theme` tree-shakes them and `var(--color-…)` resolves to nothing.
- `global.css` holds the Tailwind import, fonts, `@source` and `@theme`, which
  the scripts read, then imports the partials in cascade order: `base.css`,
  `components/*.css` by area with `reduced-motion.css` among them,
  `utilities.css`, `light-mode.css`. Reordering the imports reorders the
  cascade.
- Page-only partials are not in that list: `home.css` and `home-dark.css` (`/`), `slides.css` (the
  talk page and the presenter), `about-cats.css` (`/about`), `not-found.css`
  (`/404`), `code-block.css` and `post-folds.css` (posts) and `brand.css`
  (`/brand`, which `@import`s `code-block.css` to link one sheet) are imported by the page that
  uses them, so each builds as its own sheet, linked after the shared one.
  Each opens with `@reference '../global.css'` so `@apply` and the tokens
  resolve; Tailwind then writes token values as `var()` fallbacks and repeats
  its `@property` block in that sheet. `tests/head.spec.ts` holds the link
  order, which sets the layer order, and `check:classes` fails a page that
  uses a class from a sheet it does not link.
- `@astrojs/tailwind` peers at `astro ^3 || ^4 || ^5` and cannot be used.
- Collection config is `src/content.config.ts` with `glob()` loaders.

## Browser support

Chrome 120, Edge 120, Firefox 128, Safari 17, iOS Safari 17 (the floor
`/accessibility` states). Set once as `CSS_TARGET` in `astro.config.mjs` and
passed to `vite.build.cssTarget`.

- Firefox 128 is Tailwind 4's own floor
  ([compatibility](https://tailwindcss.com/docs/compatibility)).
- Chrome, Edge and Safari are set by two features in use (versions from
  `@mdn/browser-compat-data`, an external source, not a dependency):
  `popover`, for the About cats' trick list and every abbreviation (Chrome
  114, Firefox 125, Safari 17), and `@media (scripting: none)`, without which
  the no-JavaScript nav and fallbacks are not shown (Chrome 120, Safari 17).
  `:has()` (Firefox 121) and ARIA reflection (Firefox 119) are inside the
  floor.
- Pinned, not left to the bundler default, which moves between releases.
- No `browserslist` key: neither Tailwind 4 nor Vite reads it.
- `tests/css-target.spec.ts` asserts the list and the prefixes it implies
  (`-webkit-text-decoration`) in the built CSS. No engine in the suite runs at
  the floor, so this is the only cover.

## Design system

Every visual rule, token and value is in [docs/STYLEGUIDE.md](docs/STYLEGUIDE.md).
This section keeps the mechanisms.

### Blocks

Rules: [STYLEGUIDE Color tokens](docs/STYLEGUIDE.md#color-tokens).

- `src/styles/components/cards.css` remaps the color tokens on each block, as
  light mode does on `<main>`, so utilities inside read on its fill.
- A fill that must stay gold inside a block uses `bg-block-gold`, a fixed token
  that is never remapped.
- The Step's offsets are `--step-x` and `--step-y` in `global.css`; juts are
  translates or margins, so no page scrolls sideways (`tests/blocks.spec.ts`).
- `src/lib/wall.ts` turns a wall's rows per breakpoint into `card-rise-*` and
  `card-step-*` classes; each brick casts the throw and the next covers it, so
  it follows the stepped outline.

### Light mode

Dark is the default. Colors and rules:
[STYLEGUIDE Light mode](docs/STYLEGUIDE.md#light-mode).

- `data-theme="light"` and the `light` class on `<html>`; light-mode CSS keys
  on `:root.light`, shorter than the attribute to save CSS bytes.
  `src/styles/light-mode.css`, imported last, overrides a subset of tokens on `<body>` while it is set. No `dark:` variants.
- `/brand`'s `.mode-dark` samples take the dark values back in `brand.css`,
  which no other page loads.
- The whole `<body>` changes; the header bar takes the page's
  ground in both modes. The no-JS nav stays dark.
- The logo tile is `block-gold`, with an 8px `red` shadow.
- An inline script in `BaseLayout.astro`'s `<head>` sets `data-theme` from the
  saved choice or `prefers-color-scheme` before the body parses (a
  `MutationObserver` keeps the `light` class in step with it), rereads it on
  a back-forward cache restore (`pageshow`), applies a saved `--text-scale`,
  and adds the `js` class the slideshow's pre-hide keys on. After
  `DECK_READY_TIMEOUT_MS` it sets `data-deck-failed` on a deck that is not
  ready, and the deck then shows every slide. Its hash is in `script-src`;
  `npm run check:csp` fails when a build changes any inline block, and
  `-- --write` updates the hashes. It sits in `<head>`, not beside the switch,
  so nothing paints in the wrong theme first.
- Three choices: System (the default, nothing stored), Light and Dark (stored
  as `light` or `dark` under `THEME_STORAGE_KEY` in `src/lib/theme.ts`).
  `data-theme` always holds the resolved `light` or `dark`.
- `src/components/ThemeSwitch.astro` is a 44px `<button popovertarget>` named
  "Theme" showing the theme in use (from `md` until the edge tab, "Theme and
  Text Size", where its popover also holds the text size group), and a popover
  with a "Theme" `<fieldset>` of three native radios. Its `id` prop names the
  popover and the radio group, so two on a page do not clash.
- `src/scripts/theme-switch.ts` applies a choice at once, removes the key for
  System, keeps every menu's radios in step, and follows a
  `prefers-color-scheme` change while System is chosen. It places the popover
  beside its button, toward the larger side of the viewport, and closes it
  when focus leaves.
- Without JavaScript the page is dark and the switch hidden; without popovers
  the switch is hidden and the page follows the system.
- The hero (`src/scripts/hero-field.ts`) runs one scene, `hero-world.ts`, whose
  drawing is `src/lib/small-world/`. It reads its palette from the hero's own
  element, and a `MutationObserver` on the root's class redraws it in the
  other theme's colors.
- CSS places the sun, the name and the roles
  (`src/styles/components/home-dark.css`), and the canvas reads their boxes, so
  both agree at every size. All words are HTML text over the canvas. A
  `(resolution)` media query resizes its canvas
  when only the pixel ratio changes. In forced colors it is hidden
  (`tests/hero-media.spec.ts`).
- The About cats (`src/scripts/about-cats.ts`) need neither: the cats are drawings with their outline
  and shadow baked in, one sheet per mode, and the toys' SVG parts carry classes
  that `about-cats.css` maps to tokens.
- `playwright.config.ts` sets `colorScheme: 'dark'`; specs that measure light
  set `colorScheme: 'light'` themselves.

### Token enforcement

`scripts/check-tokens.mjs` scans `src/` (comments ignored) and fails on:

- any Tailwind arbitrary value
- a raw hex outside `global.css`; `rgb()`, `rgba()`, `hsl()` or `hsla()`
  outside `@theme`
- px, rem or em in a declaration outside `@theme` (media conditions and zero
  allowed)
- spacing utilities off the [Spacing scale](docs/STYLEGUIDE.md#spacing-scale)
- border widths other than 0, 4, 8 (a bare `border` included)
- a radius off [Borders, shadows and radius](docs/STYLEGUIDE.md#borders-shadows-and-radius)
- weights other than `font-normal`, `font-bold`, `font-black`; Tailwind's own sizes,
  leading or tracking (`leading-none`, `tracking-normal` allowed)
- a removed outline
- an inline `style` attribute in a component
- a grid column count or split other than those in
  [STYLEGUIDE Grid](docs/STYLEGUIDE.md#grid)
- a fluid `--text-*` `clamp()` in `global.css` with bounds not in rem, or a
  max over 2.5 times its min (SC 1.4.4)

`TOKEN_EXCEPTIONS` in `scripts/check-allow-lists.mjs` lists false positives,
each with its reason, and fails when one no longer matches.

Headings, alt text, focus rings and axe are checked on the rendered page by
`tests/headings.spec.ts`, `tests/alt-text.spec.ts`, `tests/focus.spec.ts` and
`tests/a11y.spec.ts`.

### Design reference

- Colors: [Color tokens](docs/STYLEGUIDE.md#color-tokens),
  [Contrast](docs/STYLEGUIDE.md#contrast),
  [Gold surface](docs/STYLEGUIDE.md#gold-surface).
- Typography: [Type scale](docs/STYLEGUIDE.md#type-scale),
  [Heading floors](docs/STYLEGUIDE.md#heading-floors),
  [Uppercase](docs/STYLEGUIDE.md#uppercase),
  [Soft hyphens](docs/STYLEGUIDE.md#soft-hyphens).
- Borders, shadows, radius:
  [STYLEGUIDE](docs/STYLEGUIDE.md#borders-shadows-and-radius).
- Component classes: [Components](docs/STYLEGUIDE.md#components).
- Page rules: [Sections](docs/STYLEGUIDE.md#sections-rhythm-and-grid),
  [Hero](docs/STYLEGUIDE.md#hero), [Posts](docs/STYLEGUIDE.md#posts),
  [States](docs/STYLEGUIDE.md#empty-loading-and-error-states),
  [Photo frames](docs/STYLEGUIDE.md#photo-frames-and-the-failed-photo-state).

## Content collection

`src/content.config.ts` defines `blog` (`glob()` over
`src/content/blog/*.md`, top level only) and [`talks`](#talks).

| Field            | Type              | Required | Default  |
| ---------------- | ----------------- | -------- | -------- |
| `title`          | string            | yes      |          |
| `date`           | date              | yes      |          |
| `updated`        | date              | no       |          |
| `category`       | enum, see below   | yes      |          |
| `placeholder`    | boolean           | yes      |          |
| `tags`           | slug[], see below | no       | `[]`     |
| `teaser`         | string            | yes      |          |
| `inShort`        | string            | no       |          |
| `featured`       | boolean           | no       | `false`  |
| `readingTime`    | number            | no       |          |
| `seoTitle`       | string            | no       |          |
| `seoDescription` | string            | no       |          |
| `cover`          | image             | yes      |          |
| `coverAlt`       | string            | yes      |          |
| `coverPosition`  | enum, see below   | no       | `center` |
| `coverCredit`    | string            | no       |          |

- Categories: `skincare`, `travel`, `personal-thoughts`,
  `professional-journey`, `open-source`. Import `BLOG_CATEGORIES`.
- Glyph and teaser per category: `CATEGORIES` in `src/lib/categories.ts`.
  Every category is gold: `CATEGORY_LABEL` and `CATEGORY_TILE` there;
  `tests/category-style.spec.ts` holds them to 7:1.
- Tags are kebab-case URL segments (`/blog/tag/<tag>/`). Proper-noun labels in
  `TAG_LABELS`. Tag `<h1>` is `text-h2`, since a tag cannot take a soft hyphen.
- A category page is built only once it has a published post. Tag listings
  are `noindex, follow` and excluded from the sitemap by
  `src/lib/sitemap-filter.ts` (`tests/sitemap.spec.ts`).
  `/contact/sent/`, `/404` and placeholder posts are `noindex`.
  Every other page sends `robots` `max-image-preview:large`, so Google may
  show its share image large (`tests/canonical.spec.ts`).
- Non-placeholder posts get `og:type` `article`,
  `article:published_time` and a `BlogPosting` JSON-LD node. Other pages are
  `website`.
- `cover` is relative to the post, any ratio; the build fails without it or
  `coverAlt`. Crop positions: `COVER_POSITIONS`. Where the cover shows and
  where it is cropped: [STYLEGUIDE](docs/STYLEGUIDE.md#posts). The `/blog`
  sharing card takes the feature card's 4:3 crop.
- `updated` sets `dateModified`; absent, it is omitted, not copied from `date`.
- Pagination (`/blog/page/<n>`) builds only past `POSTS_PER_PAGE`, 9 unless
  the build's `POSTS_PER_PAGE` variable sets another positive whole number.
  `test:worker` builds at 1 so `tests/blog-pages.spec.ts` reaches the pager.
- Every blog, category, tag, feed and Markdown-copy URL comes from
  `src/lib/paths.ts`, which imports nothing.
- `/llms.txt` and `[slug].astro` read with `getCollection`, not
  `getSortedPosts`, which drops placeholders ([rejected](#rejected-findings)).
  `tests/llms-txt.spec.ts` holds `placeholder` to each post's text.

### Feeds

- `/rss.xml` (all published posts) and `/blog/tag/<tag>/rss.xml`, RSS 2.0 from
  `src/lib/feed.ts`, with `atom:link rel="self"` and RFC 822 dates.
- `lastBuildDate` is the latest `updated`, else `date`, of the feed's posts
  (`src/lib/feed-date.ts`), so a post's `updated` date moves it.
- Every feed carries `sy:updatePeriod` `weekly` and `sy:updateFrequency` `1`
  (`FEED_UPDATE_PERIOD`, `FEED_UPDATE_FREQUENCY` in `src/lib/feed.ts`), so
  readers poll about once a week.
- The Drupal tag feed is the one for Drupal Planet. Its items carry the post's
  opening, whole sentences up to 300 characters, stopping before a paragraph
  that ends in a colon (`src/lib/feed-excerpt.ts`).
  `FEED_EXCERPT_MAX_CHARACTERS` sets the 300-character limit; see [Planet's
  guidelines](https://www.drupal.org/planet/guidelines). Every other feed
  carries the teaser.
- Every item also carries `content:encoded` for reposts: the cover linked to
  the post, the photo credit, the opening up to `FEED_CONTENT_MAX_CHARACTERS`
  (1200) and a "Read the rest" link (`src/lib/feed-content.ts`). It is built
  from escaped plain text only. The cover, 1200 px JPEG, is also in
  `media:content` with its alt text and credit.
- Placeholders are excluded. `tests/rss.spec.ts`.

### Markdown visitors

Sätteri hast visitors in `astro.config.mjs` `hastPlugins`.
`markdown.rehypePlugins` does nothing without `@astrojs/markdown-remark`,
which is not installed.

| Visitor                          | Marks                                                                                                                                                                                                                                                                                                                                                                                                                          |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/plugins/link-list-item.mjs` | a list item that is only a link (SC 2.5.5)                                                                                                                                                                                                                                                                                                                                                                                     |
| `src/plugins/post-figure.mjs`    | a post image: frame, sizer, `widths`, `sizes`                                                                                                                                                                                                                                                                                                                                                                                  |
| `src/plugins/code-block.mjs`     | `<pre>` as `tabindex="0"` `role="group"` (SC 2.1.1); in a post, also a `.code-block` frame with the fence language as a `.code-lang` label and `data-copy`, so `src/scripts/copy.ts` adds a Copy button. The post page loads the script when its Markdown may hold code (`hasCodeBlock`)                                                                                                                                       |
| `src/plugins/table-scope.mjs`    | a Markdown header cell as `scope="col"` (H63)                                                                                                                                                                                                                                                                                                                                                                                  |
| `src/plugins/table-stack.mjs`    | a post table's explicit table roles and `.table-stack` class, and an `aria-hidden` column label in each value cell for the stacked rows below 640px (SC 1.3.1)                                                                                                                                                                                                                                                                 |
| `src/plugins/table-scroll.mjs`   | a post table, wrapped in a `tabindex="0"` `role="group"` box that scrolls (SC 1.4.10), named from its caption, else the heading before it, and unique in the post                                                                                                                                                                                                                                                              |
| `src/plugins/post-fold.mjs`      | puts each `## Module N:` or `## Side Path:` h2 and its body, up to the next h2 or the footnotes, in one `.module-panel`; the body is a `<details>` (open on load, with Close All Modules and Open All Modules buttons) and the h2 stays outside it. Nothing folds inside a module. The post page loads the fold script when its rendered HTML has a fold (`hasFoldMarkup`). Only these headings fold (`src/lib/post-folds.ts`) |
| `src/plugins/post-abbr.mjs`      | an `<abbr title>` in a post, as the button and tooltip of `Abbr.astro` (SC 3.1.4); the build fails on one with no title or inside a link                                                                                                                                                                                                                                                                                       |

`group`, not `region`, so code blocks and tables are not landmarks.

### Markdown sources and discovery

- Every published post is also served at `/blog/<slug>.md`
  (`src/lib/markdown-source.ts`), linked with
  `rel="alternate" type="text/markdown"`. It never reads image fields, which
  would ship the originals.
- `public/_headers` sends a `Link` header to `/llms.txt`, the sitemap and the
  feed. `tests/agent-readiness.spec.ts`.
- `robots.txt` (`src/pages/robots.txt.ts`) disallows crawlers that collect
  pages for AI training (`BLOCKED_AI_CRAWLERS`); Google-Extended also covers
  Gemini app grounding. Everything else is allowed, search crawlers
  included. Meta-WebIndexer, Amzn-SearchBot and Amzn-User stay allowed. Google
  Search, AI Overviews and AI Mode use Googlebot and are unaffected; Search
  Console's Search generative AI control stays on Include. Cloudflare's managed
  robots.txt stays off so it cannot contradict this. `tests/sitemap.spec.ts`.
- `/.well-known/security.txt`: [SECURITY.md](SECURITY.md).

### Talks

One deck per talk, `src/content/talks/<deck>/slides.md`, Slidev Markdown
format, rendered by the site as a slideshow at `/talks/<deck>/`, a dev-only
presenter view and a PDF. `/talks/` lists every deck by its cover title. Authoring rules:
[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md#writing-a-talk).

- **Not Slidev.** Its output has no `<main>`, no slide-change announcement,
  nested buttons, a scaled fixed canvas, no reduced motion, nothing without JS,
  a public `/presenter/` and notes in the bundle, and an untagged PDF with no
  `/Lang` ([slidev#2426](https://github.com/slidevjs/slidev/issues/2426),
  [slidev#2273](https://github.com/slidevjs/slidev/pull/2273)).
- **Loader.** `src/lib/talk-loader.ts`, one entry per slide
  (`<deck>/<number>`). `src/lib/slides.ts` splits the file first (following
  Slidev's `packages/parser/src/core.ts`), then `renderMarkdown` runs the
  visitors above, with a strict schema
  ([what fails the build](docs/DEVELOPMENT.md#writing-a-talk)).
- **Slideshow.** Every slide is a `.slide` on the page's ground in `<section id="slide-N">`, all in
  the HTML. `DeckBar.astro` holds the controls and a polite live region;
  `src/scripts/slideshow.ts` wires them and the keys. Hidden slides use
  `data-current`, not `hidden`: Tailwind's `[hidden]` `!important` would stop
  print showing them. Focus stays on a bar control as a slide turns (APG
  carousel), scrolled back into view when a taller slide pushes it off screen.
  Below `lg` a media query stacks every slide and hides the controls, the
  script ignores slide keys, and a card links the talk PDF with its size.
  `tests/slideshow.spec.ts`, which also checks every slide fits 1280x720.
- **Presenter view.** `src/presenter/integration.mjs`, `astro dev` only, synced
  over `BroadcastChannel`. Notes load via `import.meta.glob` (no `node:fs` in
  the Cloudflare dev runtime). `tests/talk.spec.ts` checks no note is in the
  build.
- **PDF.** `scripts/publish-talk.mjs` prints one slide per 1280x720 page,
  then `scripts/tag-pdf.py` fixes tags for PDF/UA-1. It prints with static
  Lexend 400/700 from `@fontsource/lexend` (dev only): the variable font
  becomes Type 3 and stalls veraPDF past CI's timeout. The PDF stores a
  SHA-256 of the deck; `tests/talk-pdf.spec.ts` fails on drift.
- **Images.** `scripts/check-untransformed.mjs` covers deck images, symlinked
  site images included ([where images go](docs/DEVELOPMENT.md#writing-a-talk)).
  Images left out of the deck: [ACCESSIBILITY.md](ACCESSIBILITY.md#7-known-gaps)
  gap 6.

## Conventions

Commits, copy rules and process: [AGENTS.md](AGENTS.md).

### Code

- Comment `.astro` templates with `{/* … */}`. Authored `<!-- -->` ships
  verbatim. `tests/seo.spec.ts` fails on any in the build.
- Internal links end with `/`; `tests/seo.spec.ts`. The unslashed form gets
  a 301 from a `_redirects` line per page (`scripts/slash-redirects.mjs`).
- Index access is checked (`noUncheckedIndexedAccess`). Handle a value that
  can be missing; where the code guarantees one, `itemAt` and `defined`
  (`src/lib/defined.ts`) throw by name, and page scripts may guard
  inline to save bytes. No `!` on an index. Tests read regex groups with
  `captures` (`tests/captures.ts`).

### Text size

`--text-scale` (Drink Me and Eat Me) is a unitless number on the root,
multiplied into `--text-lead`, `--text-standfirst`, `--text-body`,
`--text-label`, `--text-hero-role-min` and `--size-module-toggle` in
`global.css`. Scaling the root font size was rejected: media
queries ignore it, so layouts overflowed at widths such as 768px.
`tests/reading-tab.spec.ts` holds the no-sideways-scroll rule at 320, 390 and
1280px. At 200% one uppercase label word outgrows a narrow column (320px, the
footer's columns up to 1100px), so the breadcrumb, chips, post card labels,
footer links and the pillar wall take `wrap-anywhere`; a
page-wide rule was rejected because it reflows shrink-to-fit text at 100%. The
control: [STYLEGUIDE.md](docs/STYLEGUIDE.md#text-size).

### Page weight

`tests/page-weight.spec.ts` holds every page to two limits, in both modes, on a
phone's cold load:

- 230 KiB (235,520 bytes) for the whole page.
- 60 KiB (61,440 bytes) for its scripts.
- Neither is ever raised. A page over one is trimmed, or loads the feature
  [on demand](#scripts-loaded-on-demand).
- Bytes count as the live site sends them: text gzipped, pages outside
  `COMPRESSED_PAGE_PATHS` as they are, and response headers included.
- Styles, images and fonts have no limit of their own; the total holds them.
  Each rabbit drawing keeps one (`tests/performance.spec.ts`), so a failure
  names the drawing that grew.
- Files fetched after a scroll or a press are not counted.

### Scripts loaded on demand

`src/scripts/on-demand.ts` loads a feature's code on its first use, so
it stays out of the page's [weight](#page-weight).

- A feature is a `?worker&url` file. `Footer.astro` renders the registry on
  every page except a deck (`isDeckPath`).
- A trigger is `[data-on-demand="<feature file URL>"]`, shipped `hidden`; the
  registry unhides it. Without JavaScript nothing shows. A trigger that takes
  room in the layout is drawn from first paint instead, so nothing moves when
  the registry runs: the Aa brick, hidden like Theme without `data-theme`.
- A show that starts by itself has `data-on-view="<feature file URL>"` on its
  element. `src/scripts/on-view.ts` imports the file once 60% of the element is
  on screen, so the scene stays out of the page's weight.
- The theme fieldset and theme button are triggers for the theme hop; they
  work without the file, so they are not shipped hidden. The button loads it
  before the first pick, so that pick waits for the cord pull too.
- First click imports the file, then dispatches an `on-demand` event on the
  trigger; later clicks only dispatch. A failed import is reported with
  `reportError` and retried on the next click.
- A feature file finds its trigger and listens at top level:
  `trigger.addEventListener('on-demand', ...)`. One with no imports ends with
  `export {};` so TypeScript treats it as a module; its imports are inlined,
  as the build is one IIFE.

Rejected:

- Main-bundle `import()`: Vite adds its preload helper to the page bundle.
- `script.src`: blocked by the Trusted Types CSP.
- `build.modulePreload: false`: changes the preloads of every page.
- Nested `?worker&url` in a worker-built file: emits into `dist/server` (404).
- Exporting a function from a feature: the IIFE worker build drops exports.

### Shows

`src/scripts/show.ts` runs each [short canvas scene](docs/STYLEGUIDE.md#shows):
size, pixel ratio, colors, clock and end.

- A show gives `playShow` its length, a `layout` that measures the page and a
  `prepare` that returns the drawing for a time in seconds.
- `keep` leaves the last frame on the page and is only that frame under reduced
  motion.
- Colors are read at the root and again when the theme changes.
- The rabbit, its walk and its ink are the hero's (`src/lib/small-world/`).
  `BaseLayout.astro` puts the address of its poses in `data-rabbit-poses` on
  `<body>`, as a file loaded on demand cannot name an asset. The poses load
  only when a show starts.

### Tests

- A green check is evidence only once it has been shown to fail on its defect
  (fix removed, state forced, or defect restored).
- A validator is one reader. veraPDF passing does not mean a screen reader can
  read the PDF.
- Shared helpers: `tests/source.ts` (values read from the repo) and
  `tests/wcag.ts` (`MIN_TARGET`, `AXE_TAGS`, `REFLOW_VIEWPORT`). Read values,
  never copy them.
- **Route-list literals need a completeness guard.** Playwright collects before
  `webServer` builds, so a literal subset of `ROUTES` is unavoidable; a second
  test derives the real list from the build and fails when the literal falls
  behind. `FRAME_ROUTES` in `tests/failed-images.spec.ts` is the pattern.
- **CI caches optimized images, not `dist/`.** Each shard's `webServer` runs
  `npm run build`; image generation is nearly all of it. The checks job saves
  `node_modules/.astro/assets` and the shards restore it, so the shards still
  start together. A shared `dist/` artifact would need a build job in front of
  them.
- **The apt package cache is a trust boundary.** Only pushes to main (shard 1)
  write it. An exact hit (same Playwright version and runner image) installs
  the cached `.deb` files with `dpkg -i`, unverified. Any other path runs
  install-deps: apt picks versions from the signed index and reuses a cached
  file whose name and size match without re-hashing it
  ([apt 2.8.3](https://salsa.debian.org/apt-team/apt/-/blob/2.8.3/apt-pkg/acquire-item.cc#L3494-L3507),
  the runner's version). A corrupt file fails in dpkg. Do not widen the writes
  to pull requests.
- Post, category and tag routes in `tests/routes.ts` are read from
  `src/content/blog/` frontmatter, which exists at collection. A test that
  needs a particular post picks it by property (`CONTENTS_POST_ROUTE`,
  `PHOTO_POST_ROUTES`), never by position or slug.
- A guard that can match nothing needs a floor: two empty lists compare equal.
- **Route walks.** A check on built HTML is one test over `ROUTES` with
  `expect.soft`, pushing each route onto `checked` and asserting it equals
  `ROUTES`. A check that drives a browser stays one test per route.
- A count in a comment states its unit.
- A fact duplicated across Markdown files needs a check that fails when the
  copies disagree; otherwise keep one copy and link.
- **Test weakening passes only with the maintainer's GitHub review.** The
  `Test weakening` workflow runs on `pull_request_target`, so the default
  branch's copy of `scripts/check-test-weakening.mjs` judges each pull request.
  The head is fetched as git objects; nothing from it is installed or run. It
  flags:
  - a new or widened skip, fixme or fail, `describe.configure`, a return
    behind an engine or environment test, and an existing test given an
    engine tag from `tests/tags.ts`;
  - axe narrowing: `disableRules`, `exclude`, `include`, `withRules`,
    `withTags`, `runOnly`, `enabled: false`, filtered results, a `timedScan`
    tag list, a dropped `AXE_*` entry, any edit to `tests/axe.ts`;
  - net fewer `expect` calls in a running spec, unless a helper it imports
    gained them;
  - an `expect` with no matcher, with a `.catch(`, inside a `try` whose
    `catch` does not rethrow, or a locator, `expect.poll` or `toHaveTitle`,
    `toHaveURL` or `toHaveScreenshot` `expect` left unawaited; a negated or
    renumbered matcher;
  - an `if` that exits (`return`, `continue`) on `.matches` or `.closest` of
    a selector held in a name, or a filter that drops such a match, the shape
    that exempts elements; and a new `const`, `let` or `var` whose upper-case
    name has an exemption word between underscores (`ALLOW`, `EXEMPT`,
    `EXCEPT`, `KEEPS`, `SKIP`, `IGNORE`, `WHITELIST`, `FALSE_POSITIVES`) in
    `tests/`;
  - a changed or removed upper-case numeric constant in `tests/`; a raised or
    removed `*BUDGET*` or `*TOLERANCE*`, a new map key above its fallback, a
    budget multiplied where it is used;
  - edits to what picks the tests: `playwright.config.ts`,
    `playwright.worker.config.ts`, `tests/tags.ts`, `tests/test.ts`,
    `tests/reporters/no-skips.ts`, `tests/ports.ts`,
    `scripts/shard-tests.mjs`, a step
    dropped from a `test`, `check` or `build` script, a new pre or post hook;
  - a new or edited rejected finding, an edit to the guard, any change under
    `.github/workflows` or `.github/actions`.

  A finding passes only with an `APPROVED` or `COMMENTED` review by
  `GITHUB_REPOSITORY_OWNER` on the head commit carrying
  `Approved test change: <reason>`; a later dismissal or change request revokes
  it. It matches text, so indirection evades it. How to approve:
  [DEVELOPMENT.md](docs/DEVELOPMENT.md#approving-a-test-change).

### Claims that rest on a platform setting

A public claim that depends on a dashboard or plan setting (retention, region,
error reporting) gets an entry in `src/lib/platform-facts.ts` with the page to
check and the date checked. `tests/platform-facts.spec.ts` fails when one
lapses. A fact that cannot drift gets a comment instead (D1's EU jurisdiction
in `wrangler.jsonc`).

## Assets

- `src/assets/`: rendered artwork, hashed into `/_astro/` and cached
  immutably: WebP through `astro:assets`, and the rabbit SVGs as they are.
  Unimported files are not emitted.
- `public/images/`: stable URLs for outside consumers (Open Graph images).
- `artwork/`: source artwork the build never reads (the logo, leaping,
  running and Lepus Ridet rabbits, the About cats' drawings, the `favicon.ico` frames and
  the logo's share-card copy).
  Nothing in it ships.

| Path                                       | Artwork         | Goes on                                          | Used by                                            |
| ------------------------------------------ | --------------- | ------------------------------------------------ | -------------------------------------------------- |
| `src/assets/roundel-rabbit-leap.svg`       | Plain leap      | Hero slab edge and homepage portrait, dark mode  | `Roundel.astro`                                    |
| `src/assets/roundel-rabbit-leap-light.svg` | Plain leap      | Hero slab edge and homepage portrait, light mode | `Roundel.astro`                                    |
| `src/assets/logo-rabbit-open.svg`          | Laughing rabbit | The logo tile, dark mode                         | `Header.astro` logo tile                           |
| `src/assets/logo-rabbit-open-light.svg`    | Laughing rabbit | The logo tile, light mode                        | `light-mode.css`                                   |
| `src/assets/logo-rabbit-moving.svg`        | Plain rabbit    | Moving copies of the logo, dark mode             | `src/lib/moving-rabbit.ts`                         |
| `src/assets/logo-rabbit-moving-light.svg`  | Plain rabbit    | Moving copies of the logo, light mode            | `src/lib/moving-rabbit.ts`                         |
| `src/assets/lepus-rabbit.svg`              | Sticker         | The Lepus Ridet tile, dark mode                  | `about.astro`                                      |
| `src/assets/lepus-rabbit-light.svg`        | Sticker         | The Lepus Ridet tile, light mode                 | `about.astro`                                      |
| `src/assets/hero-rabbit.svg`               | Atlas           | The Let It Fall climb, dark mode                 | `scripts/make-climb-atlas.mjs`                     |
| `src/assets/hero-rabbit-light.svg`         | Atlas           | The Let It Fall climb, light mode                | `scripts/make-climb-atlas.mjs`                     |
| `src/assets/hero-rabbit-climb.webp`        | Atlas           | The Let It Fall climb, dark mode                 | `Footer.astro`                                     |
| `src/assets/hero-rabbit-climb-light.webp`  | Atlas           | The Let It Fall climb, light mode                | `Footer.astro`                                     |
| `src/assets/hero-still-{wide,tall}.webp`   | Still           | The hero without JavaScript                      | `home-dark.css`                                    |
| `src/assets/hero-rabbit-poses.json`        | Outlines        | The hero and the shows                           | `src/scripts/hero-world.ts`, `src/scripts/show.ts` |
| `src/assets/bunny-footer-leap.svg`         | Plain leap      | The footer name band, dark mode                  | `Footer.astro`                                     |
| `src/assets/bunny-footer-leap-light.svg`   | Plain leap      | The footer name band, light mode                 | `light-mode.css`                                   |
| `src/assets/bunny-footer.svg`              | Sticker         | Source art, not shipped                          | n/a                                                |
| `public/images/og-default.png`             | Composite       | n/a                                              | `BaseLayout.astro`, the homepage and the 404       |
| `public/images/og/*.jpg`                   | Composite       | n/a                                              | `BaseLayout.astro`, every other page               |

`hero-rabbit-poses.json`, `hero-rabbit.svg`, `logo-rabbit-moving.svg` and
`bunny-footer.svg` were made outside the repository; no script here writes them.

- Each rabbit has a `-light.svg` twin in `--color-light-red` and
  `--color-light-ink` (`npm run rabbit-light`, `src/lib/rabbit-modes.ts`). `ModeArt.astro` and `light-mode.css` show the one for the mode. The logo and the
  footer rabbit are one element each, since scripts move them: `light-mode.css`
  swaps their picture with `content`.
- The logo, footer and roundel rabbits come from `artwork/rabbit-open.json` and
  `artwork/rabbit-leap.json` (`npm run mark`), as SVG: `/contact/send` renders
  in the Worker, which has no image service.
- `og-default.png`: 1200x630, in the dark mode colors: the name in gold on the
  blue ground, the joined Lepus Ridet sticker, the tagline in two lines, and the
  header logo scaled 7x, whole inside the card, with `red` shadows.
  `npm run og` (`scripts/make-og.mjs`) draws it in Chromium with Lexend and the
  site tokens. PNG in `public/` because scrapers need a stable URL and format.
- `public/images/og/<route>.jpg`: every other page's card, drawn by the same
  script from the built page: the page title in gold, the sticker, and on
  the right the first photo in `<main>`, whole, or the header logo when there
  is none. A title shrinks until it fits three lines and the sticker clears the
  domain line.
- The logo's rabbit is `artwork/logo-rabbit-og.png`, which
  `scripts/make-mark.mjs` renders from the header rabbit's box at 14x.
  `OG_PHOTO_CHOICES` in `src/lib/og-cards.ts` overrides the photo for listed
  pages: a path names another photo, `null` keeps the logo. `cards.json` records
  each card's title, photo and alt; `tests/seo.spec.ts` fails when a page's
  title or first photo no longer matches its card.
- Rerun `npm run build && npm run og` after changing a token, a page title,
  a page's first photo, the name or the tagline, and commit `public/images/`.
  Not part of `npm run build`: the Cloudflare build has no Chromium.
- The rabbit placements are SVG files in a plain `<img>`, one URL each, with
  `width` and `height` from the file.
- Footer links: seven sticker tiles, six with Simple Icons (CC0) paths and
  Email drawn here, one `<symbol>` per link label in `src/assets/social-icons.svg`. The footer rabbit
  has `alt=""` and leaps over the name band, in both modes from
  `artwork/rabbit-leap.json` (`npm run mark`).
  The footer runs JavaScript only for features
  [loaded on demand](#scripts-loaded-on-demand).

### Photos and video

- Photos: `src/assets/photos/` (pages, and posts that reuse one) and
  `src/assets/blog/<slug>/` (posts).
  Masters are JPEG or WebP at their full original frame, metadata stripped,
  never cropped in the file. Tiles, pairs, strips, figures and covers show the
  whole frame, sharing cards included; only a post card cover is a crop, and
  the `/blog` sharing card that takes it.
- Photos pass `widths` and `sizes`: `WIDTHS` in `src/lib/image-densities.ts`
  unless a component needs its own steps. `WIDTHS` steps at most 1.5x; `sizes` is
  the real drawn width. `tests/image-size.spec.ts` fails on stretching,
  more than 1.5x oversize, or `sizes` over 1.1x.
- Exception: the `/about` cat card photo has two drawn widths, so
  `about.astro` gives it its own widths and `sizes` (`CAT_PHOTO_WIDTHS`).
- `/about` photo boxes match their file's ratio. No
  text over photos.
- Markdown images: `post-figure.mjs` sets `layout: 'full-width'` so
  `image.breakpoints` (`MARKDOWN_WIDTHS`) applies. An image alone in a post
  paragraph becomes a `figure`, its title the `figcaption`; a portrait gets
  `.figure-portrait`. `.post-layout` is the container a figure breaks out to.
- From `xl` a landscape figure breaks out right, under the contents rail's
  column: place it below the contents; `tests/post-page.spec.ts` fails a
  figure that overlaps the rail.
- Markdown images are WebP only, because Markdown renders `<img>`, not
  `<Picture>`, so `PHOTO_FORMATS` (AVIF first) does not reach them.
- Credits: `src/lib/credits.ts`, in order of preference (personal site,
  Drupal.org, LinkedIn). Captions and `/credits` read from it. A Markdown
  image title "Photo: name" links `PHOTOGRAPHERS`, "Screenshot: name" links
  `SCREENSHOT_SOURCES`; a `LICENSED_PHOTOS` file is credited by
  `licensedCaption`, with its short license
  ([Photo credits](docs/STYLEGUIDE.md#photo-credits)).
- A `LICENSED_PHOTOS` entry, keyed by file name without the extension:
  `photographer`, `title`, `titleInCaption`, `source`, `sourceName` (Flickr,
  Wikimedia Commons), `license` (spelled out), `licenseShort` ("CC BY 2.0"),
  `licenseHref` and `changes`. Captions show the title only with
  `titleInCaption`; only `/credits` shows `sourceName` and `changes`.
- **Video** goes in `public/videos/` (none published). Encode AV1 WebM, H.264
  MP4 fallback, WebP poster, WebVTT captions; max 25 MiB a file.
  - Workers static assets answer `Range` with a full `200`; Safari and iOS need
    `206`. So `/videos/*` is in `run_worker_first` and
    `src/lib/video-range.ts` serves one `bytes` range, `416` past the end,
    honors `If-Range`, else the whole file.
  - Sizes come from `__VIDEO_SIZES__` at build (the ASSETS binding streams
    without `Content-Length`). A re-encoded video needs a rebuild.
  - Slices go through `FixedLengthStream` so the `206` has a length.
  - Ranged responses keep the `_headers` rules.
  - `tests/video-range.spec.ts` runs under the Worker config, against a
    fixture the config copies into `public/videos/` for that build.
  - Not dead code ([rejected](#rejected-findings)).

### The favicon set

- `scripts/make-mark.mjs` (`npm run mark`) draws every icon, the logo, the
  roundel and footer rabbits and the share cards' logo from
  `artwork/rabbit-open.json` (laughing), `artwork/rabbit-leap.json` (leaping)
  and `artwork/rabbit-run.json` (running).
- `scripts/make-logo.mjs` draws the `/about` tile rabbit from
  `artwork/rabbit-laugh.json`.
- Its trace holds two outlines, both the smoothed silhouette.
  `cut` places the rabbit and draws the rim, block and throw; `sil` takes the
  white fill and the thin ink edge.
- The Lepus Ridet rabbit ships as SVG, with the rim and
  block as strokes of one shared outline (`<use>`), so their lines stay sharp
  at every size and zoom. The hero canvas draws the rabbit from the outlines in
  `hero-rabbit-poses.json`, never from a bitmap. The Let
  It Fall climb draws poses from a lossless raster of the atlas
  (`hero-rabbit-climb.webp`).
- Logo (`src/assets/logo-rabbit-open.svg`): the laughing rabbit, looking out of
  the tile. `--logo-inset` in `global.css` must match `LOGO_BOX` in
  `make-mark.mjs`.
- Tab icons (`favicon.*`, `artwork/favicon-*`): a running rabbit in flat gold
  with a `red` inner ear, a white tail and an eye, on a transparent ground.
  Its ears stay apart and its front leg clear of the chin, so it reads as a
  rabbit at 16px. Its wide ink edge holds the shape on light tabs.
- App icons (`apple-touch-icon`, `android-chrome-*`, `maskable-icon`): the
  rabbit on a full-bleed `--color-block-gold` square, standing on its foot.

| Path                                | Size         | Notes                                              |
| ----------------------------------- | ------------ | -------------------------------------------------- |
| `public/favicon.svg`                | vector       | Primary icon for modern browsers                   |
| `public/favicon.ico`                | 16 / 32 / 48 | Legacy fallback, three frames                      |
| `artwork/favicon-16x16.png`         | 16           | `favicon.ico` frame                                |
| `artwork/favicon-32x32.png`         | 32           | `favicon.ico` frame                                |
| `artwork/favicon-48x48.png`         | 48           | `favicon.ico` frame                                |
| `public/favicon-96x96.png`          | 96           | Linked from the head                               |
| `public/apple-touch-icon.png`       | 180          | Full-bleed; iOS rounds it, do not pre-round        |
| `public/android-chrome-192x192.png` | 192          | PWA icon, from the manifest                        |
| `public/android-chrome-512x512.png` | 512          | PWA icon, from the manifest                        |
| `public/maskable-icon-512x512.png`  | 512          | `purpose: maskable`, mark inside the 80% safe zone |

- `favicon.svg` stays under 4 KB (`tests/icons.spec.ts`); the
  `favicon.ico` frames and the 96 are drawn from it.
- `favicon.ico` holds the 16, 32 and 48 frames as PNGs.

```sh
npm run mark                 # rewrites the logo, leaping stickers and every icon
node scripts/make-logo.mjs   # rewrites the Lepus Ridet rabbit
npm run rabbit-light         # rewrites their light mode twins
```

- `tests/icons.spec.ts` checks every `sizes` attribute against the bytes, and
  that each `favicon.ico` frame, the 96 and `favicon.svg` at 16px draw the mark.
- Do not use the RealFaviconGenerator pack: its `.ico` is a light mark on
  `#131313`, mismatching the gold PNGs.
- No light-scheme variants.

### The web app manifest

`/site.webmanifest` is generated by `src/pages/site.webmanifest.ts` so
`theme_color` reads `--color-background` via `src/lib/theme-color.ts`, matching
`<meta name="theme-color">`. `check-tokens` only scans `src/`, so no hex goes
in `public/`.

## Security headers

- `public/_headers` sets headers for static assets only; the build copies it to
  `dist/client/`. This section explains each header. Dashboard overrides:
  [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#cloudflare-settings).
- Worker responses do not get `_headers`; `src/worker.ts` adds its `/*` rule to
  each one, redirects and 403s included. Routes set only their Cache-Control.
- An on-demand route must be in `assets.run_worker_first`. Otherwise a
  navigation request (`Sec-Fetch-Mode: navigate`) to it is answered by the
  asset layer, and a POST gets 405. `tests/contact.spec.ts` sends that header.
- `/videos/*` is in `run_worker_first` for byte ranges
  ([Photos and video](#photos-and-video)); `COMPRESSED_PAGE_PATHS` for gzip
  ([Rules and caching](#rules-and-caching)).

### Rules and caching

- One rule per header name. Cloudflare applies every matching rule and
  comma-joins a repeated header: `same-origin, cross-origin` does not parse,
  and two CSPs are both enforced. `tests/headers-rules.spec.ts`.
- The exception is `Cache-Control`, which later rules detach with
  `! Cache-Control`. The asset worker applies rules in file order
  (`attachCustomHeaders` in `node_modules/miniflare/dist/src/workers/assets/`).
- `immutable` for a year on `/_astro/*` only: Vite content-hashes those names.
  An unhashed file there stays stale for a year in every browser that has it.
  A missing one is `no-store`, by a dashboard rule
  ([DEPLOYMENT](docs/DEPLOYMENT.md#missing-hashed-files)).
- Everything else gets `Cache-Control: no-transform` alone, so browsers
  revalidate against the ETag. `/favicon.*` and the feeds detach it so
  Cloudflare compresses them; sitemaps and `llms.txt` are too small to gain.
- `no-transform` keeps JavaScript Detections (forced on the Free plan) off
  pages: its inline script carries a per-request token no CSP hash allows, and
  it strips the ETag. The cost is uncompressed HTML, bar the pages below,
  since no pattern separates page paths from assets. `npm run check:live`
  fails if the script returns or an asset or those pages arrive unencoded.
- The Worker gzips the homepage and the largest pages (`COMPRESSED_PAGE_PATHS` in
  `src/lib/html-compression.ts`, each also in `run_worker_first`), with
  `encodeBody: "manual"` and a weak ETag (RFC 9110 8.8.3). Each view of them
  is a billed Worker request: on the Free plan 10 ms CPU and 100,000 requests
  a day, past which those paths answer 429 instead of falling back to assets.

### Other headers

- HSTS: 180 days, `includeSubDomains`, no `preload`. Every subdomain needs TLS
  before it serves anything. Preload ships the host in browser releases and
  takes months to undo. The zone HSTS setting stays off
  ([DEPLOYMENT](docs/DEPLOYMENT.md#cloudflare-settings)).
  `tests/headers-rules.spec.ts` pins the max-age and asserts no preload.
- `Link`: `llms.txt` as `describedby`, the sitemap, and the feed as
  `alternate` (RFC 8288). `sitemap` is not a registered relation;
  specification.website's discovery checklist names it.
- `X-Robots-Tag: noindex` on `/blog/*.md`, a copy of each page, and on
  `/*.pdf` (the CV and the talk slides), whose pages are the search results. To close the
  whole site, use this header rather than `Disallow`: a crawler barred from a
  page never sees its noindex and can still list the URL.
- No `Cross-Origin-Embedder-Policy`: nothing uses `SharedArrayBuffer`, and it
  would break any future cross-origin subresource.
- No `Reporting-Endpoints`: there is no collector.

### Speculation rules

- `Speculation-Rules: "/speculationrules.json"`: a header-named file, so no
  inline hash. Prefetch on hover only, never prerender (would fetch and run
  pages never opened).
- Excludes `/contact/send/`, `/videos/`, PDFs, downloads.
- Served as `application/speculationrules+json` or Chromium ignores it.
  `tests/served-types.spec.ts`, `tests/headers.spec.ts`.

### The CSP

The policy is the `Content-Security-Policy` line in `public/_headers`.

- No `'unsafe-inline'`, no `'unsafe-eval'`. Every resource loads from the
  site: fonts in `/_astro/`, the Plausible tracker bundled from npm, no embeds,
  no `data:` URIs. The one other origin is Plausible's collector in
  `connect-src`.
- `connect-src` names Plausible's collector URL; `tests/headers-rules.spec.ts`
  asserts it equals `PLAUSIBLE_ENDPOINT` in `src/lib/analytics.ts`, so a
  collector change updates both in `public/_headers` and `analytics.ts`
  together. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#plausible).
- `vite.build.assetsInlineLimit: 0` so no script is inlined.
- `form-action 'self'`, never `'none'`: `'none'` silently blocks the contact
  form. Never `*`. A form posting to a new origin widens it to that exact
  origin and updates `tests/headers-rules.spec.ts` and this section in the same
  commit; so does loosening any directive now `'none'`.
- Trusted Types: no script writes HTML, so `trusted-types 'none'` allows no
  policy. `tests/headers.spec.ts` opens the `POLICY_ROUTES` pages and their
  dialogs under the policy.
- `tests/headers-rules.spec.ts` asserts each directive.

### The hashes go stale

Hashed inline blocks:

- On every page: the theme script in `BaseLayout.astro`'s `<head>`.
- JSON-LD and the `/404` page list (`application/json`) need no hash (not
  executed).

An Astro upgrade can change a hash; the script then silently fails to run
(console only). `npm run check:csp` fails on a stale hash; regenerate with
`npm run build && npm run check:csp -- --write`. Never hand-edit a hash.

`npm run check:live` checks what Cloudflare actually sends.

## The contact endpoint

- `/contact/send/` is the one on-demand page (`src/pages/contact/send.astro`);
  bindings: [DEPLOYMENT.md](docs/DEPLOYMENT.md#bindings).
- Order: honeypot, rate limit, validation, D1 insert, notification email, then
  a 303 to `/contact/sent/`. Errors answer 429, 422 or 503 with the form
  refilled, and 413 without it.
- The email goes only while the last hour holds at most `HOURLY_NOTIFY_LIMIT`
  messages (`src/lib/contact-submission.ts`); an unsent one stays unmarked.
- The cron in `wrangler.jsonc` runs `scheduled` in `src/worker.ts`: the
  retention sweep (`RETENTION_DAYS`), then the resend of unmarked messages. A
  failed sweep does not stop the resend.

## The contact form's honeypot

- A filled honeypot gets an identical success response and is discarded;
  `handleSubmission` logs it.
- Hidden with the `hidden` attribute ([rejected](#rejected-findings)). It
  catches naive fillers only; the no-JS form and static `/contact/` rule out
  timing checks and tokens.
- Volume is bounded by the `CONTACT_RATE_LIMIT` binding (`wrangler.jsonc`) per
  IPv4 address or IPv6 /64, keyed on a SHA-256 that rotates daily
  (`src/lib/rate-limit-key.ts`); fail-open paths are logged.

## Rejected findings

Review findings investigated and rejected. Do not re-raise without new
evidence.

- **Add site headers to video responses:** they carry them;
  `tests/video-range.spec.ts` asserts them through the Worker.
- **Remove exports only tests import:** `PLATFORM_FACTS` drives the /privacy
  staleness test; `highestPoint` and `tricksOf` are exported on purpose.
- **Shrink the 772 KB WebP photo:** it is the `src` fallback of a 2186px
  master; browsers pick a smaller file from `srcset` and `sizes`.
- **Add AVIF:** `PHOTO_FORMATS` has it; markdown images stay WebP by design.
- **Load the home portrait eagerly for LCP:** the LCP element is text at
  360px and 1280px, so the lazy portrait does not delay it.
- **Make the two "Primary" navs unique (`landmark-unique`):** `.noscript-nav`
  is `display: none` with scripting on, so only one is exposed.
- **Keep the copy button's name fixed when it says Copied:** the name still
  contains "Copy" (SC 2.5.3), and a status region announces the change.
- **Give `Person.image` an unhashed URL:** the hash changes only when the
  portrait does, and every build writes the current URL.
- **Allow AI search bots by name in robots.txt:** an agent with no group of its
  own follows `User-agent: *`, which allows everything.
- **Add a PresentationDigitalDocument node to talk decks:** Google shows no
  rich result for it; the breadcrumb trail is the structured data that does.
- **Write /contact/sent's description in the first person:** the page's
  own copy is impersonal ("A reply will come"); the description matches it.

- **Fix axe's forced-colors `color-contrast` on `.sticker` in a `.card`:** axe
  reads the authored gold; the computed color there is CanvasText on Canvas,
  and `tests/forced-colors.spec.ts` passes.
- **Delete the video byte-range pipeline as dead code:** the next
  published video would not play in Safari and iOS, which need `206`.
- **Keep an About cat's `cut` set until its frame changes:** `stepFrame` clears
  it once the frame holds, so only the settle draw counts as a step already
  shown; a later frame waits its full step.
- **Test the About cat loop's wake after a draw:** it guards a rare blip, a
  look drawing wanted on a glance's last draw, which no test reaches without
  crafting the random order.
- **Route `/llms.txt` through `getSortedPosts`:** it drops placeholder
  posts, and `/llms.txt` is the one surface meant to list them.
- **Use Astro's `security.csp`:** `@astrojs/cloudflare` lacks
  `adapterFeatures.staticHeaders`, so it adds a `<meta>` policy beside the
  header instead of replacing it. `frame-ancestors` is ignored in `<meta>`, and
  the header also covers PDFs, `llms.txt`, the sitemap and videos.
- **Set `package.json` `"license"` to `"MIT"`:** the code is MIT and the
  content is all rights reserved, so one SPDX identifier would mislabel the
  content. `SEE LICENSE IN README.md` is npm's form for that case.
- **Hide the honeypot with CSS instead of `hidden`:** if the
  stylesheet fails, a person sees the field and loses their message.
- **Make `/contact`'s "Or Find Me Here" and "Write to Me About" `h2`:** they
  are parts of the "Write to Me" section, other ways to write and what to
  write about, so `h3` is the true outline.
- **Replace `contact-env.ts`'s binding types with `wrangler types`:** its
  runtime types redeclare DOM globals (`Element`, `append`), breaking the
  client scripts sharing this program. Env-only output needs
  `@cloudflare/workers-types`. The hand-written types stay narrow, so tests
  fake bindings without casts.
- **Place the cat card with CSS anchor positioning, not JS:** the anchor is an
  SVG `<rect>` in a transformed group, and `anchor-name` needs an element with
  a CSS box.
- **Swap the cover's `<p>` for `<div>` in a rehype plugin, not a regex in
  `TalkSlide.astro`:** the input is the site's own cover, which the loader
  holds to text only; a plugin for one tag swap costs more than it saves.
- **Store a message and count the last hour in one D1 `batch()`:** a batch
  is one transaction, so a failed count would roll back the stored message;
  apart, a failed count only skips the hourly cap.
- **Give the talk page one `h1` above the slides:** the cover slide's heading
  is the `h1` and every other slide carries its own `h2`; another would repeat
  the title.
- **Move every `href` in page markup into `paths.ts`:** a route used by code
  (redirects, nav, sitemap, `llms.txt`) is a constant there; a link in prose
  stays markup, and `tests/internal-links.spec.ts` fails on a broken one.
- **Cap stored contact messages across all senders:** the per-address limit
  cannot stop a flood spread over many addresses, but the worst case is a
  temporary 503 when D1's writes run out; nothing stored is lost or exposed.
- **Run Lighthouse on pull requests:** timing scores vary on shared runners;
  what CI gates instead, and the weekly Lighthouse run, are in
  [DEPLOYMENT.md](docs/DEPLOYMENT.md).
- **Add ESLint, or `checkJs` for the `.mjs` scripts:** the strictest tsconfig,
  `astro check` at hint level, Prettier and the `check:*` scripts
  cover what a linter would. `checkJs` reports untyped code (implicit `any`,
  untyped `catch`, loose DOM and Node types), not bugs.
- **Fetch external links in CI:** the result depends on other sites' uptime,
  so the gate would fail for reasons outside the repository.
  `tests/internal-links.spec.ts` covers every same-origin link.
- **Emulate touch in the browser projects:** the menu, photo strip and
  slideshow use native buttons and links, which fire the same events for
  touch; pointer and keyboard runs already cover them.
- **Derive the post `scripts/check-live.sh` probes from `src/content/blog`:**
  a rename should fail rule 6, and the slug is also fixed in specs, the talk
  folder and the PDF path, so a rename breaks those first.
- **Guard `readPosts` in `astro.config.mjs` against a missing
  `src/content/blog`:** two posts are tracked there, so the folder cannot be
  missing in this repository.
- **Drop the About cat card's "beside its cat, not over it" checks as
  decoration:** the maintainer requires the card to open beside its cat, so
  where it opens is function; the test name in `tests/about-cats.spec.ts` says
  so.
- **Let an About cat keep playing while it has keyboard focus:** the hold is a
  rule, with its reason, in [STYLEGUIDE.md](docs/STYLEGUIDE.md#motion).
- **Size the hero roundel with a fixed 96px disc, a jump to 128px at `lg`, or
  a 64 to 96px clamp:** 96px leaves 8px to the title on a phone, the jump
  leaves 18px each side at 1024px, and the clamp leaves 24px below on a phone.
  [The roundel's size](docs/STYLEGUIDE.md#the-roundels-size) derives it
  instead.
- **Raise the post `h3` floor to 24px, or exempt level 4 from `STEP`, to allow
  an `h4`:** the first is a reflow change (SC 1.4.10); the second drops the
  step check. A post stops at `h3`
  ([STYLEGUIDE.md](docs/STYLEGUIDE.md#a-post-stops-at-h3-there-is-no-h4)).
- **Disable the contact submit button until the form is valid:** the button
  is always operable. `aria-disabled` is set only while a send is in flight
  (`src/scripts/contact-sending.ts`), to stop a double send. Every other press
  submits, and the server validates (`novalidate` in `ContactForm.astro`), so
  the error summary says what is missing instead of a silent button.
- **Reset the contact form on a timer after Stop:** invites a double send; Esc
  and `navigateerror` cover it, Firefox's Stop button does not.
- **Drop uppercase from headings, labels, nav and buttons:** meta lines,
  breadcrumbs, footer links and the contents summary use `.meta`, in written
  case; the rest keep capitals. The advice
  against capitals is about "large amounts of text"
  ([GOV.UK](https://guidance.publishing.service.gov.uk/writing-to-gov-uk-standards/style-guides/a-to-z-style-guide/)),
  "continuous text"
  ([BDA Dyslexia Style Guide 2023](https://cdn.bdadyslexia.org.uk/uploads/documents/Advice/style-guide/BDA-Style-Guide-2023.pdf))
  and "longer passages or reading full sentences", while single words
  glanced at read as fast or faster in capitals
  ([NN/g, Laubheimer 2017](https://www.nngroup.com/articles/glanceable-fonts/));
  these are a few words each, cased by the
  [case rule](docs/STYLEGUIDE.md#uppercase). How screen readers
  speak them is checked in the screen-reader pass.
- **Remove `tests/cursor.spec.ts` as decoration:** it guards `base.css`'s
  override of Tailwind preflight's `cursor: default` on buttons, and the
  `not-allowed` cursor the button styles give `aria-disabled` buttons, an
  interaction state.
- **Copy the restored apt packages into apt's archive directory when the dpkg
  path falls back:** apt reuses a cached file of the right size, so a corrupt
  `.deb` would fail in dpkg again. After a failed `dpkg -i` the fallback only
  fetches what failed.
- **Open fewer photos in `tests/photo-viewer.spec.ts`'s short-viewer test:**
  at full clock it uses a fraction of its timeout. One photo per size,
  thumbnail and group saves seconds and drops coverage; its near-timeouts came
  from a throttled CPU.
- **Drop `tests/header-fit.spec.ts`'s sideways-scroll check as a reflow
  duplicate:** it is the only sideways check at 336px (`--breakpoint-xs`), and
  it reads one number from the page state the test already measures.
- **Change the contact endpoint for an over-cap chunked 500
  (template run 37695518322):** the dev proxy (`@cloudflare/vite-plugin`, seen on
  1.62.5) answers 500 after the endpoint's 413. It can recur in CI under
  `--fail-on-flaky-tests`: the log shows `POST /contact/send/ 413`, then
  undici "fetch failed". Keep the test strict.
- **Give the bunny mark alt text (Bing Webmaster Tools "Alt attribute for
  images is missing"):** every `<img>` has an `alt`; the scanner counts an
  empty one as missing. The header mark sits in the home link beside the site
  name, and the hero roundel is decoration, so `alt=""` is right
  ([H67](https://www.w3.org/WAI/WCAG22/Techniques/html/H67)). Text there would
  be announced twice.
- **AccessLint engine hits, each checked against the live DOM:**
  `landmark-unique` counts the no-JavaScript nav, which is `display: none`
  with scripts on; `aria-hidden-focus` flags the controls in `/brand`'s light
  halves, which are `inert` and so never take focus.
  `ACCESSLINT_FALSE_POSITIVES` in `tests/accesslint.ts` drops each only on
  those elements and while its reason holds. `tests/hero-clear.spec.ts` measures
  the homepage name from pixels, over the page and the sun.
- **Drop `#hash` from click-tracking targets:** the privacy page promises only
  that page and referrer addresses lose `?` and `#`.
- **Dedupe the two miniflare and workerd copies in `package-lock.json`:** npm
  resolution, harmless; both run only locally.
- **Remove the canonical from `noindex, follow` tag pages:** it names the
  page's own address, so it does not conflict; `BaseLayout.astro` sets the
  two independently.
- **Fix Lighthouse `is-crawlable` on tag listings and `/contact/sent/`:** both
  are `noindex` on purpose, above.

## Content notes

- Homepage section headings, category descriptions and the `/blog` heading
  and standfirst are drawn from `/about` copy and may be rewritten.
- `/career` draws on the CV and `five-years-in-drupal.md` (`career.astro` marks
  which lines). /career is the full version and the CV PDF the shorter one, so
  wording may differ; dates, roles and employers must agree.
- **CV PDF** (`public/sinduri-guntupalli-cv.pdf`): printed from `cv/cv.html`
  by `npm run publish:cv`
  ([docs/DEVELOPMENT.md](docs/DEVELOPMENT.md#publishing-the-cv)), the same
  Chromium and pikepdf path as the talk PDF. `cv/` is outside `src/`, so the
  site never serves the HTML. `tests/cv.spec.ts` asserts the published file.
- The CV portrait is decorative, with no alt text: the name H1 beside it
  carries the same information.
- The published CV shows the contact email, "Vienna, Austria" and the GitHub
  profiles on purpose. It has no phone number, street address or date of
  birth, and its metadata only a title, dates and the `cv/` digest.
- **Post card covers** are decorative (`alt=""`,
  [H67](https://www.w3.org/WAI/WCAG22/Techniques/html/H67)): the card's
  heading link names the post, and the post page carries `coverAlt`. The
  newest post's card on `/` and `/blog` keeps `coverAlt`.
  `data-card-cover` marks a decorative one for `tests/alt-text.spec.ts`.
- The cover comes before the text in a card's markup, so a stacked card draws
  it above the text and the reading order matches (SC 1.3.2). The `/blog`
  feature moves it right from `md` and a card filling its row from `lg`, a
  visual change only.
- `/career` has no photo placement.
