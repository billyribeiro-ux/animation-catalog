/**
 * Vintage 35mm projector carousel.
 *
 * A pure wall-clock cycle drives each slide advance through three mechanical phases:
 * a brief rotary dark shutter blink as the tray drops, a soft-to-sharp lens focus rack
 * with subtle vertical registration jitter, and a crisp projected dwell under warm tungsten light.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_DURATION = 2.0; // seconds per slide in the tray cycle
const SHUTTER_PHASE = 0.16; // fraction of each slide spent in dark shutter blink
const FOCUS_PHASE = 0.44; // fraction at which the focus rack and registration snap finish
const MAX_BLUR = 11; // px peak defocus right after the shutter opens
const DROP_OFFSET = 26; // px vertical carriage drop during slide entry
const WARMUP = 0.75; // seconds offset on load so frame 0 opens crisp then advances
// ---------------------------------------------------------------------------------------------

const SLIDES = [
  { id: 'NO. 01 — PROCESSED ZURICH', title: 'Chromatic Drift', note: 'Tungsten projection study, Plate I — 35mm transparency' },
  { id: 'NO. 02 — PROCESSED MILAN', title: 'Sienna Dunes', note: 'Oblique shadow contours, Plate II — daylight reversal' },
  { id: 'NO. 03 — PROCESSED BASEL', title: 'Radial Arcs', note: 'Architectural geometry series, Plate III — high contrast' },
  { id: 'NO. 04 — PROCESSED VIENNA', title: 'Orbital Studies', note: 'Exhibition proof sheet, Plate IV — archival mount' },
];

const imgs = [...document.querySelectorAll('.slide-img')];
const stack = document.querySelector('[data-stack]');
const mount = document.querySelector('[data-mount]');
const shutter = document.querySelector('[data-shutter]');
const lamp = document.querySelector('[data-lamp]');
const focusEl = document.querySelector('[data-focus]');
const trayEl = document.querySelector('[data-tray]');
const mountIdEl = document.querySelector('[data-mount-id]');
const titleEl = document.querySelector('[data-title]');
const noteEl = document.querySelector('[data-note]');
const dotFills = [...document.querySelectorAll('.tray-dot span')];
const dotButtons = [...document.querySelectorAll('.tray-dot')];
const nextBtn = document.querySelector('[data-next]');

const totalLoop = SLIDES.length * SLIDE_DURATION;
let manualOffset = 0;
let activeIndex = -1;
const startWall = performance.now() / 1000;

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function setSlideMetadata(index) {
  if (index === activeIndex) return;
  activeIndex = index;
  imgs.forEach((img, i) => img.classList.toggle('is-active', i === index));
  const slide = SLIDES[index];
  mountIdEl.textContent = slide.id;
  titleEl.textContent = slide.title;
  noteEl.textContent = slide.note;
  trayEl.textContent = `${String(index + 1).padStart(2, '0')} / ${String(SLIDES.length).padStart(2, '0')}`;
}

function render(wallSec) {
  const elapsed = (wallSec - startWall + WARMUP + manualOffset) % totalLoop;
  const cycleTime = elapsed < 0 ? elapsed + totalLoop : elapsed;
  const index = Math.floor(cycleTime / SLIDE_DURATION) % SLIDES.length;
  const phase = (cycleTime % SLIDE_DURATION) / SLIDE_DURATION;

  setSlideMetadata(index);

  // 1. Rotary dark shutter blink at slide entry (and brief lead-in at end of previous slide).
  let shutterAlpha = 0;
  if (phase < SHUTTER_PHASE) {
    const u = phase / SHUTTER_PHASE;
    shutterAlpha = Math.sin(u * Math.PI) * 0.94;
  } else if (phase > 0.95) {
    shutterAlpha = smoothstep(0.95, 1.0, phase) * 0.65;
  }

  // 2. Soft focus rack from peak blur down to razor sharp, plus damped mechanical registration snap.
  let blur = 0;
  let scale = 1;
  let dropY = 0;
  let mountY = 0;
  let mountRot = 0;
  let focusLabel = 'LOCKED';

  if (phase < FOCUS_PHASE) {
    const rackT = smoothstep(SHUTTER_PHASE * 0.55, FOCUS_PHASE, phase);
    const inv = 1 - rackT;
    blur = MAX_BLUR * inv * inv;
    scale = 1 + 0.036 * inv;

    // Mechanical carriage entry + damped registration snap right before lock.
    const snapOsc = Math.sin(rackT * Math.PI * 2.5) * Math.exp(-rackT * 3.4);
    dropY = -DROP_OFFSET * Math.pow(inv, 2.2) + snapOsc * 5.5;
    mountY = -6 * Math.pow(inv, 2) + snapOsc * 2.4;
    mountRot = 0.55 * inv - snapOsc * 0.25;
    focusLabel = phase < SHUTTER_PHASE ? 'SHUTTER' : 'RACKING';
  }

  // Subtle tungsten lamp breath during dwell.
  const breath = 0.94 + 0.06 * Math.sin(wallSec * 2.6);
  lamp.style.opacity = String((1 - shutterAlpha * 0.78) * breath);
  shutter.style.opacity = shutterAlpha.toFixed(3);
  stack.style.filter = blur > 0.08 ? `blur(${blur.toFixed(2)}px) brightness(${(1 + blur * 0.012).toFixed(3)})` : 'none';
  stack.style.transform = `translate3d(0, ${dropY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
  mount.style.transform = `translate3d(0, ${mountY.toFixed(2)}px, 0) rotate(${mountRot.toFixed(3)}deg)`;
  focusEl.textContent = focusLabel;

  dotFills.forEach((fill, i) => {
    const progress = i < index ? 1 : i === index ? phase : 0;
    fill.style.transform = `scaleX(${progress.toFixed(3)})`;
  });
}

nextBtn.addEventListener('click', () => {
  manualOffset += SLIDE_DURATION;
});
dotButtons.forEach((btn, i) => {
  btn.addEventListener('click', () => {
    const currentWall = performance.now() / 1000;
    const currentLoop = ((currentWall - startWall + WARMUP + manualOffset) % totalLoop + totalLoop) % totalLoop;
    manualOffset += i * SLIDE_DURATION + 0.02 - currentLoop;
  });
});

render(performance.now() / 1000);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
