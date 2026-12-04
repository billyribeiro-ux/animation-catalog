/**
 * Frosted glass refraction. The card tilts toward the pointer while a pre-blurred copy of
 * the backdrop art, painted once to a canvas, slides inside the glass like refracted colour.
 * A specular streak and four chromatic edge lights follow the tilt so the pane reads as
 * thick glass splitting a beam.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_YAW = 9;        // deg the card yaws with the pointer
const MAX_PITCH = 7;      // deg the card pitches
const REFRACT_X = 26;     // px the internal colour field slides horizontally
const REFRACT_Y = 18;     // px it slides vertically
const STREAK_TRAVEL = 74; // px the specular streak sweeps
const EDGE_GAIN = 0.75;   // how strongly an edge lights up with tilt
const EASE = 0.1;         // follow lerp per frame
// ---------------------------------------------------------------------------------------------

const glass = document.querySelector('[data-glass]');
const canvas = document.querySelector('[data-refract]');
const streak = document.querySelector('[data-streak]');
const edges = {};
document.querySelectorAll('[data-edge]').forEach((el) => {
  edges[el.dataset.edge] = el;
});
const blobs = [
  { el: document.querySelector('.blob-a'), fx: -22, fy: -14 },
  { el: document.querySelector('.blob-b'), fx: -12, fy: -8 },
  { el: document.querySelector('.blob-c'), fx: -16, fy: -10 },
];

const img = new Image();
img.src = '/assets/abstract-05.jpg';

function paintRefract() {
  const w = glass.clientWidth || 1;
  const h = glass.clientHeight || 1;
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight) * 1.5;
  const dw = img.naturalWidth * s;
  const dh = img.naturalHeight * s;
  g.filter = 'blur(22px) saturate(1.5) brightness(1.14)';
  g.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  g.filter = 'none';
}
img.onload = paintRefract;
window.addEventListener('resize', () => {
  if (img.complete && img.naturalWidth) paintRefract();
});

let nx = 0;
let ny = 0;
let sx = 0;
let sy = 0;

function steer(event) {
  const r = glass.getBoundingClientRect();
  nx = Math.max(-1, Math.min(1, (event.clientX - (r.left + r.width / 2)) / (r.width / 2)));
  ny = Math.max(-1, Math.min(1, (event.clientY - (r.top + r.height / 2)) / (r.height / 2)));
}
window.addEventListener('pointermove', steer);

function frame() {
  sx += (nx - sx) * EASE;
  sy += (ny - sy) * EASE;
  glass.style.transform = `rotateY(${(sx * MAX_YAW).toFixed(2)}deg) rotateX(${(-sy * MAX_PITCH).toFixed(2)}deg)`;
  canvas.style.transform = `translate(${(-sx * REFRACT_X).toFixed(1)}px, ${(-sy * REFRACT_Y).toFixed(1)}px) scale(1.08)`;
  streak.style.transform = `translateX(${(sx * STREAK_TRAVEL).toFixed(1)}px)`;
  edges.top.style.opacity = (0.15 + Math.max(0, sy) * EDGE_GAIN).toFixed(3);
  edges.bottom.style.opacity = (0.15 + Math.max(0, -sy) * EDGE_GAIN).toFixed(3);
  edges.left.style.opacity = (0.12 + Math.max(0, sx) * EDGE_GAIN).toFixed(3);
  edges.right.style.opacity = (0.12 + Math.max(0, -sx) * EDGE_GAIN).toFixed(3);
  for (const b of blobs) {
    b.el.style.transform = `translate(${(sx * b.fx).toFixed(1)}px, ${(sy * b.fy).toFixed(1)}px)`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
