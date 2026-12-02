/**
 * Pendulum swing. Each word hangs from a pivot above it; a damped spring simulation swings
 * words away from the pointer as it sweeps across the poster and lets them settle through
 * decaying oscillation. A faint ambient sway keeps the poster alive while the pointer stays
 * on it, so the motion winds down gently instead of stopping dead.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 1.25; // seconds per full swing at small amplitude
const ZETA = 0.12; // damping ratio; lower swings longer before settling
const KICK = 5; // impulse strength from a pointer pass
const REACH = 130; // px of vertical reach for the impulse falloff
const AMBIENT = 0.9; // degrees of ambient sway while the pointer is on the poster
// ---------------------------------------------------------------------------------------------

const poster = document.querySelector('[data-poster]');
const words = [...document.querySelectorAll('[data-line] .w')].map((el) => ({
  el,
  a: 0,
  v: 0,
  set: gsap.quickSetter(el, 'rotation', 'deg'),
}));

const OMEGA = (Math.PI * 2) / PERIOD;
const K = OMEGA * OMEGA;
const C = 2 * ZETA * OMEGA;
const clamp = gsap.utils.clamp(-9, 9);

let hovered = false;

poster.addEventListener('pointermove', (event) => {
  const box = poster.getBoundingClientRect();
  const px = event.clientX - box.left;
  const py = event.clientY - box.top;
  words.forEach((word) => {
    const r = word.el.getBoundingClientRect();
    const dx = (px - (r.left - box.left + r.width / 2)) / box.width;
    const dy = py - (r.top - box.top);
    const falloff = Math.exp(-((dy / REACH) ** 2));
    word.v = clamp(word.v - dx * KICK * falloff * 0.35);
  });
});

poster.addEventListener('pointerenter', () => {
  hovered = true;
  words.forEach((word, i) => {
    word.v += (i % 2 ? -1 : 1) * 1.1;
  });
});
poster.addEventListener('pointerleave', () => {
  hovered = false;
});

let last = 0;
function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = Math.min(0.033, t - last || 0.016);
  last = t;
  words.forEach((word, i) => {
    word.v += (-K * word.a - C * word.v) * dt;
    word.a += word.v * dt;
    const sway = hovered ? Math.sin(t * 1.5 + i * 1.1) * AMBIENT : 0;
    word.set(word.a * (180 / Math.PI) + sway);
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
