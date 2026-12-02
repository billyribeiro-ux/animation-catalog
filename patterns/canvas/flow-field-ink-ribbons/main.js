/**
 * Flow Field Ink Ribbons.
 * Particles trace a smooth 2D gradient-noise flow field, depositing luminous ink strokes
 * that gently fade into a dark background.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PARTICLE_COUNT = 340; // active ink tracers
const FIELD_SCALE = 0.0026; // spatial frequency of the flow field
const FIELD_SPEED = 0.14; // how fast the flow field evolves over time
const PARTICLE_SPEED = 115; // pixels per second
const TRAIL_FADE = 0.032; // background veil alpha per step
const WARMUP_STEPS = 48; // pre-drawn steps so ribbons are lush on load
const PALETTE = ['#ffbe76', '#f4845f', '#f7b267', '#e0575b', '#f6e7cb'];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;

// Smooth 2D value noise with cubic Hermite interpolation
const perm = new Uint8Array(512);
let seed = 9137;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < 256; i++) perm[i] = i;
for (let i = 255; i > 0; i--) {
  const j = Math.floor(rand() * (i + 1));
  const tmp = perm[i];
  perm[i] = perm[j];
  perm[j] = tmp;
}
for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];

function hash2(ix, iy) {
  return perm[(perm[ix & 255] + (iy & 255)) & 255] / 255;
}

function noise2(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

const px = new Float32Array(PARTICLE_COUNT);
const py = new Float32Array(PARTICLE_COUNT);
const age = new Float32Array(PARTICLE_COUNT);
const life = new Float32Array(PARTICLE_COUNT);
const col = new Uint8Array(PARTICLE_COUNT);
const lw = new Float32Array(PARTICLE_COUNT);

function resetParticle(i) {
  px[i] = rand() * width;
  py[i] = rand() * height;
  age[i] = 0;
  life[i] = 2.2 + rand() * 3.8;
  col[i] = Math.floor(rand() * PALETTE.length);
  lw[i] = 0.9 + rand() * 1.8;
}

function initParticles() {
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    resetParticle(i);
    age[i] = rand() * life[i];
  }
}

let simTime = 0;

function stepAndDraw(dt) {
  simTime += dt;
  ctx.fillStyle = `rgba(8, 9, 12, ${TRAIL_FADE})`;
  ctx.fillRect(0, 0, width, height);

  ctx.lineCap = 'round';
  const z = simTime * FIELD_SPEED;

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const ox = px[i];
    const oy = py[i];
    const n1 = noise2(ox * FIELD_SCALE + z, oy * FIELD_SCALE - z * 0.6);
    const n2 = noise2(ox * FIELD_SCALE * 2.1 - z * 0.5, oy * FIELD_SCALE * 2.1 + z);
    const angle = (n1 * 0.72 + n2 * 0.28) * Math.PI * 4.2;

    const nx = ox + Math.cos(angle) * PARTICLE_SPEED * dt;
    const ny = oy + Math.sin(angle) * PARTICLE_SPEED * dt;
    age[i] += dt;

    const t = age[i] / life[i];
    const alpha = Math.sin(Math.min(1, t) * Math.PI) * 0.58;

    if (nx >= 0 && nx <= width && ny >= 0 && ny <= height && age[i] < life[i]) {
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(nx, ny);
      ctx.strokeStyle = PALETTE[col[i]];
      ctx.globalAlpha = alpha;
      ctx.lineWidth = lw[i];
      ctx.stroke();
      px[i] = nx;
      py[i] = ny;
    } else {
      resetParticle(i);
    }
  }
  ctx.globalAlpha = 1;
}

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#08090c';
  ctx.fillRect(0, 0, width, height);
}

resize();
initParticles();
for (let i = 0; i < WARMUP_STEPS; i++) stepAndDraw(1 / 45);

new ResizeObserver(resize).observe(hero);

let last = performance.now();
function frame(now) {
  const elapsed = Math.min(0.18, Math.max(0.008, (now - last) / 1000));
  last = now;
  const sub = Math.max(1, Math.ceil(elapsed / 0.025));
  const dt = elapsed / sub;
  for (let k = 0; k < sub; k++) stepAndDraw(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
