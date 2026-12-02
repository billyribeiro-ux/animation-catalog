/**
 * Sequential layer dismissal with Escape (LIFO stack).
 *
 * Maintains an ordered stack of open overlays (drawer -> modal -> confirmation popover).
 * Pressing Escape pops only the topmost layer with a crisp scale-and-drop exit, promoting the
 * underlying layer into active focus. A step-sequence button replays two staggered Escape
 * presses so visitors can inspect the cascade with a single click.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DISMISS_DURATION = 0.52; // seconds for a dismissed layer to exit
const SEQUENCE_GAP_MS = 780; // milliseconds between automated sequence Escape steps
const EXIT_OFFSET_Y = 26; // vertical drop in pixels when a layer leaves
// ---------------------------------------------------------------------------------------------

const layerEls = [...document.querySelectorAll('[data-layer]')];
const pillEls = [...document.querySelectorAll('[data-pill]')];
const countEl = document.querySelector('[data-stack-count]');
const logEl = document.querySelector('[data-log]');
const escOneBtn = document.querySelector('[data-esc-one]');
const escSeqBtn = document.querySelector('[data-esc-sequence]');
const restoreBtn = document.querySelector('[data-restore]');

let openStack = [0, 1, 2];
let sequenceTimers = [];

function syncStackUI() {
  const topId = openStack.length ? openStack[openStack.length - 1] : -1;
  countEl.textContent = `${openStack.length} / 3 layers open`;

  layerEls.forEach((el, index) => {
    const isOpen = openStack.includes(index);
    const isTop = index === topId;
    el.classList.toggle('is-active-top', isTop);
    el.classList.toggle('is-recessed', isOpen && !isTop);
    el.style.pointerEvents = isOpen ? 'auto' : 'none';
  });

  pillEls.forEach((pill, index) => {
    pill.classList.toggle('is-open', openStack.includes(index));
    pill.classList.toggle('is-top', index === topId);
  });
}

function flashKeycap() {
  escOneBtn.classList.add('is-pressed');
  setTimeout(() => escOneBtn.classList.remove('is-pressed'), 210);
}

function dismissTop() {
  if (!openStack.length) {
    logEl.textContent = 'Stack empty — click Restore';
    return;
  }

  flashKeycap();
  const poppedId = openStack.pop();
  const el = layerEls[poppedId];
  const names = ['Inspector', 'Export Modal', 'Confirm Popover'];
  logEl.textContent = `Esc → dismissed ${names[poppedId]}`;

  if (poppedId === 0) {
    gsap.to(el, {
      x: 80,
      opacity: 0,
      duration: DISMISS_DURATION,
      ease: 'power3.in',
    });
  } else {
    gsap.to(el, {
      y: EXIT_OFFSET_Y,
      scale: 0.92,
      opacity: 0,
      duration: DISMISS_DURATION,
      ease: 'power3.in',
    });
  }

  syncStackUI();
}

function restoreAll() {
  sequenceTimers.forEach((id) => clearTimeout(id));
  sequenceTimers = [];
  openStack = [0, 1, 2];

  layerEls.forEach((el, index) => {
    gsap.killTweensOf(el);
    gsap.to(el, {
      x: 0,
      y: 0,
      scale: 1,
      opacity: index === 2 ? 1 : 0.65,
      duration: 0.45,
      delay: index * 0.07,
      ease: 'power3.out',
    });
  });

  logEl.textContent = 'All 3 layers restored';
  syncStackUI();
}

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    dismissTop();
  }
});

escOneBtn.addEventListener('click', dismissTop);
restoreBtn.addEventListener('click', restoreAll);

escSeqBtn.addEventListener('click', () => {
  sequenceTimers.forEach((id) => clearTimeout(id));
  sequenceTimers = [];
  if (openStack.length < 2) restoreAll();

  dismissTop();
  sequenceTimers.push(setTimeout(() => dismissTop(), SEQUENCE_GAP_MS));
});

syncStackUI();
