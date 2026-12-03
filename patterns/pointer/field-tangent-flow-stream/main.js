/**
 * Tangent flow stream. Tracers ride a slow curl field; near the pointer the flow blends into
 * the tangent of the circle around it, with a radial correction that holds each particle at
 * its assigned ring radius. The result is three counter-rotating orbit streams centred on the
 * cursor. When the pointer rests, a ghost target drifts so the streams keep moving.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 2400;
const RING_R = [88, 168, 252]; // px orbit radii; the middle ring runs the other way
const ORBIT_REACH = 330;       // px at which the orbit influence ends
const ORBIT_SPEED = 120;       // px/s along the tangent
const RADIAL_K = 3.2;          // 1/s pull toward the ring radius
const RADIAL_CAP = 170;        // px/s cap on the radial correction
const AMBIENT_SPEED = 26;      // px/s drift
const STRETCH = 0.075;         // s of velocity drawn as the streak tail
const IDLE_AFTER = 3.0;        // s without pointer input before the ghost takes over
const FADE = 0.16;             // trail fade alpha per frame
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const modeEl = document.querySelector('[data-mode]');
const ctx = canvas.getContext('2d');

const COLORS = ['#39406e', '#5c6cd1', '#66d3e4', '#e3d6ff'];
const WIDTHS = [1, 1, 1.4, 1.8];
const ALPHAS = [0.35, 0.5, 0.7, 0.9];
const THRESH = [400, 2500, 9000, 1e9]; // speed-squared bucket edges

let W = 2;
let H = 2;

const px = new Float32Array(COUNT);
const py = new Float32Array(COUNT);
const vx = new Float32Array(COUNT);
const vy = new Float32Array(COUNT);
const ringIdx = new Uint8Array(COUNT);

let seed = 21;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function resize() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = W;
  canvas.height = H;
  ctx.fillStyle = '#080a16';
  ctx.fillRect(0, 0, W, H);
}

function init() {
  for (let i = 0; i < COUNT; i++) {
    px[i] = rnd() * W;
    py[i] = rnd() * H;
    vx[i] = 0;
    vy[i] = 0;
    ringIdx[i] = i % 3;
  }
}

let pointerX = -1e4;
let pointerY = -1e4;
let lastMoveT = -99;
window.addEventListener('pointermove', (e) => {
  pointerX = e.clientX;
  pointerY = e.clientY;
  lastMoveT = performance.now() / 1000;
});

let frameCount = 0;
let last = performance.now();
let fx = 0;
let fy = 0;

function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = Math.min(0.1, Math.max(0.001, (nowMs - last) / 1000));
  last = nowMs;

  if (fx === 0) {
    fx = W * 0.5;
    fy = H * 0.45;
  }

  const idle = t - lastMoveT > IDLE_AFTER;
  if (idle) {
    const gxp = W * (0.5 + 0.26 * Math.sin(t * 0.15));
    const gyp = H * (0.47 + 0.22 * Math.cos(t * 0.11));
    fx += (gxp - fx) * Math.min(1, dt * 1.2);
    fy += (gyp - fy) * Math.min(1, dt * 1.2);
  } else {
    fx += (pointerX - fx) * Math.min(1, dt * 5);
    fy += (pointerY - fy) * Math.min(1, dt * 5);
  }

  for (let i = 0; i < COUNT; i++) {
    const dx = px[i] - fx;
    const dy = py[i] - fy;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    let w = 1 - d / ORBIT_REACH;
    if (w < 0) w = 0;
    const ring = RING_R[ringIdx[i]];
    const dir = ringIdx[i] === 1 ? -1 : 1;
    const txv = (-dy / d) * ORBIT_SPEED * dir;
    const tyv = (dx / d) * ORBIT_SPEED * dir;
    const rk = (d - ring) * RADIAL_K;
    const cap = Math.min(1, RADIAL_CAP / (Math.abs(rk) + 1));
    const rxv = (-dx / d) * rk * cap;
    const ryv = (-dy / d) * rk * cap;
    const aAng = Math.sin(px[i] * 0.0016 + t * 0.05) * 1.9 + Math.cos(py[i] * 0.0013 - t * 0.042) * 1.3;
    const avx = Math.cos(aAng) * AMBIENT_SPEED;
    const avy = Math.sin(aAng) * AMBIENT_SPEED;
    const blend = w * w;
    const dvx = avx + (txv + rxv - avx) * blend;
    const dvy = avy + (tyv + ryv - avy) * blend;
    const f = Math.min(1, dt * 3.2);
    vx[i] += (dvx - vx[i]) * f;
    vy[i] += (dvy - vy[i]) * f;
    px[i] += vx[i] * dt;
    py[i] += vy[i] * dt;
    if (px[i] < -12) px[i] = W + 12; else if (px[i] > W + 12) px[i] = -12;
    if (py[i] < -12) py[i] = H + 12; else if (py[i] > H + 12) py[i] = -12;
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(8,10,22,0.16)';
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let b = 0; b < 4; b++) {
    ctx.strokeStyle = COLORS[b];
    ctx.lineWidth = WIDTHS[b];
    ctx.globalAlpha = ALPHAS[b];
    ctx.beginPath();
    const lo = b === 0 ? 0 : THRESH[b - 1];
    const hi = THRESH[b];
    for (let i = 0; i < COUNT; i++) {
      const s2 = vx[i] * vx[i] + vy[i] * vy[i];
      if (s2 < lo || s2 >= hi) continue;
      ctx.moveTo(px[i] - vx[i] * STRETCH, py[i] - vy[i] * STRETCH);
      ctx.lineTo(px[i], py[i]);
    }
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  if ((frameCount & 31) === 0) modeEl.textContent = idle ? 'drift' : 'orbit';
  frameCount++;
  requestAnimationFrame(frame);
}

new ResizeObserver(resize).observe(stage);
resize();
init();
requestAnimationFrame(frame);
