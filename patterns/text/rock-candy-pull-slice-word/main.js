/**
 * Rock-candy pull and slice.
 *
 * A batch of pulled sugar plays on a clock: two jaws stretch a glowing mass into a rope
 * whose outside is striped, the rope coils into a log on the marble, and at HOLD_END the
 * knife slides to the coil and a sliced round appears — the word SWEET perfect at the
 * centre of hard candy, readable only in the cut face. Every frame is a pure function of
 * t; the frame callback's milliseconds are divided by 1000 once, where the clock is made.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'SWEET';
const STRETCH_END = 2.1;   // seconds when the rope is fully drawn
const COIL_END = 2.5;      // seconds when the log is coiled
const HOLD_END = 4.3;      // seconds when the knife starts to move
const CUT_END = 4.55;      // seconds when the cut face is in place
const DISC_R = 260;        // radius of the sliced round, px
const CX = 0.5;            // subject centre as a share of width
const CY = 0.51;           // subject centre as a share of height
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const phaseEl = document.querySelector('[data-phase]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 0;
let H = 0;
let slabTop = 0;
let wordCanvas = null;
let clock0 = null;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeInOut = (u) => u * u * (3 - 2 * u);
const easeOut = (u) => 1 - (1 - u) * (1 - u);
const lerp = (a, b, u) => a + (b - a) * u;

// The lettering is rendered once, offscreen on a tight canvas, so the cut face carries
// crisp, cleanly spaced letters when it is scaled into the candy round.
function buildWord() {
  const probe = document.createElement('canvas').getContext('2d');
  const family = 'Inter, "Helvetica Neue", Arial, sans-serif';
  let size = 200;
  try {
    probe.letterSpacing = `${Math.round(size * 0.1)}px`;
  } catch (e) {
    /* older canvas: spacing simply absent, the fit is unchanged */
  }
  probe.font = `900 ${size}px ${family}`;
  let guard = 0;
  while (probe.measureText(WORD).width > 1600 && guard++ < 60) {
    size -= 4;
    probe.font = `900 ${size}px ${family}`;
  }
  const c = document.createElement('canvas');
  c.width = Math.ceil(probe.measureText(WORD).width) + 24;
  c.height = Math.round(size * 1.6);
  const o = c.getContext('2d');
  o.fillStyle = '#c23150';
  o.textAlign = 'center';
  o.textBaseline = 'middle';
  try {
    o.letterSpacing = probe.letterSpacing;
  } catch (e) {
    /* as above */
  }
  o.font = `900 ${size}px ${family}`;
  o.fillText(WORD, c.width / 2, c.height / 2 + size * 0.04);
  wordCanvas = c;
}

function drawSlab() {
  ctx.fillStyle = '#cbbca7';
  ctx.fillRect(0, slabTop, W, 120);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(90, 566);
  ctx.bezierCurveTo(300, 552, 430, 590, 700, 570);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(1020, 600);
  ctx.bezierCurveTo(1120, 586, 1200, 606, 1270, 594);
  ctx.stroke();
  ctx.fillStyle = '#a5906f';
  ctx.fillRect(0, slabTop + 120, W, H - slabTop - 120);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(0, slabTop, W, 2);
}

function drawJaws(xL, xR, cy) {
  const side = (x, dir) => {
    ctx.save();
    ctx.translate(x, cy);
    ctx.scale(dir, 1);
    ctx.fillStyle = '#3b332a';
    ctx.fillRect(14, -13, 150, 26);
    ctx.fillRect(130, -26, 14, 52);
    ctx.fillStyle = '#4a4034';
    ctx.fillRect(-16, -38, 22, 76);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(-16, -22, 22, 4);
    ctx.fillRect(-16, -2, 22, 4);
    ctx.fillRect(-16, 18, 22, 4);
    ctx.restore();
  };
  side(xL, -1);
  side(xR, 1);
}

