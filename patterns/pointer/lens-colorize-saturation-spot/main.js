/**
 * Saturation lens. Two identical layers stack: the lower one carries a grayscale filter, the
 * upper one is full colour and is masked by a soft radial gradient parked at CSS variables.
 * The script only moves those variables, so the colour spot chases the pointer with a little
 * lag while a faint ring traces its rim.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LENS = 200;     // px radius of the colour spot
const LERP = 0.12;    // how fast the lens chases the pointer, per 60fps frame
const BREATHE = 0.07; // amplitude of the idle radius breathing
const WOBBLE = 12;    // px of slow idle drift, so the spot never fully rests
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const color = document.querySelector('[data-color]');
const ring = document.querySelector('[data-ring]');

let tx = window.innerWidth * 0.5;
let ty = window.innerHeight * 0.42;
let cx = tx;
let cy = ty;

window.addEventListener('pointermove', (event) => {
  tx = event.clientX;
  ty = event.clientY;
});

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const k = 1 - Math.pow(1 - LERP, dt * 60);
  cx += (tx - cx) * k;
  cy += (ty - cy) * k;

  const t = now / 1000;
  const r = LENS * (1 + BREATHE * Math.sin(t * 1.3));
  const rx = cx + Math.sin(t * 0.5) * WOBBLE * 0.6;
  const ry = cy + Math.cos(t * 0.42) * WOBBLE * 0.5;

  color.style.setProperty('--mx', `${rx.toFixed(1)}px`);
  color.style.setProperty('--my', `${ry.toFixed(1)}px`);
  color.style.setProperty('--r', `${r.toFixed(1)}px`);

  const d = r * 1.04;
  ring.style.width = `${d.toFixed(1)}px`;
  ring.style.height = `${d.toFixed(1)}px`;
  ring.style.transform = `translate3d(${(rx - d / 2).toFixed(1)}px, ${(ry - d / 2).toFixed(1)}px, 0)`;
  ring.style.opacity = (0.55 + 0.2 * Math.sin(t * 1.3)).toFixed(3);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
