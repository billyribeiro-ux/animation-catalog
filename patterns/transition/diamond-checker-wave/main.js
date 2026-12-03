/**
 * Diamond checker wave transition.
 * Two interleaved grids of diamond-clipped cells (offset by half a cell pitch) scale in and
 * out in a smooth diagonal checkerboard wave to swap two scenes seamlessly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 8; // primary diamond columns across the viewport width
const CELL_DURATION = 0.46; // seconds for each diamond cell to scale in or out
const WAVE_SPAN = 0.72; // seconds for the diagonal wave to sweep from top-left to bottom-right
const CHECKER_OFFSET = 0.08; // phase delay in seconds between primary and interstitial diamonds
const EXIT_BASE = 1.04; // seconds from start when the diagonal exit wave begins
const PRIMARY_COLOR = '#241422'; // deep plum-charcoal diamonds
const ALT_COLOR = '#d88c5c'; // warm rose-copper alternating diamonds
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const triggers = [...document.querySelectorAll('[data-trigger]')];
const layer = document.querySelector('[data-diamonds]');

let cells = [];
let activeIndex = 0;
let busy = false;

function buildGrid() {
  layer.innerHTML = '';
  cells = [];
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const size = Math.ceil(vw / COLS);
  const rows = Math.ceil(vh / size) + 1;

  const addCell = (cx, cy, alt) => {
    const el = document.createElement('div');
    el.className = 'diamond-cell';
    el.style.width = `${size}px`;
    el.style.height = `${size}px`;
    el.style.left = `${cx - size / 2}px`;
    el.style.top = `${cy - size / 2}px`;
    el.style.background = alt ? ALT_COLOR : PRIMARY_COLOR;
    layer.appendChild(el);
    gsap.set(el, { scale: 0, autoAlpha: 0 });

    const norm = Math.max(0, Math.min(1, (cx / vw + cy / vh) / 2));
    cells.push({ el, norm, alt });
  };

  // Primary diamond lattice
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= COLS; c++) {
      addCell((c + 0.5) * size, (r + 0.5) * size, false);
    }
  }
  // Interstitial checkerboard diamond lattice (fills every gap between primary diamonds)
  for (let r = 0; r <= rows + 1; r++) {
    for (let c = 0; c <= COLS + 1; c++) {
      addCell(c * size, r * size, true);
    }
  }
}

buildGrid();
window.addEventListener('resize', () => {
  if (!busy) buildGrid();
});

function swapScene(nextIndex) {
  scenes.forEach((scene, index) => {
    scene.classList.toggle('is-active', index === nextIndex);
  });
  activeIndex = nextIndex;
}

function runTransition() {
  if (busy) return;
  busy = true;
  const nextIndex = (activeIndex + 1) % scenes.length;

  const tl = gsap.timeline({
    onComplete() {
      cells.forEach(({ el }) => gsap.set(el, { scale: 0, autoAlpha: 0 }));
      busy = false;
    },
  });

  cells.forEach(({ el, norm, alt }) => {
    const phase = alt ? CHECKER_OFFSET : 0;
    const enterAt = norm * WAVE_SPAN + phase;
    const exitAt = EXIT_BASE + norm * WAVE_SPAN + phase;

    gsap.set(el, { scale: 0, autoAlpha: 1, transformOrigin: '50% 50%' });

    tl.to(
      el,
      {
        scale: 1.07,
        duration: CELL_DURATION,
        ease: 'power2.inOut',
      },
      enterAt,
    );

    tl.to(
      el,
      {
        scale: 0,
        duration: CELL_DURATION,
        ease: 'power2.inOut',
      },
      exitAt,
    );
  });

  tl.call(() => swapScene(nextIndex), null, EXIT_BASE * 0.96);
}

triggers.forEach((button) => {
  button.addEventListener('click', runTransition);
});
