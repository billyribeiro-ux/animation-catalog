/**
 * Zoomed pan that follows the pointer. The photograph sits in its frame at 150% and is
 * translated opposite the pointer so the point under the cursor stays put; the pan eases
 * after the cursor with an exponential lerp, so it keeps travelling for a beat after the
 * pointer stops. A crosshair rides the eased position and a readout reports the raw
 * pointer coordinates over the plate.
 */
// --- Tunables ---------------------------------------------------------------------------------
const SCALE = 1.5; // fixed zoom on the photograph
const RATE = 2.4; // how quickly the pan eases toward the pointer (1/s)
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('.plate');
const photo = plate.querySelector('.photo');
const crosshair = plate.querySelector('.crosshair');
const hud = document.querySelector('[data-hud]');

let width = Math.max(1, plate.clientWidth);
let height = Math.max(1, plate.clientHeight);

const target = { x: width / 2, y: height / 2 };
const current = { x: target.x, y: target.y };

const measure = () => {
  width = Math.max(1, plate.clientWidth);
  height = Math.max(1, plate.clientHeight);
};
measure();

plate.addEventListener('pointermove', (event) => {
  const bounds = plate.getBoundingClientRect();
  target.x = event.clientX - bounds.left;
  target.y = event.clientY - bounds.top;
  hud.textContent = `x ${(target.x / width).toFixed(2)} · y ${(target.y / height).toFixed(2)} · AF-S`;
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const ease = 1 - Math.exp(-dt * RATE);
  current.x += (target.x - current.x) * ease;
  current.y += (target.y - current.y) * ease;

  const tx = (width / 2 - current.x) * (SCALE - 1);
  const ty = (height / 2 - current.y) * (SCALE - 1);
  photo.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${SCALE})`;
  crosshair.style.left = `${current.x.toFixed(1)}px`;
  crosshair.style.top = `${current.y.toFixed(1)}px`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', measure);
