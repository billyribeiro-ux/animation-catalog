/**
 * Pixel column drop wipe transition.
 * Sixteen narrow vertical slices clone the outgoing scene and drop downward out of the
 * viewport at staggered offsets to uncover the incoming view underneath.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLUMN_COUNT = 16; // number of narrow vertical columns dropping out of frame
const DROP_DURATION = 0.94; // seconds for a single column to fall out of the viewport
const MAX_OFFSET = 0.88; // maximum stagger offset in seconds across the 16 columns
const DROP_EASE = 'power2.in';
// Deterministic staggered waterfall fractions (0..1) for crisp visual rhythm
const OFFSETS = [
  0.04, 0.36, 0.14, 0.62, 0.24, 0.78, 0.08, 0.48,
  0.68, 0.18, 0.92, 0.30, 0.56, 0.10, 0.84, 0.42,
];
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const triggers = [...document.querySelectorAll('[data-trigger]')];
const layer = document.querySelector('[data-layer]');

let activeIndex = 0;
let busy = false;

function buildSlices(sourceScene) {
  layer.innerHTML = '';
  const width = window.innerWidth;
  const colW = width / COLUMN_COUNT;
  const sourceInner = sourceScene.querySelector('.scene-inner');
  const cols = [];

  for (let i = 0; i < COLUMN_COUNT; i++) {
    const col = document.createElement('div');
    col.className = 'drop-col';
    col.style.left = `${i * colW}px`;
    col.style.width = `${Math.ceil(colW) + 1}px`;

    const holder = document.createElement('div');
    holder.className = 'drop-col-inner';
    holder.style.left = `${-i * colW}px`;

    const clone = sourceInner.cloneNode(true);
    clone.querySelectorAll('[data-trigger]').forEach((btn) => btn.removeAttribute('data-trigger'));
    holder.appendChild(clone);
    col.appendChild(holder);
    layer.appendChild(col);
    cols.push(col);
  }
  return cols;
}

function runTransition() {
  if (busy) return;
  busy = true;

  const fromScene = scenes[activeIndex];
  const nextIndex = (activeIndex + 1) % scenes.length;
  const toScene = scenes[nextIndex];

  const cols = buildSlices(fromScene);
  layer.className = `columns-layer ${fromScene.classList.contains('scene--signal') ? 'scene--signal' : 'scene--archive'}`;
  gsap.set(cols, { yPercent: 0 });
  layer.style.visibility = 'visible';

  // Immediately expose the incoming scene underneath the 16 vertical slices
  fromScene.classList.remove('is-active');
  toScene.classList.add('is-active');
  activeIndex = nextIndex;

  const tl = gsap.timeline({
    onComplete() {
      layer.style.visibility = 'hidden';
      layer.innerHTML = '';
      busy = false;
    },
  });

  cols.forEach((col, i) => {
    const fraction = OFFSETS[i % OFFSETS.length];
    tl.to(
      col,
      {
        yPercent: 108,
        duration: DROP_DURATION,
        ease: DROP_EASE,
      },
      fraction * MAX_OFFSET,
    );
  });
}

triggers.forEach((button) => {
  button.addEventListener('click', runTransition);
});
