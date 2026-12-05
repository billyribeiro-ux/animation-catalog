/**
 * Pointer-scrubbed sequence. The pointer's horizontal position over the stage is the
 * playhead: 0% of the width is frame 0, 100% is frame 47. The playhead glides toward the
 * pointer with a short exponential ease so the scrub feels weighted, and the frame image,
 * the hairline reticle, the ruler needle and the counter all read from that one value.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FRAME_COUNT = 48;
const GLIDE = 0.13; // seconds; time-constant of the playhead's ease toward the pointer
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const viewer = document.querySelector('[data-viewer]');
const hairline = document.querySelector('[data-hairline]');
const ruler = document.querySelector('[data-ruler]');
const needle = document.querySelector('[data-needle]');
const counter = document.querySelector('[data-counter]');

const frameURL = (index) => `/assets/sequence/frame-${String(index).padStart(3, '0')}.jpg`;
const pad = (value, width) => String(value).padStart(width, '0');

// Warm the cache so src swaps are instant while scrubbing.
for (let index = 0; index < FRAME_COUNT; index++) {
  const image = new Image();
  image.src = frameURL(index);
}

// Ruler: a tick per frame, taller with a printed number every eighth.
for (let index = 0; index < FRAME_COUNT; index++) {
  const tick = document.createElement('i');
  const major = index % 8 === 0;
  tick.className = major ? 'tick major' : 'tick';
  tick.style.left = `${(index / (FRAME_COUNT - 1)) * 100}%`;
  if (major) {
    const label = document.createElement('label');
    label.textContent = pad(index, 2);
    tick.appendChild(label);
  }
  ruler.appendChild(tick);
}

let target = 0.5; // where the pointer wants the playhead, 0..1
let value = 0.5; // where the playhead actually is
let frame = -1;
let last = performance.now();

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  target = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
});
stage.addEventListener('pointerenter', (event) => {
  const rect = stage.getBoundingClientRect();
  target = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
});

function render(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  value += (target - value) * (1 - Math.exp(-dt / GLIDE));
  const percent = `${value * 100}%`;
  hairline.style.left = percent;
  needle.style.left = percent;
  const next = Math.round(value * (FRAME_COUNT - 1));
  if (next !== frame) {
    frame = next;
    viewer.src = frameURL(frame);
    counter.textContent = pad(frame, 3);
  }
  requestAnimationFrame(render);
}
requestAnimationFrame(render);
