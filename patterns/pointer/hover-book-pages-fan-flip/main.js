/**
 * Page fan. The spread holds a stack of leaves hinged at the spine; a single "fan" value,
 * driven by the pointer's distance from the spine, is unrolled across the stack — leaf i
 * rotates through the part of a 180° flip that belongs to it, so extra pointer travel flips
 * earlier leaves flat and lifts the next ones mid-air. Each face carries a printed plate,
 * and the whole book leans gently toward the pointer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LEAVES = 6; // loose leaves in the stack
const SPACING = 30; // degrees of unroll each leaf gets before the next starts
const FAN_START = 0.12; // pointer position across the book where the fan begins
const FAN_END = 1.08; // pointer position where the fan is fully unrolled
const FOLLOW = 0.12; // fraction of remaining fan covered each frame
const LEAN = 8; // max degrees the book leans toward the pointer
// ---------------------------------------------------------------------------------------------

const PLATES = [
  { img: '/assets/abstract-02.jpg', cap: 'Plate I — concentric garden, ink & rust' },
  { img: '/assets/abstract-07.jpg', cap: 'Plate II — orchard ellipses, three greens' },
  { img: '/assets/abstract-05.jpg', cap: 'Plate III — dune survey, four strata' },
  { img: '/assets/abstract-03.jpg', cap: 'Plate IV — stripe field, rust on cream' },
  { img: '/assets/abstract-01.jpg', cap: 'Plate V — mesh study, dusk' },
  { img: '/assets/abstract-04.jpg', cap: 'Plate VI — halftone sun, fading' },
];

const book = document.querySelector('[data-book]');
const stack = document.querySelector('[data-stack]');

const leaves = PLATES.map((plate, i) => {
  const leaf = document.createElement('div');
  leaf.className = 'leaf';
  leaf.style.zIndex = String(LEAVES - i);
  leaf.innerHTML = `
    <div class="face front">
      <span class="head">Field Atlas · ${String(i + 1).padStart(2, '0')}</span>
      <span class="folio">${String(i + 1).padStart(2, '0')}</span>
    </div>
    <div class="face back">
      <div class="plate-img" style="background-image:url('${plate.img}')"></div>
      <p class="plate-cap">${plate.cap}</p>
    </div>`;
  stack.appendChild(leaf);
  return leaf;
});

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const map = (v, a, b, c, d) => c + ((v - a) * (d - c)) / (b - a);

let px = window.innerWidth / 2;
let py = window.innerHeight / 2;
let fan = 0;
let leanX = 0;
let leanY = 0;

window.addEventListener('pointermove', (event) => {
  px = event.clientX;
  py = event.clientY;
});

function frame() {
  const rect = book.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const across = (px - rect.left) / rect.width;
  const target = clamp(map(across, FAN_START, FAN_END, 0, 1), 0, 1);
  fan += (target - fan) * FOLLOW;

  const total = LEAVES * SPACING + 180;
  leaves.forEach((leaf, i) => {
    const angle = clamp(fan * total - i * SPACING, 0, 180);
    // A hair of curl: each leaf rides slightly ahead of a flat rotation.
    const curl = Math.sin((angle / 180) * Math.PI) * 6;
    leaf.style.transform = `rotateY(${(-angle - curl).toFixed(2)}deg)`;
  });

  const tx = clamp(((px - cx) / window.innerWidth) * LEAN * 2, -LEAN, LEAN);
  const tY = clamp(((cy - py) / window.innerHeight) * LEAN * 2, -LEAN, LEAN);
  leanX += (tx - leanX) * 0.08;
  leanY += (tY - leanY) * 0.08;
  book.style.transform = `rotateX(${(-leanY).toFixed(2)}deg) rotateY(${leanX.toFixed(2)}deg)`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
