/**
 * Placeholder type cycle. A ghost caret inside the search field types an example query
 * letter by letter, holds, deletes itself and cycles to the next suggestion. Focusing the
 * field pauses the loop and mirrors whatever the visitor types into the ghost; when the
 * field goes idle again the cycle resumes where it left off.
 */

// --- Tunables ---------------------------------------------------------------------------------
const QUERIES = [
  'quiet japanese novels',
  'space operas under 300 pages',
  'novels narrated by houses',
  'cookbooks for tiny kitchens',
];
const TYPE_MS = 85; // ms between typed characters
const DELETE_MS = 42; // ms between deleted characters
const HOLD_MS = 1700; // ms the full query holds before it starts deleting
const GAP_MS = 420; // ms of empty field before the next query starts typing
const IDLE_RESUME = 3200; // ms after blur before the cycle resumes
// ---------------------------------------------------------------------------------------------

const ghost = document.querySelector('[data-ghost]');
const caret = document.querySelector('[data-caret]');
const input = document.querySelector('[data-real]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let session = 0;
let manual = false;
let queryIndex = 0;

function cycle(s) {
  if (s !== session || manual) return;
  const query = QUERIES[queryIndex % QUERIES.length];
  let shown = 0;
  const typeStep = () => {
    if (s !== session || manual) return;
    shown += 1;
    ghost.textContent = query.slice(0, shown);
    if (shown < query.length) setTimeout(typeStep, TYPE_MS);
    else setTimeout(holdStep, HOLD_MS);
  };
  const holdStep = () => {
    if (s !== session || manual) return;
    setTimeout(eraseStep, GAP_MS);
  };
  const eraseStep = () => {
    if (s !== session || manual) return;
    shown -= 1;
    ghost.textContent = query.slice(0, shown);
    if (shown > 0) setTimeout(eraseStep, DELETE_MS);
    else {
      queryIndex += 1;
      setTimeout(() => cycle(s), GAP_MS);
    }
  };
  setTimeout(typeStep, TYPE_MS);
}

function startCycle() {
  const s = ++session;
  cycle(s);
}

function syncManual() {
  if (manual) ghost.textContent = input.value;
}

input.addEventListener('focus', () => {
  session += 1; // kill any pending cycle timers
  manual = true;
  caret.classList.add('solid');
  syncManual();
});
input.addEventListener('input', syncManual);
input.addEventListener('blur', () => {
  manual = false;
  caret.classList.remove('solid');
  const s = ++session;
  setTimeout(() => cycle(s), IDLE_RESUME);
});

if (reduced) {
  ghost.textContent = QUERIES[0];
} else {
  startCycle();
}
