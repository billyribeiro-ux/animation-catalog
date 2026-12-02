/**
 * Hover crosshair zoom. Over a plate, two hairlines follow the pointer and carry coordinate
 * chips along rulers at the top and left edges. A circular loupe trails slightly behind,
 * showing the same picture enlarged and kept in register with the point beneath it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ZOOM = 2.6; // magnification inside the loupe
const LOUPE = 180; // loupe diameter, in pixels
const LINES_FOLLOW = 0.25; // seconds the crosshair takes to reach the pointer
const LOUPE_FOLLOW = 0.5; // seconds the loupe takes to reach the pointer
const ENTER = 0.7; // seconds the loupe takes to arrive at full size
// ---------------------------------------------------------------------------------------------

const scope = document.querySelector('[data-scope]');
const lineX = document.querySelector('[data-line-x]');
const lineY = document.querySelector('[data-line-y]');
const loupe = document.querySelector('[data-loupe]');
const loupeImage = document.querySelector('[data-loupe-image]');
const outX = document.querySelector('[data-x]');
const outY = document.querySelector('[data-y]');
const guides = [lineX, lineY, loupe];

// The loupe's picture is the plate at ZOOM times its size, so its crop matches exactly.
let width = 0;
let height = 0;
const measure = () => {
  ({ width, height } = scope.getBoundingClientRect());
  loupeImage.style.width = `${width * ZOOM}px`;
  loupeImage.style.height = `${height * ZOOM}px`;
};

// One quickTo per moving part; the loupe and its picture share a duration so they stay registered.
const follow = (target, property, duration) => gsap.quickTo(target, property, { duration, ease: 'power3' });
const lineToX = follow(lineX, 'x', LINES_FOLLOW);
const lineToY = follow(lineY, 'y', LINES_FOLLOW);
const loupeToX = follow(loupe, 'x', LOUPE_FOLLOW);
const loupeToY = follow(loupe, 'y', LOUPE_FOLLOW);
const imageToX = follow(loupeImage, 'x', LOUPE_FOLLOW);
const imageToY = follow(loupeImage, 'y', LOUPE_FOLLOW);

// x and y are the pointer's place inside the plate, in pixels from its top-left corner.
const moveTo = (x, y) => {
  lineToX(x);
  lineToY(y);
  loupeToX(x);
  loupeToY(y);
  // The point under the pointer sits at the centre of the loupe.
  imageToX(LOUPE / 2 - x * ZOOM);
  imageToY(LOUPE / 2 - y * ZOOM);
  outX.textContent = (x / width).toFixed(3);
  outY.textContent = (1 - y / height).toFixed(3);
};

const local = (event) => {
  const rect = scope.getBoundingClientRect();
  return [event.clientX - rect.left, event.clientY - rect.top];
};

scope.addEventListener('pointerenter', (event) => {
  const [x, y] = local(event);
  // Arrive where the pointer entered rather than gliding in from the middle.
  gsap.set([lineX, loupe], { x });
  gsap.set([lineY, loupe], { y });
  gsap.set(loupeImage, { x: LOUPE / 2 - x * ZOOM, y: LOUPE / 2 - y * ZOOM });
  moveTo(x, y);
  gsap.to(guides, { autoAlpha: 1, duration: 0.3 });
  gsap.fromTo(loupe, { scale: 0.55 }, { scale: 1, duration: ENTER, ease: 'power3.out' });
});
scope.addEventListener('pointermove', (event) => moveTo(...local(event)));
scope.addEventListener('pointerleave', () => gsap.to(guides, { autoAlpha: 0, duration: 0.35 }));

// Centre the hidden guides so they fade in sensibly on touch screens.
measure();
moveTo(width / 2, height / 2);
window.addEventListener('resize', () => {
  measure();
  moveTo(width / 2, height / 2);
});
