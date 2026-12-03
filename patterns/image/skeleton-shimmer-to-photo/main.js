/**
 * Skeleton shimmer resolving into a photo.
 *
 * While the lead image is "on the network" its slot shows a skeleton: a soft base tone with a
 * diagonal sheen sweeping across it on a loop. When the photograph arrives it wipes upward
 * through a clip-path while the skeleton dissolves, and the zoom comes to rest before a slow
 * Ken Burns breath takes over. Every state is a pure function of one clock, so the sequence
 * resolves deterministically no matter when the page is sampled.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOAD = 1.1; // simulated seconds the photograph spends on the network
const RESOLVE = 1.6; // seconds for the clip wipe that brings the photo in
const SETTLE = 2.6; // seconds for the zoom to come fully to rest
const DRIFT = 10; // seconds of the slow Ken Burns breath after the photo lands
// -----------------------------------------------------------------------------------------------

const photo = document.querySelector('.photo');
const skeleton = document.querySelector('[data-skeleton]');
const veil = document.querySelector('[data-veil]');
const status = document.querySelector('[data-status]');

const t0 = performance.now();
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeInOut = (k) => (k < 0.5 ? 2 * k * k : 1 - ((-2 * k + 2) ** 2) / 2);
const easeOut = (k) => 1 - (1 - k) ** 3;

let phase = '';
function frame(now) {
  const t = (now - t0) / 1000;
  const e = easeInOut(clamp01((t - LOAD) / RESOLVE));
  photo.style.opacity = e.toFixed(3);
  photo.style.clipPath = `inset(0% 0% ${((1 - e) * 100).toFixed(2)}% 0%)`;
  const settle = easeOut(clamp01((t - LOAD) / SETTLE));
  const rest = t > LOAD + SETTLE + 0.2 ? Math.sin(((t - LOAD - SETTLE - 0.2) * Math.PI) / DRIFT) * 0.045 : 0;
  photo.style.transform = `scale(${(1.055 - 0.055 * settle + rest).toFixed(4)})`;
  skeleton.style.opacity = (1 - clamp01((t - LOAD - 0.25) / 0.6)).toFixed(3);
  veil.style.opacity = clamp01((t - LOAD - RESOLVE * 0.5) / 0.9).toFixed(3);
  const next = t >= LOAD + RESOLVE ? 'resolved · plate 01' : t >= LOAD * 0.5 ? 'neg on the wire…' : 'holding the slot…';
  if (next !== phase) {
    phase = next;
    status.textContent = next;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
