/**
 * Dock magnification. Each icon swells with a Gaussian falloff around the pointer while its
 * neighbours part to make room, so the whole row stretches and re-centres like the macOS
 * dock. Cell positions are recomputed from the current scales on every frame; the pointer
 * position and the on/off hover reach are both smoothed, so the swell follows the cursor
 * with a slight elastic lag and the row eases shut when the pointer leaves.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BASE = 46; // resting width of one icon cell, px
const GAP = 10; // gap between cells at rest, px
const PAD = 16; // inner padding on each side of the dock, px
const MAX = 0.9; // extra scale at the pointer (0.9 -> icons grow to 1.9x)
const SIGMA = 62; // px falloff: how far the swell reaches along the row
const LIFT = 18; // px a fully magnified icon rises above the dock edge
const SMOOTH = 0.25; // share of the distance to the pointer covered each frame
const REACH = 0.16; // share of the hover fade-in / fade-out covered each frame
// ---------------------------------------------------------------------------------------------

const dock = document.querySelector('[data-dock]');
const tip = document.querySelector('[data-tip]');
const cells = [...dock.querySelectorAll('.cell')];
const labels = cells.map((cell) => cell.dataset.label);
const count = cells.length;

let targetX = null; // pointer x inside the dock, null when it is elsewhere
let cursor = PAD + (count * (BASE + GAP)) / 2; // smoothed pointer x
let reach = 0; // 0 at rest, 1 while the pointer is on the dock
let tipIndex = -1;

gsap.set(tip, { xPercent: -50, autoAlpha: 0 });
const tipX = gsap.quickTo(tip, 'x', { duration: 0.3, ease: 'power3.out' });
const tipFade = gsap.quickTo(tip, 'autoAlpha', { duration: 0.22, ease: 'power2.out' });

dock.addEventListener('pointermove', (event) => {
  targetX = event.clientX - dock.getBoundingClientRect().left;
});
dock.addEventListener('pointerleave', () => {
  targetX = null;
});

const scales = new Array(count).fill(1);
const centers = new Array(count).fill(0);

function layout() {
  // Seed the centres with the resting layout, then iterate: the swell moves the centres,
  // the moved centres move the swell. Three passes fully settle it.
  let x = PAD;
  for (let i = 0; i < count; i++) {
    centers[i] = x + BASE / 2;
    x += BASE + GAP;
  }
  for (let pass = 0; pass < 3; pass++) {
    x = PAD;
    for (let i = 0; i < count; i++) {
      const d = (cursor - centers[i]) / SIGMA;
      scales[i] = 1 + reach * MAX * Math.exp(-(d * d));
      centers[i] = x + (BASE * scales[i]) / 2;
      x += BASE * scales[i] + GAP;
    }
  }
  dock.style.width = `${Math.round(x - GAP + PAD)}px`;

  for (let i = 0; i < count; i++) {
    const lift = (scales[i] - 1) * LIFT;
    cells[i].style.transform = `translate3d(${centers[i] - (BASE * scales[i]) / 2}px, ${-lift}px, 0)`;
    cells[i].firstElementChild.style.transform = `scale(${scales[i]})`;
  }

  let best = -1;
  for (let i = 0; i < count; i++) {
    if (best === -1 || scales[i] > scales[best]) best = i;
  }
  if (scales[best] > 1.3) {
    if (tipIndex !== best) {
      tipIndex = best;
      tip.textContent = labels[best];
    }
    tipX(centers[best]);
    tipFade(1);
  } else {
    tipIndex = -1;
    tipFade(0);
  }
}

function frame() {
  reach += ((targetX === null ? 0 : 1) - reach) * REACH;
  if (targetX !== null) cursor += (targetX - cursor) * SMOOTH;
  layout();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
