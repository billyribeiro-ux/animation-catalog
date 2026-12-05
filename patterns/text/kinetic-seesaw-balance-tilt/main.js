/**
 * Seesaw balance tilt. Two headline lines sit on a plank pivoted on a fulcrum. An invisible
 * weight hops word by word; each word's share of the torque pulls the plank toward its side,
 * and an underdamped spring turns that torque into a tilt that overshoots and bounces back
 * as the load moves on. The weighted word itself dips and warms so the eye can find the load.
 */
// --- Tunables ---------------------------------------------------------------------------------
const HOLD = 0.62;    // seconds the weight spends on one word
const MAX_TILT = 4.2; // degrees of tilt per unit of net torque
const SPRING_K = 30;  // plank spring stiffness
const DAMP_ZETA = 0.26; // damping ratio; the low value gives the rebalancing bounce
const HEAVY = 1.15;   // torque share of the weighted word
const REST = [241, 231, 214]; // word colour at rest
const WARM = [232, 161, 60];  // word colour when weighted
// ---------------------------------------------------------------------------------------------

const plank = document.querySelector('[data-plank]');
const words = [...document.querySelectorAll('[data-w]')];
const readout = document.querySelector('[data-readout]');

// Fixed idle masses give each word a permanent, deterministic share of the torque.
const idle = words.map((_, i) => 0.24 + 0.18 * (((i * 2.4) % 1)));
const mix = words.map(() => 0);
let centers = [];

function measure() {
  const box = plank.getBoundingClientRect();
  const half = box.width / 2;
  centers = words.map((el) => {
    const r = el.getBoundingClientRect();
    return (r.left + r.width / 2 - (box.left + box.width / 2)) / half;
  });
}

const STEP = 1 / 240;
const clampT = (v) => (v < -1.9 ? -1.9 : v > 1.9 ? 1.9 : v);

function render(nowSec, dt) {
  const active = Math.floor(nowSec / HOLD) % words.length;
  // The weighted word eases in and out so the load settles rather than teleporting.
  const rate = 1 - Math.exp(-dt * 9);
  words.forEach((_, i) => {
    const target = i === active ? 1 : 0;
    mix[i] += (target - mix[i]) * rate;
  });

  const steps = Math.max(1, Math.min(48, Math.ceil(dt / STEP)));
  const h = dt / steps;
  let angle = plankState.a;
  let vel = plankState.v;
  const c = 2 * DAMP_ZETA * Math.sqrt(SPRING_K);
  for (let s = 0; s < steps; s++) {
    let torque = 0;
    words.forEach((_, i) => {
      torque += (idle[i] + HEAVY * mix[i]) * centers[i];
    });
    const target = clampT(torque) * MAX_TILT;
    vel += (SPRING_K * (target - angle) - c * vel) * h;
    angle += vel * h;
  }
  plankState.a = angle;
  plankState.v = vel;

  plank.style.transform = 'rotate(' + angle.toFixed(3) + 'deg)';
  words.forEach((el, i) => {
    const m = mix[i];
    el.style.transform = 'translateY(' + (3.5 * m).toFixed(2) + 'px) scale(' + (1 - 0.05 * m).toFixed(4) + ')';
    const col = REST.map((v, k) => Math.round(v + (WARM[k] - v) * m));
    el.style.color = 'rgb(' + col[0] + ',' + col[1] + ',' + col[2] + ')';
  });

  const sign = angle < 0 ? '−' : '+';
  const label = 'TILT ' + sign + Math.abs(angle).toFixed(1).padStart(4, '0') + '°';
  if (label !== lastLabel) {
    readout.textContent = label;
    lastLabel = label;
  }
}

const plankState = { a: 0, v: 0 };
let lastLabel = '';

document.fonts.ready.then(() => {
  measure();
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (dt > 0) render(now / 1000, dt);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
});

window.addEventListener('resize', measure);
