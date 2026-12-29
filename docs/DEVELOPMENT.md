# Development

## Requirements

- Node.js from [`.nvmrc`](../.nvmrc) (`nvm use`) and its bundled npm. CI and
  Workers Builds read the same file, and `engines.node` matches it: CI tests
  no older Node. Local `test:webkit` can run an older minor ([WebKit](#webkit)).
- Docker for `test:webkit` and `check:pdf`.
- No Cloudflare account or secrets for `dev`, `build`, `check` or any test
  suite. Only `check:live`'s D1 count needs them ([variables](#other-notes)).
- Python 3 with pikepdf for `publish:cv` and `publish:talk`:
  `apt install python3-pikepdf`.

## Setup

```sh
nvm use
npm ci
npx playwright install --with-deps chromium firefox
git config core.hooksPath .githooks
npm run dev
```

The pre-push hook refuses a push that does not contain the last-fetched `main`
and does not fetch: run `git fetch` first. The commit-msg hook: [AGENTS.md](../AGENTS.md#commits).

The contact form needs a local D1 with the schema applied. To try it by hand:

```sh
npm run build -- --mode test
npm run migrate:local
npm run preview
```

Any mode but `production` builds with the local database ID that
`migrate:local` fills.

A schema change is a new, numbered file in `migrations/`:

```sh
npx cf d1 migrations create <name>
```

Apply it locally with `npm run migrate:local`; `test:worker` applies every
migration before it runs. Production: [DEPLOYMENT.md](DEPLOYMENT.md#d1).

What happens without the `CONTACT_NOTIFY_TO` secret:
[DEPLOYMENT.md](DEPLOYMENT.md#contact-form-email).

## Commands

| Command                        | Does                                                                                                                                                                                                            |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                  | Dev server at `http://localhost:4340`                                                                                                                                                                           |
| `npm test`                     | `test:a11y`, then `test:worker`; each builds first                                                                                                                                                              |
| `npm run build`                | Build to `.cloudflare/output/v1/workers/default/`: `assets/` (served files) and `bundle/` (Worker)                                                                                                              |
| `npm run preview`              | Serve the build through the Worker runtime                                                                                                                                                                      |
| `npm run deploy`               | Deploy the last build; `deploy:preview` builds and uploads a [preview](DEPLOYMENT.md#previews)                                                                                                                  |
| `npm run migrate:local`        | Apply `migrations/` to the local D1                                                                                                                                                                             |
| `npm run typecheck`            | `astro check` (fails on hints)                                                                                                                                                                                  |
| `npm run format`               | Prettier, write                                                                                                                                                                                                 |
| `npm run check`                | `check:tokens`, `css`, `wording`, `links`, `pins`, `classes`, `csp`, `untransformed`, `title-case`, `exif`, `images-of-text`, `format:check`, `commits`; needs `npm run build` first                            |
| `npm run format:check`         | Prettier, check only                                                                                                                                                                                            |
| `npm run check:tokens`         | No raw color, length or off-scale utility in `src/` bypasses the tokens in `src/styles/global.css`                                                                                                              |
| `npm run check:css`            | Every CSS property in `src/**/*.css` and `.astro` `<style>` blocks is one css-tree knows; custom and vendor-prefixed properties are skipped, `CSS_PROPERTY_EXCEPTIONS` lists the rest                           |
| `npm run check:wording`        | No third-person name, pronoun or role word for the maintainer, and no em dash, in tracked text outside `WORDING_EXCEPTIONS`; `-- --text <file>` checks one file, as CI does for the pull request title and body |
| `npm run check:links`          | Relative Markdown links and `#heading` anchors resolve; no link names a gitignored path; no network                                                                                                             |
| `npm run check:pins`           | Actions pinned by SHA, Docker images by digest, MCP servers to an exact version                                                                                                                                 |
| `npm run check:audit`          | No npm advisory of any severity, dev packages included, outside `AUDIT_EXCEPTIONS`; needs the network, so `npm run check` leaves it out                                                                         |
| `npm run check:classes`        | Every class in the built HTML has a CSS rule                                                                                                                                                                    |
| `npm run check:csp`            | `script-src` and `style-src` in `public/_headers` hash exactly the build's inline blocks; `-- --write` fixes them; needs `npm run build`                                                                        |
| `npm run check:untransformed`  | No built file is byte-identical to a source image outside `SERVED_AS_IS` in `scripts/check-allow-lists.mjs`                                                                                                     |
| `npm run check:title-case`     | Built headings, titles, summaries, `og:title` and button labels are in Chicago title case; needs `npm run build`                                                                                                |
| `npm run check:exif`           | No EXIF, XMP or IPTC in JPEG, PNG or WebP, and no EXIF or XMP in AVIF, under the `ROOTS` in `scripts/check-exif.mjs`; image types it cannot read, such as GIF and HEIC, fail                                    |
| `npm run check:images-of-text` | No `<text>` or `<tspan>` in an SVG file or inline SVG, no canvas `fillText` or `strokeText` in `src/`; needs `npm run build`                                                                                    |
| `npm run check:pdf`            | Every PDF in `public/` against PDF/UA-1, veraPDF in Docker                                                                                                                                                      |
| `npm run check:commits`        | Commit subjects match `type: Sentence.` and carry no AI attribution, against `origin/main`                                                                                                                      |
| `npm run check:test-weakening` | Test weakening against `origin/main`, working tree included; CI runs it as the `Test weakening` check                                                                                                           |
| `npm run test:a11y`            | Playwright suite in Chromium and Firefox; CI adds WebKit                                                                                                                                                        |
| `npm run test:webkit`          | The same suite in WebKit, in Playwright's Docker image                                                                                                                                                          |
| `npm run test:a11y:ui`         | The same suite in Playwright's UI mode                                                                                                                                                                          |
| `npm run test:worker`          | Worker specs, local D1: contact, byte ranges, types, /blog pager, page compression, failed sweeps and missing bindings                                                                                          |
| `npm run test:coverage`        | `test:a11y` in Chromium, with line and branch coverage of `src/`                                                                                                                                                |
| `npm run check:live`           | Production headers and markup against this repository                                                                                                                                                           |
| `npm run check:live:console`   | Every production route in a browser, failing on console errors                                                                                                                                                  |
| `npm run check:live:speed`     | Median LCP of five Lighthouse mobile loads of the live home page, failing over 2500 ms                                                                                                                          |
| `npm run og`                   | After a build, redraws `public/images/og-default.png` and every page's card in `public/images/og/`                                                                                                              |
| `npm run hero-still`           | After a build, redraws the hero stills in `src/assets/hero-still-*.webp` shown without JavaScript                                                                                                               |
| `npm run mark`                 | Redraws the logo, the footer and roundel rabbits, the share cards' logo and every favicon and app icon from `artwork/rabbit-{open,leap,run}.json`; run `rabbit-light` after it                                  |
| `npm run climb-atlas`          | Redraws `src/assets/hero-rabbit-climb*.webp`, the lossless rasters of the rabbit atlas the Let It Fall climb uses                                                                                               |
| `npm run rabbit-light`         | Writes each rabbit's `-light.svg` twin in the light-mode red and ink, and the 404 sticker's two card copies (`src/lib/rabbit-modes.ts`); run `climb-atlas` after it                                             |
| `npm run about-cats`           | Packs the About cats' drawings in `artwork/about-cats/` into `src/assets/about-cats-*.avif` and `src/lib/about-cats-sheet.ts`                                                                                   |
| `npm run publish:cv`           | Print `cv/cv.html` to the tagged CV PDF in `public/`                                                                                                                                                            |
| `npm run publish:talk`         | Print a talk's slideshow to its tagged PDF in `public/talks/`                                                                                                                                                   |

`CHECK_ROOT=<dir>` points `check:tokens`, `css`, `wording`, `pins`, `classes`, `csp`,
`untransformed`, `title-case`, `images-of-text`, `links` and `audit` at another tree. Their self-tests in `tests/`
use it to run each check on a passing and a failing fixture, except
`check-audit.spec.ts`, which tests its parser directly.

### WebKit

CI runs WebKit on every pull request. Run it locally only to debug a failure CI
reported ([which suites](../AGENTS.md#which-suites-to-run)): WebKit fails where
Chromium and Firefox pass (e.g. it drops `aspect-ratio` from a failed image).

WebKit cannot run on Ubuntu newer than 24.04 (see `projects` in
`playwright.config.ts`), so the script runs the suite in
`mcr.microsoft.com/playwright`, pinned by digest in `scripts/test-webkit.sh`
(`check:pins` enforces it). The script refuses to run when the image's tag is
not the installed `@playwright/test` version; bump both together. It also
refuses an image whose Node major differs from `.nvmrc`. An older minor is
allowed, because Playwright's image ships the Node current at its release.
That Node also stamps the build, so run `npm run build` on the host before
`npm run check` or `publish:talk`. The container gets 4 CPUs; set
`WEBKIT_CPUS` for another cap. Arguments pass through to `playwright test`:

```sh
npm run test:webkit
npm run test:webkit -- tests/reflow.spec.ts
WEBKIT_CPUS=8 npm run test:webkit
```

### Published PDFs

- `npm run check:pdf` validates every PDF in `public/` against PDF/UA-1;
  `npm run check:pdf -- <path>` validates one.
- veraPDF runs in Docker, pinned by digest in `scripts/check-pdf.mjs`
  (`check:pins` enforces it), with no network and a read-only mount.
- Exit codes: 0 all pass, 1 a failure, 2 could not run (e.g. no Docker).
- `EXPECTED_FAILURES` in `scripts/check-pdf.mjs` lists known non-conforming
  files (empty), pinned to a SHA-256 and to an [ACCESSIBILITY.md](../ACCESSIBILITY.md)
  section 7 gap. It fails when the bytes change, the file starts passing, or
  the gap no longer names it.
- CI runs it; it stays out of `npm run check`, which needs no Docker.
- A pass is the machine half; [MANUAL_TESTING.md](MANUAL_TESTING.md) §13 is
  the rest.

### Approving a test change

The `Test weakening` check ([rules](../ARCHITECTURE.md#tests)) fails until the
maintainer approves it from the account named in `GITHUB_REPOSITORY_OWNER`:

1. Review the pull request's changes, choose Approve or, on your own pull
   request, Comment (GitHub blocks approving your own), and write the line
   `Approved test change: <reason>`.
2. `.github/workflows/rerun-test-weakening.yml` re-runs `Test weakening` on that
   review, and when the maintainer requests changes or the maintainer's review
   is dismissed, so a revoked approval fails it again. A new push needs a new
   review.
3. On a pull request from a fork, the review's token is read-only and cannot
   re-run it: re-run the `Test weakening` run by hand.

Agents never post that review
([AGENTS.md](../AGENTS.md#what-a-test-is-for),
[why they could](DEPLOYMENT.md#repository-settings)).

### Other notes

- No test skips. `tests/reporters/no-skips.ts` fails any run whose summary
  reports a skipped test; a test that cannot run in an engine takes a tag from
  `tests/tags.ts`, and `playwright.config.ts` leaves it out of that project.
- A test that never opens a page takes `NODE`: it runs once, in the `node`
  project.
- A browser test that reads only markup and attributes takes `ENGINE_INVARIANT`:
  only Chromium runs it. Anything reading computed styles, layout, focus,
  scrolling or role and name stays in every engine.
- `CHROMIUM_ONLY`, `WEBKIT_ONLY`, `NO_WEBKIT` and `NO_FIREFOX` scope a test
  that needs an engine's API or meets an engine bug; each says why in
  `tests/tags.ts`.
- Content that may be absent is asserted absent, never skipped: a talk with no
  PDF offers no PDF link.
- `.github/workflows/scheduled.yml` runs weekly, never on pull requests:
  `check:live`, `check:live:speed` and `tests/security-txt.spec.ts`. After a
  deploy:
  [DEPLOYMENT.md](DEPLOYMENT.md).
- `.github/workflows/audit.yml` runs `check:audit` daily, never on pull
  requests. Fix an advisory with an upgrade or an `overrides` entry. One with no
  fix goes in `AUDIT_EXCEPTIONS` (`scripts/check-allow-lists.mjs`) with the
  reason it is not reachable.
- Three accessibility engines run: axe (`tests/a11y.spec.ts`), AccessLint
  (`tests/accesslint.spec.ts`) and HTML_CodeSniffer (`tests/htmlcs.spec.ts`);
  their coverage is in
  [ACCESSIBILITY.md](../ACCESSIBILITY.md#4-what-the-site-supports). A false
  positive goes in `ACCESSLINT_FALSE_POSITIVES` (`tests/accesslint.ts`) or
  `HTMLCS_FALSE_POSITIVES` (`tests/htmlcs.ts`) with its selector and a route
  where it occurs, and in ARCHITECTURE.md "Rejected findings". An AccessLint
  entry also names a reason the page checks.
- `test:coverage` writes `coverage/` (`index.html`, `lcov.info`). It covers
  browser JavaScript only (the page scripts). It builds with source
  maps: run a plain `npm run build` before anything else reads the build.
- `dev` and `build` pass `--force` to clear Astro's content cache, which does
  not invalidate when a plugin in `src/plugins/` changes. The resulting
  `[WARN] [content] data store cleared (force)` is expected.
- `prebuild` (`scripts/seed-image-cache.mjs`) copies images from other
  worktrees with the same `package-lock.json`, sharp and libvips into an empty
  `node_modules/.astro/assets` before `build`, so a new worktree does not
  regenerate them all. It skips an entry whose bytes are not its extension's
  format.
- Helpers, not run directly: `scripts/build-fingerprint.mjs` stamps the
  build, and checks that read it refuse a stale one; `scripts/build-output.mjs`
  holds the build's paths; `scripts/files-under.mjs`
  lists the files a check script reads; `scripts/mime-types.mjs` holds content
  types for the test servers; `scripts/pdf-pages.mjs` counts PDF pages for
  `publish:talk` and `tests/talk-pdf.spec.ts`; `scripts/warm-browsers.mjs`
  opens one page per browser in CI before the tests, so no worker's first page
  builds the browser caches inside a test; `scripts/shard-tests.mjs` deals
  CI's tests to the shards in turn and checks each shard's `--test-list`
  selects exactly its share; `scripts/csp-hashes.mjs` hashes the build's
  inline blocks for `check:csp` and `tests/headers-rules.spec.ts`;
  `scripts/cv-source.mjs` names the CV source files `publish:cv` hashes;
  `scripts/svg-paths.mjs` writes the paths of traced artwork;
  `scripts/visible-markup.mjs` drops hidden elements before `check:title-case`;
  `scripts/check-allow-lists.mjs` holds the checks' allow-lists, each entry
  with its reason.
- [AGENTS.md](../AGENTS.md) lists what must pass before a change is done.

| Variable                        | Default                | Effect                                                         |
| ------------------------------- | ---------------------- | -------------------------------------------------------------- |
| `LIVE_ORIGIN`                   | `https://sinduri.lol`  | Target of `check:live:console` only, e.g. a preview URL        |
| `PORT`                          | 4321                   | Port of `node scripts/preview-static.mjs` run by hand          |
| `TEST_PORT`, `TEST_WORKER_PORT` | from the checkout path | Ports for `test:a11y`, `test:worker`; must be 1024-65535       |
| `WEBKIT`                        | unset                  | `1` adds the WebKit project outside CI                         |
| `CLOUDFLARE_API_TOKEN`          | unset                  | Lets `check:live` count unsent notifications in D1             |
| `CLOUDFLARE_ACCOUNT_ID`         | unset                  | Needed with the token: a D1-only token cannot look it up       |
| `CHECK_LIVE_SKIP_D1`            | unset                  | `1` skips that D1 count                                        |
| `CI`                            | unset                  | Adds the WebKit project and one retry; set by CI               |
| `TRUST_DEPENDABOT`              | unset                  | `1` skips `check:commits` for Dependabot's commits             |
| `APPROVED_TEST_CHANGE`          | unset                  | Any value passes `check:test-weakening` locally; CI ignores it |
| `GITHUB_BASE_REF`               | unset                  | `check:commits` checks from `origin/<it>`, else `origin/main`  |
| `COVERAGE`                      | unset                  | `1` builds source maps; set by `test:coverage`                 |
| `POSTS_PER_PAGE`                | 9                      | Posts per `/blog` page, read by the build                      |
| `WORKERS_CI`                    | unset                  | `1` skips the build fingerprint, set in Workers Builds         |

`check:live` takes an optional origin argument (`sh scripts/check-live.sh <origin>`),
default the `site` in `astro.config.mjs`; `LIVE_ORIGIN` does not affect it.

Each checkout gets its own pair. Set them when another process holds one:

```sh
TEST_PORT=4331 TEST_WORKER_PORT=4332 npm run test:a11y
```

Run one suite at a time per checkout: every suite's build rewrites `.cloudflare/output/`,
and `test:worker` adds a fixture to `public/videos/` during its build. Run
suites in parallel from separate worktrees.

## Project layout

```text
src/
  assets/           Images, processed by the build
  components/       Astro components
  content/blog/     Blog posts as Markdown
  content/talks/    One Slidev Markdown deck per talk
  content.config.ts Content collection schema
  layouts/          BaseLayout: head, header, footer
  lib/              Shared TypeScript
  pages/            File-based routes
  plugins/          Markdown plugins
  presenter/        Dev-only presenter view for talks
  scripts/          Browser modules that are not islands
  styles/           global.css (tokens, imports), base, components/, light mode
  worker.ts         Worker entry: Astro's handler, /videos/* byte ranges, page gzip, the retention sweep and resend
public/             Static files served from the site root, including _headers
artwork/            Source artwork the build never reads
cv/                 CV source, printed to the PDF in public/
migrations/         D1 schema
scripts/            Convention and live-site checks, artwork, PDF publishing, test helpers
tests/              Playwright specs; fixtures/ holds files the specs serve
.github/            CI workflows and actions, Dependabot, issue and pull request templates
.githooks/          commit-msg and pre-push hooks
docs/               Development, deployment, style guide, voice guide, manual testing
```

## Writing a post

Add a Markdown file to `src/content/blog/`; the filename is the slug. The build
validates frontmatter against `src/content.config.ts` and fails on a mismatch.
`open-source-is-not-just-code.md` is a complete example.

- Fields: [ARCHITECTURE.md](../ARCHITECTURE.md#content-collection). Post
  cards crop the cover to 4:3 ([STYLEGUIDE](STYLEGUIDE.md#posts)): set
  `coverPosition` when the subject is off center. `top` and `bottom` move the
  crop on a cover taller than 4:3, `left` and `right` on a wider one.
- Tests read the new post's routes, category and tags from its frontmatter.

## Writing a talk

One deck per talk: `src/content/talks/<deck>/slides.md`, in Slidev's Markdown
format, shown at `/talks/<deck>/`. Example:
`open-source-is-not-just-code/slides.md`. The build fails on anything the
slideshow cannot render, naming file, slide and line (`src/lib/slides.ts`).

- Opening frontmatter is slide 1: `layout: cover` and `info:` (the meta
  description).
- Later slides put settings in a `yaml` code block at the top, never between
  `---` lines (Prettier breaks those).
- The first slide after the cover sets `part:`. `layout: section` also opens a
  part, centered under its number; name it `Part N: Title`.
- One `#` heading per slide, in the case it should display.
- A group label is a `**bold**` paragraph. Two or more on a slide become cards.
  `**A good model: ...**` and `**Example: ...**` always become a card. Six or
  more non-card blocks run two columns on wide screens.
- `label:` adds a grouping (e.g. a pillar number) inside the heading. Use only
  where the heading alone loses it.
- Images go in the deck's `images/` as `./images/<file>`. Reuse a site image
  by relative symlink into `src/assets/` (needs `core.symlinks` on Windows).
- No `v-click`, Vue components, `::right::` slots or `src:` imports.
- A slide's last HTML comment is its speaker note, never published
  ([presenter view](../ARCHITECTURE.md#talks)). Any other comment fails the
  build.
- Add a new deck's route to `TALK_ROUTES` in `tests/routes.ts`.

### Publishing the PDF

```sh
npm run build
npm run publish:talk -- <deck>
npm run check:pdf -- public/talks/<deck>.pdf
```

- Prints the built slideshow to `public/talks/<deck>.pdf`, one slide a page,
  and tags it with `scripts/tag-pdf.py`. Refuses a stale build.
- `tag-pdf.py` fixes what veraPDF fails in Chromium's tagged print, for the
  talk and the CV:

  | PDF/UA-1 rule      | Fix                                                                                                         |
  | ------------------ | ----------------------------------------------------------------------------------------------------------- |
  | 7.1-3              | Untagged paths, images and text become `/Artifact`; untagged text must equal the page's `aria-hidden` count |
  | 7.1-5              | Role map `Strong` to `Span`                                                                                 |
  | 7.2-20             | `LI` content beside `Lbl` moves into an `LBody`                                                             |
  | 7.18.1-2, 7.18.5-2 | Link annotations get `/Contents` from the page's link text                                                  |
  | 7.1-8              | XMP title, language and PDF/UA identifier                                                                   |
  | Not a rule         | Bookmarks are retitled from the page: Chromium drops spaces at line breaks                                  |

- Update the size and page count wherever the PDF is linked;
  `tests/slides.spec.ts` fails until they match.
- Reprint after changing a slide; `tests/talk-pdf.spec.ts` fails when
  `slides.md` no longer matches. Speaker notes do not count.

### Presenting

```sh
npm run dev
```

- Open `/talks/<deck>/presenter/` for yourself and the slideshow from its
  "Open the Slideshow" link for the room; put that window on the projector and
  press Full Screen.
- The windows stay in sync; arrow keys and Page Up/Down (clickers) work in
  both. In full screen Space, Shift+Space and Enter also turn the slide, and
  Escape leaves.
- Shows the slide, notes, next title and a timer. Dev server only. Edited
  notes show on reload.

## Publishing the CV

The CV source is `cv/cv.html`, styled by `cv/cv.css`, with `cv/portrait.jpg`.
Edit the text there, then:

```sh
npm run publish:cv
npm run check:pdf -- public/sinduri-guntupalli-cv.pdf
```

- Prints one A4 page with Chromium and tags it with `scripts/tag-pdf.py`
  ([what it fixes](#publishing-the-pdf)); no build needed.
- Refuses a CV taller than one page, and a result without one H1, six H2s and
  English `/Lang`, or with a tagged image. `public/` is left alone.
- Removes the printing application from the metadata; keeps the title from
  `<title>`.
- Stores a SHA-256 of `cv/` as `/CvSHA256`; `tests/cv.spec.ts` fails when `cv/`
  changes and the PDF is not reprinted.
- Headings are tagged at their HTML level: name H1, sections H2, jobs and
  courses H3.
- Prints with static Lexend 300 to 600 from `@fontsource/lexend`, which has no
  italic: dates are a slanted Regular.
- A section added or removed: update `SECTIONS` in `scripts/publish-cv.mjs` and
  the H2 count in `tests/cv.spec.ts`.
- Update the size on `/career` (`tests/cv.spec.ts` checks it), and read the
  result in a PDF reader before committing: the checks cover structure, not
  readability.
