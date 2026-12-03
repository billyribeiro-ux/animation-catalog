/**
 * Vintage slide projector.
 *
 * Advances a 4-frame 35mm carousel deterministically from wall time. Each slide change drops a
 * brief mechanical shutter blackout, seats the next frame with damped mechanical gate jitter,
 * and snaps the lens from optical soft focus to razor sharpness.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_DURATION = 1.45; // seconds per slide cycle
const SHUTTER_DURATION = 0.16; // seconds the shutter blade blocks the gate
const FOCUS_SNAP_DURATION = 0.56; // seconds from shutter-open soft focus to sharp lock
const MAX_BLUR_PX = 10; // peak optical defocus right as the slide drops in
const WARMUP = 0.62; // starting phase offset so frame 0 opens on a crisp slide
// ---------------------------------------------------------------------------------------------

const TITLES = [
  '01A — DESERT DUNE STUDY',
  '02A — TWILIGHT RIDGE',
  '03A — CHROMATIC HORIZON',
  '04A — MATRIX STUDY',
];

const slides = [...document.querySelectorAll('[data-slide]')];
const slots = [...document.querySelectorAll('[data-slot]')];
const shutterEl = document.querySelector('[data-shutter]');
const mountEl = document.querySelector('[data-mount]');
const titleEl = document.querySelector('[data-slide-title]');
const focusEl = document.querySelector('[data-focus]');
const mechEl = document.querySelector('[data-mech-state]');

let manualOffset = 0;
let activeIndex = -1;
const startMs = performance.now();

document.querySelector('[data-next]').addEventListener('click', () => {
  manualOffset += SLIDE_DURATION;
});
document.querySelector('[data-prev]').addEventListener('click', () => {
  manualOffset -= SLIDE_DURATION;
});

function update() {
  const elapsed = (performance.now() - startMs) / 1000;
  const clock = Math.max(0, elapsed + WARMUP + manualOffset);
  const rawIdx = Math.floor(clock / SLIDE_DURATION);
  const index = ((rawIdx % slides.length) + slides.length) % slides.length;
  const local = clock - rawIdx * SLIDE_DURATION;

  if (index !== activeIndex) {
    activeIndex = index;
    slides.forEach((img, i) => img.classList.toggle('current', i === index));
    slots.forEach((slot, i) => slot.classList.toggle('active', i === index));
    titleEl.textContent = TITLES[index];
  }

  const currentImg = slides[index];
  let shutterAlpha = 0;
  let blurPx = 0;
  let jitterX = 0;
  let jitterY = 0;
  let scale = 1;
  let mountTilt = 0;

  if (local < SHUTTER_DURATION) {
    // Brief mechanical shutter blackout as the previous slide lifts and the next drops in.
    const u = local / SHUTTER_DURATION;
    shutterAlpha = Math.sin(u * Math.PI) * 0.94;
    blurPx = MAX_BLUR_PX;
    jitterY = -12 * (1 - u);
    jitterX = Math.sin(u * 26) * 3.5;
    mountTilt = Math.sin(u * 18) * 0.45;
    mechEl.textContent = 'SHUTTER · ADVANCING TRAY';
    focusEl.textContent = 'GATE CLOSED';
  } else if (local < SHUTTER_DURATION + FOCUS_SNAP_DURATION) {
    // Gate click bounce + optical lens snap into sharp focus.
    const u = (local - SHUTTER_DURATION) / FOCUS_SNAP_DURATION;
    const easeOut = 1 - Math.pow(1 - u, 3);
    const decay = Math.exp(-u * 6.5);
    blurPx = MAX_BLUR_PX * (1 - easeOut);
    jitterY = Math.cos(u * 22) * 8 * decay;
    jitterX = Math.sin(u * 17) * 3.5 * decay;
    scale = 1 + (1 - easeOut) * 0.045;
    mountTilt = Math.sin(u * 20) * 0.35 * decay;
    mechEl.textContent = 'LENS · FOCUS SNAP';
    focusEl.textContent = `${blurPx.toFixed(1)}PX · SETTLING`;
  } else {
    // Subtle tungsten projector lamp breath while holding sharp projection.
    const hold = local - SHUTTER_DURATION - FOCUS_SNAP_DURATION;
    const micro = Math.sin(hold * 14) * 0.015;
    shutterAlpha = Math.max(0, micro);
    mechEl.textContent = 'LAMP · LOCKED FOCUS';
    focusEl.textContent = '0.0PX · SHARP';
  }

  shutterEl.style.opacity = shutterAlpha.toFixed(3);
  currentImg.style.filter = blurPx > 0.08 ? `blur(${blurPx.toFixed(2)}px) contrast(1.04)` : 'contrast(1.04)';
  currentImg.style.transform = `translate3d(${jitterX.toFixed(2)}px, ${jitterY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
  mountEl.style.transform = `rotate(${mountTilt.toFixed(3)}deg)`;
}

update();
gsap.ticker.add(update);
