/*
 * The pause control (SC 2.2.2) ships `hidden` and shows once motion can run, so
 * one never ships without the other. Reduced motion draws one fixed frame.
 */
import type { HeroScene } from './hero-scene';
import { NEXT_FRAME, createMotionLoop } from './motion-loop';
import { requiredElementIn } from './required-element';

/** Caps a stalled tab's step, in seconds; must exceed one frame of the slowest scene. */
const MAX_DELTA = 1 / 15;

const RESIZE_DEBOUNCE = 150;
const VIEW_MARGIN = '120px';

const LABEL_PAUSE = 'Pause the hero animation';
const LABEL_PLAY = 'Play the hero animation';
const GLYPH_PAUSE = '❚❚';
const GLYPH_PLAY = '▶';

const required = requiredElementIn('hero-field');

type Theme = 'light' | 'dark';

/* `.light` itself, which a theme pick holds until the cord pull (BaseLayout.astro). */
const themeNow = (): Theme =>
  document.documentElement.classList.contains('light') ? 'light' : 'dark';

/* Each theme downloads only its own drawing. */
const loadScene = {
  light: () => import('./hero-meadow'),
  dark: () => import('./hero-world'),
} as const;

const setUp = (host: HTMLElement): void => {
  const [back, mid, near] = host.querySelectorAll<HTMLCanvasElement>(
    'canvas.hero-field-layer',
  );
  if (!back || !mid || !near)
    throw new Error('hero-field: three canvas.hero-field-layer are missing.');
  const button = required(host, '.hero-motion-toggle', HTMLButtonElement);
  const glyph = required(button, '[aria-hidden="true"]', HTMLSpanElement);
  const label = required(button, '.sr-only', HTMLSpanElement);

  let scene: HeroScene | null = null;
  let theme: Theme | null = null;
  let paused = false;
  let elapsed = 0;
  let lastStep = 0;
  let resizeTimer = 0;
  let boxWidth = 0;
  let boxHeight = 0;
  /* Matches only the current ratio, so it is re-armed after every change. */
  let resolution: MediaQueryList | null = null;

  const draw = (delta: number): void => {
    /* Cached, not `clientWidth`: reading it per frame forces layout. */
    if (!scene || boxWidth < 1 || boxHeight < 1) return;
    scene.draw(loop.reducedMotion() ? scene.still() : elapsed, delta);
  };

  const tick = (now: number): number => {
    const delta = Math.min(MAX_DELTA, Math.max(0, (now - lastStep) / 1000));
    lastStep = now;
    elapsed += delta;
    draw(delta);
    return NEXT_FRAME;
  };

  const showState = (reduced: boolean): void => {
    button.hidden = reduced || !scene;
    glyph.textContent = paused ? GLYPH_PLAY : GLYPH_PAUSE;
    label.textContent = paused ? LABEL_PLAY : LABEL_PAUSE;
    /* A canvas has no animation-play-state; tests/motion.spec.ts reads this. */
    host.dataset.heroMotion =
      reduced || paused || !scene ? 'paused' : 'running';
  };

  const relayout = (): void => {
    boxWidth = host.clientWidth;
    boxHeight = host.clientHeight;
    if (!scene || boxWidth < 1 || boxHeight < 1) return;
    scene.layout(boxWidth, boxHeight);
    /* Always redraw: resizing clears the canvas, and the next frame can be late in headless WebKit. */
    draw(0);
  };

  const onReducedMotion = (reduced: boolean): void => {
    /* The button hides; focus on it moves to <main> rather than being dropped (SC 2.4.3). */
    if (reduced && document.activeElement === button)
      host.closest<HTMLElement>('main')?.focus();
    showState(reduced);
    if (!reduced || !scene) return;
    elapsed = scene.still();
    draw(0);
  };

  const loop = createMotionLoop({
    frame: tick,
    resume: (now) => {
      lastStep = now;
    },
    canRun: () => !paused && scene !== null,
    maxFrameRate: () => scene?.maxFrameRate ?? Infinity,
    onReducedMotion,
  });

  /*
   * ResizeObserver also fires on focus and subpixel reflow; a rebuild snaps every
   * bent stem straight and flakes tests/motion.spec.ts. Only rebuild on a real change.
   */
  const onResize = (): void => {
    if (host.clientWidth === boxWidth && host.clientHeight === boxHeight)
      return;
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(relayout, RESIZE_DEBOUNCE);
  };

  /*
   * A denser screen or a zoom that keeps the box's CSS size resizes nothing, so
   * ResizeObserver misses it; the backing store must follow the new ratio.
   */
  const watchRatio = (): void => {
    resolution?.removeEventListener('change', onRatioChange);
    resolution = window.matchMedia(
      `(resolution: ${window.devicePixelRatio}dppx)`,
    );
    resolution.addEventListener('change', onRatioChange);
  };

  function onRatioChange(): void {
    watchRatio();
    relayout();
  }

  const showTheme = async (): Promise<void> => {
    const wanted = themeNow();
    if (theme === wanted) return;
    theme = wanted;
    const { createScene } = await loadScene[wanted]();
    if (theme !== wanted) return;
    const made = createScene({ host, back, mid, near });
    scene?.leave?.();
    scene = made;
    host.dataset.heroDrawn = made ? wanted : '';
    showState(loop.reducedMotion());
    if (!made) return;
    if (loop.reducedMotion()) elapsed = made.still();
    relayout();
    loop.start();
    made.loadRabbit(() => {
      if (scene === made) relayout();
    });
  };
  const followTheme = (): void => {
    showTheme().catch((error: unknown) => {
      console.error('The hero did not load.', error);
    });
  };

  /*
   * The field takes no pointer events, so the window listens and skips presses
   * on controls. Paused or reduced, the rabbit is placed without moving.
   */
  const onPress = (event: MouseEvent): void => {
    if (!scene?.hopTo || boxWidth < 1) return;
    if (event.target instanceof Element && event.target.closest('a, button'))
      return;
    if (document.getSelection()?.isCollapsed === false) return;
    const box = host.getBoundingClientRect();
    if (event.clientY < box.top || event.clientY > box.bottom) return;
    const still = paused || loop.reducedMotion();
    scene.hopTo(
      Math.min(boxWidth, Math.max(0, event.clientX - box.left)),
      elapsed,
      !still,
    );
    if (still) draw(0);
  };
  host.parentElement?.addEventListener('click', onPress);

  button.addEventListener('click', () => {
    paused = !paused;
    showState(loop.reducedMotion());
    if (paused) loop.stop();
    else loop.start();
  });

  loop.connect();
  new ResizeObserver(onResize).observe(host);
  loop.observe([host], { rootMargin: VIEW_MARGIN, assumeOnScreen: true });
  watchRatio();
  mid.addEventListener('contextrestored', relayout);
  new MutationObserver(followTheme).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  });
  followTheme();
  /* The name's box, which the leaves keep clear of, changes with its font. */
  void document.fonts.ready.then(relayout);
};

setUp(required(document, '[data-hero-field]', HTMLElement));
