/**
 * Filing cabinet. Click the cabinet: the drawer rolls out to the stop of its rail, a manila
 * folder drops in with fluttering paper overhang, the neighbour folders flinch as it seats,
 * and the drawer rides home. Every frame is a pure function of the time since the click.
 */

// --- Tunables ---------------------------------------------------------------------------------
const T_OPEN = [0.06, 0.6]; // seconds: drawer rolls out
const T_FLIGHT = [0.66, 1.2]; // seconds: folder in the air
const SEAT_AT = 1.32; // seconds: folder counts as seated
const T_SLAM = [2.2, 2.7]; // seconds: drawer rides home
const TRAVEL = 262; // px the drawer front travels
// -----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const statusEl = document.querySelector('[data-status]');
const hit = document.querySelector('.cab-hit');

const W = 1280;
const H = 720;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let fit = 1;
let ox = 0;
let oy = 0;

function layout() {
  const w = Math.max(1, hero.clientWidth);
  const h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  fit = Math.max(w / W, h / H);
  ox = (w - W * fit) / 2;
  oy = (h - H * fit) / 2;
}
new ResizeObserver(layout).observe(hero);
layout();

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const outCubic = (x) => 1 - (1 - x) ** 3;
const inCubic = (x) => x * x * x;
const inOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

// Geometry (design space 1280x720)
const BAND = { x: 116, y: 148, w: 288, h: 164 };
const BANDS = [
  { y: 332, h: 148, label: 'G–M', sub: 'INVOICES' },
  { y: 500, h: 120, label: 'N–S', sub: 'LEDGER' },
];
const TRAY = { y: 156, h: 148 };
const SLOTS = [152, 214, 352];
const NEW_SLOT = 286;
const FLIGHT = [
  { x: 620, y: 52 },
  { x: 330, y: 60 },
  { x: NEW_SLOT, y: 239 },
];

let t0 = null;
let cycles = 0;
let counted = -1;
let filed = 0;

hit.addEventListener('click', () => {
  t0 = performance.now();
  cycles += 1;
});

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(1, w), Math.max(1, h), Math.max(0, Math.min(r, w / 2, h / 2)));
}

function handle(cx, cy, label, sub) {
  rr(cx - 84, cy - 32, 168, 64, 7);
  ctx.fillStyle = '#b3924c';
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 42, 8, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  rr(cx - 76, cy - 24, 152, 48, 4);
  ctx.fillStyle = '#f4edda';
  ctx.fill();
  ctx.fillStyle = '#3f3418';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '600 21px "Inter Var"';
  ctx.fillText(label, cx, cy - 1);
  ctx.font = '500 10px "Inter Var"';
  ctx.fillStyle = '#7a6a3d';
  ctx.fillText(sub, cx, cy + 15);
}

function folderBack(x, base, tilt, flutterT) {
  const w = 44;
  const h = 122;
  ctx.save();
  ctx.translate(x, base);
  ctx.rotate(tilt);
  rr(-w / 2, -h, w, h, 7);
  ctx.fillStyle = '#ddbd85';
  ctx.fill();
  ctx.strokeStyle = '#b3925c';
  ctx.lineWidth = 2;
  ctx.stroke();
  rr(-w / 2 + 7, -h - 12, 24, 16, 5);
  ctx.fillStyle = '#e7ca94';
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(122, 94, 44, 0.55)';
  ctx.fillRect(-w / 2 + 7, -h + 26, 26, 5);
  if (flutterT !== null) {
    const sway = 0.16 * Math.exp(-flutterT * 2.6) * Math.sin(flutterT * 17);
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.translate(-6 + i * 8, -h - 2);
      ctx.rotate(sway + (i - 1) * 0.1);
      ctx.fillStyle = i === 1 ? '#f6f1e4' : '#efe8d6';
      ctx.fillRect(-16, -13, 32, 11);
      ctx.strokeStyle = 'rgba(120, 100, 60, 0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-16, -13, 32, 11);
      ctx.restore();
    }
  }
  ctx.restore();
}

function flyingFolder(cx, cy, tilt) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(-8 + i * 9, -62);
    ctx.rotate((i - 1) * 0.12);
    ctx.fillStyle = i === 1 ? '#f7f2e6' : '#efe8d6';
    ctx.fillRect(-18, -13, 36, 12);
    ctx.strokeStyle = 'rgba(120, 100, 60, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-18, -13, 36, 12);
    ctx.restore();
  }
  rr(-46, -60, 92, 120, 9);
  ctx.fillStyle = '#dcbd85';
  ctx.fill();
  ctx.strokeStyle = '#a9895a';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  rr(-38, -60, 34, 22, 6);
  ctx.fillStyle = '#e7ca94';
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(122, 94, 44, 0.5)';
  ctx.fillRect(-30, -30, 44, 6);
  ctx.restore();
}

