/**
 * Twin-bell alarm clock, drawn on one canvas as a pure function of the page clock.
 * The clock sleeps, then two hammers flick alternately between the domed bells (drawn
 * with motion ghosts), strike arcs bloom above the bells and the whole case rocks on
 * its feet. Hands stay at six sharp throughout.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SLEEP_END = 1.6; // seconds of sleep before the alarm fires
const RING_END = 4.0; // seconds when the ringing stops
const SETTLE_END = 4.4; // seconds when the case is at rest again
const LOOP = 5.4; // seconds for the whole sleep-ring-sleep cycle
const FLICK_HZ = 4.6; // hammer flicks per second
const ROCK_AMP = 0.058; // radians the case rocks off vertical
const ROCK_P = 0.62; // seconds per rock from side to side
const ARC_LIFE = 0.55; // seconds a strike arc takes to expand and fade
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chip = document.querySelector('[data-chip]');
const stateText = document.querySelector('[data-state]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let CX = 0;
let GY = 0;
let R = 100;
const FLICK_P = 1 / FLICK_HZ;
const REST = 0.3; // hammer rest angle from vertical, radians
const STRIKE = 1.02; // hammer angle when the head meets the bell
const ARM = 0.6; // hammer arm length, in R
const PIVOT_Y = -0.86; // hammer pivot height, in R

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const narrow = W < 760;
  CX = narrow ? W * 0.62 : W * 0.63;
  GY = (narrow ? 0.95 : 0.86) * H;
  R = narrow ? Math.min(H * 0.32, W * 0.34) : Math.min(H * 0.28, W * 0.24);
}

// Ring envelope: 0 while asleep, ramps in over 0.25 s, ramps out at the end.
function ringState(t) {
  const phase = ((t % LOOP) + LOOP) % LOOP;
  if (phase < SLEEP_END || phase >= SETTLE_END) return { r: 0, tr: 0 };
  if (phase < RING_END) return { r: Math.min(1, (phase - SLEEP_END) / 0.25), tr: phase - SLEEP_END };
  return { r: Math.max(0, 1 - (phase - RING_END) / (SETTLE_END - RING_END)), tr: RING_END - SLEEP_END };
}

// Hammer angle for one side (dir -1 left, +1 right). Ghosts sample the swing slightly
// in the past so a still carries the blur of the flick.
function hammerAngle(dir, ago, r, tr) {
  const s = Math.sin((tr - ago) * 2 * Math.PI * FLICK_HZ) * dir;
  const amp = REST + (STRIKE - REST) * (0.5 + 0.5 * s);
  return dir * (REST + (amp - REST) * Math.min(1, r * 1.25));
}

function drawHammer(dir, angle, alpha) {
  const px = 0;
  const py = PIVOT_Y * R;
  const headX = px + dir * Math.sin(angle) * ARM * R; // dir -1 tilts toward the left bell
  const hy = py - Math.cos(angle) * ARM * R;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#3a2c16';
  ctx.lineWidth = Math.max(2, R * 0.042);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(headX, hy);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(headX, hy, R * 0.088, 0, Math.PI * 2);
  ctx.fillStyle = '#2c241a';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(headX - R * 0.02, hy - R * 0.025, R * 0.03, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(238,207,142,0.5)';
  ctx.fill();
  ctx.restore();
}

function drawDome(dir) {
  const bx = dir * 0.54 * R;
  const by = -1.04 * R;
  const rb = 0.4 * R;
  // base band
  ctx.fillStyle = '#6e5220';
  ctx.fillRect(bx - rb, by - R * 0.02, rb * 2, R * 0.09);
  // dome (top half ellipse, built under a flip so the arc bulges upward)
  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(1, -0.72);
  ctx.beginPath();
  ctx.arc(0, 0, rb, 0, Math.PI);
  ctx.closePath();
  ctx.restore();
  const g = ctx.createRadialGradient(bx - rb * 0.4, by - rb * 0.5, rb * 0.1, bx, by, rb * 1.2);
  g.addColorStop(0, '#f0d494');
  g.addColorStop(0.6, '#c9a24a');
  g.addColorStop(1, '#8a6a33');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(74,56,24,0.85)';
  ctx.lineWidth = Math.max(1.5, R * 0.016);
  ctx.stroke();
}

function drawArcs(dir, r, tr) {
  const off = dir < 0 ? FLICK_P * 0.25 : FLICK_P * 0.75;
  const k0 = Math.floor((tr - off) / FLICK_P);
  for (let j = 0; j < 4; j++) {
    const k = k0 - j;
    if (k < -1) continue;
    const age = tr - (k * FLICK_P + off);
    if (age < 0 || age > ARC_LIFE) continue;
    const a = (1 - age / ARC_LIFE) * 0.7 * Math.min(1, r * 1.3);
    const rad = R * (0.42 * (0.9 + (age / ARC_LIFE) * 1.6));
    ctx.strokeStyle = `rgba(255,183,96,${a.toFixed(3)})`;
    ctx.lineWidth = Math.max(2, R * 0.032);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(dir * 0.54 * R, -1.14 * R, rad, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(dir * 0.54 * R, -1.14 * R, rad + R * 0.08, Math.PI * 1.16, Math.PI * 1.84);
    ctx.stroke();
  }
}

function drawClock(r, tr) {
  // feet
  ctx.fillStyle = '#54401c';
  for (const sx of [-0.52, 0.52]) {
    ctx.beginPath();
    ctx.roundRect(sx * R - R * 0.15, R * 0.88, R * 0.3, R * 0.22, R * 0.05);
    ctx.fill();
  }
  // case
  const cg = ctx.createRadialGradient(-R * 0.4, -R * 0.4, R * 0.15, 0, 0, R * 1.05);
  cg.addColorStop(0, '#e9cd8f');
  cg.addColorStop(0.62, '#c9a24a');
  cg.addColorStop(1, '#7d5f2b');
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fillStyle = cg;
  ctx.fill();
  ctx.strokeStyle = '#4a3818';
  ctx.lineWidth = Math.max(2, R * 0.02);
  ctx.stroke();
  // bezel and dial
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.845, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(58,42,16,0.8)';
  ctx.lineWidth = Math.max(2, R * 0.03);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.8, 0, Math.PI * 2);
  ctx.fillStyle = '#f4ecd7';
  ctx.fill();
  // ticks
  ctx.strokeStyle = '#241f18';
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const major = i % 5 === 0;
    const r0 = major ? 0.65 : 0.7;
    const r1 = 0.75;
    ctx.lineWidth = major ? Math.max(2, R * 0.022) : Math.max(1, R * 0.009);
    ctx.beginPath();
    ctx.moveTo(Math.sin(a) * r0 * R, -Math.cos(a) * r0 * R);
    ctx.lineTo(Math.sin(a) * r1 * R, -Math.cos(a) * r1 * R);
    ctx.stroke();
  }
  // numerals
  ctx.fillStyle = '#241f18';
  ctx.font = `500 ${Math.max(9, Math.round(R * 0.155))}px Lora, Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let n = 1; n <= 12; n++) {
    const a = (n / 12) * Math.PI * 2;
    ctx.fillText(String(n), Math.sin(a) * R * 0.55, -Math.cos(a) * R * 0.55);
  }
  // hands at six sharp: minute up, hour down
  ctx.fillStyle = '#1f1c17';
  ctx.beginPath();
  ctx.roundRect(-R * 0.026, -R * 0.64, R * 0.052, R * 0.78, R * 0.026);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-R * 0.038, -R * 0.12, R * 0.076, R * 0.6, R * 0.038);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.06, 0, Math.PI * 2);
  ctx.fillStyle = '#8a6a33';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.024, 0, Math.PI * 2);
  ctx.fillStyle = '#1f1c17';
  ctx.fill();
  // handle arch between the bells
  ctx.strokeStyle = '#8a6a33';
  ctx.lineWidth = Math.max(3, R * 0.055);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, -1.02 * R, R * 0.5, Math.PI + 0.5, Math.PI * 2 - 0.5);
  ctx.stroke();
  // bells, center post, hammer pivot
  drawDome(-1);
  drawDome(1);
  ctx.fillStyle = '#6e5220';
  ctx.fillRect(-R * 0.045, -1.02 * R, R * 0.09, R * 0.34);
  ctx.beginPath();
  ctx.arc(0, PIVOT_Y * R, R * 0.055, 0, Math.PI * 2);
  ctx.fillStyle = '#54401c';
  ctx.fill();
  // hammers: ghosts first, then the solid arm
  if (r > 0.01) {
    drawHammer(-1, hammerAngle(-1, 0.032, r, tr), 0.22 * r);
    drawHammer(-1, hammerAngle(-1, 0.016, r, tr), 0.4 * r);
    drawHammer(1, hammerAngle(1, 0.032, r, tr), 0.22 * r);
    drawHammer(1, hammerAngle(1, 0.016, r, tr), 0.4 * r);
  }
  drawHammer(-1, hammerAngle(-1, 0, r, tr), 1);
  drawHammer(1, hammerAngle(1, 0, r, tr), 1);
  // strike arcs above the bells
  drawArcs(-1, r, tr);
  drawArcs(1, r, tr);
}

function render(t) {
  const { r, tr } = ringState(t);
  const rock = Math.sin((tr * 2 * Math.PI) / ROCK_P) * ROCK_AMP * r;
  ctx.clearRect(0, 0, W, H);
  // warm glow behind the clock
  const cy = GY - R * 1.1;
  const glow = ctx.createRadialGradient(CX, cy, 0, CX, cy, R * 2.6);
  glow.addColorStop(0, `rgba(255,178,92,${(0.16 + 0.24 * r).toFixed(3)})`);
  glow.addColorStop(1, 'rgba(255,178,92,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  // floor shadow (drawn unrotated; it widens as the dance gets livelier)
  ctx.save();
  ctx.translate(CX - rock * R * 1.6, GY + R * 0.06);
  ctx.scale(1 + 0.18 * r, 1);
  ctx.beginPath();
  ctx.ellipse(0, 0, R * 1.25, R * 0.13, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(5,9,11,0.5)';
  ctx.fill();
  ctx.restore();
  // the clock, rocked about its feet
  ctx.save();
  ctx.translate(CX, GY);
  ctx.rotate(rock);
  ctx.translate(0, -R * 1.1);
  drawClock(r, tr);
  ctx.restore();
}

let lastRing = null;
function updateChip(r) {
  const ring = r > 0.35;
  if (ring === lastRing) return;
  lastRing = ring;
  chip.classList.toggle('ring', ring);
  stateText.textContent = ring ? 'RINGING · HANDS AT 6:00' : 'ASLEEP · HANDS AT 6:00';
}

let t0 = 0;
let lastT = 0;
function frame(now) {
  lastT = (now - t0) / 1000;
  render(lastT);
  updateChip(ringState(lastT).r);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  layout();
  render(lastT);
});

document.fonts.ready.then(() => {
  layout();
  t0 = performance.now();
  render(0);
  requestAnimationFrame(frame);
});
