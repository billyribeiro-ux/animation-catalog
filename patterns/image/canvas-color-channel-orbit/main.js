/**
 * Colour channel orbit.
 *
 * The photograph is split into its three additive records by multiplying it with pure
 * red, green and blue; composited back with 'lighter' they rebuild the original exactly.
 * Each channel's drawing offset rides its own point on a slow shared circle, so the
 * plates orbit the register out of phase, drift apart to full separation, and converge
 * into a single sharp frame — where the additive sum is pixel-perfect again.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 8;            // seconds for one drift apart / converge cycle
const MAX_OFFSET = 15;     // px a channel centre travels from register at full separation
const PHASE_STEP = (Math.PI * 2) / 3; // angular gap between the three channels
const ORBIT_RATE = 0.85;   // turns of the orbit circle per cycle
const CONVERGE_IN = [0.08, 0.3];  // cycle window in which the channels close in
const CONVERGE_OUT = [0.58, 0.8]; // cycle window in which they drift apart again
const SCALE_SPLAY = 0.02;  // tiny per-channel scale difference at full separation
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const offsetOut = document.querySelector('[data-offset]');
const phaseOut = document.querySelector('[data-phase]');

const IMAGE = new Image();
IMAGE.src = '/assets/abstract-02.jpg';

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 2;
let height = 2;
let channels = [];
let resizeTimer = 0;

const smoothstep = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function build() {
  width = Math.max(2, canvas.clientWidth);
  height = Math.max(2, canvas.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const scale = Math.max(width / IMAGE.naturalWidth, height / IMAGE.naturalHeight);
  channels = ['#ff0000', '#00ff00', '#0000ff'].map((ink) => {
    const layer = document.createElement('canvas');
    layer.width = canvas.width;
    layer.height = canvas.height;
    const lctx = layer.getContext('2d');
    lctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    lctx.drawImage(
      IMAGE,
      (width - IMAGE.naturalWidth * scale) / 2,
      (height - IMAGE.naturalHeight * scale) / 2,
      IMAGE.naturalWidth * scale,
      IMAGE.naturalHeight * scale
    );
    lctx.globalCompositeOperation = 'multiply';
    lctx.fillStyle = ink;
    lctx.fillRect(0, 0, width, height);
    return layer;
  });
  render(0);
}

function render(t) {
  const cycle = (t % LOOP) / LOOP;
  const sep =
    smoothstep(CONVERGE_IN[0], CONVERGE_IN[1], cycle) *
    (1 - smoothstep(CONVERGE_OUT[0], CONVERGE_OUT[1], cycle));
  const amp = MAX_OFFSET * sep;

  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'lighter';

  const baseAngle = cycle * Math.PI * 2 * ORBIT_RATE;
  for (let i = 0; i < 3; i++) {
    const angle = baseAngle + i * PHASE_STEP;
    const ox = Math.cos(angle) * amp;
    const oy = Math.sin(angle) * amp;
    const sc = 1 + SCALE_SPLAY * sep * (i - 1);
    ctx.save();
    ctx.translate(width / 2 + ox, height / 2 + oy);
    ctx.scale(sc, sc);
    ctx.drawImage(channels[i], -width / 2, -height / 2, width, height);
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'source-over';

  if (offsetOut) offsetOut.textContent = `${(MAX_OFFSET * sep).toFixed(1)} px`;
  if (phaseOut) phaseOut.textContent = sep < 0.04 ? 'converged' : sep > 0.96 ? 'separated' : 'orbiting';
}

function frame(nowMs) {
  render(nowMs / 1000);
  requestAnimationFrame(frame);
}

IMAGE.addEventListener(
  'load',
  () => {
    build();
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
