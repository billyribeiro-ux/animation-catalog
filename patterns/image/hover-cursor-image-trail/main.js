/**
 * Cursor image trail. A pool of bordered prints is reused: every time the pointer moves far
 * or fast enough, the next print in the pool is placed under the pointer with a fresh image,
 * pops in with a slight tilt, holds, then drifts down and fades. Recent prints stack on top,
 * so a moving pointer leaves a trail of images over the gallery.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const POOL = 16; // prints in the recycling pool
const GAP_DIST = 70; // minimum pointer travel, px, between two prints
const GAP_TIME = 0.1; // minimum seconds between two prints while moving
const POP = 0.28; // seconds a print takes to pop in
const HOLD = 0.42; // seconds a print stays put before it drifts away
const DRIFT = 0.85; // seconds the fade-and-drift takes
const TILT = 9; // maximum random tilt, degrees
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const trail = document.querySelector('[data-trail]');

const IMAGES = [
  '/assets/abstract-01.jpg',
  '/assets/abstract-02.jpg',
  '/assets/abstract-03.jpg',
  '/assets/abstract-04.jpg',
  '/assets/abstract-05.jpg',
  '/assets/abstract-06.jpg',
  '/assets/abstract-07.jpg',
  '/assets/abstract-08.jpg',
];

const pool = [];
for (let i = 0; i < POOL; i++) {
  const el = document.createElement('div');
  el.className = 'print';
  trail.appendChild(el);
  pool.push({ el, tween: null });
}

let next = 0;
let stack = 0;
let imageIndex = 0;
let last = { x: -10000, y: 0, t: 0 };

function spawn(x, y) {
  const item = pool[next];
  next = (next + 1) % POOL;
  if (item.tween) item.tween.kill();

  const el = item.el;
  el.style.backgroundImage = `url(${IMAGES[imageIndex]})`;
  imageIndex = (imageIndex + 1) % IMAGES.length;
  el.style.zIndex = String(++stack);

  gsap.set(el, {
    x: x - el.offsetWidth / 2,
    y: y - el.offsetHeight / 2,
    rotation: gsap.utils.random(-TILT, TILT),
    scale: 0.55,
    opacity: 0,
  });
  item.tween = gsap
    .timeline()
    .to(el, { scale: 1, opacity: 1, duration: POP, ease: 'power2.out' })
    .to(el, { y: '-=26', opacity: 0, scale: 1.07, duration: DRIFT, ease: 'power1.in' }, HOLD);
}

hero.addEventListener('pointermove', (event) => {
  const now = performance.now() / 1000;
  const moved = Math.hypot(event.clientX - last.x, event.clientY - last.y);
  if (moved < GAP_DIST && now - last.t < GAP_TIME) return;
  last = { x: event.clientX, y: event.clientY, t: now };
  spawn(event.clientX, event.clientY);
});
