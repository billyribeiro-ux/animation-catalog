/**
 * Dot wave. A grid of dots breathes under two sine waves that travel across it in different
 * directions, so crests and troughs interfere as they pass. The pointer lifts the dots around
 * it, and whenever it moves it starts a ripple ring that rolls outwards through the grid.
 * Dots are grouped into brightness levels, so each level is a single fill.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GAP = 24; // px between dots
const BASE = 1.25; // px: dot radius at rest
const WAVE_LENGTH = 250; // px from crest to crest
const WAVE_SPEED = 70; // px/s the wave travels
const WAVE_ANGLE = -34; // degrees: direction the main wave travels
const WAVE_AMP = 0.9; // px the wave adds to, or takes from, the dot radius
const WAVE_ALPHA = 0.36; // opacity swing the wave adds
const POINTER_RADIUS = 150; // px: how far the pointer lifts the dots around it
const RING_SPEED = 400; // px/s a ripple ring travels
const RING_WIDTH = 46; // px: thickness of a ring
const RING_LIFE = 1.3; // seconds before a ring has faded
const RING_SPACING = 26; // px the pointer must move to start another ring
const MAX_RINGS = 10;
const LEVELS = 12; // brightness levels
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const MINT = [94, 234, 212];
const WHITE = [240, 253, 250];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

// One fill per level: mint at the dim end, almost white at the bright end.
const fills = Array.from({ length: LEVELS + 1 }, (_, level) => {
  const t = level / LEVELS;
  const mix = t * t;
  const channel = (index) => Math.round(MINT[index] + (WHITE[index] - MINT[index]) * mix);
  return `rgba(${channel(0)}, ${channel(1)}, ${channel(2)}, ${t.toFixed(3)})`;
});

const ringX = new Float32Array(MAX_RINGS);
const ringY = new Float32Array(MAX_RINGS);
const ringRadius = new Float32Array(MAX_RINGS);
const ringAge = new Float32Array(MAX_RINGS);
const ringFade = new Float32Array(MAX_RINGS);
let rings = 0;
let lastRingX = -1e9;
let lastRingY = -1e9;

const pointer = { x: 0, y: 0, active: false, scale: 0 };

let width = 0;
let height = 0;
let dpr = 1;
let cols = 0;
let rows = 0;
let level; // brightness level per dot
let radius; // radius per dot

function addRing(x, y) {
  if (rings >= MAX_RINGS) return;
  ringX[rings] = x;
  ringY[rings] = y;
  ringRadius[rings] = 0;
  ringAge[rings] = 0;
  ringFade[rings] = 1;
  rings++;
  lastRingX = x;
  lastRingY = y;
}

function build() {
  dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  width = hero.clientWidth;
  height = hero.clientHeight;
  if (!width || !height) return;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cols = Math.ceil(width / GAP) + 1;
  rows = Math.ceil(height / GAP) + 1;
  level = new Uint8Array(cols * rows);
  radius = new Float32Array(cols * rows);
  rings = 0;
  pointer.active = false;
  pointer.scale = 0;
  lastRingX = -1e9;
  lastRingY = -1e9;
}

function step(dt, time) {
  pointer.scale += ((pointer.active ? 1 : 0) - pointer.scale) * Math.min(1, dt * 12);

  for (let index = 0; index < rings; index++) {
    ringAge[index] += dt;
    ringRadius[index] += RING_SPEED * dt;
    if (ringAge[index] >= RING_LIFE) {
      rings--;
      ringX[index] = ringX[rings];
      ringY[index] = ringY[rings];
      ringRadius[index] = ringRadius[rings];
      ringAge[index] = ringAge[rings];
      ringFade[index] = ringFade[rings];
      index--;
      continue;
    }
    const left = 1 - ringAge[index] / RING_LIFE;
    ringFade[index] = left * left;
  }

  const dirX = Math.cos(WAVE_ANGLE * DEG);
  const dirY = Math.sin(WAVE_ANGLE * DEG);
  const mainWave = TAU / WAVE_LENGTH;
  const crossWave = TAU / (WAVE_LENGTH * 1.6);
  const phase = (time * WAVE_SPEED * TAU) / WAVE_LENGTH;
  const reach = POINTER_RADIUS;
  const reachSquared = reach * reach;
  const pointerX = pointer.x;
  const pointerY = pointer.y;
  const pointerScale = pointer.scale;
  const ringWidthSquared = RING_WIDTH * RING_WIDTH;

  let n = 0;
  for (let row = 0; row < rows; row++) {
    const y = (row + 0.5) * GAP;
    for (let col = 0; col < cols; col++, n++) {
      const x = (col + 0.5) * GAP;
      const along = (x * dirX + y * dirY) * mainWave - phase;
      const across = (x * dirY - y * dirX) * crossWave + phase * 0.7;
      const wave = Math.sin(along) * 0.65 + Math.sin(across) * 0.35;
      let r = BASE + WAVE_AMP * wave;
      let alpha = 0.16 + WAVE_ALPHA * (wave * 0.5 + 0.5);

      if (pointerScale > 0.01) {
        const dx = x - pointerX;
        const dy = y - pointerY;
        const distanceSquared = dx * dx + dy * dy;
        if (distanceSquared < reachSquared) {
          const lift = (1 - Math.sqrt(distanceSquared) / reach) ** 2 * pointerScale;
          r += 3.4 * lift;
          alpha += 0.95 * lift;
        }
      }
      for (let index = 0; index < rings; index++) {
        const offset = Math.hypot(x - ringX[index], y - ringY[index]) - ringRadius[index];
        const band = Math.exp((-offset * offset) / ringWidthSquared) * ringFade[index];
        r += 2.6 * band;
        alpha += 0.95 * band;
      }

      radius[n] = r;
      level[n] = Math.max(1, Math.min(LEVELS, Math.round(alpha * LEVELS)));
    }
  }
}

function draw() {
  ctx.clearRect(0, 0, width, height);
  for (let current = 1; current <= LEVELS; current++) {
    ctx.fillStyle = fills[current];
    ctx.beginPath();
    let any = false;
    let n = 0;
    for (let row = 0; row < rows; row++) {
      const y = (row + 0.5) * GAP;
      for (let col = 0; col < cols; col++, n++) {
        if (level[n] !== current) continue;
        const r = radius[n];
        ctx.moveTo((col + 0.5) * GAP + r, y);
        ctx.arc((col + 0.5) * GAP, y, r, 0, TAU);
        any = true;
      }
    }
    if (any) ctx.fill();
  }
}

let last = performance.now();
let elapsed = 0;
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  elapsed += dt;
  step(dt, elapsed);
  draw();
  requestAnimationFrame(frame);
}

window.addEventListener(
  'pointermove',
  (event) => {
    const x = event.clientX;
    const y = event.clientY;
    if (!pointer.active || Math.hypot(x - lastRingX, y - lastRingY) > RING_SPACING) addRing(x, y);
    pointer.x = x;
    pointer.y = y;
    pointer.active = true;
  },
  { passive: true },
);
window.addEventListener('pointerout', (event) => {
  if (!event.relatedTarget) pointer.active = false;
});
window.addEventListener('blur', () => {
  pointer.active = false;
});

build();
requestAnimationFrame(frame);
window.addEventListener('resize', build);
