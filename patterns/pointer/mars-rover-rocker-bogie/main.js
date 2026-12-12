/**
 * Mars rover rocker-bogie drive.
 *
 * A side-view six-wheel rover crosses layered rust-red dunes toward the pointer's ground
 * position. Each wheel keeps contact with the dune profile, so the drawn rocker-bogie
 * struts flex as the terrain rises and falls, the mast camera head rotates to hold the
 * pointer behind a target reticle, wheels spin with travelled distance, tread prints
 * persist in the regolith and dust kicks up while the rover rolls.
 * Every clock is in seconds: the rAF timestamp is divided by 1000 once, here.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 5.5;          // 1/s, how fast the rover converges on the pointer; high enough that each stop settles before its frame is taken
const START_X_FRAC = 0.265;  // fraction of width where the rover is parked before the first move
const X_MIN_FRAC = 0.36;     // left end of the drivable span, held right of the lede copy block so the mast head can never cross the text
const X_MAX_FRAC = 0.875;    // right end of the drivable span
const WHEEL_R = 27;          // px wheel radius at 720p
const BASE_Y = 512;          // px mean ground line at 720p
const WAVES = [              // dune profile: [amplitude px, wavelength px, phase]; phases set so the first stop halts front wheel up on a crest
  [28, 190, 4.62],
  [18, 103, 7.52],
  [9, 47, 3.42],
];
const PRINT_GAP = 13;        // px of travel between tread prints
const STANDOFF = 255;        // px short of the pointer where the rover halts, at 720p
const HALT_PAST = 200;       // px past the pointer where it halts instead when the short halt would cross the copy block
const DUST_EVERY = 0.07;     // seconds between dust puffs while rolling
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hash = (n) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const odoEl = document.querySelector('[data-odo]');
const flexEl = document.querySelector('[data-flex]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let u = 1;
let BY = 512;
let X_MIN = 0;
let X_MAX = 0;
let skyGrad = null;
let groundGrad = null;
let hazeGrad = null;
let sunSprite = null;
let sunX = 0;
let sunY = 0;

function buildSky() {
  skyGrad = ctx.createLinearGradient(0, 0, 0, BY);
  skyGrad.addColorStop(0, '#170a07');
  skyGrad.addColorStop(0.42, '#4a1c0d');
  skyGrad.addColorStop(0.78, '#94431f');
  skyGrad.addColorStop(1, '#d78a52');
  groundGrad = ctx.createLinearGradient(0, BY - 60, 0, H);
  groundGrad.addColorStop(0, '#a34a26');
  groundGrad.addColorStop(0.45, '#7c3315');
  groundGrad.addColorStop(1, '#43190a');
  hazeGrad = ctx.createLinearGradient(0, BY - 175, 0, BY);
  hazeGrad.addColorStop(0, 'rgba(238, 170, 110, 0)');
  hazeGrad.addColorStop(1, 'rgba(238, 170, 110, 0.3)');
  sunX = W * 0.82;
  sunY = H * 0.16;
  const size = Math.round(240 * u);
  sunSprite = document.createElement('canvas');
  sunSprite.width = size;
  sunSprite.height = size;
  const sctx = sunSprite.getContext('2d');
  const g = sctx.createRadialGradient(size / 2, size / 2, size * 0.05, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255, 217, 164, 0.6)');
  g.addColorStop(0.45, 'rgba(255, 200, 140, 0.22)');
  g.addColorStop(1, 'rgba(255, 200, 140, 0)');
  sctx.fillStyle = g;
  sctx.fillRect(0, 0, size, size);
}

function resize() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = H / 720;
  BY = Math.round(BASE_Y * u);
  X_MIN = W * X_MIN_FRAC;
  X_MAX = W * X_MAX_FRAC;
  buildSky();
}
window.addEventListener('resize', resize);
resize();

function groundY(x) {
  let y = BY;
  for (const [amp, len, ph] of WAVES) y += amp * u * Math.sin((x * TAU) / (len * u) + ph);
  return y;
}
const farY = (x) => BY - 150 * u + 40 * u * Math.sin((x * TAU) / (460 * u) + 2.2) + 18 * u * Math.sin((x * TAU) / (190 * u) + 0.7);
const midY = (x) => BY - 84 * u + 26 * u * Math.sin((x * TAU) / (260 * u) + 0.7) + 12 * u * Math.sin((x * TAU) / (120 * u) + 2);

// --- State ------------------------------------------------------------------------------------
const START_X = W * START_X_FRAC;
let roverX = START_X;
let wheelSpin = 0;
let odoPx = 0;
let lastPrintX = START_X;
let dustTimer = 0;
const prints = [];
const dust = [];
const pointer = { x: null, y: null };

for (let x = W * 0.07; x < START_X - 14; x += PRINT_GAP) prints.push(x);

function onMove(x, y) {
  pointer.x = x;
  pointer.y = y;
}
window.addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY));
window.addEventListener('mousemove', (e) => onMove(e.clientX, e.clientY));

// --- Drawing ----------------------------------------------------------------------------------
function drawWheel(x, y, spin) {
  const r = WHEEL_R * u;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fillStyle = '#26221f';
  ctx.fill();
  ctx.lineWidth = 2 * u;
  ctx.strokeStyle = '#15110e';
  ctx.stroke();
  ctx.fillStyle = '#514a42';
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    ctx.save();
    ctx.rotate(a);
    ctx.fillRect(r * 0.78, -2.2 * u, r * 0.2, 4.4 * u);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.45, 0, TAU);
  ctx.fillStyle = '#cfcbc0';
  ctx.fill();
  ctx.strokeStyle = '#8f8a7e';
  ctx.lineWidth = 1.4 * u;
  ctx.stroke();
  ctx.fillStyle = '#6e6a60';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + spin * 0.4;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.26, Math.sin(a) * r * 0.26, 1.8 * u, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawScene(t, dt) {
  // Sky and sun.
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, BY);
  ctx.drawImage(sunSprite, sunX - 120 * u, sunY - 120 * u);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 42 * u, 0, TAU);
  ctx.fillStyle = '#ffe3b3';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(sunX, sunY, 48 * u, 0, TAU);
  ctx.strokeStyle = 'rgba(255, 224, 170, 0.45)';
  ctx.lineWidth = 5 * u;
  ctx.stroke();

  // Dune ranges behind the driving surface.
  const range = (fn, color) => {
    ctx.beginPath();
    ctx.moveTo(0, fn(0));
    for (let x = 16; x <= W + 16; x += 16) ctx.lineTo(x, fn(x));
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  range(farY, '#ad5f34');
  range(midY, '#8d4223');

  // Driving surface.
  ctx.beginPath();
  ctx.moveTo(0, groundY(0));
  for (let x = 12; x <= W + 12; x += 12) ctx.lineTo(x, groundY(x));
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fillStyle = groundGrad;
  ctx.fill();
  ctx.fillStyle = hazeGrad;
  ctx.fillRect(0, BY - 175 * u, W, 175 * u);
  // Sunlit crest along the driving line with a dark seating edge under it, so every
  // wheel, dip and tread print reads as resting on drawn ground.
  ctx.save();
  ctx.translate(0, 3 * u);
  ctx.beginPath();
  ctx.moveTo(0, groundY(0));
  for (let x = 12; x <= W + 12; x += 12) ctx.lineTo(x, groundY(x));
  ctx.strokeStyle = 'rgba(46, 17, 7, 0.55)';
  ctx.lineWidth = 4 * u;
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(0, groundY(0));
  for (let x = 12; x <= W + 12; x += 12) ctx.lineTo(x, groundY(x));
  ctx.strokeStyle = 'rgba(255, 205, 152, 0.42)';
  ctx.lineWidth = 2 * u;
  ctx.stroke();

  // Scattered stones in the regolith.
  for (let i = 0; i < 130; i++) {
    const sx = hash(i * 3 + 1) * W;
    const base = groundY(sx);
    const sy = base + 10 + hash(i * 7 + 2) * Math.max(20, H - base - 50);
    if (sy > H - 6) continue;
    const r = (1.5 + 3 * hash(i * 5 + 3)) * u;
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 1.5, r, 0, 0, TAU);
    ctx.fillStyle = hash(i * 11 + 4) > 0.8 ? 'rgba(207, 128, 80, 0.4)' : 'rgba(66, 28, 13, 0.5)';
    ctx.fill();
  }

  // Persisting tread prints: dark paired dashes seated just below the ground line,
  // each pair rimmed with sunlit regolith so the trail reads apart from the line.
  for (const px of prints) {
    const gy = groundY(px);
    const slope = (groundY(px + 5) - groundY(px - 5)) / 10;
    ctx.save();
    ctx.translate(px, gy + 7 * u);
    ctx.rotate(Math.atan(slope));
    ctx.fillStyle = 'rgba(36, 14, 6, 0.8)';
    ctx.beginPath();
    ctx.roundRect(-6.5 * u, -1.7 * u, 5.2 * u, 3.5 * u, 1.6 * u);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(1.3 * u, -1.7 * u, 5.2 * u, 3.5 * u, 1.6 * u);
    ctx.fill();
    ctx.fillStyle = 'rgba(228, 152, 100, 0.45)';
    ctx.fillRect(-6.5 * u, 1.8 * u, 13 * u, 1.3 * u);
    ctx.restore();
  }

  // Dust kicked up while rolling.
  for (let i = dust.length - 1; i >= 0; i--) {
    const p = dust[i];
    const age = t - p.t0;
    if (age > 1.1) {
      dust.splice(i, 1);
      continue;
    }
    const k = age / 1.1;
    ctx.beginPath();
    ctx.arc(p.x + p.vx * age, p.y + p.vy * age, (4 + 12 * k) * u, 0, TAU);
    ctx.fillStyle = `rgba(217, 150, 106, ${(0.16 * (1 - k)).toFixed(3)})`;
    ctx.fill();
  }

  // --- Rover ------------------------------------------------------------------------------------
  const gF = groundY(roverX + 118 * u);
  const gM = groundY(roverX - 14 * u);
  const gR = groundY(roverX - 118 * u);
  const pitch = Math.atan2(gF - gR, 236 * u);
  const bx = roverX;
  const by = (gF + gR) / 2 - 92 * u;
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const rot = (lx, ly) => [bx + lx * u * cosP - ly * u * sinP, by + lx * u * sinP + ly * u * cosP];

  // Shadow hugging the ground chord, plus a contact shadow under each wheel.
  ctx.save();
  ctx.translate(roverX, (gF + gR) / 2 - 4 * u);
  ctx.rotate(pitch);
  ctx.beginPath();
  ctx.ellipse(0, 0, 150 * u, 12 * u, 0, 0, TAU);
  ctx.fillStyle = 'rgba(30, 10, 5, 0.35)';
  ctx.fill();
  ctx.restore();
  for (const hx of [roverX + 118 * u, roverX - 14 * u, roverX - 118 * u]) {
    ctx.beginPath();
    ctx.ellipse(hx, groundY(hx) - 2 * u, 21 * u, 4.5 * u, 0, 0, TAU);
    ctx.fillStyle = 'rgba(25, 8, 4, 0.45)';
    ctx.fill();
  }

  const hubF = [roverX + 118 * u, gF - WHEEL_R * u];
  const hubM = [roverX - 14 * u, gM - WHEEL_R * u];
  const hubR = [roverX - 118 * u, gR - WHEEL_R * u];
  const strut = (a, b, w, color) => {
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.lineWidth = w * u;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.stroke();
  };
  const bodyF = rot(66, 27);
  const bodyR = rot(-70, 27);
  strut(bodyF, hubF, 7, '#3a3f44');
  strut(bodyR, hubM, 7, '#3a3f44');
  strut(bodyR, hubR, 7, '#3a3f44');
  strut(hubM, hubR, 5, '#33383d');
  const hubCap = (p) => {
    ctx.beginPath();
    ctx.arc(p[0], p[1], 6.5 * u, 0, TAU);
    ctx.fillStyle = '#d8d4c8';
    ctx.fill();
    ctx.strokeStyle = '#57534a';
    ctx.lineWidth = 1.4 * u;
    ctx.stroke();
    ctx.fillStyle = '#4a4f54';
    ctx.beginPath();
    ctx.arc(p[0], p[1], 2 * u, 0, TAU);
    ctx.fill();
  };
  hubCap(hubM);
  hubCap(hubR);
  drawWheel(hubF[0], hubF[1], wheelSpin);
  drawWheel(hubM[0], hubM[1], wheelSpin);
  drawWheel(hubR[0], hubR[1], wheelSpin);

  // Body.
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(pitch);
  ctx.beginPath();
  ctx.roundRect(-78 * u, -27 * u, 156 * u, 54 * u, 8 * u);
  ctx.fillStyle = '#e9e4d9';
  ctx.fill();
  ctx.strokeStyle = '#b3ac9e';
  ctx.lineWidth = 1.2 * u;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-64 * u, -42 * u, 86 * u, 16 * u, 4 * u);
  ctx.fillStyle = '#3d4147';
  ctx.fill();
  ctx.strokeStyle = '#565b61';
  ctx.lineWidth = 1.6 * u;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo((-52 + i * 16) * u, -38 * u);
    ctx.lineTo((-44 + i * 16) * u, -38 * u);
    ctx.stroke();
  }
  ctx.fillStyle = '#c96a35';
  ctx.fillRect(-78 * u, 6 * u, 156 * u, 12 * u);
  ctx.fillStyle = '#6b6459';
  ctx.font = `600 ${Math.round(11 * u)}px Inter, system-ui, sans-serif`;
  ctx.fillText('DUNE-9', 26 * u, -4 * u);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#efe9dd' : '#26221e';
    ctx.fillRect((56 + (i % 2) * 5) * u, (-24 + Math.floor(i / 2) * 5) * u, 5 * u, 5 * u);
  }
  ctx.fillStyle = '#4a4f54';
  ctx.fillRect(48 * u, -96 * u, 6 * u, 70 * u);
  ctx.strokeStyle = '#6e747a';
  ctx.lineWidth = 2.5 * u;
  ctx.beginPath();
  ctx.moveTo(-60 * u, -27 * u);
  ctx.lineTo(-66 * u, -56 * u);
  ctx.stroke();
  ctx.save();
  ctx.translate(-66 * u, -60 * u);
  ctx.rotate(-0.5);
  ctx.beginPath();
  ctx.ellipse(0, 0, 11 * u, 7 * u, 0, 0.35, TAU - 0.35);
  ctx.fillStyle = '#d8d4c8';
  ctx.fill();
  ctx.fillStyle = '#4a4f54';
  ctx.beginPath();
  ctx.arc(0, 0, 2.4 * u, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  // Mast camera head, aimed at the pointer.
  const head = rot(53, -96);
  const aim = pointer.x != null
    ? Math.atan2(pointer.y - head[1], pointer.x - head[0])
    : -0.3;
  ctx.save();
  ctx.translate(head[0], head[1]);
  ctx.rotate(aim);
  ctx.beginPath();
  ctx.roundRect(-20 * u, -12 * u, 40 * u, 24 * u, 5 * u);
  ctx.fillStyle = '#2e3338';
  ctx.fill();
  ctx.strokeStyle = '#171a1d';
  ctx.lineWidth = 1.4 * u;
  ctx.stroke();
  for (const [lx, lr] of [[4, 7], [18, 7]]) {
    ctx.beginPath();
    ctx.arc(lx * u, 0, lr * u, 0, TAU);
    ctx.fillStyle = '#a8c8d8';
    ctx.fill();
    ctx.strokeStyle = '#1c2126';
    ctx.lineWidth = 1.2 * u;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc((lx - 2) * u, -2 * u, 1.8 * u, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#ff6a4a';
  ctx.beginPath();
  ctx.arc(22 * u, 4 * u, 1.6 * u, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Horizon heat shimmer, a slow ambient drift.
  for (let i = 0; i < 3; i++) {
    const wx = ((t * 26 + i * 430) % (W + 200)) - 100;
    ctx.beginPath();
    ctx.ellipse(wx, BY - 168 * u + i * 16 * u, 90 * u, 7 * u, 0, 0, TAU);
    ctx.fillStyle = 'rgba(255, 230, 196, 0.05)';
    ctx.fill();
  }

  // Target reticle at the pointer, drawn last so the ring and its LOCK label always
  // read whole; the rover halts on the far side of the marker from its approach, so
  // at rest neither covers the other.
  if (pointer.x != null) {
    const rx = pointer.x;
    const ry = pointer.y;
    ctx.strokeStyle = 'rgba(255, 238, 214, 0.9)';
    ctx.lineWidth = 1.5 * u;
    ctx.beginPath();
    ctx.arc(rx, ry, 22 * u, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 3 * u;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + TAU / 8;
      ctx.beginPath();
      ctx.arc(rx, ry, 22 * u, a - 0.22, a + 0.22);
      ctx.stroke();
    }
    ctx.lineWidth = 1.5 * u;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      ctx.beginPath();
      ctx.moveTo(rx + Math.cos(a) * 28 * u, ry + Math.sin(a) * 28 * u);
      ctx.lineTo(rx + Math.cos(a) * 36 * u, ry + Math.sin(a) * 36 * u);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(rx, ry, 3 * u, 0, TAU);
    ctx.fill();
    const label = `LOCK ${Math.round(rx)},${Math.round(ry)}`;
    ctx.font = `500 ${Math.round(10 * u)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillStyle = 'rgba(255, 238, 214, 0.85)';
    ctx.textAlign = 'center';
    // Keep the whole label clear of the rover: above the ring in the sky half of the
    // frame, below it on the regolith half.
    const ly = ry <= BY - 60 ? ry - 30 * u : ry + 44 * u;
    const lx = clamp(rx, 70 * u, W - 70 * u);
    if (ly > 14 && ly < H - 10) ctx.fillText(label, lx, ly);
    ctx.textAlign = 'left';
  }

  // Readouts.
  const odo = 3.8 + odoPx / 90;
  odoEl.textContent = odo.toFixed(1);
  const deg = Math.round((pitch * 180) / Math.PI);
  flexEl.textContent = (deg < 0 ? '-' : '+') + String(Math.abs(deg)).padStart(2, '0');
}

// --- Frame loop ---------------------------------------------------------------------------------
let last = null;
function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = last == null ? 0.016 : clamp(t - last, 0, 0.05);
  last = t;

  if (pointer.x != null) {
    // Halt short of the pointer's bearing so the marker sits ahead of the rover; when
    // that halt would swing the mast head across the lede copy at the upper left
    // (txL left of the copy-safe X_MIN), halt past the marker instead: rover to its
    // right, marker just left of the rear wheel, mast head looking back at it.
    const txL = pointer.x - STANDOFF * u;
    const tx = txL >= X_MIN ? txL : clamp(pointer.x + HALT_PAST * u, X_MIN, X_MAX);
    const k = 1 - Math.exp(-FOLLOW * dt);
    const nx = roverX + (tx - roverX) * k;
    const dx = nx - roverX;
    wheelSpin += dx / (WHEEL_R * u);
    odoPx += Math.abs(dx);
    if (Math.abs(nx - lastPrintX) >= PRINT_GAP) {
      prints.push(nx);
      lastPrintX = nx;
      if (prints.length > 280) prints.shift();
    }
    if (Math.abs(dx) > 0.35) {
      dustTimer -= dt;
      if (dustTimer <= 0) {
        dust.push({ x: roverX - 118 * u, y: groundY(roverX - 118 * u) - 8 * u, vx: (-40 - 50 * Math.random()) * u, vy: (-18 - 30 * Math.random()) * u, t0: t });
        if (dust.length > 26) dust.shift();
        dustTimer = DUST_EVERY;
      }
    }
    roverX = nx;
  }

  drawScene(t, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
