/**
 * Hardcover book tilt. The book is a real CSS 3D box: front and back covers, a cloth spine,
 * a page-edge block and a top face. At rest it shows a sliver of the page fore-edge; on
 * hover it swings open toward the spine (positive rotateY brings the left face forward) and
 * continues to lean with the pointer, while a soft highlight tracks the cursor across the
 * cover cloth and the floor shadow slides with the swing.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const REST_Y = -10; // deg at rest: a sliver of the page fore-edge
const REST_X = 3;   // deg at rest
const OPEN_Y = 34;  // deg the book opens toward the spine on hover
const SWING = 6;    // extra deg of open following the pointer
const TILT = 7;     // deg of up/down lean following the pointer
const FOLLOW = 0.9; // seconds the book takes to catch up
// ----------------------------------------------------------------------------------------------

const shelf = document.querySelector('[data-shelf]');
const book = document.querySelector('[data-book]');
const floorEl = document.querySelector('[data-floor]');
const cglare = document.querySelector('[data-cglare]');

const rotX = gsap.quickTo(book, 'rotationX', { duration: FOLLOW, ease: 'power3.out' });
const rotY = gsap.quickTo(book, 'rotationY', { duration: FOLLOW, ease: 'power3.out' });
const floorX = gsap.quickTo(floorEl, 'x', { duration: FOLLOW, ease: 'power3.out' });
const glareX = gsap.quickSetter(cglare, 'x', 'px');
const glareY = gsap.quickSetter(cglare, 'y', 'px');

gsap.set(book, { rotationY: REST_Y, rotationX: REST_X });

let hovered = false;
let bounds = null;
const measure = () => {
  bounds = shelf.getBoundingClientRect();
};
measure();
window.addEventListener('resize', measure);

shelf.addEventListener('pointerenter', () => {
  hovered = true;
});
shelf.addEventListener('pointerleave', () => {
  hovered = false;
  rotY(REST_Y);
  rotX(REST_X);
  floorX(0);
  cglare.style.opacity = '0';
});

window.addEventListener('pointermove', (event) => {
  if (!bounds) return;
  const nx = gsap.utils.clamp(-1, 1, ((event.clientX - bounds.left) / bounds.width) * 2 - 1);
  const ny = gsap.utils.clamp(-1, 1, ((event.clientY - bounds.top) / bounds.height) * 2 - 1);
  const open = hovered ? OPEN_Y + nx * SWING : REST_Y;
  rotY(open);
  rotX(hovered ? REST_X - ny * TILT : REST_X);
  floorX(-open * 0.9);

  // A soft highlight follows the cursor across the cover cloth.
  const box = book.getBoundingClientRect();
  const gx = event.clientX - (box.left + box.width / 2);
  const gy = event.clientY - (box.top + box.height / 2);
  glareX(gsap.utils.clamp(-160, 160, gx * 0.35));
  glareY(gsap.utils.clamp(-180, 180, gy * 0.3));
  const d = Math.sqrt(gx * gx + gy * gy);
  cglare.style.opacity = String(Math.max(0, 0.55 - d / 420));
});
