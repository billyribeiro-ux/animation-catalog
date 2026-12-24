/**
 * Print Preview Relayout.
 *
 * Clicking PRINT triggers a same-document View Transition. Each word in the headline and lead
 * carries its own view-transition-name with a staggered delay, so words visibly fly in a wave
 * from the wide web column onto the cream paper sheet while margins draw and the running head
 * and folio stamp into place. Clicking BACK un-prints cleanly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD_DURATION_MS = 1080; // duration of each word's View Transition flight
const WORD_STAGGER_MS = 22; // stagger between consecutive words (creates mid-flight wave)
const SHEET_DURATION_MS = 1420; // duration of the paper sheet container morph
// ---------------------------------------------------------------------------------------------

const app = document.querySelector('[data-app]');
const printBtn = document.querySelector('[data-print]');
const backBtn = document.querySelector('[data-back]');
const modeLabel = document.querySelector('[data-mode-label]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function prepareFlyingWords() {
  const containers = document.querySelectorAll('[data-fly-words]');
  let wordIndex = 0;
  const cssRules = [];

  containers.forEach((container) => {
    const raw = container.textContent.trim().replace(/\s+/g, ' ');
    const words = raw.split(' ');
    container.textContent = '';

    words.forEach((word, i) => {
      const span = document.createElement('span');
      span.className = 'vt-word';
      span.textContent = i < words.length - 1 ? `${word} ` : word;
      const vtName = `w-${wordIndex}`;
      span.style.viewTransitionName = vtName;

      const delay = Math.min(wordIndex * WORD_STAGGER_MS, 420);
      cssRules.push(
        `::view-transition-group(${vtName}) { animation-duration: ${WORD_DURATION_MS}ms; animation-delay: ${delay}ms; animation-timing-function: cubic-bezier(0.45, 0.05, 0.55, 0.95); }`,
        `::view-transition-old(${vtName}), ::view-transition-new(${vtName}) { animation-duration: ${WORD_DURATION_MS}ms; animation-delay: ${delay}ms; }`
      );

      container.appendChild(span);
      wordIndex += 1;
    });
  });

  const styleEl = document.createElement('style');
  styleEl.textContent = cssRules.join('\n');
  document.head.appendChild(styleEl);
  document.documentElement.style.setProperty('--sheet-duration', `${SHEET_DURATION_MS}ms`);
}

function applyPrintState(isPrint) {
  app.classList.toggle('is-print', isPrint);
  modeLabel.textContent = isPrint ? 'Print Sheet · 610px Folio' : 'Web Measure · 980px';
}

function transitionTo(isPrint) {
  if (reduced || typeof document.startViewTransition !== 'function') {
    applyPrintState(isPrint);
    return;
  }
  document.startViewTransition(() => {
    applyPrintState(isPrint);
  });
}

prepareFlyingWords();

printBtn.addEventListener('click', () => transitionTo(true));
backBtn.addEventListener('click', () => transitionTo(false));
