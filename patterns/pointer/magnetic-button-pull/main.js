/**
 * Magnetic button. Inside a reach radius the CTA drifts toward the pointer while its inner
 * label and arrow chase at successively higher ratios — a parallax pull with no 3D — and
 * the whole assembly springs back elastically when the pointer leaves. Pull is eased with
 * a smoothstep so the magnet fades in and out at the edge of its reach.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const REACH = 200;       // px around the button where the magnet acts
const BUTTON_PULL = 0.5; // how far the button drifts toward the pointer
const LABEL_PULL = 0.85; // the label chases harder
const ARROW_PULL = 1.15; // the arrow hardest of all
const HALO_PULL = 0.28;  // the warm halo lags behind
const LIFT = 0.05;       // scale gain at full pull
// ---------------------------------------------------------------------------------------------

const zone = document.querySelector('[data-zone]');
const button = document.querySelector('[data-cta]');
const label = document.querySelector('[data-label]');
const arrow = document.querySelector('[data-arrow]');
const halo = document.querySelector('[data-halo]');

let zx = 0;
let zy = 0;
function measure() {
  const r = zone.getBoundingClientRect();
  zx = r.left + r.width / 2;
  zy = r.top + r.height / 2;
}
measure();
window.addEventListener('resize', measure);

const bx = gsap.quickTo(button, 'x', { duration: 0.5, ease: 'power3.out' });
const by = gsap.quickTo(button, 'y', { duration: 0.5, ease: 'power3.out' });
const bs = gsap.quickTo(button, 'scale', { duration: 0.5, ease: 'power3.out' });
const lx = gsap.quickTo(label, 'x', { duration: 0.66, ease: 'power3.out' });
const ly = gsap.quickTo(label, 'y', { duration: 0.66, ease: 'power3.out' });
const ax = gsap.quickTo(arrow, 'x', { duration: 0.8, ease: 'power3.out' });
const ay = gsap.quickTo(arrow, 'y', { duration: 0.8, ease: 'power3.out' });
const hx = gsap.quickTo(halo, 'x', { duration: 1.05, ease: 'power2.out' });
const hy = gsap.quickTo(halo, 'y', { duration: 1.05, ease: 'power2.out' });

window.addEventListener('pointermove', (event) => {
  const dx = event.clientX - zx;
  const dy = event.clientY - zy;
  let f = Math.max(0, 1 - Math.hypot(dx, dy) / REACH);
  f = f * f * (3 - 2 * f);
  bx(dx * f * BUTTON_PULL);
  by(dy * f * BUTTON_PULL);
  bs(1 + f * LIFT);
  lx(dx * f * LABEL_PULL);
  ly(dy * f * LABEL_PULL);
  ax(dx * f * ARROW_PULL);
  ay(dy * f * ARROW_PULL);
  hx(dx * f * HALO_PULL);
  hy(dy * f * HALO_PULL);
});

document.documentElement.addEventListener('pointerleave', () => {
  gsap.to(button, { x: 0, y: 0, scale: 1, duration: 1.1, ease: 'elastic.out(1, 0.45)', overwrite: 'auto' });
  gsap.to(label, { x: 0, y: 0, duration: 1.1, ease: 'elastic.out(1, 0.45)', overwrite: 'auto' });
  gsap.to(arrow, { x: 0, y: 0, duration: 1.1, ease: 'elastic.out(1, 0.45)', overwrite: 'auto' });
  gsap.to(halo, { x: 0, y: 0, duration: 1.3, ease: 'power2.out', overwrite: 'auto' });
});
