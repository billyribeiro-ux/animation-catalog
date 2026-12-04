/**
 * Radial zoom burst from the photograph's focal point.
 *
 * A zoom-blur pulse is built from layered copies of the plate, each drawn slightly
 * larger around the focal point than the last: stacking them smears the image radially,
 * the way a lens racked during exposure does. A slow pulse loop drives the spread up,
 * holds it, and racks back to sharp; between pulses the frame breathes so it never
 * freezes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOCAL_X = 0.5;      // focal point of the plate, as a share of stage width
const FOCAL_Y = 0.44;     // focal point, as a share of stage height
const PULSE_EVERY = 4.2;  // seconds between burst starts
const RISE = 0.5;         // seconds for the burst to open
const HOLD = 0.9;         // seconds the burst stays open
const FALL = 0.85;        // seconds to rack back to sharp
const STRENGTH = 0.34;    // zoom spread at the peak of a burst
const IDLE = 0.012;       // resting spread between bursts
const BREATH = 0.012;     // amplitude of the idle breathing
const LAYERS = 12;        // copies stacked to build the smear
const SHARP_MIN = 0.94;   // sharp-pass opacity at rest
const SHARP_DROP = 0.62;  // how much the sharp pass yields to the smear at the peak
const SHARP_ZOOM = 0.42;  // the sharp frame itself zooms with the burst, share of the spread
const BACKDROP = '#0a0b0d';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = stage.querySelector('canvas');
const ctx = canvas.getContext('2d');
const reticle = document.querySelector('.reticle');
const live = document.querySelector('[data-live]');

const IMAGE = new Image();
IMAGE.src = '/assets/abstract-06.jpg';

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 2;
let height = 2;
let base = null;
let resizeTimer = 0;

const smoothstep = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function build() {
  width = Math.max(2, stage.clientWidth);
  height = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  base = document.createElement('canvas');
  base.width = canvas.width;
  base.height = canvas.height;
  const bctx = base.getContext('2d');
  bctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const scale = Math.max(width / IMAGE.naturalWidth, height / IMAGE.naturalHeight);
  bctx.drawImage(
    IMAGE,
    (width - IMAGE.naturalWidth * scale) / 2,
    (height - IMAGE.naturalHeight * scale) / 2,
    IMAGE.naturalWidth * scale,
    IMAGE.naturalHeight * scale
  );
}

function envelope(t) {
  const phase = t % PULSE_EVERY;
  const rise = smoothstep(0, RISE, phase);
  const fall = 1 - smoothstep(RISE + HOLD, RISE + HOLD + FALL, phase);
  return rise * fall;
}

function render(t) {
  const env = envelope(t);
  const amt = IDLE + BREATH * Math.sin(t * 1.1) + STRENGTH * env;
  const fx = FOCAL_X * width;
  const fy = FOCAL_Y * height;

  ctx.fillStyle = BACKDROP;
  ctx.fillRect(0, 0, width, height);
  for (let i = LAYERS; i >= 1; i--) {
    const f = i / LAYERS;
    const s = 1 + amt * Math.pow(f, 1.35);
    ctx.globalAlpha = 0.17;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.scale(s, s);
    ctx.drawImage(base, -fx, -fy, width, height);
    ctx.restore();
  }
  // the sharp frame itself rides the burst, so the whole plate visibly zooms and racks back
  const sSharp = 1 + amt * SHARP_ZOOM;
  ctx.globalAlpha = SHARP_MIN - SHARP_DROP * env;
  ctx.save();
  ctx.translate(fx, fy);
  ctx.scale(sSharp, sSharp);
  ctx.drawImage(base, -fx, -fy, width, height);
  ctx.restore();
  ctx.globalAlpha = 1;

  if (reticle) reticle.style.opacity = (0.45 + 0.45 * env).toFixed(3);
  if (live) {
    const pulse = String(Math.floor(t / PULSE_EVERY) + 1).padStart(3, '0');
    const text = `pulse ${pulse} · spread ${amt.toFixed(3)}`;
    if (live.textContent !== text) live.textContent = text;
  }
}

function frame(nowMs) {
  if (base) render(nowMs / 1000);
  requestAnimationFrame(frame);
}

IMAGE.addEventListener(
  'load',
  () => {
    build();
    render(0); // one synchronous frame so the page is never blank on arrival
    requestAnimationFrame(frame);
  },
  { once: true }
);

window.addEventListener('resize', () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    if (IMAGE.complete && IMAGE.naturalWidth) build();
  }, 140);
});
