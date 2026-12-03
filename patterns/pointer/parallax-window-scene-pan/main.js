/**
 * Window pan. The viewfinder holds a scene 150% of its size, so moving the hand
 * reveals parts of a larger landscape: the scene translates opposite to the
 * pointer, and a nearer sheet of mist pans further than the landscape to give the
 * window internal depth. Shifts are clamped to the scene's overflow so its edges
 * can never come into view.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PAN = 0.2; // fraction of the window size the scene may travel
const MIST_GAIN = 1.35; // the mist sheet is nearer, so it pans further
const EASE = 0.11; // lerp factor for the pan
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-target]');
const scene = document.querySelector('[data-scene]');
const mist = document.querySelector('[data-mist]');
const panReadout = document.querySelector('[data-pan]');
const azReadout = document.querySelector('[data-az]');

let maxX = 200;
let maxY = 200;
let targetX = 0;
let targetY = 0;
let x = 0;
let y = 0;

function measure() {
  const box = frame.getBoundingClientRect();
  maxX = box.width * PAN;
  maxY = box.height * PAN;
}
measure();
window.addEventListener('resize', measure);

const format = (value) => (value < 0 ? '' : '+') + value.toFixed(2);
const degrees = (value) => (value < 0 ? '-' : '+') + Math.abs(value).toFixed(1).padStart(4, '0');

window.addEventListener('pointermove', (event) => {
  const box = frame.getBoundingClientRect();
  targetX = Math.max(-1, Math.min(1, ((event.clientX - box.left) / box.width) * 2 - 1));
  targetY = Math.max(-1, Math.min(1, ((event.clientY - box.top) / box.height) * 2 - 1));
});

function frameLoop() {
  x += (targetX - x) * EASE;
  y += (targetY - y) * EASE;
  const shiftX = -x * maxX;
  const shiftY = -y * maxY;
  scene.style.transform = `translate3d(${shiftX.toFixed(1)}px, ${shiftY.toFixed(1)}px, 0)`;
  mist.style.transform = `translate3d(${(shiftX * (MIST_GAIN - 1)).toFixed(1)}px, ${(shiftY * (MIST_GAIN - 1)).toFixed(1)}px, 0)`;
  panReadout.textContent = `${format(x)} / ${format(y)}`;
  azReadout.textContent = `az ${degrees(-x * 18)}°`;
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
