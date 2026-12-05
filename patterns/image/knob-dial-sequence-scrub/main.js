/**
 * Dial-scrubbed sequence. A chunky knurled knob turns ±135°; vertical drag distance is
 * rotation (up is clockwise), and the rotation is the playhead across the 48-frame
 * sequence. The amber arc, the needle cap, the knob's indicator line and the frame counter
 * all read from the same angle.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FRAME_COUNT = 48;
const SWEEP = 270; // degrees of travel from full left to full right
const REST = -135; // degrees at frame 0
const DEG_PER_PX = 0.5; // rotation gained per pixel of vertical drag
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-dial-wrap]');
const dial = document.querySelector('[data-dial]');
const viewer = document.querySelector('[data-viewer]');
const counter = document.querySelector('[data-counter]');

const frameURL = (index) => `/assets/sequence/frame-${String(index).padStart(3, '0')}.jpg`;
const pad = (value, width) => String(value).padStart(width, '0');

for (let index = 0; index < FRAME_COUNT; index++) {
  const image = new Image();
  image.src = frameURL(index);
}

let angle = REST;
let frame = -1;

function apply() {
  dial.style.transform = `rotate(${angle}deg)`;
  wrap.style.setProperty('--sweep', String(angle - REST));
  const next = Math.round(((angle - REST) / SWEEP) * (FRAME_COUNT - 1));
  if (next !== frame) {
    frame = next;
    viewer.src = frameURL(frame);
    counter.textContent = pad(frame, 3);
  }
}

apply();

let dragging = false;
let lastY = 0;

dial.addEventListener('pointerdown', (event) => {
  dragging = true;
  dial.setPointerCapture(event.pointerId);
  dial.classList.add('grabbing');
  lastY = event.clientY;
});

dial.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const dy = event.clientY - lastY;
  lastY = event.clientY;
  angle = Math.max(REST, Math.min(REST + SWEEP, angle - dy * DEG_PER_PX));
  apply();
});

const release = (event) => {
  if (!dragging) return;
  if (event.pointerId !== undefined && dial.hasPointerCapture(event.pointerId)) {
    dial.releasePointerCapture(event.pointerId);
  }
  dragging = false;
  dial.classList.remove('grabbing');
};
dial.addEventListener('pointerup', release);
dial.addEventListener('pointercancel', release);
