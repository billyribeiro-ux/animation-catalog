/**
 * Standing harmonics. Each of the first HARMONICS modes of an ideal string gets its own
 * row: y = A·sin(nπu)·cos(ωt). Every row reads the same shared phase clock, so the whole
 * family swings, passes through its flat rest and swings back together while the nodal
 * points — where sin(nπu) is zero — stay pinned on the axis. Everything is a pure
 * function of the frame timestamp, so any frame rate renders the same physics.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HARMONICS = 6; // modes stacked from the fundamental up
const PERIOD = 2.8; // seconds for one shared swing from flat to flat
const AMP = 0.34; // antinode height as a share of the row gap
const DECAY = 0.93; // each higher mode's amplitude as a share of the one below
const POINTS = 180; // samples along one string
const SIDE = 0.09; // string span inset, as a share of the width, each side
const TOP = 0.38; // first string, as a share of the height
const BOTTOM = 0.9; // last string, as a share of the height
const INK = '#262115';
const PAPER = '#f4efe2';
const RUST = '#b8451a';
const FAINT = '#8d8168';
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const SIGNS = [1, -1];
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseValue = document.querySelector('[data-phase]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let x0 = 0;
let span = 0;
let gap = 0;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  x0 = W * SIDE;
  span = W * (1 - SIDE * 2);
  gap = (H * (BOTTOM - TOP)) / (HARMONICS - 1);
}

function tracePath(n, yc, amp, phase) {
  ctx.beginPath();
  for (let i = 0; i <= POINTS; i++) {
    const u = i / POINTS;
    const x = x0 + u * span;
    const y = yc + amp * Math.sin(n * Math.PI * u) * phase;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
}

function drawString(n, yc, amp, phase) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // rest axis
  ctx.setLineDash([2, 7]);
  ctx.strokeStyle = 'rgba(38, 33, 21, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, yc);
  ctx.lineTo(x0 + span, yc);
  ctx.stroke();

  // the ±A·sin(nπu) envelope the string swings inside
  ctx.setLineDash([5, 6]);
  ctx.strokeStyle = 'rgba(184, 69, 26, 0.5)';
  ctx.lineWidth = 1;
  for (let s = 0; s < SIGNS.length; s++) {
    const sign = SIGNS[s];
    ctx.beginPath();
    for (let i = 0; i <= POINTS; i++) {
      const u = i / POINTS;
      const x = x0 + u * span;
      const y = yc + sign * amp * Math.sin(n * Math.PI * u);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // the string itself; a touch thicker at full swing
  tracePath(n, yc, amp, phase);
  ctx.setLineDash([]);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6 + Math.abs(phase) * 1.2;
  ctx.stroke();

  // pinned nodes
  ctx.lineWidth = 1.2;
  for (let k = 0; k <= n; k++) {
    const x = x0 + (k / n) * span;
    ctx.beginPath();
    ctx.arc(x, yc, 3.2, 0, TAU);
    ctx.fillStyle = PAPER;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  // labels
  ctx.fillStyle = FAINT;
  ctx.font = "500 13px 'Inter Var', sans-serif";
  ctx.textAlign = 'right';
  ctx.fillText(`n = ${n}`, x0 - 18, yc + 4);
  ctx.textAlign = 'left';
  ctx.fillText(`×${n} f₀`, x0 + span + 18, yc + 4);
}

function frame(now) {
  const t = now / 1000;
  const phase = Math.cos((t * TAU) / PERIOD);
  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = 'middle';
  for (let n = 1; n <= HARMONICS; n++) {
    const yc = H * TOP + (n - 1) * gap;
    const amp = gap * AMP * Math.pow(DECAY, n - 1);
    drawString(n, yc, amp, phase);
  }
  const deg = Math.round((((t / PERIOD) % 1) + 1) % 1 * 360);
  if (phaseValue) phaseValue.textContent = `${String(deg).padStart(3, '0')}° · locked`;
  requestAnimationFrame(frame);
}

layout();
window.addEventListener('resize', layout);
document.fonts.load("500 13px 'Inter Var'");
requestAnimationFrame(frame);
