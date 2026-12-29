/* Imports the file named by each `data-on-view` once most of its element is on screen: ARCHITECTURE.md "Scripts loaded on demand". */
const MOSTLY_SHOWN = 0.6;

for (const target of document.querySelectorAll<HTMLElement>('[data-on-view]')) {
  const viewed = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting) return;
      viewed.disconnect();
      import(target.dataset.onView!).catch(reportError);
    },
    { threshold: MOSTLY_SHOWN },
  );
  viewed.observe(target);
}

export {};
