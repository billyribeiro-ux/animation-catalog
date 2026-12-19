/**
 * Daylight-saving fall-back on one giant enamel dial.
 *
 * Scroll drives the whole night as a pure function of progress: the minute hand sweeps one
 * full turn up to two o'clock, the hands snap back an hour while ghost numerals overlap for
 * a beat, and the night's schedule rows slide to make room for the repeated hour. The dial,
 * the readout chip and the schedule are all derived from the same wall-clock value, so they
 * can never disagree.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 520; // scroll track height, in viewports
const HOLD_END = 0.06; // progress where the sweep to two o'clock begins
const SWEEP_END = 0.42; // progress where the hands reach two o'clock
const SNAP_START = 0.42; // progress where the fall-back snap begins
const SNAP_END = 0.54; // progress where the hands settle back on one o'clock
const SECOND_MINUTES = 20; // minutes of the repeated hour covered by the end of the scroll
const DIAL_CX = 0.648; // dial centre, fraction of viewport width
const DIAL_CY = 0.535; // dial centre, fraction of viewport height
const DIAL_R = 0.345; // dial radius, fraction of viewport height
const ROW_H = 46; // schedule row height, px
const ROW_SHIFT_PX = 48; // px the column of rounds slides left as the hour falls back
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const clip = document.querySelector('[data-clip]');
const rows = document.querySelector('[data-rows]');
const againRow = document.querySelector('[data-again]');
const timeOut = document.querySelector('[data-time]');
const passOut = document.querySelector('[data-pass]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;

function resize() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (p, a, b) => {
  const t = clamp01((p - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const bell = (p, c, w) => Math.exp(-(((p - c) / w) ** 2));
const two = (v) => String(v).padStart(2, '0');

// Wall-clock minutes since midnight, driven only by scroll progress.
function wallMinutes(p) {
  if (p < HOLD_END) return 60;
  if (p < SWEEP_END) return 60 + (60 * (p - HOLD_END)) / (SWEEP_END - HOLD_END);
  if (p < SNAP_END) return 120 - (60 * (p - SNAP_START)) / (SNAP_END - SNAP_START);
  return 60 + (SECOND_MINUTES * (p - SNAP_END)) / (1 - SNAP_END);
}
// Ghost numerals overlap for a beat while the hands unwind.
const ghost = (p) => (p > 0.4 && p < 0.66 ? Math.sin(Math.PI * (p - 0.4) / 0.26) : 0);
// Amber flash peaks as the works are set back.
const flash = (p) => bell(p, 0.485, 0.105);

const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

// A blued Breguet-style hand: tapered, with a pierced "moon" near the tip.
function drawHand(cx, cy, angle, len, w, fill, stroke, punch) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(-w, len * 0.14);
  ctx.lineTo(-w * 0.62, -len * 0.72);
  ctx.lineTo(-w * 0.3, -len);
  ctx.lineTo(w * 0.3, -len);
  ctx.lineTo(w * 0.62, -len * 0.72);
  ctx.lineTo(w, len * 0.14);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  if (punch) {
    ctx.beginPath();
    ctx.arc(0, -len * 0.78, w * 0.62, 0, Math.PI * 2);
    ctx.fillStyle = punch;
    ctx.fill();
    ctx.strokeStyle = fill;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

function draw(p) {
  const m = wallMinutes(p);
  const g = ghost(p);
  const f = flash(p);
  const cx = W * DIAL_CX;
  const cy = H * DIAL_CY;
  const r = Math.min(H * DIAL_R, W * 0.3);

  // the dark warm room and the lamplight pooling around the dial
  ctx.fillStyle = '#17100a';
  ctx.fillRect(0, 0, W, H);
  let grad = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 2.1);
  grad.addColorStop(0, 'rgba(255, 150, 55, 0.15)');
  grad.addColorStop(1, 'rgba(255, 150, 55, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // gilt bezel and enameled face
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.075, 0, Math.PI * 2);
  ctx.fillStyle = '#2a1c10';
  ctx.fill();
  ctx.lineWidth = Math.max(3, r * 0.026);
  ctx.strokeStyle = '#7c5622';
  ctx.stroke();

  grad = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
  grad.addColorStop(0, '#f8f0de');
  grad.addColorStop(0.62, '#f0e4c8');
  grad.addColorStop(1, '#d9c69c');
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // amber wash from the lamp side, kept inside the face
  grad = ctx.createRadialGradient(cx - r * 0.55, cy - r * 0.5, 0, cx - r * 0.55, cy - r * 0.5, r * 1.7);
  grad.addColorStop(0, 'rgba(255, 170, 70, 0.2)');
  grad.addColorStop(1, 'rgba(255, 170, 70, 0)');
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = grad;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();

  // minute and hour ticks
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const hour = i % 5 === 0;
    const r1 = r * (hour ? 0.885 : 0.935);
    const r2 = r * 0.965;
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(a) * r1, cy - Math.cos(a) * r1);
    ctx.lineTo(cx + Math.sin(a) * r2, cy - Math.cos(a) * r2);
    ctx.lineWidth = hour ? Math.max(2, r * 0.014) : Math.max(1, r * 0.006);
    ctx.strokeStyle = hour ? '#4a381f' : '#8a7754';
    ctx.stroke();
  }

  // gilt train circle
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.7, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(124, 86, 34, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Roman numerals, upright, and the maker's line
  const rn = r * 0.74;
  const numFont = `600 ${Math.max(18, Math.round(r * 0.185))}px "Lora", Georgia, serif`;
  ctx.font = numFont;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#3a2c18';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.fillText(ROMAN[i], cx + Math.sin(a) * rn, cy - Math.cos(a) * rn + 1);
  }
  ctx.font = `italic 400 ${Math.max(11, Math.round(r * 0.056))}px "Lora", Georgia, serif`;
  ctx.fillStyle = '#8a7550';
  ctx.fillText('Marston & Sons · Sheffield', cx, cy + r * 0.35);

  // blued hands, from the same wall-clock value as the readout
  const minuteA = ((m % 60) / 60) * Math.PI * 2;
  const hourA = (((m / 60) % 12) / 12) * Math.PI * 2;
  drawHand(cx, cy, hourA, r * 0.6, r * 0.052, '#2e4f96', 'rgba(190, 212, 250, 0.5)', '#efe3c7');
  drawHand(cx, cy, minuteA, r * 0.85, r * 0.042, '#2e4f96', 'rgba(190, 212, 250, 0.5)', '#efe3c7');
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.055, 0, Math.PI * 2);
  ctx.fillStyle = '#1d3560';
  ctx.fill();
  ctx.strokeStyle = '#7c5622';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx - r * 0.015, cy - r * 0.015, r * 0.016, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(200, 220, 255, 0.7)';
  ctx.fill();

  // ghost numerals and a ghost hand linger over the slot the hour fell back into
  if (g > 0.02) {
    const aI = Math.PI * 2 / 12;
    ctx.font = numFont;
    ctx.fillStyle = `rgba(196, 84, 24, ${0.6 * g})`;
    ctx.fillText('II', cx + Math.sin(aI) * rn + r * 0.05, cy - Math.cos(aI) * rn - r * 0.02 + 1);
    drawHand(cx, cy, Math.PI * 2 / 6, r * 0.6, r * 0.052, `rgba(90, 130, 205, ${0.32 * g})`, null, null);
  }

  // amber flash as the works are set back
  if (f > 0.01) {
    ctx.fillStyle = `rgba(255, 160, 60, ${0.15 * f})`;
    ctx.fillRect(0, 0, W, H);
    grad = ctx.createRadialGradient(cx, cy, r * 0.9, cx, cy, r * 1.55);
    grad.addColorStop(0, `rgba(255, 180, 80, ${0.4 * f})`);
    grad.addColorStop(1, 'rgba(255, 180, 80, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - r * 1.6, cy - r * 1.6, r * 3.2, r * 3.2);
  }
}

let lastP = -1;
function updateDom(p) {
  if (Math.abs(p - lastP) < 0.0004) return;
  lastP = p;
  const m = wallMinutes(p);
  timeOut.textContent = `${two(Math.floor(m / 60))}:${two(Math.floor(m % 60))}`;
  passOut.textContent = p < SNAP_START ? 'First pass' : p < SNAP_END ? 'Set back — unwinding' : 'Second pass';
  // the repeated hour opens a slot in the night's rounds and the whole column of rounds
  // slides left to meet it, staying there once the hands have settled
  const shift = smooth(p, 0.4, 0.56);
  clip.style.height = `${Math.round(ROW_H * shift)}px`;
  againRow.style.opacity = (0.2 + 0.8 * shift).toFixed(3);
  rows.style.transform = `translateX(${Math.round(-ROW_SHIFT_PX * shift)}px)`;
}

function progress() {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return clamp01((window.scrollY || window.pageYOffset || 0) / max);
}

let started = false;
function frame() {
  const p = progress();
  draw(p);
  updateDom(p);
  requestAnimationFrame(frame);
}
const start = () => {
  if (!started) {
    started = true;
    requestAnimationFrame(frame);
  }
};
start();
document.fonts.ready.then(start);
