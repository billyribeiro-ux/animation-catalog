/**
 * Spotlight track: the photograph sits under a uniform dim with a deep static vignette
 * toward the frame edges, and a soft warm pool of light is translated under the pointer so
 * a hand-held lamp seems to ride the picture. The pool eases toward the pointer each frame,
 * so it glides rather than snapping to it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const EASE = 0.14; // per-frame easing of the pool toward the pointer
const ON = 0.3; // seconds for the light to switch on
const OFF = 0.55; // seconds for the light to switch off
// ---------------------------------------------------------------------------------------------

const wall = document.querySelector('[data-wall]');
const spot = document.querySelector('[data-spot]');

let active = false;
let target = null;
const pos = { x: 0, y: 0 };

function toLocal(event) {
  const box = wall.getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
}

wall.addEventListener('pointerenter', (event) => {
  const local = toLocal(event);
  target = { x: local.x, y: local.y };
  pos.x = local.x;
  pos.y = local.y;
  spot.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
  active = true;
  gsap.to(spot, { opacity: 1, duration: ON, ease: 'power2.out' });
});
wall.addEventListener('pointermove', (event) => {
  if (!target) return;
  const local = toLocal(event);
  target.x = local.x;
  target.y = local.y;
});
wall.addEventListener('pointerleave', () => {
  active = false;
  gsap.to(spot, { opacity: 0, duration: OFF, ease: 'power2.in' });
});

function frame() {
  if (active && target) {
    pos.x += (target.x - pos.x) * EASE;
    pos.y += (target.y - pos.y) * EASE;
    spot.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
