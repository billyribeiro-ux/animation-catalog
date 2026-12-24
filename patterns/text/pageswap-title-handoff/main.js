/**
 * Pageswap Title Handoff.
 *
 * Uses cross-document View Transitions (`@view-transition { navigation: auto; }`) coordinated
 * by the `pageswap` and `pagereveal` events. On outgoing navigation (`pageswap`), each word of
 * the poster-scale cover title receives its own `view-transition-name`; on incoming arrival
 * (`pagereveal`), the article's H1 words claim the matching names so each word flies cleanly
 * into its editorial slot while the cover dims.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD_DURATION_MS = 1320; // duration of each word's flight between cover and article
const WORD_STAGGER_MS = 95; // stagger between successive title words
const COVER_FADE_MS = 1380; // duration of the cover dim / article fade
// ---------------------------------------------------------------------------------------------

const words = [...document.querySelectorAll('[data-handoff-title] [data-word]')];

function assignWordNames() {
  words.forEach((word) => {
    const idx = word.dataset.word;
    word.style.viewTransitionName = `title-w-${idx}`;
  });
}

function clearWordNames() {
  words.forEach((word) => {
    word.style.viewTransitionName = '';
  });
}

function injectTiming() {
  const rules = [
    `::view-transition-old(root) { animation-duration: ${COVER_FADE_MS}ms; }`,
    `::view-transition-new(root) { animation-duration: ${COVER_FADE_MS}ms; }`,
  ];
  words.forEach((word) => {
    const idx = Number(word.dataset.word);
    const delay = idx * WORD_STAGGER_MS;
    rules.push(
      `::view-transition-group(title-w-${idx}) { animation-duration: ${WORD_DURATION_MS}ms; animation-delay: ${delay}ms; animation-timing-function: cubic-bezier(0.55, 0.05, 0.45, 0.95); }`
    );
  });
  const styleEl = document.createElement('style');
  styleEl.textContent = rules.join('\n');
  document.head.appendChild(styleEl);
}

injectTiming();

window.addEventListener('pageswap', (event) => {
  if (!event.viewTransition) return;
  assignWordNames();
  event.viewTransition.finished.finally(clearWordNames);
});

window.addEventListener('pagereveal', (event) => {
  if (!event.viewTransition) return;
  assignWordNames();
  event.viewTransition.finished.finally(clearWordNames);
});
