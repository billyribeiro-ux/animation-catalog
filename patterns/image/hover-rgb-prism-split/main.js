/**
 * RGB prism split: two screen-blended ghost copies of the print — one pushed to red, one
 * to cyan with CSS filters — slide apart while the pointer is over the plate. Their
 * direction follows the pointer's offset from centre and their amplitude rides a sine
 * envelope, so the channels repeatedly part and snap back into register; the plate also
 * swells slightly for the duration of the hover.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_X = 26; // px the red ghost travels horizontally at full separation
const MAX_Y = 17; // px the red ghost travels vertically at full separation
const PULSE = 1.9; // rad/s of the separation pulse while hovered
const FOLLOW = 0.12; // per-frame easing toward the pointer's direction
const SCALE_UP = 1.035; // plate scale while hovered
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-plate]');
const red = document.querySelector('[data-red]');
const cyan = document.querySelector('[data-cyan]');

let hovered = false;
let envelope = 0;
let dir = { x: 0.62, y: 0.78 };
let target = { x: 0.62, y: 0.78 };

plate.addEventListener('pointerenter', () => {
  hovered = true;
  gsap.to(plate, { scale: SCALE_UP, duration: 0.9, ease: 'power2.out' });
});
plate.addEventListener('pointermove', (event) => {
  const box = plate.getBoundingClientRect();
  const nx = ((event.clientX - box.left) / box.width - 0.5) * 2;
  const ny = ((event.clientY - box.top) / box.height - 0.5) * 2;
  const magnitude = Math.hypot(nx, ny);
  if (magnitude < 0.18) {
    target = { x: 0.62, y: 0.78 }; // near centre: hold the default diagonal split
  } else {
    target = { x: nx / Math.max(1, magnitude), y: ny / Math.max(1, magnitude) };
  }
});
plate.addEventListener('pointerleave', () => {
  hovered = false;
  gsap.to(plate, { scale: 1, duration: 0.8, ease: 'power2.out' });
});

function frame(now) {
  const time = now / 1000;
  const goal = hovered ? Math.pow(Math.abs(Math.sin(time * PULSE)), 1.5) : 0;
  envelope += (goal - envelope) * 0.1;
  dir.x += (target.x - dir.x) * FOLLOW;
  dir.y += (target.y - dir.y) * FOLLOW;
  const ox = dir.x * MAX_X * envelope;
  const oy = dir.y * MAX_Y * envelope;
  const opacity = 0.9 * envelope;
  red.style.transform = `translate3d(${ox}px, ${oy}px, 0)`;
  cyan.style.transform = `translate3d(${-ox}px, ${-oy}px, 0)`;
  red.style.opacity = opacity;
  cyan.style.opacity = opacity;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
