/**
 * Verlet Cloth Curtain.
 * A 2D Verlet-integrated cloth mesh pinned along its top rail sways under procedural
 * wind gusts with iterative distance constraints and subtle quad shading.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 28; // horizontal mesh vertices
const ROWS = 18; // vertical mesh vertices
const GRAVITY = 820; // downward acceleration in px/s^2
const WIND_STRENGTH = 680; // peak lateral gust force
const DAMPING = 0.992; // velocity retention per step
const ITERATIONS = 5; // constraint relaxation passes per tick
const WARMUP_STEPS = 75; // ticks before first paint
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;

const total = COLS * ROWS;
const px = new Float32Array(total);
const py = new Float32Array(total);
const ox = new Float32Array(total);
const oy = new Float32Array(total);
const pinned = new Uint8Array(total);

let spacing = 24;
let simTime = 0;

function initMesh() {
  const clothW = Math.min(width * 0.54, 680);
  spacing = clothW / (COLS - 1);
  const startX = width * 0.42;
  const startY = height * 0.1;

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const idx = r * COLS + c;
      const x = startX + c * spacing;
      const y = startY + r * spacing;
      px[idx] = x;
      py[idx] = y;
      ox[idx] = x;
      oy[idx] = y;
      pinned[idx] = r === 0 && (c % 3 === 0 || c === COLS - 1) ? 1 : 0;
    }
  }
}

function step(dt) {
  simTime += dt;
  const dt2 = dt * dt;

  // Verlet integration with procedural wind gusts
  const gust =
    Math.sin(simTime * 1.4) * 0.55 +
    Math.sin(simTime * 2.9 + 1.2) * 0.35 +
    Math.cos(simTime * 0.7) * 0.25;

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      if (pinned[i]) continue;
      const vx = (px[i] - ox[i]) * DAMPING;
      const vy = (py[i] - oy[i]) * DAMPING;
      ox[i] = px[i];
      oy[i] = py[i];

      const wave = Math.sin(c * 0.28 - simTime * 3.1 + r * 0.16);
      const wx = WIND_STRENGTH * (0.45 + 0.55 * gust + 0.45 * wave) * (r / ROWS);
      const wy = GRAVITY + Math.cos(c * 0.22 + simTime * 2.1) * 90;

      px[i] += vx + wx * dt2;
      py[i] += vy + wy * dt2;
    }
  }

  // Distance constraint relaxation
  for (let iter = 0; iter < ITERATIONS; iter++) {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const i = r * COLS + c;
        if (c < COLS - 1) relax(i, i + 1, spacing);
        if (r < ROWS - 1) relax(i, i + COLS, spacing);
      }
    }
  }
}

function relax(a, b, rest) {
  const dx = px[b] - px[a];
  const dy = py[b] - py[a];
  const dist = Math.hypot(dx, dy) || 0.0001;
  const diff = (rest - dist) / dist;
  const pa = pinned[a];
  const pb = pinned[b];
  if (pa && pb) return;
  const wa = pa ? 0 : pb ? 1 : 0.5;
  const wb = pb ? 0 : pa ? 1 : 0.5;
  px[a] -= dx * diff * wa;
  py[a] -= dy * diff * wa;
  px[b] += dx * diff * wb;
  py[b] += dy * diff * wb;
}

function draw() {
  ctx.fillStyle = '#f3efe6';
  ctx.fillRect(0, 0, width, height);

  // Top curtain rail
  const leftX = px[0] - 24;
  const rightX = px[COLS - 1] + 24;
  const railY = py[0];
  ctx.strokeStyle = 'rgba(25, 24, 21, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(leftX, railY);
  ctx.lineTo(rightX, railY);
  ctx.stroke();

  // Subtle shaded cloth quads
  for (let r = 0; r < ROWS - 1; r++) {
    for (let c = 0; c < COLS - 1; c++) {
      const i0 = r * COLS + c;
      const i1 = i0 + 1;
      const i2 = i0 + COLS + 1;
      const i3 = i0 + COLS;
      const dx = px[i1] - px[i0];
      const stretch = Math.max(0, Math.min(1, (dx / spacing - 0.55) * 1.4));
      const shade = Math.round(234 - stretch * 24);
      ctx.fillStyle = `rgb(${shade}, ${shade - 8}, ${shade - 18})`;
      ctx.beginPath();
      ctx.moveTo(px[i0], py[i0]);
      ctx.lineTo(px[i1], py[i1]);
      ctx.lineTo(px[i2], py[i2]);
      ctx.lineTo(px[i3], py[i3]);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Crisp warp and weft threads
  ctx.strokeStyle = 'rgba(25, 24, 21, 0.28)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      if (c === 0) ctx.moveTo(px[i], py[i]);
      else ctx.lineTo(px[i], py[i]);
    }
  }
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      const i = r * COLS + c;
      if (r === 0) ctx.moveTo(px[i], py[i]);
      else ctx.lineTo(px[i], py[i]);
    }
  }
  ctx.stroke();

  // Pinned top anchors
  ctx.fillStyle = '#b8451a';
  for (let c = 0; c < COLS; c++) {
    if (!pinned[c]) continue;
    ctx.beginPath();
    ctx.arc(px[c], py[c], 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  initMesh();
  for (let i = 0; i < WARMUP_STEPS; i++) step(1 / 60);
  draw();
}

resize();
new ResizeObserver(resize).observe(hero);

let last = performance.now();
function frame(now) {
  const elapsed = Math.min(0.16, Math.max(0.008, (now - last) / 1000));
  last = now;
  const sub = Math.max(1, Math.ceil(elapsed / 0.016));
  const dt = elapsed / sub;
  for (let k = 0; k < sub; k++) step(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
