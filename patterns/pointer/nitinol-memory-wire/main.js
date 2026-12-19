/**
 * Nitinol memory wire.
 *
 * A straight wire lies diagonally on a slate board. The cursor is a warmth source: wire
 * points inside its radius heat up (and conduct into their neighbours); past Af the whole
 * wire snaps into its trained spiral, centre out, with an overshoot ripple. With the warmth
 * gone the wire cools exponentially, releases below the release temperature and relaxes
 * straight again, leaving a warm stain and a decaying readout behind. Every position is a
 * lerp between the straight layout and an arc-length-parametrized trained spiral, so the
 * wire keeps its length as it curls.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BASIS_W = 1280; // design space width, scaled to fit the viewport
const BASIS_H = 720; // design space height
const WIRE_A = { x: 539, y: 648 }; // straight wire, bottom end
const WIRE_B = { x: 940, y: 20 }; // straight wire, top end
const N = 110; // points along the wire
const SPIRAL_C = { x: 820, y: 260 }; // centre of the trained coil
const TURNS = 2; // turns in the trained coil
const R0 = 28; // inner radius of the trained coil
const R1 = 90.5; // outer radius of the trained coil
const AMBIENT = 22; // slate temperature, deg C
const AF = 68; // austenite finish temperature: the snap trigger
const RELEASE = 55; // the coil lets go below this temperature
const T_MAX = 77; // hottest the cursor's warmth can drive a point
const HEAT_R = 150; // radius of the cursor's warmth, design px
const HEAT_RATE = 100; // deg C per second inside the warmth radius
const TAU = 0.35; // seconds of cooling time constant
const SNAP_RATE = 6; // per-second approach rate while snapping to the coil
const RELAX_RATE = 4; // per-second approach rate while relaxing straight
const DELAY_SPAN = 0.9; // s of centre-out stagger across the wire
const STAIN_MAX = 0.26; // peak alpha of the warm stain on the slate
const STAIN_TAU = 9; // seconds of stain decay time constant
// ---------------------------------------------------------------------------------------------

const boardEl = document.querySelector('.board');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const tempEl = document.querySelector('[data-temp]');
const phaseEl = document.querySelector('[data-phase]');
const stateEl = document.querySelector('[data-state]');

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

let width = 1;
let height = 1;
let scaleU = 1;
let offX = 0;
let offY = 0;
let dpr = 1;
let slate = null;

function layout() {
  width = Math.max(1, boardEl.clientWidth);
  height = Math.max(1, boardEl.clientHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  scaleU = Math.min(width / BASIS_W, height / BASIS_H);
  offX = (width - BASIS_W * scaleU) / 2;
  offY = (height - BASIS_H * scaleU) / 2;
  buildSlate();
}
window.addEventListener('resize', layout);

function buildSlate() {
  slate = document.createElement('canvas');
  slate.width = Math.max(1, Math.round(width * dpr));
  slate.height = Math.max(1, Math.round(height * dpr));
  const g = slate.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const grad = g.createLinearGradient(0, 0, width * 0.35, height);
  grad.addColorStop(0, '#282e35');
  grad.addColorStop(1, '#1d2227');
  g.fillStyle = grad;
  g.fillRect(0, 0, width, height);
  // grain
  const n = Math.round((width * height) / 1100);
  for (let i = 0; i < n; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.09)';
    g.fillRect(x, y, 1 + Math.random() * 1.6, 1 + Math.random() * 1.2);
  }
  // slab seams
  g.strokeStyle = 'rgba(0,0,0,0.16)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(width * 0.31, 0);
  g.lineTo(width * 0.29, height);
  g.moveTo(width * 0.74, 0);
  g.lineTo(width * 0.76, height);
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.045)';
  g.beginPath();
  g.moveTo(width * 0.31 + 2, 0);
  g.lineTo(width * 0.29 + 2, height);
  g.stroke();
  // inset edge light
  g.strokeStyle = 'rgba(255,255,255,0.06)';
  g.lineWidth = 2;
  g.strokeRect(6, 6, width - 12, height - 12);
}
layout();

// --- Geometry: straight layout and trained coil (both ends pinned on the board) ---------------
const straight = [];
for (let i = 0; i < N; i++) {
  const s = i / (N - 1);
  straight.push({ x: lerp(WIRE_A.x, WIRE_B.x, s), y: lerp(WIRE_A.y, WIRE_B.y, s) });
}
// the trained coil itself: a two-turn spiral around SPIRAL_C (this is what the etch shows)
const coilCore = (() => {
  const samples = 480;
  const total = TURNS * Math.PI * 2;
  const b = (R0 - R1) / total; // winding rate, spirals inward
  const pts = [];
  for (let i = 0; i <= samples; i++) {
    const th = (total * i) / samples;
    const r = R1 + b * th;
    pts.push({ x: SPIRAL_C.x + Math.cos(th) * r, y: SPIRAL_C.y - Math.sin(th) * r });
  }
  return pts;
})();
function quadBez(p0, pc, p1, n) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push({
      x: u * u * p0.x + 2 * u * t * pc.x + t * t * p1.x,
      y: u * u * p0.y + 2 * u * t * pc.y + t * t * p1.y,
    });
  }
  return out;
}
// the coiled wire keeps its two ends pinned where the cold wire is anchored: lead-in and
// lead-out wrap from the ferrules to the trained coil and meet it along its own tangent.
const coil = (() => {
  const start = coilCore[0];
  const end = coilCore[coilCore.length - 1];
  const tangentAt = (r) => {
    const b = (R0 - R1) / (TURNS * Math.PI * 2);
    const len = Math.hypot(b, r);
    return { x: b / len, y: -r / len };
  };
  const tIn = tangentAt(R1);
  const tOut = tangentAt(R0);
  const K_IN = 120;
  const K_OUT = 110;
  const entry = quadBez(WIRE_A, { x: start.x - tIn.x * K_IN, y: start.y - tIn.y * K_IN }, start, 160);
  const exit = quadBez(end, { x: end.x + tOut.x * K_OUT, y: end.y + tOut.y * K_OUT }, WIRE_B, 160);
  const raw = entry.concat(coilCore, exit.slice(1));
  const cum = [0];
  for (let i = 1; i < raw.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y));
  }
  const L = cum[cum.length - 1];
  const out = [];
  for (let i = 0; i < N; i++) {
    const target = (i / (N - 1)) * L;
    let lo = 0;
    let hi = raw.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    const k = Math.max(1, lo);
    const t = (target - cum[k - 1]) / Math.max(1e-6, cum[k] - cum[k - 1]);
    out.push({ x: lerp(raw[k - 1].x, raw[k].x, t), y: lerp(raw[k - 1].y, raw[k].y, t) });
  }
  return out;
})();

// --- State ------------------------------------------------------------------------------------
const temp = new Array(N).fill(AMBIENT);
const act = new Array(N).fill(0); // 0 = straight, 1 = trained coil
let triggered = false;
let triggerT = 0;
let stain = 0;
const cursor = { x: 0, y: 0, seen: false };

boardEl.addEventListener('pointermove', (e) => {
  cursor.x = (e.clientX - offX) / scaleU;
  cursor.y = (e.clientY - offY) / scaleU;
  cursor.seen = true;
});
boardEl.addEventListener('pointerleave', () => {
  cursor.seen = false;
});

function positions(nowS) {
  const since = nowS - triggerT;
  const relaxWave = !triggered && avgA() > 0.02 && avgA() < 0.95;
  const out = new Array(N);
  for (let i = 0; i < N; i++) {
    const s = i / (N - 1);
    let aR = act[i];
    if (triggered && since < 2.2) {
      aR += Math.sin(since * 15 - s * 24) * 0.07 * Math.exp(-since * 1.6);
    }
    aR = clamp(aR, -0.02, 1.04);
    let x = lerp(straight[i].x, coil[i].x, aR);
    let y = lerp(straight[i].y, coil[i].y, aR);
    if (relaxWave) {
      y += Math.sin(nowS * 6.5 + s * 18) * 7 * avgA() * Math.sin(Math.PI * s);
    }
    out[i] = { x, y };
  }
  return out;
}

function avgA() {
  let sum = 0;
  for (let i = 0; i < N; i++) sum += act[i];
  return sum / N;
}
function maxT() {
  let m = 0;
  for (let i = 0; i < N; i++) m = Math.max(m, temp[i]);
  return m;
}

function step(nowS, dt) {
  // warmth and cooling
  for (let i = 0; i < N; i++) {
    if (cursor.seen) {
      const p = positionsCache[i];
      const d = Math.hypot(cursor.x - p.x, cursor.y - p.y);
      if (d < HEAT_R) temp[i] = Math.min(T_MAX, temp[i] + HEAT_RATE * dt);
      else temp[i] += (AMBIENT - temp[i]) * Math.min(1, dt / TAU);
    } else {
      temp[i] += (AMBIENT - temp[i]) * Math.min(1, dt / TAU);
    }
  }
  // conduction along the wire
  const k = Math.min(0.4, 5 * dt);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < N - 1; i++) {
      temp[i] += (temp[i - 1] + temp[i + 1] - 2 * temp[i]) * k;
    }
  }
  // trigger and release
  const hot = maxT();
  if (!triggered && hot >= AF) {
    triggered = true;
    triggerT = nowS;
  }
  if (triggered && hot <= RELEASE) triggered = false;
  // activation
  const since = nowS - triggerT;
  for (let i = 0; i < N; i++) {
    const s = i / (N - 1);
    if (triggered) {
      const delay = Math.abs(s - 0.5) * DELAY_SPAN;
      if (since > delay) act[i] += (1 - act[i]) * Math.min(1, SNAP_RATE * dt);
    } else {
      act[i] += (0 - act[i]) * Math.min(1, RELAX_RATE * dt);
    }
  }
  // stain
  if (triggered) stain += (STAIN_MAX - stain) * Math.min(1, dt * 1.5);
  else stain *= Math.exp(-dt / STAIN_TAU);
}

let positionsCache = straight;

// --- Drawing ----------------------------------------------------------------------------------
function drawEtch() {
  ctx.save();
  ctx.translate(offX, offY);
  ctx.scale(scaleU, scaleU);
  ctx.setLineDash([10, 8]);
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < coilCore.length; i++) {
    if (i === 0) ctx.moveTo(coilCore[i].x, coilCore[i].y);
    else ctx.lineTo(coilCore[i].x, coilCore[i].y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,255,255,0.32)';
  ctx.font = '500 13px "Inter Var", Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TRAINED COIL \u00b7 TWO TURNS \u00b7 Af 68\u00b0C', 880, 424);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillText('Ti\u2013Ni \u00b7 martensite \u2194 austenite', 880, 444);
  ctx.restore();
}

function drawStain() {
  if (stain < 0.005) return;
  ctx.save();
  ctx.translate(offX, offY);
  ctx.scale(scaleU, scaleU);
  const g = ctx.createRadialGradient(SPIRAL_C.x, SPIRAL_C.y, 10, SPIRAL_C.x, SPIRAL_C.y, 240);
  g.addColorStop(0, `rgba(255,120,45,${stain})`);
  g.addColorStop(1, 'rgba(255,120,45,0)');
  ctx.fillStyle = g;
  ctx.fillRect(SPIRAL_C.x - 240, SPIRAL_C.y - 240, 480, 480);
  ctx.restore();
}

function wirePath(pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2;
    const my = (pts[i].y + pts[i + 1].y) / 2;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
  }
  ctx.lineTo(pts[N - 1].x, pts[N - 1].y);
}

function drawWire() {
  ctx.save();
  ctx.translate(offX, offY);
  ctx.scale(scaleU, scaleU);
  const pos = positionsCache;
  // warm glow under the wire
  ctx.lineCap = 'round';
  for (let i = 0; i < N - 1; i++) {
    const h = clamp(((temp[i] + temp[i + 1]) / 2 - 30) / 46, 0, 1);
    if (h <= 0.01) continue;
    ctx.strokeStyle = `rgba(255,110,40,${0.3 * h})`;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(pos[i].x, pos[i].y);
    ctx.lineTo(pos[i + 1].x, pos[i + 1].y);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,150,60,${0.35 * h})`;
    ctx.lineWidth = 9;
    ctx.stroke();
  }
  // steel core
  wirePath(pos);
  ctx.strokeStyle = 'rgba(10,14,18,0.5)';
  ctx.lineWidth = 8.5;
  ctx.stroke();
  ctx.strokeStyle = '#ccd3da';
  ctx.lineWidth = 6;
  ctx.stroke();
  // warm tint over the core, then a specular line
  for (let i = 0; i < N - 1; i++) {
    const h = clamp(((temp[i] + temp[i + 1]) / 2 - 30) / 46, 0, 1);
    if (h <= 0.01) continue;
    ctx.strokeStyle = `rgba(255,150,70,${0.5 * h})`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(pos[i].x, pos[i].y);
    ctx.lineTo(pos[i + 1].x, pos[i + 1].y);
    ctx.stroke();
  }
  wirePath(pos);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  // end ferrules
  for (const idx of [0, N - 1]) {
    const p = pos[idx];
    ctx.fillStyle = '#3a4048';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(p.x - 2.4, p.y - 2.4, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function wireProximity() {
  let m = Infinity;
  for (let i = 0; i < N; i++) {
    const p = positionsCache[i];
    const d = Math.hypot(cursor.x - p.x, cursor.y - p.y);
    if (d < m) m = d;
  }
  return m;
}

function drawHalo() {
  if (!cursor.seen) return;
  // the cursor's warmth only shows where it actually reaches the wire, so a cursor parked
  // away from the wire (e.g. over the copy card) leaves no glow on the slate
  const d = wireProximity();
  const fade = clamp(1 - (d - 60) / (HEAT_R - 60), 0, 1);
  if (fade <= 0.02) return;
  ctx.save();
  ctx.translate(offX, offY);
  ctx.scale(scaleU, scaleU);
  const g = ctx.createRadialGradient(cursor.x, cursor.y, 4, cursor.x, cursor.y, 72);
  g.addColorStop(0, `rgba(255,190,120,${0.4 * fade})`);
  g.addColorStop(0.45, `rgba(255,150,70,${0.22 * fade})`);
  g.addColorStop(1, 'rgba(255,150,70,0)');
  ctx.fillStyle = g;
  ctx.fillRect(cursor.x - 74, cursor.y - 74, 148, 148);
  ctx.restore();
}

function drawReadouts() {
  const hot = maxT();
  const a = avgA();
  const t = `${hot.toFixed(1)}\u00b0C`;
  if (tempEl.textContent !== t) tempEl.textContent = t;
  const phase = hot >= AF - 2 ? 'austenite' : hot <= 46 ? 'martensite' : 'transforming';
  if (phaseEl.textContent !== phase) phaseEl.textContent = phase;
  phaseEl.classList.toggle('hot', phase === 'austenite');
  let state;
  if (triggered && a < 0.9) state = 'snap to coil';
  else if (triggered) state = 'trained coil';
  else if (a > 0.05) state = 'relaxing';
  else if (hot > AMBIENT + 0.6) state = 'cooling';
  else state = 'cold';
  if (stateEl.textContent !== state) stateEl.textContent = state;
  stateEl.classList.toggle('hot', state === 'trained coil');
}

// --- Frame loop -------------------------------------------------------------------------------
let lastT = performance.now();
function frame(nowMs) {
  const nowS = nowMs / 1000;
  const dt = Math.min(0.05, (nowMs - lastT) / 1000);
  lastT = nowMs;
  positionsCache = positions(nowS);
  step(nowS, dt);

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(slate, 0, 0, width, height);
  ctx.restore();
  drawEtch();
  drawStain();
  drawWire();
  drawHalo();
  drawReadouts();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
