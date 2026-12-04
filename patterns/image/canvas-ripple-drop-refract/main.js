/**
 * Water-ripple refraction over a still plate.
 *
 * A drop spawns an expanding crest. The band of image around the crest is redrawn as
 * thin annular slices; each slice is sampled from a radius pushed toward the crest
 * centre, which bends the photograph the way a bead of water does, and a faint light
 * glint rides the crest itself. Clicking the plate drops a ripple where you clicked;
 * other drops fall on their own so the surface never quite sits still.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 430;      // px/s the crest expands
const BAND = 108;       // px width of the refracting ring on either side of the crest
const AMPLITUDE = 42;   // strongest radial pull at a fresh crest, px
const LIFE = 2.6;       // seconds a ripple stays on the water
const AUTO_EVERY = 3.4; // seconds between ambient drops
const STEP = 7;         // px between annular slices
const ATTACK = 8;       // how quickly a fresh crest reaches full amplitude (per second)
const DECAY = 0.8;      // exponential fade of amplitude per second of age
const MAX_RIPPLES = 4;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');

const IMAGE = new Image();
IMAGE.src = '/assets/abstract-03.jpg';

const TAU = Math.PI * 2;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 2;
let height = 2;
let base = null;
let ripples = [];
let drops = 0;
let lastAuto = 0.6;
let ready = false;
let resizeTimer = 0;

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
  ripples = [];
}

function drop(x, y) {
  ripples.push({
    x,
    y,
    born: clock,
    maxR: Math.hypot(Math.max(x, width - x), Math.max(y, height - y)) + BAND * 2,
  });
  if (ripples.length > MAX_RIPPLES) ripples.shift();
  drops++;
}

function render(now) {
  ctx.drawImage(base, 0, 0, width, height);
  for (const rp of ripples) {
    const age = now - rp.born;
    if (age < 0 || age > LIFE) continue;
    const crest = SPEED * age;
    const amp = AMPLITUDE * Math.exp(-age * DECAY) * Math.min(1, age * ATTACK);
    const rStart = Math.max(4, crest - BAND);
    const rEnd = Math.min(rp.maxR, crest + BAND);
    for (let r = rStart; r <= rEnd; r += STEP) {
      const u = (r - crest) / BAND;
      const pull = amp * Math.sin(u * Math.PI);
      const source = r - pull;
      if (source <= 3) continue;
      const k = r / source;
      ctx.save();
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, r + STEP * 0.55, 0, TAU);
      ctx.arc(rp.x, rp.y, Math.max(0.5, r - STEP * 0.55), 0, TAU, true);
      ctx.clip();
      ctx.translate(rp.x, rp.y);
      ctx.scale(k, k);
      ctx.drawImage(base, -rp.x, -rp.y, width, height);
      ctx.restore();
    }
    const glint = Math.min(1, amp / AMPLITUDE);
    if (glint > 0.02 && crest < rp.maxR - BAND) {
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, crest, 0, TAU);
      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.45 * glint).toFixed(3)})`;
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, Math.max(2, crest - 15), 0, TAU);
      ctx.strokeStyle = `rgba(12, 18, 15, ${(0.16 * glint).toFixed(3)})`;
      ctx.lineWidth = 10;
      ctx.stroke();
    }
  }
}

let clock = 0;

function frame(nowMs) {
  clock = nowMs / 1000;
  const now = clock;
  if (ready && now - lastAuto > AUTO_EVERY) {
    lastAuto = now;
    drop(width * (0.24 + Math.random() * 0.52), height * (0.28 + Math.random() * 0.44));
  }
  ripples = ripples.filter((rp) => now - rp.born <= LIFE);
  if (base) render(now);
  const newest = ripples[ripples.length - 1];
  if (newest && readout) {
    const r = String(Math.min(9999, Math.round(SPEED * (now - newest.born)))).padStart(3, '0');
    readout.textContent = `ring ${String(drops).padStart(2, '0')} · r ${r} px`;
  } else if (readout) {
    readout.textContent = `ring ${String(drops).padStart(2, '0')} · still`;
  }
  requestAnimationFrame(frame);
}

IMAGE.addEventListener(
  'load',
  () => {
    build();
    ready = true;
    drop(width * 0.62, height * 0.44);
    requestAnimationFrame(frame);
  },
  { once: true }
);

stage.addEventListener('pointerdown', (e) => {
  if (!ready) return;
  const rect = canvas.getBoundingClientRect();
  drop(e.clientX - rect.left, e.clientY - rect.top);
});

window.addEventListener('resize', () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    if (IMAGE.complete && IMAGE.naturalWidth) build();
  }, 140);
});
