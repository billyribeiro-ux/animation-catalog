/**
 * Stepped lens zoom. Each wheel click (or click on the plate) moves the frame to the
 * next zoom level: the photograph scales and pans so the marked focal point stays
 * registered, a brief aperture iris blinks over the plate, and the camera readouts
 * and tick rail follow. Discrete clicks, never a continuous scrub.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LEVELS = [1, 1.4, 2, 2.8, 4]; // zoom factor at each click
const FOCAL = { x: 0.42, y: 0.44 }; // frame fraction the reticle marks and zoom keeps still
const BASE_MM = 28; // focal length readout at ×1
const APERTURES = ['f/2.0', 'f/2.8', 'f/4.0', 'f/5.6', 'f/8']; // one per level
const STEP_DURATION = 1.9; // seconds of the zoom travel between clicks
const BLADES = 9; // aperture blades in the blink
const WHEEL_LOCK_MS = 480; // ignore wheel bursts inside one step
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const wrap = document.querySelector('[data-zoom]');
const photo = document.querySelector('[data-photo]');
const irisCanvas = document.querySelector('[data-iris]');
const ictx = irisCanvas.getContext('2d');
const zoomVal = document.querySelector('[data-zoomval]');
const focalVal = document.querySelector('[data-focal]');
const apertureVal = document.querySelector('[data-aperture]');
const stepVal = document.querySelector('[data-step]');
const ticks = [...document.querySelectorAll('.tick')];

let level = 0;
let tween = null;
let width = 1;
let height = 1;
const iris = { close: 0 }; // 0 = wide open, 1 = fully closed
let lastWheel = 0;

function applyLevel(index, animate) {
  level = index;
  const z = LEVELS[index];
  // Keep the focal point registered: translation cancels its drift as the frame scales.
  const x = (FOCAL.x - 0.5) * width * (1 - z);
  const y = (FOCAL.y - 0.5) * height * (1 - z);
  if (tween) tween.kill();
  if (animate) {
    tween = gsap.to(wrap, { scale: z, x, y, duration: STEP_DURATION, ease: 'power2.inOut' });
  } else {
    gsap.set(wrap, { scale: z, x, y });
  }
  zoomVal.textContent = `×${z.toFixed(1)}`;
  focalVal.textContent = `${Math.round(BASE_MM * z)}mm`;
  apertureVal.textContent = APERTURES[index];
  stepVal.textContent = `${index + 1} / ${LEVELS.length}`;
  ticks.forEach((tick, tickIndex) => {
    tick.classList.toggle('active', tickIndex === index);
    tick.classList.toggle('on', tickIndex <= index);
  });
}

function drawIris() {
  ictx.clearRect(0, 0, width, height);
  if (iris.close <= 0.012) return;
  const cx = width / 2;
  const cy = height / 2;
  const maxR = Math.hypot(width, height) / 2;
  const open = maxR * (1 - iris.close);
  const circum = open / Math.cos(Math.PI / BLADES) + 0.001;
  const twist = iris.close * 1.15;
  ictx.beginPath();
  for (let index = 0; index <= BLADES; index++) {
    const angle = twist + (index % BLADES) * ((Math.PI * 2) / BLADES);
    const px = cx + Math.cos(angle) * circum;
    const py = cy + Math.sin(angle) * circum;
    if (index === 0) ictx.moveTo(px, py);
    else ictx.lineTo(px, py);
  }
  ictx.closePath();
  ictx.save();
  ictx.globalCompositeOperation = 'destination-out';
  ictx.fillStyle = '#000';
  ictx.fill();
  ictx.restore();
  ictx.strokeStyle = 'rgba(226, 231, 240, 0.3)';
  ictx.lineWidth = 1;
  ictx.stroke();
  // Blade seams reaching toward the center, like a real iris at rest.
  for (let index = 0; index < BLADES; index++) {
    const angle = twist + index * ((Math.PI * 2) / BLADES);
    ictx.beginPath();
    ictx.moveTo(cx + Math.cos(angle) * circum, cy + Math.sin(angle) * circum);
    ictx.lineTo(cx + Math.cos(angle + 0.7) * circum * 0.16, cy + Math.sin(angle + 0.7) * circum * 0.16);
    ictx.globalAlpha = 0.18;
    ictx.stroke();
  }
  ictx.globalAlpha = 1;
}

function blinkIris() {
  gsap
    .timeline()
    .to(iris, { close: 1, duration: 0.16, ease: 'power3.in', onUpdate: drawIris })
    .to(iris, { close: 0, duration: 0.4, ease: 'power3.out', onUpdate: drawIris });
}

function step(direction) {
  const next = (level + direction + LEVELS.length) % LEVELS.length;
  blinkIris();
  applyLevel(next, true);
}

photo.addEventListener('load', () => photo.classList.add('ready'));
if (photo.complete && photo.naturalWidth) photo.classList.add('ready');

stage.addEventListener('click', () => step(1));
window.addEventListener(
  'wheel',
  (event) => {
    const now = performance.now();
    if (now - lastWheel < WHEEL_LOCK_MS) return;
    if (Math.abs(event.deltaY) < 4) return;
    lastWheel = now;
    step(event.deltaY > 0 ? 1 : -1);
  },
  { passive: true },
);

function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  irisCanvas.width = Math.round(width * dpr);
  irisCanvas.height = Math.round(height * dpr);
  ictx.setTransform(dpr, 0, 0, dpr, 0, 0);
  applyLevel(level, false);
  drawIris();
}

layout();
window.addEventListener('resize', layout);
