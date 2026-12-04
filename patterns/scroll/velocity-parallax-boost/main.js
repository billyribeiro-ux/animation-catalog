/**
 * Velocity parallax boost. A pinned hero holds three planes — a landscape backdrop, an
 * image card and the headline — each translated by scroll progress times its own depth
 * rate. A fast-attack, slow-release velocity reading multiplies every offset, so the
 * planes blow apart while the page is flung and ease back into their calibrated depths
 * as the scroll settles.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BASE_DRIFT = 20; // px of drift for the slowest plane
const TRAVEL = 200; // extra px of drift at depth rate 1
const BOOST = 1.4; // extra separation multiplier at full momentum
const RISE = 0.07; // seconds for the boost to snap in
const FALL = 0.6; // seconds for the boost to release
const V_MAX = 3200; // px/s that reads as full momentum
const ATTACK = 0.05; // seconds to pick up a scroll burst
const RELEASE = 0.7; // seconds for the burst reading to decay
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const boostEl = document.querySelector('[data-boost]');
const layers = [...document.querySelectorAll('[data-layer]')].map((el) => ({
  el,
  rate: Number(el.dataset.rate),
}));

let velocity = 0;
let lastY = window.scrollY;
let lastNow = performance.now();
let boost = 1;
let shownBoost = '';

function frame(now) {
  const dt = Math.min(0.12, Math.max(0.002, (now - lastNow) / 1000));
  lastNow = now;
  const y = window.scrollY;
  const inst = (y - lastY) / dt;
  lastY = y;
  const tau = Math.abs(inst) > Math.abs(velocity) ? ATTACK : RELEASE;
  velocity += (inst - velocity) * (1 - Math.exp(-dt / tau));

  const strength = Math.min(1, Math.abs(velocity) / V_MAX);
  const target = 1 + strength * BOOST;
  boost += (target - boost) * (1 - Math.exp(-dt / (target > boost ? RISE : FALL)));

  const range = Math.max(1, hero.offsetHeight - window.innerHeight);
  const p = Math.min(1, Math.max(0, y / range));
  for (const layer of layers) {
    const drift = p * (BASE_DRIFT + layer.rate * TRAVEL) * boost;
    layer.el.style.transform = `translate3d(0, ${(-drift).toFixed(1)}px, 0)`;
  }

  const label = `×${boost.toFixed(2)}`;
  if (label !== shownBoost) {
    boostEl.textContent = label;
    shownBoost = label;
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
