/**
 * Glare angle sweep. Two soft light bands and a radial halo live over the print in a screen
 * blend. The pointer's angle around the plate's centre sets the bands' rotation, its distance
 * sets how far the bands slide along that angle, and every value chases its target with a
 * lerp, so the glare keeps sweeping smoothly after the pointer stops.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 0.14; // share of the remaining distance covered per frame (the lerp)
const RANGE = 0.55; // how far the band travels with the pointer, as a share of the half-diagonal
const HALO_FOLLOW = 0.22; // the halo follows the pointer faster than the bands
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const glare = document.querySelector('[data-glare]');
const band = document.querySelector('[data-band]');
const band2 = document.querySelector('[data-band2]');
const halo = document.querySelector('[data-halo]');

const angle = { value: 0, target: 0 };
const drift = { value: 0, target: 0 };
const haloX = { value: 0, target: 0 };
const haloY = { value: 0, target: 0 };

card.addEventListener('pointermove', (event) => {
  const box = card.getBoundingClientRect();
  const dx = event.clientX - (box.left + box.width / 2);
  const dy = event.clientY - (box.top + box.height / 2);
  angle.target = (Math.atan2(dy, dx) * 180) / Math.PI;
  const reach = Math.hypot(box.width, box.height) / 2;
  drift.target = Math.min(1, Math.hypot(dx, dy) / reach);
  haloX.target = dx;
  haloY.target = dy;
});

card.addEventListener('mouseenter', () => {
  gsap.to(glare, { opacity: 1, duration: 0.4, ease: 'power1.out' });
});
card.addEventListener('mouseleave', () => {
  gsap.to(glare, { opacity: 0, duration: 0.7, ease: 'power1.out' });
});

function tick() {
  // Shortest-path angle chase, so crossing 180° never spins the band the long way round.
  const delta = ((angle.target - angle.value + 540) % 360) - 180;
  angle.value = (angle.value + delta * FOLLOW + 360) % 360;
  drift.value += (drift.target - drift.value) * FOLLOW;
  haloX.value += (haloX.target - haloX.value) * HALO_FOLLOW;
  haloY.value += (haloY.target - haloY.value) * HALO_FOLLOW;
  band.style.transform = `translate(-50%, -50%) rotate(${angle.value.toFixed(2)}deg) translateX(${(drift.value * RANGE * 100).toFixed(2)}%)`;
  band2.style.transform = `translate(-50%, -50%) rotate(${(angle.value + 7).toFixed(2)}deg) translateX(${((0.3 - drift.value * RANGE * 0.7) * 100).toFixed(2)}%)`;
  halo.style.transform = `translate3d(${haloX.value.toFixed(1)}px, ${haloY.value.toFixed(1)}px, 0)`;
  requestAnimationFrame(tick);
}
tick();
