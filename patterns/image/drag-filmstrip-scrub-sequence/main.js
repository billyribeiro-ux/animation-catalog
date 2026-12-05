/**
 * Drag-scrub filmstrip. A sprocketed strip of the 48 sequence frames sits under a big
 * viewer; dragging horizontally moves the strip and the frame under the playhead becomes
 * the viewer image. Releasing with speed hands the offset to an exponential-decay coast
 * that can bounce off either end, so a flick travels many frames on its own.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FRAME_COUNT = 48;
const PITCH = 64; // px of strip travel per frame (one cell)
const FLING_MIN = 60; // px/s of release speed that starts a coast
const FLING_STOP = 22; // px/s where the coast is considered finished
const FLING_DECAY = 0.45; // seconds; larger coasts longer
const BOUNCE = 0.32; // share of speed kept when the strip rebounds off an end
// ---------------------------------------------------------------------------------------------

const windowEl = document.querySelector('[data-strip-window]');
const strip = document.querySelector('[data-strip]');
const viewer = document.querySelector('[data-viewer]');
const counter = document.querySelector('[data-counter]');

const frameURL = (index) => `/assets/sequence/frame-${String(index).padStart(3, '0')}.jpg`;
const pad = (value, width) => String(value).padStart(width, '0');

const cells = [];
for (let index = 0; index < FRAME_COUNT; index++) {
  const cell = document.createElement('div');
  cell.className = 'cell';
  const top = document.createElement('i');
  top.className = 'sprock';
  const thumb = document.createElement('b');
  thumb.className = 'thumb';
  thumb.style.backgroundImage = `url('${frameURL(index)}')`;
  const bottom = document.createElement('i');
  bottom.className = 'sprock';
  const num = document.createElement('span');
  num.className = 'num';
  num.textContent = pad(index, 2);
  cell.append(top, thumb, bottom, num);
  strip.appendChild(cell);
  cells.push(cell);
}

const MAX_OFFSET = (FRAME_COUNT - 1) * PITCH;
let offset = 0;
let frame = -1;
let coasting = false;

function apply() {
  const clamped = Math.max(0, Math.min(MAX_OFFSET, offset));
  strip.style.transform = `translate3d(${-clamped}px, 0, 0)`;
  const next = Math.round(clamped / PITCH);
  if (next !== frame) {
    if (frame >= 0) cells[frame].classList.remove('play');
    frame = next;
    cells[frame].classList.add('play');
    viewer.src = frameURL(frame);
    counter.textContent = pad(frame, 3);
  }
}

apply();

// --- Pointer drag with momentum ---------------------------------------------------------------
let dragging = false;
let lastX = 0;
let lastT = 0;
let velocity = 0; // pointer px/s; strip velocity is its negation

windowEl.addEventListener('pointerdown', (event) => {
  dragging = true;
  coasting = false;
  windowEl.setPointerCapture(event.pointerId);
  windowEl.classList.add('grabbing');
  lastX = event.clientX;
  lastT = performance.now();
  velocity = 0;
});

windowEl.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const now = performance.now();
  const dt = Math.max(1, now - lastT) / 1000;
  const dx = event.clientX - lastX;
  offset -= dx; // drag left advances the reel
  velocity = velocity * 0.65 + (dx / dt) * 0.35;
  lastX = event.clientX;
  lastT = now;
  apply();
});

const release = () => {
  if (!dragging) return;
  dragging = false;
  windowEl.classList.remove('grabbing');
  startCoast();
};
windowEl.addEventListener('pointerup', release);
windowEl.addEventListener('pointercancel', release);

function startCoast() {
  let speed = -velocity; // strip px/s
  if (Math.abs(speed) < FLING_MIN) return;
  coasting = true;
  let last = performance.now();
  const step = (now) => {
    if (!coasting) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    offset += speed * dt;
    speed *= Math.exp(-dt / FLING_DECAY);
    if (offset <= 0) {
      offset = 0;
      speed = Math.abs(speed) * BOUNCE;
    } else if (offset >= MAX_OFFSET) {
      offset = MAX_OFFSET;
      speed = -Math.abs(speed) * BOUNCE;
    }
    apply();
    if (Math.abs(speed) > FLING_STOP) requestAnimationFrame(step);
    else coasting = false;
  };
  requestAnimationFrame(step);
}
