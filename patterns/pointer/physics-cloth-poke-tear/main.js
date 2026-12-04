/**
 * Tearable Verlet cloth.
 *
 * A grid of point masses hangs from a pinned top edge, integrated with Verlet and held
 * together by structural and shear distance constraints. Procedural wind keeps it billowing,
 * the pointer drags nearby threads with it, every quad is shaded by its local tension, and a
 * constraint stretched past its limit snaps, leaving a hole with frayed edges.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 36; // threads across
const ROWS = 21; // threads down
const GRAVITY = 1500; // downward pull on free threads, px/s²
const DAMPING = 0.986; // velocity kept per substep
const ITERATIONS = 3; // constraint relaxation passes per substep
const SUBSTEP = 1 / 120; // physics step, seconds
const WIND = 340; // strength of the procedural gusts
const POKE_RADIUS = 125; // reach of the pointer's nudge, px
const POKE_POWER = 5.5; // how hard a moving pointer drags threads along
const TEAR_STRETCH = 2.35; // stretch ratio at which a thread snaps
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stretchOut = document.querySelector('[data-stretch]');
const tornOut = document.querySelector('[data-torn]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let N = 0; // point count
let CT = 0; // constraint count
let X;
let Y;
let OX;
let OY;
let PIN;
let CA;
let CB;
let CREST;
let CALIVE;
let rightC;
let downC;
let torn = 0;
let spacingX = 1;
let spacingY = 1;

const pointer = { x: -9999, y: -9999, vx: 0, vy: 0, lastT: 0 };

function build() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const clothW = Math.min(W * 0.68, 980);
  spacingX = clothW / (COLS - 1);
  spacingY = spacingX * 0.92;
  const x0 = (W - clothW) / 2;
  const y0 = Math.min(226, H * 0.31);

  N = COLS * ROWS;
  X = new Float32Array(N);
  Y = new Float32Array(N);
  OX = new Float32Array(N);
  OY = new Float32Array(N);
  PIN = new Uint8Array(N);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      X[i] = OX[i] = x0 + c * spacingX;
      Y[i] = OY[i] = y0 + r * spacingY;
      PIN[i] = r === 0 ? 1 : 0;
    }
  }

  const structural = [];
  rightC = new Int32Array(N).fill(-1);
  downC = new Int32Array(N).fill(-1);
  const addStructural = (a, b, rest, slotA, slotB) => {
    slotA[0] = structural.length;
    structural.push({ a, b, rest });
  };
  const list = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      if (c < COLS - 1) {
        list.push({ a: i, b: i + 1, rest: spacingX, slot: rightC, at: i });
      }
      if (r < ROWS - 1) {
        list.push({ a: i, b: i + COLS, rest: spacingY, slot: downC, at: i });
      }
    }
  }
  CT = list.length;
  CA = new Int32Array(CT);
  CB = new Int32Array(CT);
  CREST = new Float32Array(CT);
  CALIVE = new Uint8Array(CT);
  list.forEach((item, j) => {
    CA[j] = item.a;
    CB[j] = item.b;
    CREST[j] = item.rest;
    CALIVE[j] = 1;
    item.slot[item.at] = j;
  });
  // Shear diagonals add stiffness without being drawn or torn.
  const shear = [];
  for (let r = 0; r < ROWS - 1; r++) {
    for (let c = 0; c < COLS - 1; c++) {
      const i = r * COLS + c;
      const d = Math.hypot(spacingX, spacingY);
      shear.push({ a: i, b: i + COLS + 1, rest: d }, { a: i + 1, b: i + COLS, rest: d });
    }
  }
  structural.push(...shear);
  CT += shear.length;
  CA2 = new Int32Array(CT);
  CB2 = new Int32Array(CT);
  CREST2 = new Float32Array(CT);
  CALIVE2 = new Uint8Array(CT);
  structural.forEach((item, j) => {
    CA2[j] = item.a;
    CB2[j] = item.b;
    CREST2[j] = item.rest;
    CALIVE2[j] = 1;
  });
  for (let j = 0; j < list.length; j++) {
    CA2[j] = CA[j];
    CB2[j] = CB[j];
    CREST2[j] = CREST[j];
    CALIVE2[j] = CALIVE[j];
  }
  CA = CA2;
  CB = CB2;
  CREST = CREST2;
  CALIVE = CALIVE2;
  torn = 0;
}

let CA2;
let CB2;
let CREST2;
let CALIVE2;

function step(dt, t) {
  const poke2 = POKE_RADIUS * POKE_RADIUS;
  for (let i = 0; i < N; i++) {
    if (PIN[i]) continue;
    const x = X[i];
    const y = Y[i];
    let ax = WIND * (Math.sin(t * 1.35 + y * 0.006 + x * 0.003) + 0.45 * Math.sin(t * 0.57 + x * 0.011));
    let ay = GRAVITY + 110 * Math.cos(t * 0.8 + x * 0.005 + y * 0.004);
    const dx = x - pointer.x;
    const dy = y - pointer.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < poke2) {
      const d = Math.sqrt(d2) || 1;
      const g = (1 - d / POKE_RADIUS) ** 2;
      ax += pointer.vx * POKE_POWER * g + (dx / d) * 420 * g;
      ay += pointer.vy * POKE_POWER * g + (dy / d) * 420 * g;
    }
    const nx = x + (x - OX[i]) * DAMPING + ax * dt * dt;
    const ny = y + (y - OY[i]) * DAMPING + ay * dt * dt;
    OX[i] = x;
    OY[i] = y;
    X[i] = nx;
    Y[i] = ny;
  }

  for (let k = 0; k < ITERATIONS; k++) {
    for (let j = 0; j < CT; j++) {
      if (!CALIVE[j]) continue;
      const a = CA[j];
      const b = CB[j];
      const rest = CREST[j];
      const dx = X[b] - X[a];
      const dy = Y[b] - Y[a];
      const d = Math.hypot(dx, dy) || 1e-4;
      if (k === 0 && d > rest * TEAR_STRETCH) {
        CALIVE[j] = 0;
        torn++;
        continue;
      }
      const diff = (d - rest) / d * 0.5;
      if (!PIN[a]) {
        X[a] += dx * diff;
        Y[a] += dy * diff;
      }
      if (!PIN[b]) {
        X[b] -= dx * diff;
        Y[b] -= dy * diff;
      }
    }
  }
}

const TOP = [172, 56, 78];
const BOTTOM = [228, 126, 52];
const LIT = [255, 224, 166];
const DARK = [74, 22, 42];

function quadColor(rowT, s) {
  let r = TOP[0] + (BOTTOM[0] - TOP[0]) * rowT;
  let g = TOP[1] + (BOTTOM[1] - TOP[1]) * rowT;
  let b = TOP[2] + (BOTTOM[2] - TOP[2]) * rowT;
  const lit = Math.min(0.78, Math.max(0, (s - 1) * 1.25));
  const dark = Math.min(0.5, Math.max(0, (1 - s) * 1.9));
  r = r + (LIT[0] - r) * lit;
  g = g + (LIT[1] - g) * lit;
  b = b + (LIT[2] - b) * lit;
  r = r + (DARK[0] - r) * dark;
  g = g + (DARK[1] - g) * dark;
  b = b + (DARK[2] - b) * dark;
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  let maxStretch = 1;
  for (let r = 0; r < ROWS - 1; r++) {
    const rowT = r / (ROWS - 2 || 1);
    for (let c = 0; c < COLS - 1; c++) {
      const i = r * COLS + c;
      const eR = rightC[i];
      const eR2 = rightC[i + 1];
      const eD = downC[i];
      const eD2 = downC[i + 1];
      const edges = [eR, eR2, eD, eD2];
      const a = i;
      const b = i + 1;
      const d = i + COLS + 1;
      const e = i + COLS;
      if (eR < 0 || eR2 < 0 || eD < 0 || eD2 < 0 || !CALIVE[eR] || !CALIVE[eR2] || !CALIVE[eD] || !CALIVE[eD2]) {
        // Torn cell: sketch the threads that survived as frayed ends.
        ctx.strokeStyle = 'rgba(255, 217, 160, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (const [p, q] of [[a, b], [e, d], [a, e], [b, d]]) {
          if (Math.abs(p - q) === 1 || Math.abs(p - q) === COLS) {
            ctx.moveTo(X[p], Y[p]);
            ctx.lineTo(X[q], Y[q]);
          }
        }
        ctx.stroke();
        continue;
      }
      const sh = (Math.hypot(X[b] - X[a], Y[b] - Y[a]) / spacingX + Math.hypot(X[d] - X[e], Y[d] - Y[e]) / spacingX) * 0.5;
      const sv = (Math.hypot(X[e] - X[a], Y[e] - Y[a]) / spacingY + Math.hypot(X[d] - X[b], Y[d] - Y[b]) / spacingY) * 0.5;
      const s = (sh + sv) * 0.5;
      if (s > maxStretch) maxStretch = s;
      ctx.fillStyle = quadColor(rowT, s);
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(X[a], Y[a]);
      ctx.lineTo(X[b], Y[b]);
      ctx.lineTo(X[d], Y[d]);
      ctx.lineTo(X[e], Y[e]);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  return maxStretch;
}

let last = performance.now();
let acc = 0;
let frameCount = 0;

function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const decay = Math.exp(-6 * dt);
  pointer.vx *= decay;
  pointer.vy *= decay;
  acc += dt;
  let steps = 0;
  while (acc >= SUBSTEP && steps < 10) {
    step(SUBSTEP, t - acc + SUBSTEP);
    acc -= SUBSTEP;
    steps++;
  }
  if (steps === 10) acc = 0;
  const maxStretch = draw();
  frameCount++;
  if (frameCount % 10 === 0) {
    stretchOut.textContent = `${Math.round(maxStretch * 100)}%`;
    tornOut.textContent = String(torn);
  }
  requestAnimationFrame(frame);
}

window.addEventListener('pointermove', (event) => {
  const dt = Math.min(0.05, Math.max(0.008, (event.timeStamp - pointer.lastT) / 1000));
  const ivx = (event.clientX - pointer.x) / dt;
  const ivy = (event.clientY - pointer.y) / dt;
  if (pointer.x > -9000) {
    pointer.vx = Math.max(-3200, Math.min(3200, pointer.vx * 0.55 + ivx * 0.45));
    pointer.vy = Math.max(-3200, Math.min(3200, pointer.vy * 0.55 + ivy * 0.45));
  }
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.lastT = event.timeStamp;
});

window.addEventListener('resize', build);

build();
// Prewarm so the first painted frame already hangs with a natural sag.
pointer.x = W / 2;
pointer.y = H / 2;
for (let k = 0; k < 160; k++) step(SUBSTEP, k * SUBSTEP);
requestAnimationFrame(frame);
