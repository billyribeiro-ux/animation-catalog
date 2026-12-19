/**
 * Stroboscope studio. The cursor position drives the flash rate (left to right) and the
 * phosphor trace time (top to bottom) of a dark room of spinning discs and bouncing
 * balls. Each flash stamps a crisp snapshot of the true scene onto a persistence layer
 * that fades at the trace rate, so aliasing does the spectacle: at a rate that matches a
 * spin the pattern locks crisp, a shade off and it crawls backward, off-beat everything
 * smears into multi-image ghosts. The readout chips are derived from the same arithmetic
 * as the drawing, so they always agree with the frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ROT_A = 13.0; // rev/s, hero disc: locks when the flash rate is a multiple
const ROT_B = 11.35; // rev/s, crawls backward just off its beat
const ROT_C = 26.0; // rev/s, twice the hero's beat, locks alongside it
const RATE_MIN = 4; // Hz at the left edge
const RATE_MAX = 34; // Hz at the right edge
const TRACE_MIN = 0.08; // seconds of phosphor at the top edge
const TRACE_MAX = 0.25; // seconds of phosphor at the bottom edge
const BALLS = [
  { x: 0.44, r: 0.023, p: 0.769, phase: 0.0, color: '#ffd27a' },
  { x: 0.68, r: 0.02, p: 0.84, phase: 0.33, color: '#7ad4ff' },
  { x: 0.92, r: 0.022, p: 0.91, phase: 0.62, color: '#ff8f6c' },
];
const DISCS = [
  { x: 0.575, y: 0.44, R: 0.165, rim: '#39435a', mark: '#e8ecf4', kind: 'spokes', rot: ROT_A },
  { x: 0.845, y: 0.6, R: 0.13, rim: '#54422c', mark: '#ffb35c', kind: 'dots', rot: ROT_B },
  { x: 0.79, y: 0.185, R: 0.082, rim: '#39435a', mark: '#9fd7ff', kind: 'lines', rot: ROT_C },
];
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('.studio');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const flashVal = document.querySelector('[data-flash]');
const traceVal = document.querySelector('[data-trace]');
const saVal = document.querySelector('[data-sa]');
const sbVal = document.querySelector('[data-sb]');
const scVal = document.querySelector('[data-sc]');
const ballsVal = document.querySelector('[data-balls]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;
const pers = document.createElement('canvas');
const pctx = pers.getContext('2d');
let wallGrad = null;
let vignGrad = null;
let pool = null;

const T0 = performance.now() / 1000;
// Virtual cursor parked upper right until the first real move, so the idle room runs a
// different rate and trace than the gate's centre and 30/70 points.
const IDLE = { x: 0.72, y: 0.28 };
let px = IDLE.x;
let py = IDLE.y;
let touched = false;
let lastK = -1;
let lastFlash = 0;
let lastT = null;

const nowS = () => performance.now() / 1000;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function makePool() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 8, 128, 128, 126);
  grad.addColorStop(0, 'rgba(255, 222, 176, 0.14)');
  grad.addColorStop(1, 'rgba(255, 222, 176, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return c;
}

function layout() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  pers.width = canvas.width;
  pers.height = canvas.height;
  pctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  wallGrad = ctx.createLinearGradient(0, 0, 0, H * 0.865);
  wallGrad.addColorStop(0, '#0d1017');
  wallGrad.addColorStop(1, '#181d2b');
  vignGrad = ctx.createRadialGradient(W * 0.55, H * 0.42, Math.min(W, H) * 0.25, W * 0.55, H * 0.42, Math.max(W, H) * 0.8);
  vignGrad.addColorStop(0, 'rgba(5, 6, 10, 0)');
  vignGrad.addColorStop(1, 'rgba(5, 6, 10, 0.5)');
  pool = makePool();
}

stage.addEventListener('pointermove', (e) => {
  touched = true;
  px = clamp01(e.clientX / stage.clientWidth);
  py = clamp01(e.clientY / stage.clientHeight);
});

function drawDiscMark(g, d, ang) {
  const R = d.R * H;
  g.save();
  g.translate(d.x * W, d.y * H);
  g.rotate(ang);
  g.fillStyle = d.mark;
  g.strokeStyle = d.mark;
  if (d.kind === 'spokes') {
    for (let k = 0; k < 3; k++) {
      const a0 = (k / 3) * Math.PI * 2;
      g.beginPath();
      g.moveTo(Math.cos(a0) * R * 0.18, Math.sin(a0) * R * 0.18);
      g.lineTo(Math.cos(a0 - 0.1) * R * 0.9, Math.sin(a0 - 0.1) * R * 0.9);
      g.lineTo(Math.cos(a0 + 0.1) * R * 0.9, Math.sin(a0 + 0.1) * R * 0.9);
      g.closePath();
      g.fill();
    }
    g.beginPath();
    g.arc(R * 0.97, 0, R * 0.055, 0, Math.PI * 2);
    g.fill();
  } else if (d.kind === 'dots') {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      g.beginPath();
      g.arc(Math.cos(a) * R * 0.72, Math.sin(a) * R * 0.72, R * 0.1, 0, Math.PI * 2);
      g.fill();
    }
    g.lineWidth = R * 0.06;
    g.beginPath();
    g.moveTo(R * 0.8, 0);
    g.lineTo(R * 1.0, 0);
    g.stroke();
  } else {
    g.lineWidth = R * 0.035;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      g.beginPath();
      g.moveTo(Math.cos(a) * R * 0.25, Math.sin(a) * R * 0.25);
      g.lineTo(Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.9);
      g.stroke();
    }
  }
  g.beginPath();
  g.arc(0, 0, R * 0.1, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function drawDisc(g, d, ang) {
  const R = d.R * H;
  g.save();
  g.translate(d.x * W, d.y * H);
  g.beginPath();
  g.arc(0, 0, R, 0, Math.PI * 2);
  g.fillStyle = 'rgba(26, 32, 48, 0.4)';
  g.fill();
  g.strokeStyle = d.rim;
  g.lineWidth = 2.5;
  g.stroke();
  g.restore();
  drawDiscMark(g, d, ang);
}

function drawBall(g, b, tt) {
  const floor = 0.865 * H;
  const top = 0.2 * H;
  const r = b.r * H;
  const ph = (tt / b.p + b.phase) % 1;
  const hgt = Math.abs(Math.sin(Math.PI * ph));
  const x = b.x * W;
  const y = floor - r - (floor - top - r) * hgt;
  g.globalAlpha = 0.45 * (1 - hgt * 0.75);
  g.fillStyle = '#05060a';
  g.beginPath();
  g.ellipse(x, floor + 4, r * (0.7 + hgt * 0.9), r * 0.26, 0, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;
  g.fillStyle = b.color;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(10, 12, 18, 0.55)';
  g.lineWidth = 1.5;
  g.stroke();
  g.fillStyle = 'rgba(255, 255, 255, 0.75)';
  g.beginPath();
  g.arc(x - r * 0.32, y - r * 0.34, r * 0.18, 0, Math.PI * 2);
  g.fill();
}

function stampScene(tt) {
  for (const d of DISCS) drawDisc(pctx, d, d.rot * tt);
  for (const b of BALLS) drawBall(pctx, b, tt);
}

function apparent(rot, rate) {
  return rot - Math.round(rot / rate) * rate;
}

function stateLabel(app) {
  const a = Math.abs(app);
  if (a < 0.3) return 'LOCKED';
  if (a < 2.5) return app < 0 ? 'BACKWARD' : 'CRAWLING';
  return 'SMEARING';
}

function updateStamps(t, rate) {
  const kNow = Math.floor((t - T0) * rate);
  if (lastK < 0) lastK = Math.max(0, kNow - 4);
  if (kNow - lastK > 14) lastK = kNow - 14;
  for (let k = lastK + 1; k <= kNow; k++) {
    const tk = T0 + k / rate;
    stampScene(tk);
    lastFlash = tk;
  }
  lastK = kNow;
}

function fadeTrace(dt, trace) {
  pctx.globalCompositeOperation = 'destination-out';
  pctx.globalAlpha = Math.min(0.65, dt / trace);
  pctx.fillStyle = 'rgba(0, 0, 0, 1)';
  pctx.fillRect(0, 0, W, H);
  pctx.globalAlpha = 1;
  pctx.globalCompositeOperation = 'source-over';
}

function drawStands() {
  const floor = 0.865 * H;
  ctx.strokeStyle = '#242b3d';
  ctx.lineWidth = 4;
  for (const d of DISCS) {
    const x = d.x * W;
    const y = d.y * H;
    const R = d.R * H;
    ctx.beginPath();
    ctx.moveTo(x - R * 0.35, y + R * 0.85);
    ctx.lineTo(x - R * 0.7, floor);
    ctx.moveTo(x + R * 0.35, y + R * 0.85);
    ctx.lineTo(x + R * 0.7, floor);
    ctx.stroke();
    ctx.fillStyle = '#242b3d';
    ctx.fillRect(x - R * 0.85, floor, R * 1.7, 4);
  }
}

function drawLamp(t) {
  const x = 0.9 * W;
  const y = 0.065 * H;
  const w = 0.055 * W;
  const h = 0.045 * H;
  ctx.fillStyle = '#1c2230';
  ctx.strokeStyle = '#39435a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, 6);
  ctx.fill();
  ctx.stroke();
  const b = Math.exp(-(t - lastFlash) * 9);
  ctx.globalAlpha = 0.3 + 0.7 * b;
  ctx.drawImage(pool, x - w * 1.1, y - w * 1.1, w * 2.2, w * 2.2);
  ctx.globalAlpha = 1;
  ctx.fillStyle = `rgba(255, 240, 210, ${(0.18 + 0.82 * b).toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(4, 0.011 * W), 0, Math.PI * 2);
  ctx.fill();
}

function drawRuler() {
  const x0 = 0.36 * W;
  const x1 = 0.97 * W;
  const y = 0.952 * H;
  ctx.strokeStyle = '#2e3648';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
  ctx.font = `500 11px "Inter Var", sans-serif`;
  ctx.fillStyle = '#8d97ab';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (let f = RATE_MIN; f <= RATE_MAX; f += 2) {
    const x = x0 + ((f - RATE_MIN) / (RATE_MAX - RATE_MIN)) * (x1 - x0);
    const major = f % 8 === 0;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - (major ? 10 : 5));
    ctx.stroke();
    if (major) ctx.fillText(String(f), x, y - 16);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = '#6d7689';
  ctx.fillText('FLASH RATE - HZ', x0, y - 16);
  // marker at the current rate
  const rate = RATE_MIN + (RATE_MAX - RATE_MIN) * px;
  const xm = x0 + ((rate - RATE_MIN) / (RATE_MAX - RATE_MIN)) * (x1 - x0);
  ctx.fillStyle = '#ffb35c';
  ctx.beginPath();
  ctx.moveTo(xm, y + 2);
  ctx.lineTo(xm - 6, y + 12);
  ctx.lineTo(xm + 6, y + 12);
  ctx.closePath();
  ctx.fill();
}

function render(t) {
  const dt = lastT === null ? 0.016 : Math.min(0.25, Math.max(0.001, t - lastT));
  lastT = t;
  if (!touched) px = IDLE.x + 0.03 * Math.sin(t * 0.5); // small idle drift while untouched
  const rate = RATE_MIN + (RATE_MAX - RATE_MIN) * px;
  const trace = TRACE_MIN + (TRACE_MAX - TRACE_MIN) * py;

  fadeTrace(dt, trace);
  updateStamps(t, rate);

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0c12';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, W, H * 0.865);
  ctx.fillStyle = '#141824';
  ctx.fillRect(0, H * 0.865, W, H * 0.135);
  ctx.strokeStyle = '#2a3145';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, H * 0.865);
  ctx.lineTo(W, H * 0.865);
  ctx.stroke();
  const hero = DISCS[0];
  ctx.drawImage(pool, hero.x * W - hero.R * H * 2.6, hero.y * H - hero.R * H * 2.6, hero.R * H * 5.2, hero.R * H * 5.2);
  drawStands();
  ctx.drawImage(pers, 0, 0, W, H);
  drawLamp(t);
  drawRuler();

  // cursor ring follows the pointer
  ctx.strokeStyle = '#ffb35c';
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.arc(px * W, py * H, Math.max(16, 0.028 * W), 0, Math.PI * 2);
  ctx.stroke();
  const cr = Math.max(16, 0.028 * W);
  ctx.beginPath();
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    ctx.moveTo(px * W + Math.cos(a) * (cr + 3), py * H + Math.sin(a) * (cr + 3));
    ctx.lineTo(px * W + Math.cos(a) * (cr + 11), py * H + Math.sin(a) * (cr + 11));
  }
  ctx.stroke();
  ctx.fillStyle = '#ffb35c';
  ctx.beginPath();
  ctx.arc(px * W, py * H, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.fillStyle = vignGrad;
  ctx.fillRect(0, 0, W, H);

  // readouts derived from the same arithmetic as the drawing
  const appA = apparent(ROT_A, rate);
  const appB = apparent(ROT_B, rate);
  const appC = apparent(ROT_C, rate);
  flashVal.textContent = `${rate.toFixed(1)} HZ`;
  traceVal.textContent = `${Math.round(trace * 1000)} MS`;
  saVal.textContent = stateLabel(appA);
  sbVal.textContent = stateLabel(appB) === 'BACKWARD' ? `BACKWARD ${appB.toFixed(1)}` : stateLabel(appB);
  scVal.textContent = stateLabel(appC);
  const bf = 1 / BALLS[0].p;
  const span = (bf / rate - Math.floor(bf / rate)) * rate * trace;
  ballsVal.textContent = span > 0.15 ? 'GHOST ARCS' : 'SMEARED';
}

function frame() {
  render(nowS());
  requestAnimationFrame(frame);
}

layout();
frame();
new ResizeObserver(layout).observe(stage);
window.addEventListener('resize', layout);
