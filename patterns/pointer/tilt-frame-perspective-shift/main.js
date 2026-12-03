/**
 * Gallery frame that shifts in perspective toward the viewer.
 *
 * The pointer stands in for the visitor's eye. The frame rotates about its centre so its face
 * turns toward that position, and because the artwork, moulding and glass sit on separate
 * translateZ planes inside a perspective context the shift reads as real depth, not a flat
 * card rotating. The varnish reflection on the glass is aimed by the pointer's bearing, and
 * the frame's cast shadow on the wall slides opposite the swing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TILT_YAW = 13; // degrees of rotateY at full horizontal deflection
const TILT_PITCH = 10; // degrees of rotateX at full vertical deflection
const NEIGHBOUR_SHARE = 0.3; // how much the neighbouring frame follows
const SHADOW_TRAVEL = 34; // px the wall shadow slides at full deflection
const TAU = 0.26; // seconds of follow lag
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const small = document.querySelector('[data-small]');
const glass = document.querySelector('[data-glass]');
const shadow = document.querySelector('[data-shadow]');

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
  frame.style.transform = `rotateY(${yaw.toFixed(2)}deg) rotateX(${pitch.toFixed(2)}deg)`;
  small.style.transform =
    `rotateY(${(yaw * NEIGHBOUR_SHARE).toFixed(2)}deg) rotateX(${(pitch * NEIGHBOUR_SHARE).toFixed(2)}deg)`;

  const bearing = Math.atan2(pose.y, pose.x);
  glass.style.setProperty('--spec-angle', `${((bearing * 180) / Math.PI + 90).toFixed(1)}deg`);
  glass.style.setProperty(
    '--spec-power',
    (0.04 + Math.min(1, Math.hypot(pose.x, pose.y)) * 0.1).toFixed(2)
  );

  shadow.style.transform =
    `translate(calc(-50% + ${(-pose.x * SHADOW_TRAVEL).toFixed(1)}px), calc(-50% + ${(-pose.y * SHADOW_TRAVEL * 0.5).toFixed(1)}px))`;
  shadow.style.opacity = (0.8 - Math.hypot(pose.x, pose.y) * 0.15).toFixed(2);

  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
