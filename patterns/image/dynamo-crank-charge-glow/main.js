/**
 * Dynamo crank charge. The photograph sits dark on a brass lightbox plate; dragging the crank
 * knob leftward turns flywheel, belt and dynamo rotor, the plate brightens and the charge
 * meter climbs. Release the knob and the charge decays back to dark. One charge value drives
 * the plate, the machine and every readout, so they can never disagree.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DRAG_PX = 320;                       // px of leftward pull for one full crank
const CRANK_SWEEP = (500 * Math.PI) / 180; // radians the handle turns over one pull
const REST_ANGLE = -1.05;                  // rad, handle angle at rest
const GEAR = 4.3;                          // dynamo rotor rad per crank rad
const DECAY = 0.22;                        // charge lost per second after release
const MIN_LUMA = 0.06;                     // plate luminance at zero charge
// ---------------------------------------------------------------------------------------------

const PLATE = { x: 720, y: 96, w: 510, h: 548 };
const HUB = { x: 486, y: 512 };
const WHEEL_R = 78;
const ARM_L = 96;
const KNOB_R = 16;
const PULLEY = { x: 712, y: 624, r: 16 };

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-stage]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 2;
let H = 2;
let S = 1;
let OX = 0;
let OY = 0;
let charge = 0;
let angle = REST_ANGLE;
let dragging = false;
let startX = 0;
let dirty = true;
let last = 0;

const photo = new Image();
photo.src = '/assets/depth-color.jpg';
photo.onload = () => {
  dirty = true;
};

function size() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  S = Math.min(W / 1280, H / 720);
  OX = (W - 1280 * S) / 2;
  OY = (H - 720 * S) / 2;
}

// Digits get one shared advance so the readout never shivers.
function drawTabular(text, x, y, font, color, align) {
  ctx.font = font;
  ctx.textAlign = 'left';
  const w0 = ctx.measureText('0').width;
  let total = 0;
  for (const ch of text) total += /\d/.test(ch) ? w0 : ctx.measureText(ch).width;
  let cx = align === 'right' ? x - total : align === 'center' ? x - total / 2 : x;
  ctx.fillStyle = color;
  for (const ch of text) {
    ctx.fillText(ch, cx, y);
    cx += /\d/.test(ch) ? w0 : ctx.measureText(ch).width;
  }
}

function draw() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.translate(OX, OY);
  ctx.scale(S, S);

  // Workshop wall and floor.
  const wall = ctx.createLinearGradient(0, 0, 0, 720);
  wall.addColorStop(0, '#251e12');
  wall.addColorStop(1, '#151009');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = 'rgba(0,0,0,0.20)';
  [158, 268, 378, 488].forEach((y) => ctx.fillRect(0, y, 1280, 3));
  ctx.fillStyle = '#0d0a07';
  ctx.fillRect(0, 664, 1280, 56);
  ctx.fillStyle = 'rgba(255,235,200,0.05)';
  ctx.fillRect(0, 664, 1280, 2);

  // Charge glow cast on the wall behind the plate.
  if (charge > 0.01) {
    const g = ctx.createRadialGradient(975, 372, 40, 975, 372, 320 + 260 * charge);
    g.addColorStop(0, `rgba(255,170,60,${0.05 + 0.32 * charge})`);
    g.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(600, 40, 680, 640);
  }

  // Hanging tools on the left wall, below the copy panel.
  ctx.fillStyle = '#241c11';
  ctx.fillRect(100, 486, 82, 7);
  ctx.beginPath();
  ctx.moveTo(104, 493);
  ctx.lineTo(178, 493);
  ctx.lineTo(150, 574);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(228, 486, 9, 84);
  ctx.fillRect(212, 478, 41, 15);

  // Pedestal and base slab.
  ctx.fillStyle = '#1d1a15';
  ctx.fillRect(330, 620, 300, 44);
  ctx.fillStyle = '#0f0d0a';
  ctx.fillRect(330, 656, 300, 8);
  ctx.fillRect(344, 664, 40, 10);
  ctx.fillRect(576, 664, 40, 10);
  ctx.fillStyle = '#1d1a15';
  ctx.fillRect(460, 586, 14, 36);
  ctx.fillRect(500, 586, 14, 36);

  // Flywheel, spokes turning with the crank.
  ctx.save();
  ctx.translate(HUB.x, HUB.y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.arc(0, 0, WHEEL_R, 0, Math.PI * 2);
  ctx.lineWidth = 11;
  ctx.strokeStyle = '#6f665a';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, WHEEL_R - 8, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#3a352d';
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#4a443b';
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
    ctx.lineTo(Math.cos(a) * (WHEEL_R - 8), Math.sin(a) * (WHEEL_R - 8));
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fillStyle = '#58514a';
  ctx.fill();
  ctx.restore();

  // Belt to the dynamo pulley (open belt: two parallel tangents).
  const bdx = PULLEY.x - HUB.x;
  const bdy = PULLEY.y - HUB.y;
  const bl = Math.max(1, Math.hypot(bdx, bdy));
  const nx = -bdy / bl;
  const ny = bdx / bl;
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#15120e';
  ctx.beginPath();
  ctx.moveTo(HUB.x + nx * WHEEL_R, HUB.y + ny * WHEEL_R);
  ctx.lineTo(PULLEY.x + nx * PULLEY.r, PULLEY.y + ny * PULLEY.r);
  ctx.moveTo(HUB.x - nx * WHEEL_R, HUB.y - ny * WHEEL_R);
  ctx.lineTo(PULLEY.x - nx * PULLEY.r, PULLEY.y - ny * PULLEY.r);
  ctx.stroke();

  // Dynamo housing, rotor seen through its window, bracket, pulley.
  const ra = angle * GEAR;
  ctx.fillStyle = '#262a2e';
  ctx.beginPath();
  ctx.roundRect(662, 592, 64, 56, 8);
  ctx.fill();
  ctx.strokeStyle = '#14161a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#1d1a15';
  ctx.fillRect(686, 648, 14, 16);
  ctx.fillStyle = '#0e1114';
  ctx.beginPath();
  ctx.arc(684, 616, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8f979e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(684 + Math.cos(ra) * 9, 616 + Math.sin(ra) * 9);
  ctx.lineTo(684 - Math.cos(ra) * 9, 616 - Math.sin(ra) * 9);
  ctx.moveTo(684 + Math.cos(ra + 1.57) * 9, 616 + Math.sin(ra + 1.57) * 9);
  ctx.lineTo(684 - Math.cos(ra + 1.57) * 9, 616 - Math.sin(ra + 1.57) * 9);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PULLEY.x, PULLEY.y, PULLEY.r, 0, Math.PI * 2);
  ctx.fillStyle = '#3a3f45';
  ctx.fill();
  ctx.strokeStyle = '#14161a';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = '#565d66';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const a = ra + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(PULLEY.x, PULLEY.y);
    ctx.lineTo(PULLEY.x + Math.cos(a) * (PULLEY.r - 3), PULLEY.y + Math.sin(a) * (PULLEY.r - 3));
    ctx.stroke();
  }

  // Plate frame, photograph, charge overlay, warm inner glow, glass streak.
  ctx.fillStyle = '#3a2f1d';
  ctx.fillRect(PLATE.x, PLATE.y, PLATE.w, PLATE.h);
  ctx.strokeStyle = 'rgba(255,220,150,0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(PLATE.x + 3, PLATE.y + 3, PLATE.w - 6, PLATE.h - 6);
  const px = PLATE.x + 16;
  const py = PLATE.y + 16;
  const pw = PLATE.w - 32;
  const ph = PLATE.h - 32;
  if (photo.complete && photo.naturalWidth > 0) {
    const cov = Math.max(pw / photo.naturalWidth, ph / photo.naturalHeight);
    const dw = photo.naturalWidth * cov;
    const dh = photo.naturalHeight * cov;
    ctx.save();
    ctx.beginPath();
    ctx.rect(px, py, pw, ph);
    ctx.clip();
    ctx.drawImage(photo, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh);
    ctx.restore();
  }
  ctx.fillStyle = `rgba(4,5,8,${Math.max(0, Math.min(1, (1 - MIN_LUMA) * (1 - charge)))})`;
  ctx.fillRect(px, py, pw, ph);
  if (charge > 0.01) {
    const ig = ctx.createRadialGradient(975, 370, 60, 975, 370, 420);
    ig.addColorStop(0, `rgba(255,190,100,${0.12 * charge})`);
    ig.addColorStop(1, 'rgba(255,190,100,0)');
    ctx.fillStyle = ig;
    ctx.fillRect(px, py, pw, ph);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.055)';
  ctx.beginPath();
  ctx.moveTo(px + 46, py);
  ctx.lineTo(px + 118, py);
  ctx.lineTo(px + 26, py + 210);
  ctx.lineTo(px + 26, py + 150);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1d150c';
  [
    [730, 106],
    [1218, 106],
    [730, 634],
    [1218, 634],
  ].forEach(([sx, sy]) => {
    ctx.beginPath();
    ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#a8895a';
  ctx.font = '600 10px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PLATE No. 5 — DYNAMO LIT', 975, 641);
  ctx.textAlign = 'left';

  // Wires from the dynamo up to the plate frame underside.
  ctx.strokeStyle = '#101014';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(700, 592);
  ctx.bezierCurveTo(694, 640, 726, 662, 742, 648);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(686, 594);
  ctx.bezierCurveTo(676, 650, 724, 674, 756, 652);
  ctx.stroke();

  // Charge meter.
  const pct = Math.round(charge * 100);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(720, 680, 510, 12);
  ctx.fillStyle = '#ffb054';
  ctx.fillRect(720, 680, 510 * charge, 12);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (let i = 1; i < 10; i++) ctx.fillRect(720 + 51 * i, 680, 1, 12);
  drawTabular(
    `CHARGE ${String(pct).padStart(3, '0')}%`,
    706,
    693,
    '600 17px Inter, sans-serif',
    pct >= 100 ? '#ffd9a0' : '#cdb690',
    'right'
  );

  // Status chip: derived from the same charge that drives the drawing.
  let status;
  if (charge <= 0) status = 'DARK — CRANK TO CHARGE';
  else if (pct >= 100) status = 'FULL — PLATE LIT';
  else if (dragging) status = `CHARGING ${String(pct).padStart(3, '0')}%`;
  else status = 'FADING — CRANK AGAIN';
  ctx.fillStyle = 'rgba(10,7,4,0.6)';
  ctx.beginPath();
  ctx.roundRect(714, 650, 302, 26, 6);
  ctx.fill();
  drawTabular(status, 728, 668, '600 13px Inter, sans-serif', '#ffcf8e', 'left');

  // Crank arm and knob, drawn last: nearest to the viewer.
  const kx = HUB.x + Math.cos(angle) * ARM_L;
  const ky = HUB.y + Math.sin(angle) * ARM_L;
  ctx.strokeStyle = '#8a5a30';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(HUB.x, HUB.y);
  ctx.lineTo(kx, ky);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(kx, ky, KNOB_R, 0, Math.PI * 2);
  ctx.fillStyle = '#c9552e';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#7e3018';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(kx - 4, ky - 4, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fill();

  // Room vignette.
  const v = ctx.createRadialGradient(640, 360, 320, 640, 360, 780);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(4,2,1,0.55)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.restore();
}

function frame(now) {
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
  last = now;
  if (!dragging && charge > 0) {
    charge = Math.max(0, charge - DECAY * dt);
    angle += (REST_ANGLE - angle) * Math.min(1, dt * 2.4);
    dirty = true;
  }
  if (dirty) {
    draw();
    dirty = false;
  }
  requestAnimationFrame(frame);
}

canvas.addEventListener('pointerdown', (e) => {
  dragging = true;
  startX = e.clientX;
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch (err) {
    /* capture is best-effort */
  }
  e.preventDefault();
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const p = Math.min(1, Math.max(0, (startX - e.clientX) / DRAG_PX));
  charge = p;
  angle = REST_ANGLE + p * CRANK_SWEEP;
  dirty = true;
});
const release = (e) => {
  if (!dragging) return;
  dragging = false;
  try {
    canvas.releasePointerCapture(e.pointerId);
  } catch (err) {
    /* capture is best-effort */
  }
};
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);

window.addEventListener('resize', () => {
  size();
  dirty = true;
});
document.fonts.ready.then(() => {
  dirty = true;
});
size();
requestAnimationFrame(frame);
