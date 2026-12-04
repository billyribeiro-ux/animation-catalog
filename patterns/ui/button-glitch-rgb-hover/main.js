/**
 * RGB-split glitch button.
 *
 * While the pointer is over the button, red and cyan copies of the label jitter in random
 * sliced bands around the clean label under an envelope that rises fast and decays out;
 * pointer travel re-arms the burst and a click fires one hard snap with a scale punch.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RISE = 0.1; // seconds to full intensity
const HOLD_END = 0.72; // seconds the burst holds before decaying
const END = 1.05; // seconds until the label is clean again
const MAX_OFFSET = 5; // px of slice offset at full intensity
const REARM_DISTANCE = 30; // pointer travel in px that re-arms the burst
const SLICE_MIN = 18; // thinnest slice band, % of the label height
const SLICE_MAX = 52; // thickest slice band, % of the label height
const SLICE_ODDS = 0.82; // share of ticks that clip the label into a band
const SNAP_OFFSET = 7; // px of the single hard split on click
// ---------------------------------------------------------------------------------------------

const button = document.querySelector('[data-glitch]');
const chans = [...document.querySelectorAll('[data-glitch] .chan')];

let t0 = -1;
let clickT0 = -1e9;
let active = false;
let lastX = 0;
let lastY = 0;

const band = () => {
  const top = Math.random() * 58;
  const height = SLICE_MIN + Math.random() * (SLICE_MAX - SLICE_MIN);
  return `inset(${top.toFixed(1)}% 0% ${(100 - top - height).toFixed(1)}% 0%)`;
};

const tick = () => {
  const now = performance.now();
  const s = (now - t0) / 1000;
  if (s >= END + 0.08) {
    active = false;
    gsap.ticker.remove(tick);
    chans.forEach((chan) => gsap.set(chan, { x: 0, y: 0, opacity: 0, clipPath: 'inset(0% 0% 0% 0%)' }));
    return;
  }
  const snapping = now - clickT0 < 160;
  const env = s < RISE ? s / RISE : s < HOLD_END ? 1 : Math.max(0, 1 - (s - HOLD_END) / (END - HOLD_END));
  const amp = env * env * MAX_OFFSET;
  chans.forEach((chan, index) => {
    const dir = index === 0 ? -1 : 1;
    if (snapping) {
      gsap.set(chan, { x: dir * SNAP_OFFSET, y: 0, opacity: 1, clipPath: 'inset(0% 0% 0% 0%)' });
    } else {
      gsap.set(chan, {
        x: dir * amp * (0.5 + Math.random()),
        y: amp * (Math.random() - 0.5),
        opacity: env * 0.9,
        clipPath: Math.random() < SLICE_ODDS ? band() : 'inset(0% 0% 0% 0%)',
      });
    }
  });
};

const burst = () => {
  t0 = performance.now();
  if (!active) {
    active = true;
    gsap.ticker.add(tick);
  }
};

button.addEventListener('pointerenter', (event) => {
  lastX = event.clientX;
  lastY = event.clientY;
  burst();
});

button.addEventListener('pointermove', (event) => {
  if (Math.hypot(event.clientX - lastX, event.clientY - lastY) < REARM_DISTANCE) return;
  lastX = event.clientX;
  lastY = event.clientY;
  burst();
});

button.addEventListener('pointerleave', () => {
  if (active) t0 = performance.now() - (END - 0.22) * 1000;
});

button.addEventListener('click', () => {
  clickT0 = performance.now();
  burst();
  gsap
    .timeline()
    .fromTo(button, { scale: 1 }, { scale: 0.94, duration: 0.07, ease: 'power2.in' })
    .to(button, { scale: 1, duration: 0.32, ease: 'back.out(3)' });
});
