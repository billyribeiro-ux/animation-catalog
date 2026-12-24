/**
 * Native base-select picker bloom: the closed cobalt button and its open option list are one
 * native <select> styled with appearance: base-select and corner-shape (squircle -> scoop).
 * Selecting a suite updates the booking summary and closes the bloom in reverse.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NIGHTS = 2; // stay length used to compute the booking total
const SELECT_DELAY_MS = 1220; // ms after opening before the demo advances to the next suite
const CLOSE_DELAY_MS = 1480; // ms after opening before the bloom closes on the new choice
// ---------------------------------------------------------------------------------------------

const SUITES = {
  courtyard: { name: 'Courtyard Suite', area: '42 m²', rate: 290 },
  terrace: { name: 'Corner Terrace', area: '58 m²', rate: 380 },
  atelier: { name: 'Garden Atelier', area: '64 m²', rate: 440 },
  penthouse: { name: 'Penthouse Loft', area: '88 m²', rate: 610 },
};

const ORDER = ['courtyard', 'terrace', 'atelier', 'penthouse'];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const selectEl = document.querySelector('[data-select]');
const roomLabel = document.querySelector('[data-room-label]');
const areaLabel = document.querySelector('[data-area-label]');
const subtotalEl = document.querySelector('[data-subtotal]');
const totalEl = document.querySelector('[data-total]');

let currentKey = 'courtyard';
let selectTimer = null;
let closeTimer = null;

function clearTimers() {
  if (selectTimer) {
    clearTimeout(selectTimer);
    selectTimer = null;
  }
  if (closeTimer) {
    clearTimeout(closeTimer);
    closeTimer = null;
  }
}

function updateSummary(key) {
  const suite = SUITES[key];
  if (!suite) return;
  currentKey = key;
  const total = suite.rate * NIGHTS;
  roomLabel.textContent = suite.name;
  areaLabel.textContent = suite.area;
  subtotalEl.textContent = `€${total}`;
  totalEl.textContent = `€${total}`;
}

function closeNativePicker() {
  const parent = selectEl.parentNode;
  const next = selectEl.nextSibling;
  if (!parent) return;
  selectEl.remove();
  parent.insertBefore(selectEl, next);
}

// On click, let the native bloom open and show all 4 options with the checkmark on the
// current choice; if the visitor does not pick manually, slide to the next suite and close.
selectEl.addEventListener('click', () => {
  clearTimers();
  const nextKey = ORDER[(ORDER.indexOf(currentKey) + 1) % ORDER.length];

  selectTimer = setTimeout(() => {
    if (!selectEl.matches(':open')) return;
    selectEl.value = nextKey;
    updateSummary(nextKey);
  }, reduced ? 120 : SELECT_DELAY_MS);

  closeTimer = setTimeout(() => {
    clearTimers();
    if (selectEl.value !== nextKey) {
      selectEl.value = nextKey;
      updateSummary(nextKey);
    }
    closeNativePicker();
  }, reduced ? 240 : CLOSE_DELAY_MS);
});

selectEl.addEventListener('change', () => {
  clearTimers();
  updateSummary(selectEl.value);
});

selectEl.addEventListener('pointermove', (event) => {
  if (event.target.tagName === 'OPTION') {
    clearTimers();
  }
});
