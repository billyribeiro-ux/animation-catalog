/**
 * Spotlight Stencil Words: two registered editorial typography layers sit on top of
 * one another—near-black ink below, crisp white above—while a soft circular radial
 * CSS mask glides smoothly with the pointer to reveal the illuminated text.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPOTLIGHT_RADIUS = 250; // px outer feather radius of the cursor spotlight
const FOLLOW_RATE = 11; // exponential smoothing speed for beam travel
const REST_FRAC = { x: 0.26, y: 0.21 }; // resting beam position before pointer enters
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const beamEl = document.querySelector('[data-beam]');
const reticle = document.querySelector('[data-reticle]');

let width = Math.max(1, stage.clientWidth);
let height = Math.max(1, stage.clientHeight);
const target = { x: width * REST_FRAC.x, y: height * REST_FRAC.y };
const current = { x: target.x, y: target.y };
let pointerActive = false;

stage.style.setProperty('--radius', `${SPOTLIGHT_RADIUS}px`);

function syncDOM() {
  stage.style.setProperty('--mx', `${current.x.toFixed(1)}px`);
  stage.style.setProperty('--my', `${current.y.toFixed(1)}px`);
  reticle.style.transform = `translate3d(${current.x.toFixed(1)}px, ${current.y.toFixed(1)}px, 0)`;
  const px = String(Math.round(current.x)).padStart(4, '0');
  const py = String(Math.round(current.y)).padStart(4, '0');
  beamEl.textContent = `X ${px} · Y ${py}`;
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  if (!pointerActive) {
    target.x = width * REST_FRAC.x;
    target.y = height * REST_FRAC.y;
    current.x = target.x;
    current.y = target.y;
    syncDOM();
  }
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  target.x = event.clientX - rect.left;
  target.y = event.clientY - rect.top;
  pointerActive = true;
});

stage.addEventListener('pointerleave', () => {
  pointerActive = false;
  target.x = width * REST_FRAC.x;
  target.y = height * REST_FRAC.y;
});

new ResizeObserver(resize).observe(stage);
resize();
syncDOM();

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.25, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const blend = 1 - Math.exp(-FOLLOW_RATE * dt);
  current.x += (target.x - current.x) * blend;
  current.y += (target.y - current.y) * blend;
  syncDOM();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
