/**
 * Zipper open reveal. A dark cover is split by a giant metal zipper: scroll drags the
 * slider down the seam while the two cloth halves part in a widening wedge above it,
 * uncovering the hero beneath. By the end of the range the halves have left the screen.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TOOTH_PITCH = 26; // pixels between tooth tips along the seam
const TOOTH_DEPTH = 11; // how far the teeth reach across the seam
const OPEN_FALL = 0.42; // wedge height above the slider, as a share of viewport height
const GAP_MARGIN = 60; // extra pixels the halves travel past the centre at full open
// ---------------------------------------------------------------------------------------------

const svg = document.querySelector('[data-cover]');
const halfL = document.querySelector('[data-half="l"]');
const halfR = document.querySelector('[data-half="r"]');
const teethL = document.querySelector('[data-teeth="l"]');
const teethR = document.querySelector('[data-teeth="r"]');
const slider = document.querySelector('[data-slider]');
const emblem = document.querySelector('[data-emblem]');

let W = 1;
let H = 1;
let current = 0;

function resize() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  render(current);
}

function render(p) {
  current = p;
  const xc = W / 2;
  const maxGap = xc + GAP_MARGIN;
  const fall = H * OPEN_FALL;
  const ys = p * (H + fall); // slider travel; past H at the end so every row is open
  const gapAt = (y) => (y >= ys ? 0 : maxGap * Math.pow(Math.min(1, (ys - y) / fall), 0.85));

  // Cloth halves: rigid panels whose inner edges follow the open wedge.
  const step = 14;
  let dl = `M0 0 L${(xc - gapAt(0)).toFixed(1)} 0`;
  let dr = `M${W} 0 L${(xc + gapAt(0)).toFixed(1)} 0`;
  for (let y = step; y < H; y += step) {
    dl += ` L${(xc - gapAt(y)).toFixed(1)} ${y}`;
    dr += ` L${(xc + gapAt(y)).toFixed(1)} ${y}`;
  }
  dl += ` L${(xc - gapAt(H)).toFixed(1)} ${H} L0 ${H} Z`;
  dr += ` L${(xc + gapAt(H)).toFixed(1)} ${H} L${W} ${H} Z`;
  halfL.setAttribute('d', dl);
  halfR.setAttribute('d', dr);

  // Interlocking teeth: two phase-shifted zigzag ribbons riding each edge.
  const half = TOOTH_PITCH / 2;
  const saw = (y) => 1 - Math.abs((((y / TOOTH_PITCH) % 1) * 2) - 1);
  let tl = '';
  let tr = '';
  for (let y = 0; y <= H; y += half) {
    const g = gapAt(y);
    tl += `${tl ? 'L' : 'M'}${(xc - g + (0.18 + 0.82 * saw(y)) * TOOTH_DEPTH).toFixed(1)} ${y.toFixed(1)}`;
    tr += `${tr ? 'L' : 'M'}${(xc + g - (0.18 + 0.82 * saw(y + half)) * TOOTH_DEPTH).toFixed(1)} ${y.toFixed(1)}`;
  }
  teethL.setAttribute('d', tl);
  teethR.setAttribute('d', tr);

  const sy = Math.max(64, Math.min(ys - 10, H + 130));
  slider.setAttribute('transform', `translate(${xc.toFixed(1)} ${sy.toFixed(1)})`);
  emblem.setAttribute('opacity', Math.max(0, 1 - p * 3.4).toFixed(2));
}

resize();

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    render(self.progress);
  },
});

window.addEventListener('resize', resize);
