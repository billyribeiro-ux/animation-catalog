/**
 * Kinetic shadow: a card's soft shadow tracks the tilt.
 *
 * The badge tilts toward the pointer like any tilt card, but the technique lives in its
 * shadow: a separate rounded layer under the card whose offset, blur, stretch and opacity
 * are all driven by the tilt. A fixed key light sits upper left, so the resting shadow falls
 * down-right; leaning the card pushes the shadow further along the lean while it lengthens,
 * softens and fades. Everything lerps, so the shadow is still travelling after the pointer
 * stops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TILT_YAW = 13; // degrees of rotateY at full horizontal deflection
const TILT_PITCH = 10; // degrees of rotateX at full vertical deflection
const REST_OFFSET = [20, 26]; // px of resting shadow offset from the upper-left key light
const LEAN_PER_DEG = 2.6; // px of extra shadow travel per degree of tilt
const REST_BLUR = 18; // px of blur when the card is flat
const BLUR_PER_DEG = 1.9; // px of extra blur per degree of tilt
const TAU = 0.24; // seconds of follow lag
// ---------------------------------------------------------------------------------------------

const badge = document.querySelector('[data-badge]');
const shadow = document.querySelector('[data-shadow]');
const offsetEl = document.querySelector('[data-offset]');
const blurEl = document.querySelector('[data-blur]');

const target = { x: 0, y: 0 };
const pose = { x: 0, y: 0 };
let last = performance.now();

window.addEventListener('pointermove', (event) => {
  target.x = (event.clientX / window.innerWidth - 0.5) * 2;
  target.y = (event.clientY / window.innerHeight - 0.5) * 2;
});

function frameLoop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const ease = 1 - Math.exp(-dt / TAU);
  pose.x += (target.x - pose.x) * ease;
  pose.y += (target.y - pose.y) * ease;

  const yaw = pose.x * TILT_YAW;
  const pitch = -pose.y * TILT_PITCH;
  const lean = Math.hypot(yaw, pitch); // degrees away from flat

  const lift = lean * 0.22;
  badge.style.transform =
    `rotateY(${yaw.toFixed(2)}deg) rotateX(${pitch.toFixed(2)}deg) translateY(${(-lift).toFixed(1)}px)`;

  // The shadow leans the same way the board does, plus its resting offset from the key light.
  const ox = REST_OFFSET[0] + yaw * LEAN_PER_DEG;
  const oy = REST_OFFSET[1] - pitch * LEAN_PER_DEG;
  const blur = REST_BLUR + lean * BLUR_PER_DEG;
  shadow.style.transform =
    `translate(${ox.toFixed(1)}px, ${oy.toFixed(1)}px) scale(${(1 + lean / 240).toFixed(3)}, ${(1 + lean / 150).toFixed(3)})`;
  shadow.style.filter = `blur(${blur.toFixed(1)}px)`;
  shadow.style.opacity = (0.62 - lean / 160).toFixed(2);

  offsetEl.textContent = `${Math.round(ox)}, ${Math.round(oy)}`;
  blurEl.textContent = `${Math.round(blur)}px`;

  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
