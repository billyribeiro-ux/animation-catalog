/**
 * Interactive Verlet-integrated silk drape billowing in a breeze.
 *
 * A rectangular grid of Verlet masses hangs from brass rings along a top rail. Structural
 * and shear constraints keep the weave supple while layered oscillating breezes and a
 * smoothed pointer wind eddy sweep sculptural folds across the cloth. Each horizontal cloth
 * band is rendered as a smooth quadratic-spline strip shaded by a multi-stop linear gradient
 * sampled from vertex normals, giving silky continuous specular sheen without flat facets.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 30; // cloth columns across the span
const ROWS = 22; // cloth rows from top rail to hem
const GRAVITY = 820; // downward acceleration in px/s^2
const DAMPING = 0.978; // velocity retention per physics step
const WIND_BASE = 85; // gentle ambient horizontal breeze sway
const WIND_GUST = 340; // traveling wave gust amplitude creating lush diagonal folds
const POINTER_FORCE = 2900; // gust impulse applied around the cursor
const POINTER_RADIUS = 190; // influence radius around the pointer in px
const ITERATIONS = 6; // distance-constraint relaxation passes per step
const WARMUP_STEPS = 85; // pre-simulation steps so folds are natural on first frame
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let spacingX = 24;
let spacingY = 24;
let railLeft = 360;
let railTop = 82;
let railWidth = 760;

const count = COLS * ROWS;
const px = new Float32Array(count);
const py = new Float32Array(count);
const ox = new Float32Array(count);
const oy = new Float32Array(count);
const pz = new Float32Array(count);
const oz = new Float32Array(count);
const pinned = new Uint8Array(count);

// Pre-allocated vertex lighting buffer (zero per-frame allocations).
const vR = new Uint8Array(count);
const vG = new Uint8Array(count);
const vB = new Uint8Array(count);

const conA = [];
const conB = [];
const conL = [];
const conK = [];

function addConstraint(a, b, len, k = 1) {
  conA.push(a);
  conB.push(b);
  conL.push(len);
  conK.push(k);
}

function buildCloth() {
  conA.length = 0;
  conB.length = 0;
  conL.length = 0;
  conK.length = 0;

  railLeft = Math.max(width * 0.30, 340);
  railWidth = Math.min(width * 0.62, width - railLeft - 56);
  railTop = Math.max(66, height * 0.12);
  // Slight horizontal fullness (1.04x spacing) lets deep natural drapery pleats form cleanly.
  const pinSpan = railWidth / (COLS - 1);
  spacingX = pinSpan * 1.03;
  spacingY = Math.min((height * 0.72) / (ROWS - 1), pinSpan * 1.12);

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const idx = r * COLS + c;
      const x = railLeft + c * pinSpan;
      const y = railTop + r * spacingY;
      const pleat = Math.sin(c * 0.78) * 18 * (0.2 + 0.8 * (r / ROWS));
      px[idx] = ox[idx] = x;
      py[idx] = oy[idx] = y;
      pz[idx] = oz[idx] = pleat;
      pinned[idx] = r === 0 && (c === 0 || c === COLS - 1 || c % 4 === 0) ? 1 : 0;
    }
  }

  const diag = Math.hypot(spacingX, spacingY);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const idx = r * COLS + c;
      if (c < COLS - 1) addConstraint(idx, idx + 1, spacingX);
      if (r < ROWS - 1) addConstraint(idx, idx + COLS, spacingY);
      if (c < COLS - 1 && r < ROWS - 1) {
        addConstraint(idx, idx + COLS + 1, diag);
        addConstraint(idx + 1, idx + COLS, diag);
      }
      // Soft bend constraints (skip-two neighbours) keep the free left and
      // right edge columns from collapsing into an every-other-vertex zigzag
      // when a fast pointer sweep kicks them.
      if (c < COLS - 2) addConstraint(idx, idx + 2, spacingX * 2, 0.5);
      if (r < ROWS - 2) addConstraint(idx, idx + 2 * COLS, spacingY * 2, 0.5);
    }
  }
}

const pointer = {
  active: false,
  x: 640,
  y: 360,
  sx: 640,
  sy: 360,
  vx: 0,
  vy: 0,
};

hero.addEventListener('pointermove', (event) => {
  const rect = hero.getBoundingClientRect();
  const nx = event.clientX - rect.left;
  const ny = event.clientY - rect.top;
  if (!pointer.active) {
    pointer.sx = nx;
    pointer.sy = ny;
  }
  pointer.active = true;
  pointer.x = nx;
  pointer.y = ny;
});

hero.addEventListener('pointerleave', () => {
  pointer.active = false;
});

function stepPhysics(dt, clock) {
  const dt2 = dt * dt;
  const prevSx = pointer.sx;
  const prevSy = pointer.sy;
  pointer.sx += (pointer.x - pointer.sx) * 0.14;
  pointer.sy += (pointer.y - pointer.sy) * 0.14;
  pointer.vx = (pointer.sx - prevSx) / Math.max(dt, 0.008);
  pointer.vy = (pointer.sy - prevSy) / Math.max(dt, 0.008);

  const pRad2 = POINTER_RADIUS * POINTER_RADIUS;
  const sway = Math.sin(clock * 1.15);

  for (let i = 0; i < count; i++) {
    if (pinned[i]) continue;
    const r = (i / COLS) | 0;
    const c = i - r * COLS;
    const rowFactor = r / (ROWS - 1);

    const vx = (px[i] - ox[i]) * DAMPING;
    const vy = (py[i] - oy[i]) * DAMPING;
    const vz = (pz[i] - oz[i]) * DAMPING;

    ox[i] = px[i];
    oy[i] = py[i];
    oz[i] = pz[i];

    // Sculptural traveling waves in X and Z so silk billows smoothly without folding back over itself.
    const wave1 = Math.sin(clock * 2.2 - c * 0.28 + r * 0.22);
    const wave2 = Math.cos(clock * 3.1 + c * 0.19 - r * 0.31);
    const wave3 = Math.sin(clock * 1.5 + c * 0.42 + r * 0.14);

    let fx = (WIND_BASE * (0.4 + 0.8 * sway) + WIND_GUST * 0.55 * wave1 + WIND_GUST * 0.32 * wave2) * (0.25 + rowFactor * 0.9);
    let fy = GRAVITY + wave2 * 85 * rowFactor;
    let fz = (wave1 * 640 + wave2 * 390 + wave3 * 240) * (0.25 + rowFactor * 0.95) - pz[i] * 9.5;

    if (pointer.active) {
      const dx = px[i] - pointer.sx;
      const dy = py[i] - pointer.sy;
      const d2 = dx * dx + dy * dy;
      if (d2 < pRad2) {
        const dist = Math.sqrt(d2) + 0.001;
        const falloff = 1 - dist / POINTER_RADIUS;
        const f2 = falloff * falloff;
        // Clamp the pointer wind: a fast synthetic sweep must not inject an
        // impulse violent enough to kick edge vertices into a zigzag.
        const pvx = Math.max(-1100, Math.min(1100, pointer.vx));
        const pvy = Math.max(-900, Math.min(900, pointer.vy));
        fx += (dx / dist) * POINTER_FORCE * f2 * 0.52 + pvx * 6.0 * f2;
        fy += (dy / dist) * POINTER_FORCE * f2 * 0.36 + pvy * 4.5 * f2;
        fz += POINTER_FORCE * 1.65 * f2;
      }
    }

    px[i] += vx + fx * dt2;
    py[i] += vy + fy * dt2;
    pz[i] += vz + fz * dt2;
  }

  const nCon = conA.length;
  for (let iter = 0; iter < ITERATIONS; iter++) {
    for (let k = 0; k < nCon; k++) {
      const a = conA[k];
      const b = conB[k];
      const dx = px[b] - px[a];
      const dy = py[b] - py[a];
      const dz = pz[b] - pz[a];
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.0001;
      const diff = ((dist - conL[k]) / dist) * conK[k];
      const pinA = pinned[a];
      const pinB = pinned[b];
      if (pinA && pinB) continue;
      if (pinA) {
        px[b] -= dx * diff;
        py[b] -= dy * diff;
        pz[b] -= dz * diff;
      } else if (pinB) {
        px[a] += dx * diff;
        py[a] += dy * diff;
        pz[a] += dz * diff;
      } else {
        const half = diff * 0.5;
        px[a] += dx * half;
        py[a] += dy * half;
        pz[a] += dz * half;
        px[b] -= dx * half;
        py[b] -= dy * half;
        pz[b] -= dz * half;
      }
    }
  }
}

function computeVertexLighting() {
  // Warm upper-left key light + subtle cool rim light for true silk sheen.
  const lx = -0.58;
  const ly = -0.36;
  const lz = 0.73;

  for (let r = 0; r < ROWS; r++) {
    const rPrev = r > 0 ? r - 1 : r;
    const rNext = r < ROWS - 1 ? r + 1 : r;
    for (let c = 0; c < COLS; c++) {
      const cPrev = c > 0 ? c - 1 : c;
      const cNext = c < COLS - 1 ? c + 1 : c;
      const idx = r * COLS + c;

      const iL = r * COLS + cPrev;
      const iR = r * COLS + cNext;
      const iU = rPrev * COLS + c;
      const iD = rNext * COLS + c;

      const tx = px[iR] - px[iL];
      const ty = py[iR] - py[iL];
      const tz = (pz[iR] - pz[iL]) * 1.45;

      const bx = px[iD] - px[iU];
      const by = py[iD] - py[iU];
      const bz = (pz[iD] - pz[iU]) * 1.45;

      let nx = ty * bz - tz * by;
      let ny = tz * bx - tx * bz;
      let nz = tx * by - ty * bx;
      const nLen = Math.sqrt(nx * nx + ny * ny + nz * nz) + 0.0001;
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;
      if (nz < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }

      const ndl = Math.max(0, nx * lx + ny * ly + nz * lz);
      // Silk anisotropic sheen: broad satin highlight + crisp ridge glow + deep burgundy trough.
      const satin = Math.pow(Math.max(0, ndl), 1.4);
      const ridge = Math.pow(Math.max(0, 1 - Math.abs(nx * 0.8 + ny * 0.4 - 0.15)), 5.0) * ndl;
      const foldDepth = Math.max(-1, Math.min(1, pz[idx] / 42));
      const ao = 0.82 + foldDepth * 0.22;

      vR[idx] = Math.min(255, Math.max(0, Math.round((72 + satin * 138 + ridge * 68) * ao)));
      vG[idx] = Math.min(255, Math.max(0, Math.round((14 + satin * 42 + ridge * 92) * ao)));
      vB[idx] = Math.min(255, Math.max(0, Math.round((20 + satin * 34 + ridge * 76) * ao)));
    }
  }
}

function render() {
  ctx.clearRect(0, 0, width, height);

  // Subtle architectural gallery wall guide line.
  ctx.strokeStyle = 'rgba(24, 20, 17, 0.07)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(railLeft - 48, railTop);
  ctx.lineTo(width - 36, railTop);
  ctx.stroke();

  // Soft wall cast shadow offset downward-right.
  ctx.save();
  ctx.fillStyle = 'rgba(42, 22, 18, 0.09)';
  ctx.beginPath();
  for (let c = 0; c < COLS; c++) {
    const x = px[c] + 24;
    const y = py[c] + 18;
    if (c === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let r = 1; r < ROWS; r++) {
    const idx = r * COLS + (COLS - 1);
    ctx.lineTo(px[idx] + 36 + pz[idx] * 0.35, py[idx] + 28);
  }
  for (let c = COLS - 2; c >= 0; c--) {
    const idx = (ROWS - 1) * COLS + c;
    ctx.lineTo(px[idx] + 36 + pz[idx] * 0.35, py[idx] + 28);
  }
  for (let r = ROWS - 2; r >= 0; r--) {
    const idx = r * COLS;
    ctx.lineTo(px[idx] + 24 + pz[idx] * 0.25, py[idx] + 18);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Brushed dark-brass curtain rail.
  ctx.strokeStyle = '#2e251e';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(railLeft - 26, railTop);
  ctx.lineTo(railLeft + railWidth + 26, railTop);
  ctx.stroke();

  computeVertexLighting();

  // Render smooth continuous silk rows with per-row multi-stop horizontal linear gradients
  // (only ROWS-1 = 21 gradients per frame — buttery smooth folds, zero pixelation).
  for (let r = 0; r < ROWS - 1; r++) {
    const row0 = r * COLS;
    const row1 = (r + 1) * COLS;
    const xStart = (px[row0] + px[row1]) * 0.5;
    const xEnd = (px[row0 + COLS - 1] + px[row1 + COLS - 1]) * 0.5;
    const yMid = (py[row0] + py[row1]) * 0.5;

    const span = Math.max(1, xEnd - xStart);
    const grad = ctx.createLinearGradient(xStart, yMid, xEnd, yMid);
    for (let c = 0; c < COLS; c += 2) {
      const iA = row0 + c;
      const iB = row1 + c;
      const stop = Math.max(0, Math.min(1, ((px[iA] + px[iB]) * 0.5 - xStart) / span));
      const rr = (vR[iA] + vR[iB]) >> 1;
      const gg = (vG[iA] + vG[iB]) >> 1;
      const bb = (vB[iA] + vB[iB]) >> 1;
      grad.addColorStop(stop, `rgb(${rr},${gg},${bb})`);
    }
    const lastA = row0 + COLS - 1;
    const lastB = row1 + COLS - 1;
    grad.addColorStop(1, `rgb(${(vR[lastA] + vR[lastB]) >> 1},${(vG[lastA] + vG[lastB]) >> 1},${(vB[lastA] + vB[lastB]) >> 1})`);

    ctx.fillStyle = grad;
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    // Smooth top edge of row strip
    ctx.moveTo(px[row0], py[row0]);
    for (let c = 1; c < COLS - 1; c++) {
      const mx = (px[row0 + c] + px[row0 + c + 1]) * 0.5;
      const my = (py[row0 + c] + py[row0 + c + 1]) * 0.5;
      ctx.quadraticCurveTo(px[row0 + c], py[row0 + c], mx, my);
    }
    ctx.lineTo(px[row0 + COLS - 1], py[row0 + COLS - 1]);
    // Smooth bottom edge of row strip (slight +0.8px overlap prevents subpixel seams)
    ctx.lineTo(px[row1 + COLS - 1], py[row1 + COLS - 1] + 0.8);
    for (let c = COLS - 2; c > 0; c--) {
      const mx = (px[row1 + c] + px[row1 + c - 1]) * 0.5;
      const my = (py[row1 + c] + py[row1 + c - 1]) * 0.5 + 0.8;
      ctx.quadraticCurveTo(px[row1 + c], py[row1 + c] + 0.8, mx, my);
    }
    ctx.lineTo(px[row1], py[row1] + 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Subtle vertical silk warp sheen along major drapery pleats.
  ctx.strokeStyle = 'rgba(255, 224, 200, 0.14)';
  ctx.lineWidth = 1;
  for (let c = 2; c < COLS - 1; c += 3) {
    ctx.beginPath();
    ctx.moveTo(px[c], py[c]);
    for (let r = 1; r < ROWS - 1; r++) {
      const idx = r * COLS + c;
      const nxt = (r + 1) * COLS + c;
      ctx.quadraticCurveTo(px[idx], py[idx], (px[idx] + px[nxt]) * 0.5, (py[idx] + py[nxt]) * 0.5);
    }
    const endIdx = (ROWS - 1) * COLS + c;
    ctx.lineTo(px[endIdx], py[endIdx]);
    ctx.stroke();
  }

  // Crisp luminous silk hem highlight along bottom edge.
  ctx.strokeStyle = 'rgba(255, 214, 188, 0.34)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  const hemRow = (ROWS - 1) * COLS;
  ctx.moveTo(px[hemRow], py[hemRow]);
  for (let c = 1; c < COLS - 1; c++) {
    ctx.quadraticCurveTo(
      px[hemRow + c],
      py[hemRow + c],
      (px[hemRow + c] + px[hemRow + c + 1]) * 0.5,
      (py[hemRow + c] + py[hemRow + c + 1]) * 0.5
    );
  }
  ctx.lineTo(px[hemRow + COLS - 1], py[hemRow + COLS - 1]);
  ctx.stroke();

  // Brass suspension rings on pinned top vertices.
  for (let c = 0; c < COLS; c++) {
    if (!pinned[c]) continue;
    ctx.fillStyle = '#c89b54';
    ctx.strokeStyle = '#2e251e';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(px[c], py[c], 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

let simClock = 0;

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  simClock = 0;
  buildCloth();
  for (let i = 0; i < WARMUP_STEPS; i++) {
    simClock += 1 / 60;
    stepPhysics(1 / 60, simClock);
  }
  render();
}

new ResizeObserver(resize).observe(hero);
resize();

let lastTime = performance.now();
let accum = 0;
const FIXED_DT = 1 / 60;

function frame(now) {
  const dt = Math.min(0.12, Math.max(0.008, (now - lastTime) / 1000));
  lastTime = now;
  accum += dt;
  let steps = 0;
  while (accum >= FIXED_DT && steps < 6) {
    simClock += FIXED_DT;
    stepPhysics(FIXED_DT, simClock);
    accum -= FIXED_DT;
    steps++;
  }
  if (steps === 0) {
    // Never take one giant variable-dt step: force terms scale with dt^2, so a
    // single 0.12 s step kicks the free edges hard enough to buckle them into
    // a sawtooth. Advance the fixed step instead; the sim simply slows a touch
    // on slow frames.
    simClock += FIXED_DT;
    stepPhysics(FIXED_DT, simClock);
  }
  render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
