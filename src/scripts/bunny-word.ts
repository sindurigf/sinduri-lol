/*
 * Keyboard Surprises: typing "bunny" loads src/scripts/bunny-word-run.ts and
 * sends its rabbits. The switch in each theme menu turns it off (SC 2.1.4).
 * Kept small: every page's script budget carries it (tests/performance.spec.ts).
 */
import {
  BUNNY_WORD,
  BUNNY_WORD_EVENT,
  BUNNY_WORD_KEY,
  BUNNY_WORD_OFF,
} from '../lib/bunny-word';

const switches =
  document.querySelectorAll<HTMLInputElement>('[data-bunny-word]');

/* Blocked storage leaves only what was chosen on this page. */
let on = true;
const isOn = (): boolean => {
  try {
    return localStorage.getItem(BUNNY_WORD_KEY) !== BUNNY_WORD_OFF;
  } catch {
    return on;
  }
};
const show = (): void =>
  switches.forEach((toggle) => (toggle.checked = isOn()));

switches.forEach((toggle) =>
  toggle.addEventListener('change', () => {
    on = toggle.checked;
    try {
      if (on) localStorage.removeItem(BUNNY_WORD_KEY);
      else localStorage.setItem(BUNNY_WORD_KEY, BUNNY_WORD_OFF);
    } catch {
      /* Storage is unavailable; the choice holds for this page. */
    }
    show();
  }),
);
show();
addEventListener('pageshow', show);

let typed = '';
document.addEventListener('keydown', (event) => {
  typed =
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    (event.target as Element).closest(
      'input, textarea, select, [contenteditable]',
    )
      ? ''
      : (typed + event.key).slice(-BUNNY_WORD.length);
  const url = switches[0]?.dataset.bunnyWord;
  if (typed !== BUNNY_WORD || !url || !isOn()) return;
  typed = '';
  /* bunny-word-run.ts listens for the event and checks reduced motion; a URL import adds no Vite preload helper. */
  import(/* @vite-ignore */ url).then(
    () => dispatchEvent(new Event(BUNNY_WORD_EVENT)),
    reportError,
  );
});
