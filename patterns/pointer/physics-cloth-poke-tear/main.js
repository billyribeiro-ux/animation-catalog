/**
 * Tearable Verlet cloth.
 *
 * Point masses hang from a pinned top edge and integrate in three dimensions with Verlet,
 * held together by structural and shear distance constraints. A travelling wind pushes the
 * sheet out of plane so it billows in folds, shaded per quad from its surface normal; the
 * pointer presses a lasting dent into the weave and drags threads with its motion; and a
 * constraint stretched past its limit snaps, leaving a hole with frayed edges.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 36; // threads across
const ROWS = 21; // threads down
const GRAVITY = 1500; // downward pull on free threads, px/s²
const DAMPING = 0.985; // velocity kept per substep
const ITERATIONS = 3; // constraint relaxation passes per substep
const SUBSTEP = 1 / 120; // physics step, seconds
const WIND = 260; // in-plane gust strength
const LIFT_WIND = 300; // out-of-plane billow strength
const POKE_RADIUS = 130; // reach of the pointer's press, px
const POKE_HOLD = 24000; // sustained push while the pointer rests on the cloth
const POKE_POWER = 4.5; // how hard a moving pointer drags threads along
const TEAR_STRETCH = 2.3; // stretch ratio at which a thread snaps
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
let Z;
let OX;
let OY;
let OZ;
let PIN;
let CA;
let CB;
let CREST;
let CALIVE;
let rightC; // constraint index of the horizontal edge leaving each point
let downC; // constraint index of the vertical edge leaving each point
let SX;
let SY;
let clothCX = 0;
let torn = 0;
let maxStretch = 1;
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
  clothCX = W / 2;

  N = COLS * ROWS;
  X = new Float32Array(N);
  Y = new Float32Array(N);
  Z = new Float32Array(N);
  OX = new Float32Array(N);
  OY = new Float32Array(N);
  OZ = new Float32Array(N);
  PIN = new Uint8Array(N);
  SX = new Float32Array(N);
  SY = new Float32Array(N);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      X[i] = OX[i] = x0 + c * spacingX;
      Y[i] = OY[i] = y0 + r * spacingY;
      Z[i] = OZ[i] = 0;
      PIN[i] = r === 0 ? 1 : 0;
    }
  }

  const edges = [];
  rightC = new Int32Array(N).fill(-1);
  downC = new Int32Array(N).fill(-1);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      if (c < COLS - 1) {
        rightC[i] = edges.length;
        edges.push({ a: i, b: i + 1, rest: spacingX });
      }
      if (r < ROWS - 1) {
        downC[i] = edges.length;
        edges.push({ a: i, b: i + COLS, rest: spacingY });
      }
    }
  }
  // Shear diagonals add stiffness; they are solved but never drawn or torn.
  const shearRest = Math.hypot(spacingX, spacingY);
  for (let r = 0; r < ROWS - 1; r++) {
    for (let c = 0; c < COLS - 1; c++) {
      const i = r * COLS + c;
      edges.push({ a: i, b: i + COLS + 1, rest: shearRest });
      edges.push({ a: i + 1, b: i + COLS, rest: shearRest });
    }
  }

  CT = edges.length;
  CA = new Int32Array(CT);
  CB = new Int32Array(CT);
  CREST = new Float32Array(CT);
  CALIVE = new Uint8Array(CT);
  edges.forEach((edge, j) => {
    CA[j] = edge.a;
    CB[j] = edge.b;
    CREST[j] = edge.rest;
    CALIVE[j] = 1;
  });
  torn = 0;
}

function step(dt, t) {
  const poke2 = POKE_RADIUS * POKE_RADIUS;
  maxStretch = 1;
  for (let i = 0; i < N; i++) {
    if (PIN[i]) continue;
    const x = X[i];
    const y = Y[i];
    let ax = WIND * (Math.sin(t * 1.15 - y * 0.0045) + 0.4 * Math.sin(t * 0.53 + x * 0.011));
    let ay = GRAVITY;
    let az = LIFT_WIND * (Math.sin(t * 1.2 - y * 0.006 + x * 0.002) + 0.45 * Math.sin(t * 0.71 + x * 0.006 + y * 0.004));
    const dx = x - pointer.x;
    const dy = y - pointer.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < poke2) {
      const d = Math.sqrt(d2) || 1;
      const g = (1 - d / POKE_RADIUS) ** 2;
      ax += ((dx / d) * POKE_HOLD + pointer.vx * POKE_POWER) * g;
      ay += ((dy / d) * POKE_HOLD * 0.7 + pointer.vy * POKE_POWER) * g;
      az += POKE_HOLD * 0.5 * g;
    }
    const nx = x + (x - OX[i]) * DAMPING + ax * dt * dt;
    const ny = y + (y - OY[i]) * DAMPING + ay * dt * dt;
    const nz = Z[i] + (Z[i] - OZ[i]) * DAMPING + az * dt * dt;
    OX[i] = x;
    OY[i] = y;
    OZ[i] = Z[i];
    X[i] = nx;
    Y[i] = ny;
    Z[i] = nz;
  }

  for (let k = 0; k < ITERATIONS; k++) {
    for (let j = 0; j < CT; j++) {
      if (!CALIVE[j]) continue;
      const a = CA[j];
      const b = CB[j];
      const rest = CREST[j];
      const dx = X[b] - X[a];
      const dy = Y[b] - Y[a];
      const dz = Z[b] - Z[a];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4;
      if (k === 0) {
        const s = d / rest;
        if (s > maxStretch) maxStretch = s;
        if (s > TEAR_STRETCH) {
          CALIVE[j] = 0;
          torn++;
          continue;
        }
      }
      const diff = ((d - rest) / d) * 0.5;
      if (!PIN[a]) {
        X[a] += dx * diff;
        Y[a] += dy * diff;
        Z[a] += dz * diff;
      }
      if (!PIN[b]) {
        X[b] -= dx * diff;
        Y[b] -= dy * diff;
        Z[b] -= dz * diff;
      }
    }
  }
}

const TOP = [172, 56, 78];
const BOTTOM = [228, 126, 52];
const LIT = [255, 224, 166];
const DARK = [74, 22, 42];

function draw() {
  ctx.clearRect(0, 0, W, H);
  // Perspective: points lifted toward the viewer spread out from the cloth's centre.
  for (let i = 0; i < N; i++) {
    let s = 1 + Z[i] * 0.0011;
    s = Math.max(0.8, Math.min(1.25, s));
    SX[i] = clothCX + (X[i] - clothCX) * s;
    SY[i] = Y[i] * s;
  }
  // Light from the upper left, mostly out of the screen.
  const lx = -0.32;
  const ly = -0.4;
  const lz = 0.85;
  ctx.lineWidth = 1;
  for (let r = 0; r < ROWS - 1; r++) {
    const rowT = r / (ROWS - 2 || 1);
    for (let c = 0; c < COLS - 1; c++) {
      const i = r * COLS + c;
      const a = i;
      const b = i + 1;
      const d = i + COLS + 1;
      const e = i + COLS;
      const eT = rightC[i];
      const eB = rightC[i + COLS];
      const eL = downC[i];
      const eR = downC[i + 1];
      if (eT < 0 || eB < 0 || eL < 0 || eR < 0 || !CALIVE[eT] || !CALIVE[eB] || !CALIVE[eL] || !CALIVE[eR]) {
        // Torn cell: sketch the threads that survived as frayed ends.
        ctx.strokeStyle = 'rgba(255, 217, 160, 0.55)';
        ctx.beginPath();
        for (const [p, q] of [[a, b], [e, d], [a, e], [b, d]]) {
          ctx.moveTo(SX[p], SY[p]);
          ctx.lineTo(SX[q], SY[q]);
        }
        ctx.stroke();
        continue;
      }
      // Tension from 3D edge lengths.
      const sh = (len3(a, b) / spacingX + len3(e, d) / spacingX) * 0.5;
      const sv = (len3(a, e) / spacingY + len3(b, d) / spacingY) * 0.5;
      const s = (sh + sv) * 0.5;
      // Fold shading from the quad's out-of-plane gradient.
      const dzx = ((Z[b] + Z[d]) - (Z[a] + Z[e])) * 0.5 / spacingX;
      const dzy = ((Z[e] + Z[d]) - (Z[a] + Z[b])) * 0.5 / spacingY;
      const nl = Math.hypot(dzx, dzy, 1);
      const diff = Math.max(0, (-dzx * lx - dzy * ly + lz) / nl);
      let bright = 0.45 + 0.75 * diff;
      let cr = TOP[0] + (BOTTOM[0] - TOP[0]) * rowT;
      let cg = TOP[1] + (BOTTOM[1] - TOP[1]) * rowT;
      let cb = TOP[2] + (BOTTOM[2] - TOP[2]) * rowT;
      cr *= bright;
      cg *= bright;
      cb *= bright;
      const lit = Math.min(0.75, Math.max(0, (s - 1) * 1.25));
      const dark = Math.min(0.45, Math.max(0, (1 - s) * 1.7));
      cr = cr + (LIT[0] - cr) * lit;
      cg = cg + (LIT[1] - cg) * lit;
      cb = cb + (LIT[2] - cb) * lit;
      cr = cr + (DARK[0] - cr) * dark;
      cg = cg + (DARK[1] - cg) * dark;
      cb = cb + (DARK[2] - cb) * dark;
      const fill = `rgb(${Math.min(255, cr) | 0},${Math.min(255, cg) | 0},${Math.min(255, cb) | 0})`;
      ctx.fillStyle = fill;
      ctx.strokeStyle = fill;
      ctx.beginPath();
      ctx.moveTo(SX[a], SY[a]);
      ctx.lineTo(SX[b], SY[b]);
      ctx.lineTo(SX[d], SY[d]);
      ctx.lineTo(SX[e], SY[e]);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
}

function len3(a, b) {
  const dx = X[b] - X[a];
  const dy = Y[b] - Y[a];
  const dz = Z[b] - Z[a];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

let last = performance.now();
let acc = 0;
let frameCount = 0;

function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const decay = Math.exp(-2.5 * dt);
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
  draw();
  frameCount++;
  if (frameCount % 10 === 0) {
    stretchOut.textContent = `${Math.round(maxStretch * 100)}%`;
    tornOut.textContent = String(torn);
  }
  requestAnimationFrame(frame);
}

window.addEventListener('pointermove', (event) => {
  const dt = Math.min(0.05, Math.max(0.008, (event.timeStamp - pointer.lastT) / 1000));
  if (pointer.x > -9000) {
    const ivx = (event.clientX - pointer.x) / dt;
    const ivy = (event.clientY - pointer.y) / dt;
    pointer.vx = Math.max(-3200, Math.min(3200, pointer.vx * 0.55 + ivx * 0.45));
    pointer.vy = Math.max(-3200, Math.min(3200, pointer.vy * 0.55 + ivy * 0.45));
  }
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.lastT = event.timeStamp;
});

window.addEventListener('resize', build);

build();
// Prewarm so the first painted frame already hangs mid-billow.
pointer.x = W / 2;
pointer.y = H / 2;
for (let k = 0; k < 200; k++) step(SUBSTEP, k * SUBSTEP);
requestAnimationFrame(frame);
