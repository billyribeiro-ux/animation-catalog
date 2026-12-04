/**
 * Hypotrochoid spirograph driven by a dragged gear.
 *
 * A gear of radius r rolls without slipping inside a ring of radius R. The pointer's angle
 * about the ring centre is the gear's position parameter t; a critically damped spring
 * carries t toward it so the gear eases around the ring with a little inertia. The pen sits
 * d pixels from the gear centre at pen angle -kappa*t (kappa = (R-r)/r), so the trace is a
 * true hypotrochoid, stroked in three passes (wide glow, mid body, bright core) onto a
 * persistent ink layer whose hue advances one step per lap. A finished pattern is pre-inked
 * as a faint ghost so the sheet already reads as a plotter studio.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RING_SHARE = 0.34; // ring radius as a fraction of the shorter viewport side
const GEAR_SHARE = 0.31; // gear radius as a fraction of the ring radius
const PEN_SHARE = 0.75; // pen distance as a fraction of the gear radius
const STIFF = 120; // spring pull of the gear toward the pointer's angle
const DAMP = 10; // spring damping
const HUE_STEP = 26; // degrees of hue per lap
const BASE_HUE = 196;
const GHOST_LAPS = 6; // laps of pre-inked ghost pattern
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let RC = { x: 0, y: 0 };
let R = 100;
let r = 31;
let d = 23;
let kappa = 2;
let staticLayer = null;
let ink = null;
let inkCtx = null;

const TAU = Math.PI * 2;
const wrapPi = (x) => (((x + Math.PI) % TAU) + TAU) % TAU - Math.PI;
const mod2pi = (x) => ((x % TAU) + TAU) % TAU;

let tState = 0;
let tVel = 0;
let tTarget = 0;
let engaged = false;
let lastPhi = 0;
let penPrev = null;
let wet = 0;

function gearCenter(t) {
  return { x: RC.x + (R - r) * Math.cos(t), y: RC.y + (R - r) * Math.sin(t) };
}
function penPos(t) {
  const c = gearCenter(t);
  const a = -kappa * t - Math.PI / 2;
  return { x: c.x + d * Math.cos(a), y: c.y + d * Math.sin(a) };
}
function hueAt(t) {
  return (BASE_HUE + (t / TAU) * HUE_STEP) % 360;
}

function strokeInk(from, to, hue) {
  inkCtx.lineCap = 'round';
  const passes = [
    [10, `hsla(${hue}, 85%, 60%, 0.10)`],
    [4.5, `hsla(${hue}, 85%, 58%, 0.38)`],
    [1.8, `hsla(${hue}, 95%, 74%, 1)`],
  ];
  for (const [w, style] of passes) {
    inkCtx.strokeStyle = style;
    inkCtx.lineWidth = w;
    inkCtx.beginPath();
    inkCtx.moveTo(from.x, from.y);
    inkCtx.lineTo(to.x, to.y);
    inkCtx.stroke();
  }
}

function buildStatic() {
  staticLayer = document.createElement('canvas');
  staticLayer.width = Math.round(W * DPR);
  staticLayer.height = Math.round(H * DPR);
  const g = staticLayer.getContext('2d');
  g.scale(DPR, DPR);
  g.fillStyle = '#101418';
  g.fillRect(0, 0, W, H);
  const wash = g.createRadialGradient(RC.x, RC.y, R * 0.2, RC.x, RC.y, R * 1.7);
  wash.addColorStop(0, 'rgba(38, 50, 62, 0.55)');
  wash.addColorStop(1, 'rgba(38, 50, 62, 0)');
  g.fillStyle = wash;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(214, 182, 132, 0.14)';
  g.lineWidth = 1;
  g.beginPath();
  g.arc(RC.x, RC.y, R + 16, 0, TAU);
  g.stroke();
  g.beginPath();
  g.arc(RC.x, RC.y, R - 16, 0, TAU);
  g.stroke();
  g.strokeStyle = 'rgba(214, 182, 132, 0.9)';
  g.lineWidth = 2.5;
  g.beginPath();
  g.arc(RC.x, RC.y, R, 0, TAU);
  g.stroke();
  g.strokeStyle = 'rgba(214, 182, 132, 0.45)';
  g.lineWidth = 1;
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * TAU;
    const inner = i % 6 === 0 ? R - 9 : R - 5;
    g.beginPath();
    g.moveTo(RC.x + Math.cos(a) * inner, RC.y + Math.sin(a) * inner);
    g.lineTo(RC.x + Math.cos(a) * (R + 5), RC.y + Math.sin(a) * (R + 5));
    g.stroke();
  }
  g.fillStyle = 'rgba(214, 182, 132, 0.5)';
  g.beginPath();
  g.arc(RC.x, RC.y, 2.5, 0, TAU);
  g.fill();
}

function buildInk() {
  ink = document.createElement('canvas');
  ink.width = Math.round(W * DPR);
  ink.height = Math.round(H * DPR);
  inkCtx = ink.getContext('2d');
  inkCtx.scale(DPR, DPR);
  // ghost of a finished pattern, as if the studio's last plot is still on the sheet
  inkCtx.lineCap = 'round';
  inkCtx.strokeStyle = `hsla(${BASE_HUE}, 70%, 62%, 0.07)`;
  inkCtx.lineWidth = 1.6;
  inkCtx.beginPath();
  const steps = Math.round(GHOST_LAPS * TAU / 0.01);
  for (let i = 0; i <= steps; i++) {
    const p = penPos((i / steps) * GHOST_LAPS * TAU);
    if (i === 0) inkCtx.moveTo(p.x, p.y);
    else inkCtx.lineTo(p.x, p.y);
  }
  inkCtx.stroke();
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  RC = { x: W * 0.63, y: H * 0.46 };
  R = Math.min(W, H) * RING_SHARE;
  r = R * GEAR_SHARE;
  d = r * PEN_SHARE;
  kappa = (R - r) / r;
  buildStatic();
  buildInk();
  penPrev = penPos(tState);
}

stage.addEventListener('pointerdown', (e) => {
  engaged = true;
  stage.setPointerCapture(e.pointerId);
  const phi = Math.atan2(e.clientY - RC.y, e.clientX - RC.x);
  tTarget = tState + wrapPi(phi - mod2pi(tState));
  lastPhi = phi;
  wet = 1;
});
stage.addEventListener('pointermove', (e) => {
  if (!engaged) return;
  const phi = Math.atan2(e.clientY - RC.y, e.clientX - RC.x);
  tTarget += wrapPi(phi - lastPhi);
  lastPhi = phi;
});
const lift = () => {
  engaged = false;
};
stage.addEventListener('pointerup', lift);
stage.addEventListener('pointercancel', lift);

function drawGear(t) {
  const c = gearCenter(t);
  const rot = -kappa * t;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(rot);
  ctx.fillStyle = '#8a6f45';
  const teeth = 22;
  for (let i = 0; i < teeth; i++) {
    ctx.save();
    ctx.rotate((i / teeth) * TAU);
    ctx.fillRect(-3, -(r + 7), 6, 9);
    ctx.restore();
  }
  const body = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
  body.addColorStop(0, '#31404e');
  body.addColorStop(1, '#1d2630');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(214, 182, 132, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#101418';
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, r * 0.17, 0, TAU);
    ctx.fill();
  }
  const pa = -Math.PI / 2;
  ctx.strokeStyle = '#7ad7ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(d * Math.cos(pa), d * Math.sin(pa), 4, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

let lastReadout = 0;
function render(now, dt) {
  tVel += (tTarget - tState) * STIFF * dt;
  tVel *= Math.exp(-DAMP * dt);
  tState += tVel * dt;
  const pen = penPos(tState);
  if (penPrev && Math.hypot(pen.x - penPrev.x, pen.y - penPrev.y) > 0.6) {
    strokeInk(penPrev, pen, hueAt(tState));
    penPrev = pen;
    wet = Math.min(1, wet + dt * 3);
  }
  wet *= Math.exp(-dt * 1.6);

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(staticLayer, 0, 0, W, H);
  ctx.drawImage(ink, 0, 0, W, H);
  drawGear(tState);

  // wet ink head: a bright bead that fades once the pen stops
  if (wet > 0.02) {
    const hue = hueAt(tState);
    const glow = ctx.createRadialGradient(pen.x, pen.y, 0, pen.x, pen.y, 16);
    glow.addColorStop(0, `hsla(${hue}, 95%, 78%, ${0.5 * wet})`);
    glow.addColorStop(1, `hsla(${hue}, 95%, 70%, 0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(pen.x, pen.y, 16, 0, TAU);
    ctx.fill();
  }
  if (engaged) {
    ctx.strokeStyle = 'rgba(122, 215, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 5]);
    ctx.beginPath();
    ctx.moveTo(RC.x, RC.y);
    ctx.lineTo(pen.x, pen.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (now - lastReadout > 0.12) {
    lastReadout = now;
    readout.innerHTML =
      `R <b>${Math.round(R)}</b> · r <b>${Math.round(r)}</b> · pen <b>${Math.round(d)}</b> — ` +
      `laps <b>${(mod2pi(tState) / TAU).toFixed(2)}</b> · hue <b>${Math.round(hueAt(tState))}°</b>`;
  }
}

let last = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, nowMs - last ? Math.min(0.05, (nowMs - last) / 1000) : 0.016);
  last = nowMs;
  render(now, Math.max(0.001, dt));
  requestAnimationFrame(frame);
}

layout();
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
