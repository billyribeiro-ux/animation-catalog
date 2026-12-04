/**
 * Blur focus strip. A row of prints sits slightly soft at rest; a Gaussian field around the
 * pointer sharpens the print under the hand and blurs the rest in proportion to their
 * distance, so focus travels down the strip as a smooth wave. Each card lerps its own focus
 * value toward the field, which keeps the movement frame-rate independent.
 */

// --- Tunables ---------------------------------------------------------------------------------
const REST_BLUR = 2.2;  // px of blur when the pointer is away from the strip
const EDGE_BLUR = 5.5;  // px of blur for the print farthest from the hand
const REACH = 300;      // px of distance over which focus falls off
const Y_WEIGHT = 0.55;  // how much vertical distance counts against horizontal
const FOLLOW = 8;       // per-second lerp rate of each card's focus
// ---------------------------------------------------------------------------------------------

const strip = document.querySelector('[data-strip]');
const readout = document.querySelector('[data-readout]');

const cards = [...document.querySelectorAll('[data-card]')].map((el) => ({
  el,
  name: el.dataset.name,
  frame: el.querySelector('.frame'),
  img: el.querySelector('img'),
  cap: el.querySelector('figcaption'),
  x: 0,
  y: 0,
  f: 0,
}));

function measure() {
  for (const c of cards) {
    const r = c.el.getBoundingClientRect();
    c.x = r.left + r.width / 2;
    c.y = r.top + r.height / 2;
  }
}
measure();
window.addEventListener('resize', measure);

let tx = -4000;
let ty = -4000;
window.addEventListener('pointermove', (event) => {
  tx = event.clientX;
  ty = event.clientY;
});

let last = performance.now();
let lastName = null;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const step = Math.min(1, dt * FOLLOW);
  const band = strip.getBoundingClientRect();
  const onStrip = ty > band.top - 140 && ty < band.bottom + 140;

  let best = null;
  let bestF = 0;
  for (const c of cards) {
    const dx = c.x - tx;
    const dy = (c.y - ty) * Y_WEIGHT;
    const t = Math.exp(-((dx * dx + dy * dy) / (REACH * REACH)));
    const target = onStrip ? t : 0;
    c.f += (target - c.f) * step;
    const blur = (1 - c.f) * (onStrip ? EDGE_BLUR : REST_BLUR);
    const gray = (1 - c.f) * 0.7;
    const bright = 0.78 + 0.22 * c.f;
    c.img.style.filter = `blur(${blur.toFixed(2)}px) grayscale(${gray.toFixed(2)}) brightness(${bright.toFixed(2)})`;
    c.img.style.transform = `scale(${(1 + 0.045 * c.f).toFixed(4)})`;
    c.cap.style.opacity = (0.5 + 0.5 * c.f).toFixed(3);
    if (c.f > bestF) {
      bestF = c.f;
      best = c;
    }
  }

  if (best && best.name !== lastName) {
    lastName = best.name;
    readout.textContent = `in focus — ${best.name}`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
