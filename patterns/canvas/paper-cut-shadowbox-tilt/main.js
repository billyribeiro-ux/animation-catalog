/**
 * Paper-cut shadowbox tilt.
 *
 * A layered paper-cut valley sits inside a lit shadowbox. The pointer tilts the whole box
 * in 3D; inside the canvas every cut layer slides along its own depth plane and casts a
 * soft drop shadow onto the sheet beneath it. Sheets are flat paper colours — the depth
 * comes from parallax, edge highlights and the shadows between layers.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_TILT = 7.5; // degrees the box tilts at full pointer deflection
const PARALLAX = 36; // px the deepest layer slides at full tilt
const FOLLOW = 0.085; // share of the remaining tilt distance closed per frame
const SWAY = 0.55; // degrees of idle sway so the scene breathes when untouched
const SUN = { x: 0.66, y: 0.3, r: 0.085 }; // sun position and radius, fractions of the stage
// Cut sheets, back to front: depth (0 far .. 1 near), paper colour, ridge base height and
// the sine mix that shapes each ridge [frequency across the sheet, amplitude, phase].
const SHEETS = [
  { d: 0.14, color: '#a05a68', base: 0.5, waves: [[7, 0.028, 1.2], [19, 0.016, 4.1], [41, 0.007, 0.6]] },
  { d: 0.3, color: '#c06a46', base: 0.58, waves: [[9, 0.03, 3.0], [23, 0.018, 5.4], [47, 0.008, 2.2]] },
  { d: 0.5, color: '#8a4630', base: 0.66, waves: [[11, 0.032, 0.4], [27, 0.02, 2.6], [53, 0.009, 4.8]] },
  { d: 0.72, color: '#5c2f22', base: 0.76, waves: [[13, 0.026, 5.1], [31, 0.018, 1.1], [59, 0.01, 3.3]] },
  { d: 1.0, color: '#3a2014', base: 0.87, waves: [[15, 0.02, 2.0], [35, 0.014, 4.4], [71, 0.012, 0.9]] },
];
const SKY_COLOR = '#df9a5c';
const SUN_COLOR = '#ffe0ae';
const SHADOW = 'rgba(30, 12, 6, 0.5)';
const RIM = 'rgba(255, 232, 200, 0.3)';
// ----------------------------------------------------------------------------------------------

const box = document.querySelector('[data-box]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const target = { x: 0, y: 0 }; // pointer target, degrees
const tilt = { x: 0, y: 0 }; // eased tilt, degrees
let width = 1;
let height = 1;

function layout() {
  width = Math.max(1, canvas.clientWidth);
  height = Math.max(1, canvas.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

// The top edge of a cut sheet, as y for a horizontal position u in 0..1.
function ridgeY(sheet, u) {
  let y = sheet.base;
  for (const [freq, amp, phase] of sheet.waves) y += amp * Math.sin(u * freq + phase);
  return y * height;
}

// One cut sheet: a soft drop shadow copy offset down-right, the paper itself, then a thin
// highlight along the cut edge.
function drawSheet(sheet, shiftX, shiftY) {
  const step = 8;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(-60, height + 60);
    ctx.lineTo(-60, ridgeY(sheet, 0) + shiftY);
    for (let x = 0; x <= width + step; x += step) {
      ctx.lineTo(x + shiftX, ridgeY(sheet, x / width) + shiftY);
    }
    ctx.lineTo(width + 60, height + 60);
    ctx.closePath();
  };

  ctx.fillStyle = SHADOW;
  ctx.save();
  ctx.translate(8 + sheet.d * 10, 10 + sheet.d * 14);
  path();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = sheet.color;
  path();
  ctx.fill();
  ctx.strokeStyle = RIM;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let x = 0; x <= width + step; x += step) {
    const y = ridgeY(sheet, x / width) + shiftY;
    if (x === 0) ctx.moveTo(x + shiftX, y);
    else ctx.lineTo(x + shiftX, y);
  }
  ctx.stroke();
}

// Little triangular treetops along the top edge of the fourth sheet.
function drawTrees(sheet, shiftX, shiftY) {
  const step = 26;
  ctx.fillStyle = sheet.color;
  for (let x = step * 0.5; x <= width; x += step) {
    const y = ridgeY(sheet, x / width) + shiftY;
    const h = 13 + 9 * Math.abs(Math.sin(x * 0.08));
    ctx.beginPath();
    ctx.moveTo(x - 8 + shiftX, y + 3);
    ctx.lineTo(x + shiftX, y - h);
    ctx.lineTo(x + 8 + shiftX, y + 3);
    ctx.closePath();
    ctx.fill();
  }
}

function render(now) {
  tilt.x += (target.x - tilt.x) * FOLLOW;
  tilt.y += (target.y - tilt.y) * FOLLOW;
  const rx = tilt.x + Math.sin(now * 0.0006) * SWAY;
  const ry = tilt.y + Math.cos(now * 0.00047) * SWAY;
  box.style.transform = `rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg)`;

  // Normalised tilt: which way the box leans, -1..1 on both axes.
  const px = ry / MAX_TILT;
  const py = rx / MAX_TILT;

  ctx.clearRect(0, 0, width, height);

  // Sky sheet, nearly no parallax.
  const skyShift = { x: -px * PARALLAX * 0.06, y: -py * PARALLAX * 0.035 };
  ctx.fillStyle = SKY_COLOR;
  ctx.fillRect(skyShift.x * -2, skyShift.y * -2, width + 4, height + 4);

  // Sun disc with a paper halo, shallow depth.
  const sunShift = { x: -px * PARALLAX * 0.12, y: -py * PARALLAX * 0.07 };
  const sx = SUN.x * width + sunShift.x;
  const sy = SUN.y * height + sunShift.y;
  const sr = SUN.r * height;
  ctx.fillStyle = SHADOW;
  ctx.beginPath();
  ctx.arc(sx + 7, sy + 9, sr, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 244, 214, 0.35)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(sx, sy, sr + 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = SUN_COLOR;
  ctx.beginPath();
  ctx.arc(sx, sy, sr, 0, Math.PI * 2);
  ctx.fill();

  // The valley: each sheet slides along its depth and shadows the one below it.
  for (let index = 0; index < SHEETS.length; index++) {
    const sheet = SHEETS[index];
    const shiftX = -px * PARALLAX * sheet.d;
    const shiftY = -py * PARALLAX * sheet.d * 0.55;
    drawSheet(sheet, shiftX, shiftY);
    if (index === 3) drawTrees(sheet, shiftX, shiftY);
  }
}

box.addEventListener('pointermove', (event) => {
  const rect = box.getBoundingClientRect();
  const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
  target.y = Math.max(-1, Math.min(1, nx)) * MAX_TILT * 1.35;
  target.x = Math.max(-1, Math.min(1, -ny)) * MAX_TILT;
});
box.addEventListener('pointerleave', () => {
  target.x = 0;
  target.y = 0;
});

new ResizeObserver(layout).observe(box);
layout();

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
