# Deployment

Workers Builds deploys the `sinduri-lol` Worker on every push to `main`, from
[`cloudflare.config.ts`](../cloudflare.config.ts).

| Setting         | Value                    |
| --------------- | ------------------------ |
| Build command   | `npm run build`          |
| Deploy command  | `npm run deploy`         |
| Preview command | `npm run deploy:preview` |
| Root directory  | `/`                      |

A dashboard command applies to every branch. Naming a script lets each branch
bring its own command.

To check the configuration without deploying:

```sh
npm run build && npm run deploy -- --dry-run
```

- Run `npm run check:live` and `npm run check:live:console` after any deploy or
  dashboard change. The console check stubs Plausible, so it counts no visits.
- After a deploy that changes the hero or what a page loads, run Lighthouse
  (mobile: 412px, 4x CPU, Slow 4G) 5 times on `https://sinduri.lol/` and the
  changed page; record the median performance score, LCP and Total Blocking
  Time in a comment on the change's pull request. For a changed control, also
  record INP from a timespan run that uses it. The bar is Google's
  [good](https://web.dev/articles/vitals) line: LCP 2500 ms, INP 200 ms.
- `.github/workflows/scheduled.yml` runs `npm run check:live:speed` weekly: it
  fails when the median LCP of 5 home page loads is over 2500 ms. Run it again
  before acting on a failure: timing varies on shared runners, so no pull
  request runs it. On pull requests `tests/page-weight.spec.ts` covers
  [page weight](../ARCHITECTURE.md#page-weight), `tests/performance.spec.ts`
  layout shift, `tests/image-priority.spec.ts` image formats
  and priority, and `tests/head.spec.ts` the font preload.
- Compare Lighthouse times only between runs of the same Lighthouse version: a
  release can change how it simulates a slow phone.
- Custom domains belong in `cloudflare.config.ts`. A deploy removes domains set
  only in the dashboard, or [stops](#when-a-deploy-stops).
- Preview deployments run on workers.dev, outside the zone, so zone features
  (e.g. JavaScript Detections) only show on production.
- `previewUrls` is set in `cloudflare.config.ts`. A deploy resets the dashboard
  toggle, or [stops](#when-a-deploy-stops).

### Previews

- `npm run deploy:preview` builds again and uploads a
  [Worker Preview](https://developers.cloudflare.com/workers/previews/) named
  after the branch. Production does not change.
- `CLOUDFLARE_PREVIEW_BUILD=true` marks that build as a preview. Cloudflare does
  not document it: it is what `cf` sets for its own build, which skips
  `prebuild` and `--force`. `cf previews deploy --prebuilt` refuses a build
  without the mark.
- A preview is public to anyone with the URL and gets no database, mail, rate
  limit or secret, so its contact form cannot store or send a message.
- Keep it that way: `tests/preview-settings.spec.ts` checks
  `cloudflare.config.ts`, and nothing checks Settings, Previews Base in the
  dashboard.

### When a deploy stops

- `cf` compares the file with the live Worker when Cloudflare records the last
  change as made in the dashboard, and asks before undoing anything. For a last
  change made through the API it always asks.
- Workers Builds has no terminal to ask in, so the build fails before the
  upload and the old version stays live.
- `MESSAGES_DB` is declared by `id` only: a `name` always counts as a
  difference, so any dashboard change would stop the next build.
- To continue, copy the change into `cloudflare.config.ts`, then run
  `npm run build && npm run deploy` in a terminal, read the difference and
  confirm.
- A deploy also stops when the `CONTACT_NOTIFY_TO` secret is missing:
  [set it](#contact-form-email).

## Bindings

The Worker's bindings, declared in
[`cloudflare.config.ts`](../cloudflare.config.ts) except `ASSETS`, which the
Astro adapter adds ([pipeline](../ARCHITECTURE.md#the-contact-endpoint)). The
file names the secret, never its value.

| Binding              | Type          | Used by                                                  |
| -------------------- | ------------- | -------------------------------------------------------- |
| `MESSAGES_DB`        | D1            | Contact messages, the retention sweep, resend            |
| `CONTACT_MAILER`     | Send Email    | Notification email ([setup](#contact-form-email))        |
| `CONTACT_RATE_LIMIT` | Rate Limiting | Submissions per sender key                               |
| `ASSETS`             | Static assets | `/videos/*` byte ranges, gzipped `COMPRESSED_PAGE_PATHS` |
| `CONTACT_NOTIFY_TO`  | Secret        | Notification recipient                                   |

## D1

EU jurisdiction, fixed at creation and stated on `/privacy`. A deploy does not
check it. Recreate with `npx cf d1 create --name sinduri-lol --jurisdiction eu`,
put the new ID in `PRODUCTION_DATABASE_ID` in `cloudflare.config.ts`, then apply
the schema:

```sh
npx cf d1 migrations apply <PRODUCTION_DATABASE_ID>
```

- **`cf d1` commands act on the live database unless given `--local`.** They
  take the database's ID, not its name.
- Run the same command before deploying any commit that adds a file to
  `migrations/`: the Worker reads the new schema as soon as it is live.
- A daily cron deletes messages older than the retention `/privacy` states,
  then resends any notification email that failed. `npm run check:live` counts
  messages still waiting (needs `npx cf auth login`, or the
  [token and account ID](DEVELOPMENT.md#other-notes)).

## Contact form email

Needs Email Routing on the zone, the inbox that receives contact messages
verified as a destination address, and that address as a runtime secret:

```sh
npx cf workers secrets update CONTACT_NOTIFY_TO --worker sinduri-lol --type secret_text
```

`cf` asks for the address, which keeps it out of the shell history.

In the dashboard it goes under the Worker's Settings > Variables and Secrets,
not Build (the runtime never sees Build). A deploy without it
[stops](#when-a-deploy-stops). If it is removed from the live Worker, messages
are still stored, no email is sent, and the endpoint logs whether the binding or
the secret is missing.

## Plausible

- Plausible Community Edition, self-hosted at `stats.sinduri.lol` on an
  Infomaniak server in Geneva. The `plausibleHost` and `plausibleRetention`
  facts in [`src/lib/platform-facts.ts`](../src/lib/platform-facts.ts) hold
  what `/privacy` states about the host and how long stats are kept.
- Registered as `sinduri.lol`. `canSend` in
  [`src/lib/analytics.ts`](../src/lib/analytics.ts) keeps the tracker off on
  local, test and preview hosts and under Do Not Track; `filterPayload` strips
  query strings and fragments.
- The npm tracker takes its options from `init()` in
  [`src/scripts/analytics.ts`](../src/scripts/analytics.ts), not from the
  dashboard's tracking toggles.

Dashboard, once per site:

- Goals: a custom event goal for each name in `CLICK_EVENTS`, and a pageview
  goal for `/contact/sent/`, which counts contact form sends.
- Shields > Hostnames: allow `sinduri.lol` only.

`@plausible-analytics/tracker` is pinned to an exact version and gets its own
Dependabot pull request. Before a bump,
read its changelog for new fields, storage or hosts: `tests/analytics.spec.ts`
fails on an undisclosed field and `tests/privacy.spec.ts` on a storage write.
Update `/privacy` if what is sent changed. A collector host change also changes
the CSP: [ARCHITECTURE.md](../ARCHITECTURE.md#the-csp).

## Hostnames

`www.sinduri.lol` and `sinduri-lol.pages.dev` 301 to the apex via an
account-level Bulk Redirect list set in the Cloudflare dashboard. Nothing in
this repository checks it; verify by hand:

```sh
curl -sI https://www.sinduri.lol | grep -i '^HTTP\|^location'
curl -sI https://sinduri-lol.pages.dev | grep -i '^HTTP\|^location'
```

Each prints `301` and a `location` on `https://sinduri.lol`. The Pages project
stays, builds disabled, to hold the `pages.dev` name.

## Google Search Console

- Verified by a DNS TXT record on the apex (`google-site-verification=...`).
  Deleting it unverifies the property.
- Nothing on the site loads from Google, so `/privacy` has nothing to disclose.
- Submitted sitemap: `https://sinduri.lol/sitemap-index.xml`.

## Bing Webmaster Tools

- Verified by the `msvalidate.01` meta tag on the homepage
  (`BING_SITE_VERIFICATION` in `src/lib/site.ts`). Removing it unverifies the
  site.
- The tag loads nothing from Microsoft, so `/privacy` has nothing to disclose.

## Cloudflare settings

Dashboard settings that change what ships without a file change.
`npm run check:live` catches most.

| Setting                   | Required state | Why                                                          |
| ------------------------- | -------------- | ------------------------------------------------------------ |
| Web Analytics             | Off            | Injects a script from another domain; Plausible does the job |
| Email Address Obfuscation | Off            | Rewrites `mailto:` links into a script-dependent page        |
| JavaScript Detections     | On, forced     | Free plan; `no-transform` in `_headers` keeps it off pages   |
| Compression               | Default        | Assets only; the Worker gzips `COMPRESSED_PAGE_PATHS`        |
| Bot Fight Mode            | Off            | Challenges the search engine crawlers the site wants         |
| Zone HSTS                 | Off            | Replaces the `Strict-Transport-Security` in `_headers`       |
| Minimum TLS version       | 1.2            | 1.3 alone locks out older devices that cannot update         |
| Hotlink Protection        | Off            | Refuses images to link previews and feed readers             |

### Missing hashed files

- For minutes during a deploy, a location still on the old version answers 404
  for the new version's `/_astro/` files
  ([version skew](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/)).
- `public/_headers` cannot match on status, so that 404 also carries
  `immutable`, and browsers keep it for a year.
- A response header rule replaces the header. In the zone: Rules, Overview,
  Create rule, Response Header Transform Rule.
  - Name: `Never store missing hashed files`
  - Custom filter expression:
    `(starts_with(http.request.uri.path, "/_astro/") and http.response.code ge 400)`
  - Set static, `Cache-Control`, `no-store`
- Not in the Worker: `/_astro/*` or every 404 would then count toward the Free
  plan's 100,000 requests a day, and past that the homepage answers 429.

## Repository settings

- CI (`.github/workflows/a11y.yml`) reports one status, `Required checks`,
  which passes only when every job passes. The `main` ruleset requires it by
  the job's `name`: rename it in both at once, or no pull request can merge.
- A pull request that changes only root `*.md`, `docs/**/*.md` or
  `.github/*.md` skips the Playwright shards; `Required checks` accepts the
  skip only then. `ACCESSIBILITY.md`, `ARCHITECTURE.md`, `SECURITY.md` and
  `docs/STYLEGUIDE.md` always run them: a page or a spec reads each
  (`scripts/docs-only.mjs`, which `tests/docs-only.spec.ts` keeps complete).
  Pushes to `main` always run them.
- CI runs on pushes to `main` and on every pull request, whatever its base
  branch, so a stacked pull request gets the full gate. Its commits are checked
  against its own base branch, not `main`.
- `Test weakening` (`.github/workflows/test-weakening.yml`) is a second
  status ([rule](../ARCHITECTURE.md#tests),
  [approving](DEVELOPMENT.md#approving-a-test-change)). To require it, in both
  repositories:
  1. Settings, Rules, Rulesets, the `main` ruleset, Require status checks to
     pass, Add checks, type `Test weakening`, pick the GitHub Actions source,
     Save. The name is offered once the check has run on a pull request.
  2. Not done yet in this repository: add `.github/CODEOWNERS` naming the maintainer's GitHub account for
     `/.github/` and `/scripts/check-test-weakening.mjs`, and turn on Require
     review from Code Owners in the `main` ruleset. A workflow could report a
     job also named `Test weakening`; this keeps such a change from merging.
- `Pull request text` (`.github/workflows/pr-text.yml`) checks the title and
  description for AI attribution and with `check:wording`, and re-runs on each
  edit. To require it, in both repositories: Settings, Rules, Rulesets, the
  `main` ruleset, Require status checks to pass, Add checks, type
  `Pull request text`, pick the GitHub Actions source, Save. Dependabot pull
  requests skip it, which counts as passed.
- Agents run `gh` with the maintainer's token, so they can post the marker. Fix:
  a machine account with write access and a fine-grained token (Contents, Pull
  requests: read and write) for both repositories; log agents in with it and
  remove the maintainer token from their keyring.
- Turn on Dependabot alerts and automated security fixes.
- Turn on private vulnerability reporting: [SECURITY.md](../SECURITY.md) relies
  on it.
- Optional Actions secret `CLOUDFLARE_API_TOKEN` and variable
  `CLOUDFLARE_ACCOUNT_ID`: let the weekly `check:live` count unsent
  notifications in production D1. Scope the token to D1 Read on this account;
  the D1 query endpoint accepts it. The account ID spares `cf` an account
  lookup the token may not be allowed. Without both, `check:live` prints a skip line for the D1 check.