function drawMass(t, alpha, cx, cy) {
  const u = clamp01(t / STRETCH_END);
  const half = lerp(168, 332, u);
  const hC = lerp(188, 62, easeInOut(u));
  const xL = cx - half;
  const xR = cx + half;
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.5 + i * 0.37) % 1;
    const sx = cx + (i - 1) * 78 + Math.sin(t * 1.2 + i * 2.2) * 15;
    const sy = cy - hC / 2 - 26 - ph * 120;
    ctx.strokeStyle = `rgba(255,240,220,${(0.13 * (1 - ph)).toFixed(3)})`;
    ctx.lineWidth = 7 - 4 * ph;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx - 16, sy + 20);
    ctx.quadraticCurveTo(sx + 12, sy + 2, sx - 6, sy - 14);
    ctx.stroke();
  }
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 360);
  glow.addColorStop(0, 'rgba(255,150,60,0.18)');
  glow.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  const body = ctx.createLinearGradient(0, cy - hC / 2, 0, cy + hC / 2);
  body.addColorStop(0, '#ffd07c');
  body.addColorStop(0.45, '#ff9d3c');
  body.addColorStop(1, '#c25f1b');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(xL, cy - 24);
  ctx.bezierCurveTo(cx - half * 0.45, cy - hC, cx + half * 0.45, cy - hC, xR, cy - 24);
  ctx.lineTo(xR, cy + 24);
  ctx.bezierCurveTo(cx + half * 0.45, cy + hC, cx - half * 0.45, cy + hC, xL, cy + 24);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.32)';
  ctx.beginPath();
  ctx.ellipse(cx, cy - hC * 0.34, half * 0.5, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  drawJaws(xL, xR, cy);
  ctx.restore();
}

