/**
 * Stardust twinkle. A field of drifting grains, each twinkling on its own clock. The pointer
 * leaves a short-lived wake: grains near a recent wake point are pulled toward it, brighten
 * and twinkle faster, then relax and rejoin the drift as the wake cools.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 1150;        // grains in the field
const WAKE_RADIUS = 140;   // px around a wake point where dust reacts
const WAKE_PULL = 300;     // pull strength toward a wake point, px/s^2
const TRAIL_POINTS = 24;   // wake points remembered
const TRAIL_LINGER = 1.5;  // seconds a wake point keeps pulling
const TWINKLE_RATE = 2.2;  // rad/s of a grain's idle twinkle
const WAKE_TWINKLE = 7;    // extra twinkle rad/s while gathered
const DRIFT = 9;           // px/s of ambient drift
const RENDER_SCALE = 0.62; // canvas backing scale; the glow reads fine soft
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const gatheredEl = document.querySelector('[data-gathered]');
const xyEl = document.querySelector('[data-xy]');
const ctx = canvas.getContext('2d');

let W = 2;
let H = 2;

function makeSprite(r, g, b) {
  const s = document.createElement('canvas');
  s.width = 48;
  s.height = 48;
  const c = s.getContext('2d');
  const grad = c.createRadialGradient(24, 24, 0, 24, 24, 24);
  grad.addColorStop(0, `rgba(${r},${g},${b},1)`);
  grad.addColorStop(0.35, `rgba(${r},${g},${b},0.4)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  c.fillStyle = grad;
  c.fillRect(0, 0, 48, 48);
  return s;
}
const SPRITES = [makeSprite(255, 224, 168), makeSprite(214, 227, 255), makeSprite(168, 240, 255)];

let seed = 9;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const px = new Float32Array(COUNT);
const py = new Float32Array(COUNT);
const vx = new Float32Array(COUNT);
const vy = new Float32Array(COUNT);
const bvx = new Float32Array(COUNT);
const bvy = new Float32Array(COUNT);
const size = new Float32Array(COUNT);
const phase = new Float32Array(COUNT);
const energy = new Float32Array(COUNT);
const spriteIdx = new Uint8Array(COUNT);

const tx = new Float32Array(TRAIL_POINTS);
const ty = new Float32Array(TRAIL_POINTS);
const tt = new Float32Array(TRAIL_POINTS).fill(-99);
let trailHead = 0;

function pushTrail(x, y, t) {
  tx[trailHead] = x;
  ty[trailHead] = y;
  tt[trailHead] = t;
  trailHead = (trailHead + 1) % TRAIL_POINTS;
}

let pointerSeen = false;
window.addEventListener('pointermove', (e) => {
  pointerSeen = true;
  pushTrail(e.clientX, e.clientY, performance.now() / 1000);
  if ((frameCount & 3) === 0) xyEl.textContent = `${e.clientX | 0} , ${e.clientY | 0}`;
});

function resize() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * RENDER_SCALE);
  canvas.height = Math.round(H * RENDER_SCALE);
  ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
  ctx.fillStyle = '#060810';
  ctx.fillRect(0, 0, W, H);
}

function init() {
  for (let i = 0; i < COUNT; i++) {
    px[i] = rnd() * W;
    py[i] = rnd() * H;
    const a = rnd() * Math.PI * 2;
    const s = DRIFT * (0.35 + rnd() * 0.9);
    bvx[i] = Math.cos(a) * s;
    bvy[i] = Math.sin(a) * s * 0.7;
    vx[i] = bvx[i];
    vy[i] = bvy[i];
    size[i] = 3 + rnd() * 6;
    phase[i] = rnd() * Math.PI * 2;
    spriteIdx[i] = i % 3 === 0 ? 1 : i % 7 === 0 ? 2 : 0;
  }
}

function step(h, t) {
  const cut = t - TRAIL_LINGER;
  for (let i = 0; i < COUNT; i++) {
    let ax = (bvx[i] - vx[i]) * 0.8;
    let ay = (bvy[i] - vy[i]) * 0.8;
    let e = 0;
    if (pointerSeen) {
      for (let k = 0; k < TRAIL_POINTS; k += 2) {
        if (tt[k] < cut) continue;
        const dx = tx[k] - px[i];
        const dy = ty[k] - py[i];
        const d2 = dx * dx + dy * dy;
        if (d2 > WAKE_RADIUS * WAKE_RADIUS) continue;
        const d = Math.sqrt(d2) || 1;
        const f = 1 - d / WAKE_RADIUS;
        ax += (dx / d) * f * WAKE_PULL;
        ay += (dy / d) * f * WAKE_PULL;
        if (f > e) e = f;
      }
    }
    vx[i] += ax * h;
    vy[i] += ay * h;
    const damp = Math.exp(-h * (e > 0.03 ? 2.6 : 0.6));
    vx[i] *= damp;
    vy[i] *= damp;
    px[i] += vx[i] * h;
    py[i] += vy[i] * h;
    if (px[i] < -24) px[i] = W + 24; else if (px[i] > W + 24) px[i] = -24;
    if (py[i] < -24) py[i] = H + 24; else if (py[i] > H + 24) py[i] = -24;
    const rate = e > energy[i] ? 9 : 1.6;
    energy[i] += (e - energy[i]) * Math.min(1, rate * h);
  }
}

let frameCount = 0;

function draw(t) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#060810';
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  const glowCut = t - TRAIL_LINGER * 0.8;
  for (let k = 0; k < TRAIL_POINTS; k++) {
    if (tt[k] < glowCut) continue;
    ctx.globalAlpha = 0.06 * (1 - (t - tt[k]) / (TRAIL_LINGER * 0.8));
    ctx.drawImage(SPRITES[1], tx[k] - 70, ty[k] - 70, 140, 140);
  }
  let gathered = 0;
  for (let i = 0; i < COUNT; i++) {
    const e = energy[i];
    if (e > 0.3) gathered++;
    const tw = 0.5 + 0.5 * Math.sin(t * (TWINKLE_RATE + e * WAKE_TWINKLE) + phase[i]);
    ctx.globalAlpha = Math.min(1, (0.16 + 0.44 * tw) * (1 + 2.4 * e));
    const s = size[i] * (1 + 1.4 * e);
    ctx.drawImage(SPRITES[spriteIdx[i]], px[i] - s, py[i] - s, s * 2, s * 2);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  if ((frameCount & 7) === 0) gatheredEl.textContent = String(gathered);
  frameCount++;
}

let last = performance.now();

function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = Math.min(0.12, Math.max(0.001, (nowMs - last) / 1000));
  last = nowMs;
  const steps = dt > 0.05 ? 3 : 1;
  const h = dt / steps;
  for (let s = 0; s < steps; s++) step(h, t);
  draw(t);
  requestAnimationFrame(frame);
}

new ResizeObserver(resize).observe(stage);
resize();
init();
requestAnimationFrame(frame);
