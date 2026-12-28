/* Loads Painted Tunnel, which plays on import, the first time the footer's name band is fully on screen; ARCHITECTURE.md "Scripts loaded on demand". */
/* Not 1: WebKit reports a fully shown band at a subpixel ratio such as 0.997. */
const FULLY_SHOWN = 0.99;
const band = document.querySelector<HTMLElement>('[data-on-view]');
const viewed = new IntersectionObserver(
  ([entry]) => {
    if (!entry?.isIntersecting) return;
    viewed.disconnect();
    import(band!.dataset.onView!).catch(reportError);
  },
  { threshold: FULLY_SHOWN },
);
if (band) viewed.observe(band);

export {};
