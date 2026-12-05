/**
 * Velocity-coupled marquee.
 *
 * Two giant type bands drift on their own. Scroll velocity is sampled every tick, smoothed with
 * an exponential filter and multiplied into each band's speed. The bands base in opposite
 * directions, so scrolling down launches one forward and runs the other in reverse, and
 * scrolling back up swaps their roles — all easing smoothly through the filter.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BASE_A = 90; // px/s: band one's own drift (negative runs the other way)
const BASE_B = -70; // px/s: band two's own drift
const VELOCITY_GAIN = 0.55; // smoothed scroll px/s multiplied into band speed
const MAX_VELOCITY = 2400; // clamp on the smoothed scroll velocity
const SMOOTHING = 3.2; // 1/s: higher commits to the scroll's direction faster
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';

const bands = [
  { inner: document.querySelector('[data-row-a] .inner'), base: BASE_A },
  { inner: document.querySelector('[data-row-b] .inner'), base: BASE_B },
].map((band) => ({ ...band, x: 0, w: 1 }));

const measure = () => {
  bands.forEach((band) => {
    band.w = Math.max(1, band.inner.firstElementChild.offsetWidth);
  });
};
measure();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
window.addEventListener('resize', measure);

const wrap = (n, m) => ((n % m) + m) % m;
let lastY = window.scrollY;
let smooth = 0;

gsap.ticker.add((time, deltaMS) => {
  const dt = Math.min(0.05, Math.max(deltaMS, 1) / 1000);
  const y = window.scrollY;
  const velocity = (y - lastY) / Math.max(dt, 1 / 240);
  lastY = y;
  smooth += (velocity - smooth) * (1 - Math.exp(-dt * SMOOTHING));
  const drive = gsap.utils.clamp(-MAX_VELOCITY, MAX_VELOCITY, smooth) * VELOCITY_GAIN;
  bands.forEach((band) => {
    band.x = wrap(band.x - (band.base + drive) * dt, band.w);
    band.inner.style.transform = `translate3d(${-band.x}px, 0, 0)`;
  });
});