// The coiled log is a true Archimedean spiral of rope, adjacent turns touching, with the
// red stripes running along its length and cut end faces at both ends of the rope.
function drawCoil(cx, cy, alpha, scale) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  const R0 = 30;
  const R1 = 200;
  const TURNS = 3.7;
  const total = TURNS * Math.PI * 2;
  const w = (R1 - R0) / total;
  const STEPS = 420;
  const TH0 = 0.6;
  const strokeSpiral = (off, width, color) => {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= STEPS; i++) {
      const th = TH0 + (i / STEPS) * total;
      const r = R0 + w * (th - TH0) + off;
      const x = Math.cos(th) * r;
      const y = Math.sin(th) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };
  strokeSpiral(0, 46, '#f2e2c4');
  strokeSpiral(11, 12, '#c23150');
  strokeSpiral(-11, 12, '#c23150');
  strokeSpiral(23, 2.5, 'rgba(96,60,28,0.5)');
  strokeSpiral(-23, 2.5, 'rgba(96,60,28,0.5)');
  const cap = (th, r) => {
    const x = Math.cos(th) * r;
    const y = Math.sin(th) * r;
    ctx.fillStyle = '#f2e2c4';
    ctx.beginPath();
    ctx.arc(x, y, 23, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(96,60,28,0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#c23150';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, Math.PI * 2);
    ctx.stroke();
  };
  cap(TH0, R0);
  cap(TH0 + total, R1);
  ctx.restore();
}

function drawDisc(cx, cy, alpha, scale) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  const base = ctx.createRadialGradient(0, -50, 40, 0, 0, DISC_R);
  base.addColorStop(0, '#fdf3e0');
  base.addColorStop(0.75, '#f2dfc0');
  base.addColorStop(1, '#e6c697');
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.arc(0, 0, DISC_R, 0, Math.PI * 2);
  ctx.fill();
  for (const r of [232, 208, 184, 160, 136, 112, 88]) {
    ctx.lineWidth = 9;
    ctx.strokeStyle = 'rgba(219,158,80,0.12)';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#d99a4e';
  ctx.beginPath();
  ctx.arc(0, 0, DISC_R - 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(110,64,18,0.6)';
  ctx.beginPath();
  ctx.arc(0, 0, DISC_R - 2, 0, Math.PI * 2);
  ctx.stroke();
  if (wordCanvas) {
    const dw = 420;
    const dh = (dw * wordCanvas.height) / wordCanvas.width;
    ctx.drawImage(wordCanvas, -dw / 2, -dh / 2, dw, dh);
  }
  ctx.lineWidth = 20;
  ctx.strokeStyle = 'rgba(255,255,255,0.26)';
  ctx.beginPath();
  ctx.arc(0, 0, DISC_R - 26, -3.6, -1.3);
  ctx.stroke();
  ctx.restore();
}

function drawKnife(px, py, ang) {
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(ang);
  ctx.fillStyle = '#33241a';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(-290, -14, 100, 26, 10);
  else ctx.rect(-290, -14, 100, 26);
  ctx.fill();
  ctx.fillStyle = '#c9b9a5';
  ctx.beginPath();
  ctx.arc(-266, -1, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-228, -1, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6e7680';
  ctx.fillRect(-196, -16, 26, 26);
  ctx.fillStyle = '#dfe4ea';
  ctx.beginPath();
  ctx.moveTo(-172, -14);
  ctx.lineTo(6, -3);
  ctx.lineTo(-172, 9);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-172, 8);
  ctx.lineTo(2, -2.4);
  ctx.stroke();
  ctx.restore();
}

function render(t) {
  const cx = CX * W;
  const cy = CY * H;
  ctx.clearRect(0, 0, W, H);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#281b10');
  bg.addColorStop(1, '#150d07');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const kiln = ctx.createRadialGradient(cx, cy - 40, 0, cx, cy - 40, 540);
  kiln.addColorStop(0, 'rgba(255,148,62,0.14)');
  kiln.addColorStop(1, 'rgba(255,148,62,0)');
  ctx.fillStyle = kiln;
  ctx.fillRect(0, 0, W, H);
  drawSlab();
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(cx, slabTop + 14, 235, 17, 0, 0, Math.PI * 2);
  ctx.fill();

  const cutP = clamp01((t - HOLD_END) / (CUT_END - HOLD_END));
  const massAlpha = 1 - clamp01((t - STRETCH_END) / (COIL_END - STRETCH_END));
  if (massAlpha > 0.01) drawMass(t, massAlpha, cx, cy);
  const coilIn = clamp01((t - STRETCH_END) / 0.4);
  if (coilIn > 0.01) drawCoil(cx, cy, coilIn * (1 - easeOut(cutP)), 0.92 + 0.08 * easeOut(coilIn));
  if (cutP > 0.01) drawDisc(cx, cy, easeOut(cutP), 0.7 + 0.3 * easeOut(cutP));
  const kp = easeInOut(cutP);
  drawKnife(
    W * lerp(0.703, 0.641, kp),
    H * lerp(0.8125, 0.761, kp),
    lerp(Math.PI + 0.2, Math.PI + 0.35, kp)
  );
}

function phaseName(t) {
  if (t < STRETCH_END) return 'Stretching the mass';
  if (t < COIL_END) return 'Coiling the log';
  if (t < HOLD_END) return 'The log at rest';
  if (t < CUT_END) return 'The cut';
  return 'Cut face · the word';
}

function sizing() {
  const box = stage.getBoundingClientRect();
  W = Math.max(320, Math.round(box.width));
  H = Math.max(240, Math.round(box.height));
  slabTop = Math.round(0.72 * H);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function frame(nowMs) {
  if (clock0 === null) clock0 = nowMs;
  const t = (nowMs - clock0) / 1000; // the clock is made here, in seconds, once
  render(t);
  phaseEl.textContent = phaseName(t);
  requestAnimationFrame(frame);
}

sizing();
window.addEventListener('resize', sizing);
render(0);
requestAnimationFrame(frame);
document.fonts.ready.then(buildWord);
