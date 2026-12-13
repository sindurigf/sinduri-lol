/* Loads Painted Tunnel the first time the footer's name band is fully on screen; ARCHITECTURE.md "Scripts loaded on demand". */
const band = document.querySelector<HTMLElement>('[data-on-view]');
const viewed = new IntersectionObserver(
  ([entry]) => {
    if (!entry?.isIntersecting || !band) return;
    viewed.disconnect();
    import(band.dataset.onView!).then(
      () => band.dispatchEvent(new Event('on-demand')),
      reportError,
    );
  },
  { threshold: 1 },
);
if (band) viewed.observe(band);

export {};
