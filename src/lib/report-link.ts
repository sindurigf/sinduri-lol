/*
 * Injected by `vite.define` in astro.config.mjs from the ACCESSIBILITY.md
 * table, so the header never pulls that file into the Worker bundle.
 */
declare const __PUBLIC_REPORTING__: string;

/** The public issue form with its Page Address field (`id: page`) filled in. */
export const reportProblemHref = (page: URL): string => {
  const form = new URL(__PUBLIC_REPORTING__);
  form.searchParams.set('page', page.href);
  return form.href;
};
