/**
 * Phone mockup that rotates in 3D toward the pointer.
 *
 * The pointer position is normalised around the viewport centre; the phone rotates its
 * yaw and pitch toward that direction (it "looks at" the cursor). The glare is two layers:
 * a diagonal sheen whose angle is perpendicular to the pointer's bearing, and a radial
 * hotspot that sits on the side of the phone the light is coming from. Everything lerps.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TILT_YAW = 15; // degrees of rotateY at full horizontal deflection
const TILT_PITCH = 11; // degrees of rotateX at full vertical deflection
const TAU = 0.24; // seconds of follow lag
const HOTSPOT_REACH = 120; // px the glare hotspot travels from the phone centre
// ---------------------------------------------------------------------------------------------

const phone = document.querySelector('[data-phone]');
const glare = document.querySelector('[data-glare]');
const shadow = document.querySelector('[data-shadow]');

const target = { x: 0, y: 0 };
const pose = { x: 0, y: 0 };
let last = performance.now();

window.addEventListener('pointermove', (event) => {
  target.x = (event.clientX / window.innerWidth - 0.5) * 2;
  target.y = (event.clientY / window.innerHeight - 0.5) * 2;
});

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const ease = 1 - Math.exp(-dt / TAU);
  pose.x += (target.x - pose.x) * ease;
  pose.y += (target.y - pose.y) * ease;

  const tilt = Math.min(1, Math.hypot(pose.x, pose.y));
  phone.style.transform =
    `rotateY(${(pose.x * TILT_YAW).toFixed(2)}deg) rotateX(${(-pose.y * TILT_PITCH).toFixed(2)}deg)`;

  // Sheen runs perpendicular to the bearing toward the pointer; the hotspot sits that way too.
  const bearing = Math.atan2(pose.y, pose.x);
  const sheenDeg = ((bearing * 180) / Math.PI + 90).toFixed(1);
  const hx = 50 + Math.cos(bearing) * HOTSPOT_REACH * 0.4;
  const hy = 30 + Math.sin(bearing) * HOTSPOT_REACH * 0.3;
  glare.style.setProperty('--sheen', `${sheenDeg}deg`);
  glare.style.setProperty('--hx', `${hx.toFixed(1)}%`);
  glare.style.setProperty('--hy', `${hy.toFixed(1)}%`);
  glare.style.opacity = (0.35 + tilt * 0.65).toFixed(2);

  // Floor shadow slides away from the tilt and softens as the phone leans.
  shadow.style.transform =
    `translateX(${(-pose.x * 26).toFixed(1)}px) scaleX(${(1 + tilt * 0.18).toFixed(2)})`;
  shadow.style.opacity = (0.7 - tilt * 0.22).toFixed(2);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
