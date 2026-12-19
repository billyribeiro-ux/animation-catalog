/**
 * Schlieren heat-plume reveal. A grey density field is scanned by a slow knife-edge sweep
 * line; the candle's thermal plume is drawn as banded grey streaks whose positions are a
 * closed-form function of the clock, so the page is frame-rate independent and the plume is
 * fully formed on the first frame. A lifted hand crosses the beam and wrecks the plume with
 * turbulence that then clears. Phase and knife-offset readouts are derived from the same
 * clock as the drawing, so they always agree with it.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 8.6; // seconds per cycle
const HAND_IN_AT = 2.8; // hand starts in from the top right
const HAND_IN_DUR = 0.8; // seconds of the approach
const HAND_HOLD_UNTIL = 4.7; // hand starts retreating
const HAND_OUT_DUR = 0.7; // seconds of the retreat
const CLEAR_UNTIL = 7.1; // wake reads as "clearing" until here
const STREAKS = 1500; // streaks in the plume
const STREAK_LIFE = 3.2; // seconds a streak stays aloft
const PLUME_X = 0.63; // candle position, fraction of the width
const SWEEP_LO = 0.375; // knife-edge sweep left limit, fraction of width
const SWEEP_HI = 0.965; // right limit
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOutCubic = (u) => 1 - (1 - u) ** 3;
const easeInCubic = (u) => u ** 3;
const smooth = (u) => {
  const c = clamp01(u);
  return c * c * (3 - 2 * c);
};
const lerp = (a, b, u) => a + (b - a) * u;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const knifeEl = document.querySelector('[data-knife]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let U = 1; // scene scale, 1 at the gate's 1280x720
let benchY = 0;
let candleX = 0;
let candleTop = 0;
let flameTipY = 0;
let bg = null; // offscreen backdrop: field, vignette, bench, candle
let sweepStrip = null;
let glowSprite = null;
let flameGrad = null;

// Deterministic random so the plume is identical on every load.
let seed = 9;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const off = new Float32Array(STREAKS);
const dx0 = new Float32Array(STREAKS);
const s1 = new Float32Array(STREAKS);
const s2 = new Float32Array(STREAKS);
const p1 = new Float32Array(STREAKS);
const p2 = new Float32Array(STREAKS);
const hgt = new Float32Array(STREAKS);
const px = new Float32Array(STREAKS);
const py = new Float32Array(STREAKS);
const pa = new Float32Array(STREAKS);
for (let i = 0; i < STREAKS; i++) {
  off[i] = rand() * STREAK_LIFE;
  dx0[i] = (rand() * 2 - 1) * 9;
  s1[i] = 0.8 + rand() * 1.4;
  s2[i] = 0.8 + rand() * 1.6;
  p1[i] = rand() * TAU;
  p2[i] = rand() * TAU;
  hgt[i] = 12 + rand() * 9;
}

// Turbulence level of the field: 0 steady, 1 while the hand is in the beam, decaying after.
function turb(t) {
  if (t < HAND_IN_AT + 0.1) return 0;
  if (t < HAND_IN_AT + 0.6) return smooth((t - HAND_IN_AT - 0.1) / 0.5);
  if (t < HAND_HOLD_UNTIL + 0.05) return 1;
  if (t < HAND_HOLD_UNTIL + 1.0) return 1 - 0.7 * smooth((t - HAND_HOLD_UNTIL - 0.05) / 0.95);
  if (t < CLEAR_UNTIL) {
    return 0.3 * (1 - (t - HAND_HOLD_UNTIL - 1.0) / (CLEAR_UNTIL - HAND_HOLD_UNTIL - 1.0));
  }
  return 0;
}

// The lifted hand: enters from the top right, hovers with a slight bob, retreats.
function handPose(t) {
  const ex = W * 0.925;
  const ey = -H * 0.46;
  const hxr = W * 0.7;
  const hyr = H * 0.145;
  const rx = W * 0.95;
  const ry = -H * 0.46;
  let x = ex;
  let y = ey;
  let s = 0;
  if (t >= HAND_IN_AT && t < HAND_IN_AT + HAND_IN_DUR) {
    const u = easeOutCubic((t - HAND_IN_AT) / HAND_IN_DUR);
    x = lerp(ex, hxr, u);
    y = lerp(ey, hyr, u);
    s = smooth((t - HAND_IN_AT) / 0.5);
  } else if (t >= HAND_IN_AT + HAND_IN_DUR && t < HAND_HOLD_UNTIL) {
    x = hxr;
    y = hyr + Math.sin(t * 2.2) * 6 * U;
    s = 1;
  } else if (t >= HAND_HOLD_UNTIL && t < HAND_HOLD_UNTIL + HAND_OUT_DUR) {
    const u = easeInCubic((t - HAND_HOLD_UNTIL) / HAND_OUT_DUR);
    x = lerp(hxr, rx, u);
    y = lerp(hyr + 6 * U, ry, u);
    s = 1 - smooth(u);
  }
  return { x, y, s };
}

// Open hand seen from the back, fingers pointing down toward the flame. Limb list in local
// hand coordinates (origin at the wrist), each a capsule: x1, y1, x2, y2, radius.
const LIMBS = [
  [0, -135, 150, -255, 46], // forearm out through the top edge
  [0, -15, 24, 70, 45], // palm
  [40, 24, 80, 72, 14], // thumb
  [2, 100, -8, 212, 13], // index
  [20, 105, 16, 228, 13.5], // middle
  [38, 106, 40, 216, 12.5], // ring
  [54, 100, 64, 192, 10.5], // pinky
];

function drawHand(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.349); // fingers lean down-left toward the flame
  ctx.scale(U, U);
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255, 196, 128, 0.4)'; // warm rim on the flame side
  for (const [x1, y1, x2, y2, r] of LIMBS) {
    ctx.lineWidth = r * 2;
    ctx.beginPath();
    ctx.moveTo(x1 - 4, y1);
    ctx.lineTo(x2 - 4, y2);
    ctx.stroke();
  }
  ctx.strokeStyle = '#242628';
  for (const [x1, y1, x2, y2, r] of LIMBS) {
    ctx.lineWidth = r * 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.restore();
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.min(W / 1280, H / 720);
  if (!(U > 0.35)) U = 0.5;

  benchY = Math.round(H * 0.89);
  candleX = Math.round(W * PLUME_X);
  candleTop = Math.round(benchY - H * 0.243);
  flameTipY = Math.round(candleTop - 62 * U);

  // Backdrop: gradient field, vignette, bench, candle body. Built once per layout.
  bg = document.createElement('canvas');
  bg.width = canvas.width;
  bg.height = canvas.height;
  const b = bg.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);
  const field = b.createLinearGradient(0, 0, 0, H);
  field.addColorStop(0, '#8f9698');
  field.addColorStop(1, '#a9b0af');
  b.fillStyle = field;
  b.fillRect(0, 0, W, H);
  const vig = b.createRadialGradient(W * 0.52, H * 0.42, Math.min(W, H) * 0.2, W * 0.52, H * 0.42, Math.max(W, H) * 0.75);
  vig.addColorStop(0.55, 'rgba(38, 44, 46, 0)');
  vig.addColorStop(1, 'rgba(38, 44, 46, 0.26)');
  b.fillStyle = vig;
  b.fillRect(0, 0, W, H);
  // Bench
  b.fillStyle = '#26211a';
  b.fillRect(0, benchY, W, H - benchY);
  b.fillStyle = 'rgba(255, 255, 255, 0.09)';
  b.fillRect(0, benchY, W, 2);
  // Candle shadow and brass dish
  b.fillStyle = 'rgba(20, 22, 24, 0.22)';
  b.beginPath();
  b.ellipse(candleX, benchY + 7 * U, 42 * U, 8 * U, 0, 0, TAU);
  b.fill();
  b.fillStyle = '#8a6a2c';
  b.fillRect(candleX - 8 * U, benchY - 10 * U, 16 * U, 10 * U);
  b.beginPath();
  b.ellipse(candleX, benchY - 10 * U, 27 * U, 6 * U, 0, 0, TAU);
  b.fillStyle = '#a8843a';
  b.fill();
  // Candle body
  const body = b.createLinearGradient(candleX - 13 * U, 0, candleX + 13 * U, 0);
  body.addColorStop(0, '#efe9db');
  body.addColorStop(0.55, '#e6dfcf');
  body.addColorStop(1, '#c9bfa9');
  b.fillStyle = body;
  b.fillRect(candleX - 13 * U, candleTop, 26 * U, candleTop === benchY ? 0 : benchY - 10 * U - candleTop);
  b.fillStyle = 'rgba(90, 80, 60, 0.18)';
  b.fillRect(candleX + 4 * U, candleTop, 9 * U, benchY - 10 * U - candleTop);
  // Wick
  b.fillStyle = '#2c2620';
  b.fillRect(candleX - 1.5 * U, candleTop - 9 * U, 3 * U, 10 * U);

  // Knife-edge sweep strip: soft trailing light that peaks at the line itself.
  sweepStrip = document.createElement('canvas');
  sweepStrip.width = 92;
  sweepStrip.height = Math.max(2, Math.round(H * DPR));
  const s = sweepStrip.getContext('2d');
  const sg = s.createLinearGradient(0, 0, 92, 0);
  sg.addColorStop(0, 'rgba(255, 255, 255, 0)');
  sg.addColorStop(0.6, 'rgba(255, 255, 255, 0.03)');
  sg.addColorStop(0.86, 'rgba(255, 255, 255, 0.14)');
  sg.addColorStop(1, 'rgba(255, 255, 255, 0.3)');
  s.fillStyle = sg;
  s.fillRect(0, 0, 92, sweepStrip.height);

  // Flame glow sprite.
  glowSprite = document.createElement('canvas');
  glowSprite.width = 160;
  glowSprite.height = 160;
  const g = glowSprite.getContext('2d');
  const gg = g.createRadialGradient(80, 88, 6, 80, 88, 78);
  gg.addColorStop(0, 'rgba(255, 176, 70, 0.6)');
  gg.addColorStop(0.5, 'rgba(255, 150, 50, 0.18)');
  gg.addColorStop(1, 'rgba(255, 150, 50, 0)');
  g.fillStyle = gg;
  g.fillRect(0, 0, 160, 160);

  flameGrad = ctx.createLinearGradient(0, flameTipY, 0, candleTop + 6);
  flameGrad.addColorStop(0, '#ff8d2e');
  flameGrad.addColorStop(0.55, '#ffb95e');
  flameGrad.addColorStop(1, '#ffe2ae');
}

// Streak positions, all closed-form in t so frame rate never stretches the motion.
function evalPlume(t, T, fx, fy, Hs) {
  const topY = 26 * U;
  for (let i = 0; i < STREAKS; i++) {
    const age = (t + off[i]) % STREAK_LIFE;
    const u = age / STREAK_LIFE;
    const rise = 1 - (1 - u) ** 1.65;
    let y = flameTipY - rise * (flameTipY - topY);
    const amp = (4 + 96 * u ** 1.8) * (0.32 + 1.55 * T) * U;
    let x = candleX + dx0[i] * (1 + 2.2 * u) * U;
    x += amp * Math.sin(s1[i] * age * 2.1 + p1[i]);
    x += amp * 0.45 * Math.sin(s2[i] * age * 3.3 + p2[i]);
    if (Hs > 0.02) {
      const ddx = x - fx;
      const ddy = y - fy;
      const d2 = ddx * ddx + ddy * ddy;
      const gd = Math.exp(-d2 / (2 * (130 * U) ** 2)) * Hs;
      const d = Math.sqrt(d2) + 6;
      x += (ddx / d) * 110 * U * gd;
      y += (ddy / d) * 40 * U * gd;
    }
    const ain = Math.min(1, age / 0.18);
    const aout = Math.min(1, (1 - u) / 0.26);
    px[i] = x;
    py[i] = y;
    pa[i] = ain * aout * (0.75 + 0.25 * u);
  }
}

function drawFlame(t) {
  const sway = Math.sin(t * 9) * 3 + Math.sin(t * 23) * 1.6;
  const flick = 1 + 0.07 * Math.sin(t * 13 + 1.7);
  const fB = candleTop - 4 * U;
  const fT = candleTop - 4 * U - (flameTipY === 0 ? 60 : candleTop - 4 * U - flameTipY) * flick;
  const tipX = candleX + sway * U;
  ctx.save();
  ctx.globalAlpha = 0.5 + 0.1 * flick;
  ctx.drawImage(glowSprite, candleX - 85 * U, fT - 70 * U, 170 * U, 170 * U);
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(candleX - 11 * U, fB);
  ctx.bezierCurveTo(candleX - 13 * U, fB - 26 * U, candleX - 6 * U + sway * 0.4 * U, fT + 16 * U, tipX, fT);
  ctx.bezierCurveTo(candleX + 6 * U + sway * 0.4 * U, fT + 16 * U, candleX + 13 * U, fB - 26 * U, candleX + 11 * U, fB);
  ctx.closePath();
  ctx.fillStyle = flameGrad;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(candleX - 5.5 * U, fB - 2 * U);
  ctx.bezierCurveTo(candleX - 6.5 * U, fB - 18 * U, candleX - 3 * U + sway * 0.3 * U, fT + 26 * U, tipX + sway * 0.15 * U, fT + 12 * U);
  ctx.bezierCurveTo(candleX + 3 * U + sway * 0.3 * U, fT + 26 * U, candleX + 6.5 * U, fB - 18 * U, candleX + 5.5 * U, fB - 2 * U);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 243, 214, 0.92)';
  ctx.fill();
  ctx.fillStyle = 'rgba(110, 150, 255, 0.35)';
  ctx.beginPath();
  ctx.ellipse(candleX, fB - 5 * U, 6 * U, 9 * U, 0, 0, TAU);
  ctx.fill();
}

let lastPhase = '';
let lastKnife = '';

function render(t) {
  const T = turb(t);
  const hp = handPose(t);
  const fx = hp.x - 63 * U;
  const fy = hp.y + 220 * U;

  ctx.drawImage(bg, 0, 0, W, H);

  // Knife-edge sweep: one slow left-to-right pass per cycle.
  const xL = W * SWEEP_LO;
  const xR = W * SWEEP_HI;
  const sweepX = xL + (xR - xL) * ((t / LOOP) % 1);
  ctx.globalAlpha = 0.85;
  ctx.drawImage(sweepStrip, sweepX - 92, 0, 92, H);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.fillRect(sweepX - 0.8, 40 * U, 1.6, H - 150 * U);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.fillRect(sweepX - 1.2, 34 * U, 2.4, 9 * U);

  // Plume streaks, dark band then light band, over the field.
  evalPlume(t, T, fx, fy, hp.s);
  const w = 3 * U;
  ctx.fillStyle = 'rgb(22, 24, 26)';
  for (let i = 0; i < STREAKS; i++) {
    if (i % 2 !== 0) continue;
    ctx.globalAlpha = 0.55 * pa[i];
    ctx.fillRect(px[i] - w / 2, py[i] - (hgt[i] * U) / 2, w, hgt[i] * U * 1.05);
  }
  ctx.fillStyle = 'rgb(251, 252, 250)';
  for (let i = 0; i < STREAKS; i++) {
    if (i % 2 !== 1) continue;
    ctx.globalAlpha = 0.45 * pa[i];
    ctx.fillRect(px[i] - w / 2, py[i] - (hgt[i] * U) / 2, w, hgt[i] * U * 1.05);
  }
  ctx.globalAlpha = 1;

  if (hp.s > 0.01) drawHand(hp.x, hp.y);
  drawFlame(t);

  // Readouts, derived from the same clock as the drawing.
  const phase =
    t < HAND_IN_AT + 0.05 ? 'Steady plume' : t < HAND_HOLD_UNTIL + HAND_OUT_DUR - 0.05 ? 'Hand in beam' : t < CLEAR_UNTIL ? 'Clearing' : 'Steady plume';
  if (phase !== lastPhase) {
    phaseEl.textContent = phase;
    lastPhase = phase;
  }
  const mm = ((sweepX - W * 0.67) / (W * 0.295)) * 1.2;
  const ktxt = (mm >= 0 ? '+' : '') + mm.toFixed(2) + ' mm';
  if (ktxt !== lastKnife) {
    knifeEl.textContent = ktxt;
    lastKnife = ktxt;
  }
}

let t0 = null;
let lastNow = null;
function frame(now) {
  if (t0 === null) t0 = now;
  render((now - t0) / 1000);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
// Re-latch the clock once the fonts are ready so the gate's captures land on planned stages.
document.fonts.ready.then(() => {
  layout();
  t0 = null;
});

new ResizeObserver(layout).observe(hero);
