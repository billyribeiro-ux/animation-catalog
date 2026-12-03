/**
 * Gooey sticker peel.
 *
 * The drag distance feeds a single underdamped spring. Each frame the spring's displacement
 * drives everything at once: the pull position, a 3D peel tilt (rotateX/rotateY toward the
 * drag), a volume-preserving stretch along the drag axis (a rotate-scale-rotate sandwich),
 * a peel gloss and a shadow that drifts opposite the pull. Releasing sets the spring target
 * back to rest, so the sticker snaps home and wobbles. An idle bob on a separate wrapper
 * keeps the sticker alive at rest and pauses while it is held.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_PULL = 260; // furthest the sticker can be pulled from its rest point, px
const SPRING_K = 240; // stiffness of the pull spring
const SPRING_D = 17; // damping of the pull spring; lower means more wobble
const ADHESION = 0.94; // how much of the spring displacement reaches the sticker
const TILT_PER_PX = 0.135; // degrees of 3D peel tilt per pixel of drag
const TILT_MAX = 34; // cap on the peel tilt
const STRETCH_PER_PX = 0.0012; // gooey stretch gained per pixel of drag
const REST_ROT = -7; // resting rotation of the sticker, degrees
// ---------------------------------------------------------------------------------------------

const sticker = document.querySelector('[data-sticker]');
const floatEl = sticker.querySelector('[data-float]');
const stretchEl = sticker.querySelector('[data-stretch]');
const tiltEl = sticker.querySelector('[data-tilt]');
const glossEl = sticker.querySelector('[data-gloss]');
const shadowEl = document.querySelector('[data-shadow]');

const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));

let cx = 0;
let cy = 0; // spring displacement
let vx = 0;
let vy = 0;
let tx = 0;
let ty = 0; // spring target
let pressed = false;
let pressX = 0;
let pressY = 0;

gsap.set(floatEl, { rotation: REST_ROT });
const bob = gsap.to(floatEl, { rotation: REST_ROT + 2.4, y: 6, duration: 2.8, yoyo: true, repeat: -1, ease: 'sine.inOut' });

sticker.addEventListener('pointerdown', (event) => {
  pressed = true;
  sticker.setPointerCapture(event.pointerId);
  pressX = event.clientX;
  pressY = event.clientY;
  bob.pause();
  event.preventDefault();
});

sticker.addEventListener('pointermove', (event) => {
  if (!pressed) return;
  let dx = event.clientX - pressX;
  let dy = event.clientY - pressY;
  const len = Math.hypot(dx, dy);
  if (len > MAX_PULL) {
    const scale = MAX_PULL / len;
    dx *= scale;
    dy *= scale;
  }
  tx = dx;
  ty = dy;
});

const release = () => {
  if (!pressed) return;
  pressed = false;
  tx = 0;
  ty = 0;
  bob.resume();
};
sticker.addEventListener('pointerup', release);
sticker.addEventListener('pointercancel', release);

function render() {
  const dx = cx * ADHESION;
  const dy = cy * ADHESION;
  const len = Math.hypot(cx, cy);
  const ang = (Math.atan2(cy, cx) * 180) / Math.PI;
  const s = 1 + len * STRETCH_PER_PX;
  const sy = 1 / Math.pow(s, 1.15);
  const ry = clamp(-cx * TILT_PER_PX, TILT_MAX);
  const rx = clamp(cy * TILT_PER_PX, TILT_MAX);

  sticker.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;
  stretchEl.style.transform = `rotate(${ang.toFixed(2)}deg) scale(${s.toFixed(3)}, ${sy.toFixed(3)}) rotate(${(-ang).toFixed(2)}deg)`;
  tiltEl.style.transform = `rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg)`;
  glossEl.style.opacity = Math.min(0.55, len * 0.0022).toFixed(3);

  const shadowScale = 1 + len * 0.0007;
  shadowEl.style.transform = `translate3d(${(-cx * 0.38).toFixed(2)}px, ${(-cy * 0.38).toFixed(2)}px, 0) scale(${shadowScale.toFixed(3)})`;
  shadowEl.style.opacity = (0.32 + Math.min(0.3, len * 0.0011)).toFixed(3);
}

let prev = performance.now();
function frame(now) {
  const dt = Math.min(0.032, Math.max(0.001, (now - prev) / 1000));
  prev = now;
  vx += ((tx - cx) * SPRING_K - vx * SPRING_D) * dt;
  vy += ((ty - cy) * SPRING_K - vy * SPRING_D) * dt;
  cx += vx * dt;
  cy += vy * dt;
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
