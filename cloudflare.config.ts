// The build writes .cloudflare/output/ from this, which is deployed.
import { bindings, defineConfig, triggers } from 'cf/config';

/* `--mode` at build time; `cf deploy` reuses the build's. */
const PRODUCTION_MODE = 'production';

/* EU jurisdiction, fixed at creation; nothing here checks it. Not a secret. */
export const PRODUCTION_DATABASE_ID = 'c664ffd5-976d-4b32-b17f-efa254825d54';

/* `migrate:local` in package.json must match. cf rejects the all-zero UUID. */
export const LOCAL_DATABASE_ID = '00000000-0000-4000-8000-000000000000';

const shared = {
  // Must match the dashboard's Worker name, or Workers Builds refuses to deploy.
  name: 'sinduri-lol',
  compatibilityDate: '2026-09-11',

  // Adds the scheduled handler; the adapter's default entry has fetch only.
  entrypoint: './src/worker.ts',

  // Only what the Worker's code logs: /privacy says page loads are not logged.
  // Set here, not in the dashboard: docs/DEPLOYMENT.md#when-a-deploy-stops.
  observability: {
    logs: {
      enabled: true,
      headSamplingRate: 1,
      invocationLogs: false,
      persist: true,
    },
    traces: { enabled: false },
  },

  // Off: the workers.dev address would be a second copy of the site.
  workersDev: false,

  // Explicit: it defaults to `workersDev`, which would turn PR previews off.
  previewUrls: true,

  assets: {
    // Navigations to asset-less paths skip the Worker, so a form POST gets 405.
    // /videos/*: the asset layer ignores Range; Safari needs a 206.
    // Pages: gzipped by the Worker; COMPRESSED_PAGE_PATHS must match.
    runWorkerFirst: [
      '/contact/send',
      '/contact/send/',
      '/videos/*',
      '/',
      '/about/',
      '/brand/',
      '/blog/five-years-in-drupal/',
      '/blog/open-source-is-not-just-code/',
    ],

    // Workers does not serve 404.html by default: tests/not-found.spec.ts.
    notFoundHandling: '404-page' as const,

    // Serves /about/ from about/index.html. Its 307 for an unslashed page path
    // never runs: _redirects answers first with a 301 (scripts/slash-redirects.mjs).
    htmlHandling: 'auto-trailing-slash' as const,
  },
};

export default defineConfig(({ mode, isPreview }) => {
  // Previews are public: nothing here may reach live messages or mail.
  if (isPreview) return { worker: shared };

  return {
    worker: {
      ...shared,

      // Daily retention sweep, not retried on failure. /privacy states the timing.
      triggers: [triggers.scheduled({ schedule: '17 3 * * *' })],

      // The full list: a deploy drops dashboard-only domains, or stops.
      domains: ['sinduri.lol'],

      env: {
        // No `name`: cf counts one as a difference from the live Worker, which
        // stops the build after every dashboard change.
        MESSAGES_DB: bindings.d1({
          id:
            mode === PRODUCTION_MODE
              ? PRODUCTION_DATABASE_ID
              : LOCAL_DATABASE_ID,
        }),

        // Must match NOTIFICATION_SENDER in src/lib/contact-notification.ts.
        CONTACT_MAILER: bindings.sendEmail({
          allowedSenderAddresses: ['contact-form@sinduri.lol'],
        }),

        // Required: a deploy without it stops.
        CONTACT_NOTIFY_TO: bindings.secret(),

        // Keyed on a hash, never the address: src/lib/contact-env.ts.
        CONTACT_RATE_LIMIT: bindings.rateLimit({
          namespace: '1001',
          simple: { limit: 5, period: 60 },
        }),
      },
    },
  };
});
