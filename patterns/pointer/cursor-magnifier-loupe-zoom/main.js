/**
 * Cursor loupe. The plan is drawn once to an oversized canvas (sheet size x ZOOM) and shown
 * at 1:1; the lens is a plain div whose background-image is that same canvas as a data URL,
 * sized to the oversized pixels and offset with background-position — the classic CSS
 * magnifier, so the window under the glass shows the drawing at ZOOM times its size.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ZOOM = 2.4; // lens magnification over the base drawing
const LENS_RADIUS = 112; // px radius of the glass
const FOLLOW = 0.22; // 0-1 easing, how tightly the lens chases the pointer
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('.sheet');
const canvas = document.querySelector('[data-plan]');
const loupe = document.querySelector('[data-loupe]');
const glass = document.querySelector('.glass');
const ctx = canvas.getContext('2d');

const PAPER = '#f7f3e9';
const INK = '#312c22';
const LIGHT = '#8a8168';

let W = 1;
let H = 1;
let sheetL = 0;
let sheetT = 0;
let targetX = 0;
let targetY = 0;
let lensX = 0;
let lensY = 0;

function wall(x1, y1, x2, y2, w) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = w;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function thin(x1, y1, x2, y2, w = 1) {
  ctx.strokeStyle = LIGHT;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function box(x, y, w, h) {
  ctx.strokeStyle = LIGHT;
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
}

function doorArc(hx, hy, len, a0, a1) {
  ctx.strokeStyle = LIGHT;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(hx, hy, len, a0, a1);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(hx + Math.cos(a0) * len, hy + Math.sin(a0) * len);
  ctx.stroke();
}

function windowH(x1, x2, y) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(x1 - 2, y - 8, x2 - x1 + 4, 16);
  thin(x1, y - 4, x2, y - 4, 0.9);
  thin(x1, y, x2, y, 0.9);
  thin(x1, y + 4, x2, y + 4, 0.9);
}

function windowV(x, y1, y2) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(x - 8, y1 - 2, 16, y2 - y1 + 4);
  thin(x - 4, y1, x - 4, y2, 0.9);
  thin(x, y1, x, y2, 0.9);
  thin(x + 4, y1, x + 4, y2, 0.9);
}

function label(text, x, y) {
  ctx.font = '600 13px "Inter Var", sans-serif';
  ctx.letterSpacing = '3px';
  ctx.fillStyle = '#6a6250';
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y);
  ctx.letterSpacing = '0px';
}

function area(text, x, y) {
  ctx.font = '500 11px "Inter Var", sans-serif';
  ctx.fillStyle = 'rgba(106, 98, 80, 0.62)';
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y);
}

function dimH(x1, x2, y, text) {
  thin(x1, y, x2, y, 0.8);
  thin(x1, y - 6, x1, y + 6, 0.8);
  thin(x2, y - 6, x2, y + 6, 0.8);
  ctx.font = '500 11px "Inter Var", sans-serif';
  ctx.fillStyle = '#6a6250';
  ctx.textAlign = 'center';
  ctx.fillText(text, (x1 + x2) / 2, y - 6);
}

function dimV(x, y1, y2, text) {
  thin(x, y1, x, y2, 0.8);
  thin(x - 6, y1, x + 6, y1, 0.8);
  thin(x - 6, y2, x + 6, y2, 0.8);
  ctx.save();
  ctx.translate(x - 6, (y1 + y2) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.font = '500 11px "Inter Var", sans-serif';
  ctx.fillStyle = '#6a6250';
  ctx.textAlign = 'center';
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

function drawPlan() {
  const rect = sheet.getBoundingClientRect();
  sheetL = rect.left;
  sheetT = rect.top;
  W = Math.max(1, Math.round(rect.width));
  H = Math.max(1, Math.round(rect.height));
  canvas.width = Math.round(W * ZOOM);
  canvas.height = Math.round(H * ZOOM);
  ctx.setTransform(ZOOM, 0, 0, ZOOM, 0, 0);

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);

  // drafting grid across the whole sheet
  ctx.strokeStyle = 'rgba(122, 112, 86, 0.16)';
  ctx.lineWidth = 0.6;
  ctx.setLineDash([2, 7]);
  for (let gx = 44; gx < W; gx += 44) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = 44; gy < H; gy += 44) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(90, 82, 62, 0.75)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(12.5, 12.5, W - 25, H - 25);
  ctx.lineWidth = 0.6;
  ctx.strokeRect(19.5, 19.5, W - 39, H - 39);

  // plan drawn in a fixed 1200x560 space, fitted and centred on the sheet
  const s = Math.min((W - 104) / 1200, (H - 88) / 560);
  ctx.translate((W - 1200 * s) / 2, (H - 560 * s) / 2);
  ctx.scale(s, s);

  // exterior walls, entry gap at the top
  wall(60, 40, 590, 40, 10);
  wall(650, 40, 1140, 40, 10);
  wall(60, 520, 1140, 520, 10);
  wall(60, 40, 60, 520, 10);
  wall(1140, 40, 1140, 520, 10);
  // interior walls around a central gallery corridor
  wall(560, 40, 560, 180, 7);
  wall(560, 240, 560, 520, 7);
  wall(660, 40, 660, 120, 7);
  wall(660, 180, 660, 380, 7);
  wall(660, 440, 660, 520, 7);
  wall(60, 300, 200, 300, 7);
  wall(260, 300, 560, 300, 7);
  wall(660, 260, 760, 260, 7);
  wall(820, 260, 900, 260, 7);
  wall(900, 40, 900, 150, 7);
  wall(900, 210, 900, 400, 7);
  wall(900, 440, 900, 520, 7);
  // door swings
  doorArc(650, 40, 60, Math.PI / 2, Math.PI);
  doorArc(560, 240, 60, Math.PI, Math.PI * 1.5);
  doorArc(560, 380, 60, Math.PI / 2, Math.PI);
  doorArc(200, 300, 60, Math.PI / 2, Math.PI);
  doorArc(660, 180, 60, Math.PI * 1.5, Math.PI * 2);
  doorArc(660, 380, 60, 0, Math.PI / 2);
  doorArc(900, 150, 60, Math.PI * 1.5, Math.PI * 2);
  doorArc(900, 400, 60, 0, Math.PI / 2);
  // windows
  windowH(150, 230, 40);
  windowH(950, 1060, 40);
  windowV(60, 120, 220);
  windowH(300, 420, 520);
  windowH(1000, 1100, 520);
  windowV(1140, 100, 200);
  windowV(1140, 340, 440);
  // staircase in the gallery corridor, under the viewport centre where the loupe rests
  box(570, 156, 80, 172);
  for (let i = 1; i < 12; i++) thin(570, 156 + i * 14.3, 650, 156 + i * 14.3, 1);
  thin(610, 344, 610, 146, 1);
  thin(610, 146, 603, 158, 1);
  thin(610, 146, 617, 158, 1);
  ctx.font = '600 9px "Inter Var", sans-serif';
  ctx.fillStyle = LIGHT;
  ctx.textAlign = 'center';
  ctx.fillText('UP', 628, 152);

  // furniture
  ctx.setLineDash([6, 5]);
  box(120, 90, 240, 150);
  ctx.setLineDash([]);
  box(150, 105, 110, 42);
  thin(150, 113, 260, 113, 0.8);
  ctx.beginPath();
  ctx.arc(320, 205, 17, 0, Math.PI * 2);
  ctx.stroke();
  box(205, 175, 72, 30);
  box(70, 312, 250, 34);
  ctx.beginPath();
  ctx.arc(120, 329, 10, 0, Math.PI * 2);
  ctx.stroke();
  for (const [sx, sy] of [[236, 322], [264, 322], [236, 336], [264, 336]]) {
    ctx.beginPath();
    ctx.arc(sx, sy, 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  box(120, 420, 160, 44);
  ctx.beginPath();
  ctx.arc(450, 440, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(450, 440, 4, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    thin(450 + Math.cos(a) * 12, 440 + Math.sin(a) * 12, 450 + Math.cos(a) * 24, 440 + Math.sin(a) * 24, 0.8);
  }
  box(380, 330, 60, 16);
  box(700, 90, 120, 84);
  box(706, 96, 48, 20);
  box(766, 96, 48, 20);
  box(700, 184, 24, 24);
  box(796, 184, 24, 24);
  box(700, 310, 120, 84);
  box(706, 316, 48, 20);
  box(766, 316, 48, 20);
  box(700, 404, 24, 24);
  box(796, 404, 24, 24);
  box(960, 70, 150, 54);
  ctx.beginPath();
  ctx.arc(1035, 152, 13, 0, Math.PI * 2);
  ctx.stroke();
  box(1094, 150, 30, 110);
  box(950, 300, 100, 130);
  box(960, 310, 80, 110);
  ctx.beginPath();
  ctx.arc(1088, 306, 14, 0, Math.PI * 2);
  ctx.stroke();
  box(950, 470, 42, 32);

  // room labels and areas
  label('LIVING HALL', 300, 250);
  area('34.2 m²', 300, 268);
  label('KITCHEN', 210, 486);
  area('19.8 m²', 210, 504);
  label('COURT', 460, 486);
  area('12.4 m²', 460, 504);
  label('BED I', 780, 232);
  area('18.6 m²', 780, 248);
  label('BED II', 780, 486);
  area('18.6 m²', 780, 504);
  label('STUDY', 1020, 246);
  area('14.2 m²', 1020, 264);
  label('BATH', 1020, 486);
  area('9.4 m²', 1020, 504);
  ctx.save();
  ctx.translate(610, 440);
  ctx.rotate(-Math.PI / 2);
  label('GALLERY', 0, 4);
  ctx.restore();

  // dimensions and instruments
  dimH(60, 1140, 548, '36.00 m');
  dimV(38, 40, 520, '16.00 m');
  ctx.strokeStyle = LIGHT;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(92, 78, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(92, 88);
  ctx.lineTo(92, 68);
  ctx.moveTo(87, 73);
  ctx.lineTo(92, 68);
  ctx.lineTo(97, 73);
  ctx.stroke();
  ctx.font = '600 10px "Inter Var", sans-serif';
  ctx.fillStyle = LIGHT;
  ctx.textAlign = 'center';
  ctx.fillText('N', 92, 62);
  for (let i = 0; i < 6; i++) {
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(74, 68, 52, 0.8)';
      ctx.fillRect(575 + i * 12, 486, 12, 4);
    } else {
      ctx.strokeStyle = 'rgba(74, 68, 52, 0.8)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(575.5 + i * 12, 486.5, 11, 3);
    }
  }
  ctx.font = '500 9px "Inter Var", sans-serif';
  ctx.fillStyle = '#6a6250';
  ctx.fillText('0', 577, 480);
  ctx.fillText('5 m', 647, 480);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  glass.style.backgroundImage = `url(${canvas.toDataURL('image/png')})`;
  glass.style.backgroundSize = `${canvas.width}px ${canvas.height}px`;
}

function retarget(e) {
  targetX = Math.min(Math.max(e.clientX, sheetL + LENS_RADIUS), sheetL + W - LENS_RADIUS);
  targetY = Math.min(Math.max(e.clientY, sheetT + LENS_RADIUS), sheetT + H - LENS_RADIUS);
}
window.addEventListener('pointermove', retarget);

function place() {
  lensX += (targetX - lensX) * FOLLOW;
  lensY += (targetY - lensY) * FOLLOW;
  loupe.style.transform = `translate3d(${lensX.toFixed(2)}px, ${lensY.toFixed(2)}px, 0)`;
  glass.style.backgroundPosition =
    `${(LENS_RADIUS - (lensX - sheetL) * ZOOM).toFixed(2)}px ${(LENS_RADIUS - (lensY - sheetT) * ZOOM).toFixed(2)}px`;
}

function frame() {
  place();
  requestAnimationFrame(frame);
}

let resizeQueued = false;
window.addEventListener('resize', () => {
  if (resizeQueued) return;
  resizeQueued = true;
  requestAnimationFrame(() => {
    resizeQueued = false;
    drawPlan();
    targetX = Math.min(Math.max(targetX, sheetL + LENS_RADIUS), sheetL + W - LENS_RADIUS);
    targetY = Math.min(Math.max(targetY, sheetT + LENS_RADIUS), sheetT + H - LENS_RADIUS);
  });
});

drawPlan();
targetX = sheetL + W / 2;
targetY = sheetT + H / 2;
lensX = targetX;
lensY = targetY;
place();
Promise.all([
  document.fonts.load('600 13px "Inter Var"'),
  document.fonts.load('500 11px "Inter Var"'),
]).then(drawPlan);
requestAnimationFrame(frame);