function draw(nowMs) {
  const idle = t0 === null;
  const t = idle ? 0 : (nowMs - t0) / 1000;

  let o = 0;
  if (!idle && t >= T_OPEN[0]) o = TRAVEL * outCubic(clamp01((t - T_OPEN[0]) / (T_OPEN[1] - T_OPEN[0])));
  if (!idle && t > T_SLAM[0]) o = TRAVEL * (1 - inCubic(clamp01((t - T_SLAM[0]) / (T_SLAM[1] - T_SLAM[0]))));;
  let shake = 0;
  if (!idle && t > T_SLAM[1]) shake = 3 * Math.exp(-(t - T_SLAM[1]) * 9) * Math.sin((t - T_SLAM[1]) * 46);

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const cw = canvas.width / DPR;
  const ch = canvas.height / DPR;
  ctx.fillStyle = '#ebe6da';
  ctx.fillRect(0, 0, cw, ch);
  ctx.save();
  ctx.translate(ox + shake * fit, oy);
  ctx.scale(fit, fit);

  const glow = ctx.createRadialGradient(430, 330, 40, 430, 330, 620);
  glow.addColorStop(0, 'rgba(255, 253, 246, 0.85)');
  glow.addColorStop(1, 'rgba(255, 253, 246, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-80, -80, W + 160, H + 160);
  ctx.fillStyle = 'rgba(31, 42, 60, 0.16)';
  ctx.beginPath();
  ctx.ellipse(330, 664, 300, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // cabinet body
  rr(96, 76, 328, 576, 10);
  ctx.fillStyle = '#1f3c5c';
  ctx.fill();
  ctx.fillStyle = '#17314e';
  ctx.fillRect(96, 76, 328, 24);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fillRect(98, 100, 324, 2);
  ctx.fillStyle = '#182f49';
  ctx.fillRect(96, 634, 328, 18);
  ctx.fillStyle = '#132840';
  rr(120, 652, 36, 12, 3);
  ctx.fill();
  rr(364, 652, 36, 12, 3);
  ctx.fill();

  // lower drawer fronts
  for (const band of BANDS) {
    rr(BAND.x, band.y, BAND.w, band.h, 6);
    ctx.fillStyle = '#27507a';
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(BAND.x + 3, band.y + 2, BAND.w - 6, 2);
    handle(BAND.x + BAND.w / 2, band.y + band.h / 2, band.label, band.sub);
  }

  // open tray (the drawer box, in front of the cabinet body)
  if (o > 1) {
    rr(BAND.x, TRAY.y, o, TRAY.h, 5);
    ctx.fillStyle = '#142a40';
    ctx.fill();
    ctx.save();
    rr(BAND.x, TRAY.y, o, TRAY.h, 5);
    ctx.clip();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(BAND.x, TRAY.y, o, 14);
    ctx.fillStyle = '#22405e';
    ctx.fillRect(BAND.x, TRAY.y + TRAY.h - 10, o, 6);
    const seat = !idle && t > T_FLIGHT[1];
    const ft = seat ? t - T_FLIGHT[1] : 0;
    const flinch = seat ? 0.11 * Math.exp(-ft * 3) * Math.sin(ft * 16) : 0;
    for (const x of SLOTS) {
      if (x + 24 < BAND.x + o) {
        const d = Math.abs(x - NEW_SLOT);
        const lean = flinch * (x < NEW_SLOT ? -1 : 1) * Math.max(0, 1 - d / 90);
        folderBack(x, TRAY.y + TRAY.h - 4, lean, null);
      }
    }
    if (seat) folderBack(NEW_SLOT, TRAY.y + TRAY.h - 4, 0, ft);
    ctx.restore();
    rr(BAND.x, TRAY.y, o, TRAY.h, 5);
    ctx.strokeStyle = '#2c517a';
    ctx.lineWidth = 7;
    ctx.stroke();
  }

  // folder in flight (passes behind the drawer front, then drops into the tray)
  if (!idle && t >= T_FLIGHT[0] && t <= T_FLIGHT[1]) {
    const p = clamp01((t - T_FLIGHT[0]) / (T_FLIGHT[1] - T_FLIGHT[0]));
    const e = inOutCubic(p);
    const u = 1 - e;
    const fx = u * u * FLIGHT[0].x + 2 * u * e * FLIGHT[1].x + e * e * FLIGHT[2].x;
    const fy = u * u * FLIGHT[0].y + 2 * u * e * FLIGHT[1].y + e * e * FLIGHT[2].y;
    flyingFolder(fx, fy, -0.15 * (1 - e));
  }

  // travelling drawer front with its brass card-frame handle
  const ax = BAND.x + o;
  rr(ax, BAND.y, BAND.w, BAND.h, 6);
  ctx.fillStyle = '#27507a';
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(ax + 3, BAND.y + 2, BAND.w - 6, 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(ax - 2, BAND.y + 4, 2, BAND.h - 8);
  handle(ax + BAND.w / 2, BAND.y + BAND.h / 2, 'A–F', 'CORRESPONDENCE');

  const vig = ctx.createRadialGradient(W / 2, H / 2, 320, W / 2, H / 2, 780);
  vig.addColorStop(0, 'rgba(31, 42, 60, 0)');
  vig.addColorStop(1, 'rgba(31, 42, 60, 0.14)');
  ctx.fillStyle = vig;
  ctx.fillRect(-80, -80, W + 160, H + 160);

  ctx.restore();

  // readouts follow the drawing
  let status = 'Closed';
  if (!idle && t >= T_OPEN[0] && t < T_FLIGHT[0]) status = 'Open';
  else if (!idle && t >= T_FLIGHT[0] && t < SEAT_AT) status = 'Filing';
  else if (!idle && t >= SEAT_AT && t < T_SLAM[1]) status = 'Filed';
  if (!idle && t > SEAT_AT && counted !== cycles) {
    filed += 1;
    counted = cycles;
  }
  const count = String(filed).padStart(2, '0');
  if (countEl.textContent !== count) countEl.textContent = count;
  if (statusEl.textContent !== status) statusEl.textContent = status;
}

Promise.all([
  document.fonts.load('600 21px "Inter Var"'),
  document.fonts.load('500 10px "Inter Var"'),
]).then(() => {
  draw(performance.now());
  requestAnimationFrame(function frame(now) {
    draw(now);
    requestAnimationFrame(frame);
  });
});
