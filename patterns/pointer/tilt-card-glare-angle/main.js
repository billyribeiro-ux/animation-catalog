/**
 * Glare that follows the pointer's angle and elevation.
 *
 * The pointer's bearing around the card centre aims the glare: a diagonal sheen runs
 * perpendicular to that bearing and a radial hotspot sits on the side the light comes from.
 * Elevation — the pointer's normalised distance from the centre — drives intensity, hotspot
 * size and the strength of a colour-shifting foil band. The card itself only tilts a little;
 * the glare is the technique.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TILT_YAW = 9; // degrees of rotateY at full deflection
const TILT_PITCH = 7; // degrees of rotateX at full deflection
const HOTSPOT_REACH = 0.78; // hotspot centre, as a share of the card half-diagonal, at full elevation
const TAU = 0.24; // seconds of follow lag
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const card = document.querySelector('[data-card]');
const glare = document.querySelector('[data-glare]');
const holo = document.querySelector('[data-holo]');
const angleEl = document.querySelector('[data-angle]');
const elevEl = document.querySelector('[data-elev]');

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

  const rect = card.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const px = window.innerWidth * (pose.x / 2 + 0.5);
  const py = window.innerHeight * (pose.y / 2 + 0.5);
  const dx = px - cx;
  const dy = py - cy;
  const halfDiag = Math.hypot(window.innerWidth, window.innerHeight) / 2;
  const elev = Math.min(1, Math.hypot(dx, dy) / (halfDiag * 0.55));
  const bearing = Math.atan2(dy, dx);

  const sheenDeg = (bearing * 180) / Math.PI + 90;
  const reach = HOTSPOT_REACH * Math.hypot(rect.width, rect.height) / 2;
  const gx = 50 + (Math.cos(bearing) * reach * elev * 100) / rect.width;
  const gy = 50 + (Math.sin(bearing) * reach * elev * 100) / rect.height;

  card.style.transform =
    `rotateY(${(pose.x * TILT_YAW).toFixed(2)}deg) rotateX(${(-pose.y * TILT_PITCH).toFixed(2)}deg)`;

  glare.style.setProperty('--sheen-angle', `${sheenDeg.toFixed(1)}deg`);
  glare.style.setProperty('--gx', `${gx.toFixed(1)}%`);
  glare.style.setProperty('--gy', `${gy.toFixed(1)}%`);
  glare.style.setProperty('--elev', elev.toFixed(2));

  holo.style.setProperty('--holo-angle', `${sheenDeg.toFixed(1)}deg`);
  holo.style.setProperty('--holo-power', (0.08 + elev * 0.55).toFixed(2));

  angleEl.textContent = `${String(Math.round((((bearing * 180) / Math.PI + 360) % 360))).padStart(3, '0')}°`;
  elevEl.textContent = elev.toFixed(2);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
