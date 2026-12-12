/**
 * War-room block push, scrubbed by scroll.
 *
 * A lamp-lit situation table fills the right of the frame. Scroll advances the operation:
 * blue wooden blocks slide east under a brass pointer, the chalk front line is re-drawn
 * (old fronts stay as ghosts), pin flags pop up along the advance and crowd the river bend,
 * and from RING_AT the front becomes an encirclement ring that closes around the red pocket.
 * The mission clock, the wall clock and the lamp's red glow all read off the same progress;
 * the lamp itself swings on a seconds clock.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FRONT_X0 = 640; // chalk front x at scroll 0
const FRONT_X1 = 940; // chalk front x at the end of the push
const PUSH_END = 0.6; // progress where the straight front hands over to the ring
const RING_AT = 0.58; // progress where the encirclement ring starts closing
const POCKET_X = 985; // centre of the pocket the ring closes around
const POCKET_Y = 390;
const POCKET_R = 140;
const HOUR0 = 5; // mission clock at scroll 0
const HOUR_SPAN = 17; // hours the operation lasts
const LAMP_X = 852; // ceiling anchor of the swinging lamp
// ---------------------------------------------------------------------------------------------

const DW = 1280;
const DH = 720;
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let vw = 1;
let vh = 1;
function resize() {
  vw = Math.max(1, window.innerWidth);
  vh = Math.max(1, window.innerHeight);
  canvas.width = Math.round(vw * DPR);
  canvas.height = Math.round(vh * DPR);
}
window.addEventListener('resize', resize);
resize();

const state = { p: 0 };
gsap.to(state, {
  p: 1,
  ease: 'none',
  duration: 1,
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
});

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const mix = (a, b, t) => a + (b - a) * t;

// Block armies: start and end centres. Blue wraps into a C-ring that opens onto the river;
// reds compress into a tight pocket at the bend.
const BLUE_S = [[500, 150], [556, 238], [506, 330], [562, 424], [510, 516], [566, 596], [622, 182], [664, 302], [628, 470], [722, 142], [742, 366], [734, 560]];
const BLUE_E = [[900, 240], [960, 228], [1020, 250], [1000, 295], [1018, 478], [1010, 532], [938, 522], [868, 542], [826, 470], [806, 390], [826, 300], [868, 262]];
const RED_S = [[770, 190], [815, 280], [780, 370], [815, 460], [770, 550], [870, 230], [890, 330], [890, 430], [872, 522]];
const RED_E = [[949, 354], [985, 354], [1021, 354], [949, 390], [985, 390], [1021, 390], [949, 426], [985, 426], [1021, 426]];
const FLAGS = [
  { at: 0.1, x: 660, y: 210, red: false },
  { at: 0.24, x: 700, y: 330, red: true },
  { at: 0.38, x: 745, y: 450, red: false },
  { at: 0.55, x: 800, y: 250, red: true },
  { at: 0.68, x: 1008, y: 268, red: false },
  { at: 0.82, x: 1030, y: 452, red: true },
  { at: 0.92, x: 985, y: 512, red: false },
];

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function blob(x, y, rx, ry, rot) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fill();
}

function poly(pts, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

const frontPts = (bx) => {
  const pts = [];
  for (let y = 70; y <= 666; y += 56) {
    pts.push([bx + 26 * Math.sin(y * 0.011 + 1.2) + 13 * Math.sin(y * 0.023 + 0.5), y]);
  }
  return pts;
};

function chalkStroke(pts, alpha, width) {
  if (alpha <= 0.01) return;
  ctx.strokeStyle = `rgba(245,242,232,${alpha})`;
  ctx.lineWidth = width;
  ctx.setLineDash([13, 9]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.setLineDash([]);
}

function block(x, y, w, h, col, edge) {
  ctx.fillStyle = 'rgba(20,12,6,0.22)';
  ctx.fillRect(x - w / 2 + 3, y - h / 2 + 4, w, h);
  ctx.fillStyle = col;
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.fillStyle = edge;
  ctx.fillRect(x - w / 2, y + h / 2 - 4, w, 4);
  ctx.fillRect(x + w / 2 - 4, y - h / 2, 4, h);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x - w / 2, y - h / 2, w, 3);
}

const hourAt = (p) => HOUR0 + HOUR_SPAN * p;
const hhmm = (h) => {
  const hh = Math.floor(h) % 24;
  const mm = Math.round(((h % 1) * 60) / 10) * 10;
  return `${String(hh).padStart(2, '0')}:${String(mm % 60).padStart(2, '0')}`;
};

function scene(p, t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0e0c09';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const s = Math.min(vw / DW, vh / DH);
  ctx.setTransform(s * DPR, 0, 0, s * DPR, ((vw - DW * s) / 2) * DPR, ((vh - DH * s) / 2) * DPR);

  const ringT = clamp01((p - RING_AT) / (1 - RING_AT));
  const pr = clamp01((p - 0.75) / 0.2); // lamp goes red
  const hour = hourAt(p);

  // Wall and mission clock.
  const wall = ctx.createLinearGradient(0, 0, 0, 720);
  wall.addColorStop(0, '#1a1512');
  wall.addColorStop(1, '#0c0a08');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#efe6d2';
  blob(228, 92, 40, 40, 0);
  ctx.strokeStyle = '#3a2e22';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(228, 92, 40, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#3a2e22';
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    blob(228 + Math.sin(a) * 33, 92 - Math.cos(a) * 33, 1.8, 1.8, 0);
  }
  ctx.strokeStyle = '#3a2e22';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(228, 92);
  ctx.lineTo(228 + Math.sin(((hour % 12) / 12) * Math.PI * 2) * 20, 92 - Math.cos(((hour % 12) / 12) * Math.PI * 2) * 20);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(228, 92);
  ctx.lineTo(228 + Math.sin((hour % 1) * Math.PI * 2) * 29, 92 - Math.cos((hour % 1) * Math.PI * 2) * 29);
  ctx.stroke();
  ctx.fillStyle = '#3a2e22';
  blob(228, 92, 3, 3, 0);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#87796a';
  ctx.font = '600 9px "Inter", sans-serif';
  ctx.fillText('M I S S I O N   T I M E', 228, 148);

  // Table and map paper.
  ctx.fillStyle = '#4a3424';
  rr(440, 36, 812, 664, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,235,200,0.08)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(452, 44);
  ctx.lineTo(1240, 44);
  ctx.stroke();
  ctx.fillStyle = '#e8dfc6';
  ctx.fillRect(462, 58, 772, 620);
  ctx.fillStyle = 'rgba(150,120,70,0.07)';
  blob(600, 200, 90, 50, 0.4);
  blob(1100, 600, 110, 60, -0.3);
  blob(900, 480, 70, 40, 0.2);
  ctx.strokeStyle = 'rgba(90,60,30,0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(472, 68, 752, 600);
  ctx.strokeStyle = 'rgba(90,60,30,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(480, 76, 736, 584);
  ctx.strokeStyle = 'rgba(96,66,32,0.10)';
  for (let k = 1; k < 12; k++) {
    ctx.beginPath();
    ctx.moveTo(462 + k * 62, 58);
    ctx.lineTo(462 + k * 62, 678);
    ctx.stroke();
    if (k < 10) {
      ctx.beginPath();
      ctx.moveTo(462, 58 + k * 62);
      ctx.lineTo(1234, 58 + k * 62);
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(90,60,30,0.55)';
  ctx.font = 'italic 10px "Lora", serif';
  ctx.textAlign = 'left';
  'ABCDEFGH'.split('').forEach((ch, i) => ctx.fillText(ch, 486 + i * 95, 90));

  // Contours.
  ctx.strokeStyle = 'rgba(120,85,45,0.22)';
  ctx.lineWidth = 1.5;
  for (const [base, amp] of [[150, 26], [262, 34], [470, 30], [596, 24]]) {
    ctx.beginPath();
    for (let x = 470; x <= 1230; x += 24) {
      const y = base + amp * Math.sin(x * 0.008 + base) + 10 * Math.sin(x * 0.02);
      x === 470 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // The river and its bend, where the pocket closes.
  const river = [[1234, 150], [1100, 190], [1010, 300], [1045, 430], [1160, 530], [1234, 565]];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(96,116,128,0.5)';
  ctx.lineWidth = 36;
  ctx.beginPath();
  river.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.strokeStyle = '#8fb2c2';
  ctx.lineWidth = 28;
  ctx.beginPath();
  river.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.strokeStyle = '#b7d3df';
  ctx.lineWidth = 12;
  ctx.beginPath();
  river.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();

  // Printed place names and the hill mark.
  ctx.fillStyle = 'rgba(70,90,105,0.95)';
  ctx.font = 'italic 14px "Lora", serif';
  ctx.fillText('RIVER LYS', 1096, 612);
  ctx.fillStyle = 'rgba(110,75,40,0.95)';
  ctx.fillText('OLD MILL', 1136, 334);
  ctx.fillText('HILL 214', 560, 566);
  poly([[573, 548], [585, 534], [597, 548]], 'rgba(110,75,40,0.9)');

  // Lamp pool on the paper, warming toward red as the pocket closes.
  const poolX = LAMP_X + Math.sin(t * 1.6) * 10;
  const pool = ctx.createRadialGradient(poolX, 360, 60, poolX, 360, 430);
  pool.addColorStop(0, `rgba(${Math.round(mix(255, 255, pr))},${Math.round(mix(200, 90, pr))},${Math.round(mix(130, 60, pr))},0.22)`);
  pool.addColorStop(1, 'rgba(255,200,130,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(462, 58, 772, 620);

  // Chalk: two ghost fronts, the live front, then the ring and its stamp.
  chalkStroke(frontPts(640), 0.14, 3);
  chalkStroke(frontPts(790), p > 0.45 ? 0.13 : 0, 3);
  const frontAlpha = 0.9 * (1 - ringT);
  const bx = mix(FRONT_X0, FRONT_X1, clamp01(p / PUSH_END));
  chalkStroke(frontPts(bx), frontAlpha, 3.2);
  if (ringT > 0) {
    ctx.strokeStyle = `rgba(245,242,232,${0.9 * clamp01(ringT * 3)})`;
    ctx.lineWidth = 3.6;
    ctx.setLineDash([15, 10]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(POCKET_X, POCKET_Y, POCKET_R, -Math.PI / 2, -Math.PI / 2 + ringT * Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (frontAlpha > 0.05) {
    ctx.save();
    ctx.shadowColor = 'rgba(48,32,16,0.85)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 1;
    ctx.fillStyle = `rgba(250,247,238,${Math.min(1, frontAlpha * 1.1)})`;
    ctx.font = 'italic 600 18px "Lora", serif';
    ctx.textAlign = 'left';
    ctx.fillText(`FRONT — ${hhmm(hour)}`, bx + 18, 103);
    ctx.restore();
  }
  const stampA = clamp01((p - 0.9) / 0.08);
  if (stampA > 0) {
    ctx.save();
    ctx.shadowColor = 'rgba(48,32,16,0.9)';
    ctx.shadowBlur = 7;
    ctx.shadowOffsetY = 1.5;
    ctx.fillStyle = `rgba(250,247,238,${stampA})`;
    ctx.font = 'italic 700 26px "Lora", serif';
    ctx.textAlign = 'center';
    ctx.fillText('POCKET CLOSED', 930, 618);
    ctx.restore();
  }

  // Block armies.
  BLUE_S.forEach(([sx, sy], i) => block(mix(sx, BLUE_E[i][0], p), mix(sy, BLUE_E[i][1], p), 34, 22, '#3a5a7c', '#2a4159'));
  RED_S.forEach(([sx, sy], i) => block(mix(sx, RED_E[i][0], p), mix(sy, RED_E[i][1], p), 32, 20, '#a8402c', '#7c2e1e'));

  // Pin flags pop in along the advance and crowd the river.
  FLAGS.forEach((f, i) => {
    const k = clamp01((p - f.at) / 0.05);
    if (k <= 0) return;
    const y = f.y;
    ctx.fillStyle = 'rgba(20,12,6,0.3)';
    blob(f.x, y, 5 * k, 2.5 * k, 0);
    ctx.strokeStyle = '#2c231a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(f.x, y);
    ctx.lineTo(f.x, y - 22 * k);
    ctx.stroke();
    ctx.fillStyle = f.red ? '#a8402c' : '#3a5a7c';
    ctx.beginPath();
    ctx.moveTo(f.x, y - 22 * k);
    ctx.lineTo(f.x + 13 * k, y - 18 * k);
    ctx.lineTo(f.x, y - 14 * k);
    ctx.closePath();
    ctx.fill();
    void i;
  });

  // Brass pointer, handle parked south-west, tip riding the front and then the pocket.
  const tip = p < PUSH_END
    ? [mix(FRONT_X0, FRONT_X1, clamp01(p / PUSH_END)) + 10, 380]
    : [mix(950, POCKET_X + 18, ringT), mix(380, 330, ringT)];
  const hx = 500;
  const hy = 624;
  const L = Math.hypot(tip[0] - hx, tip[1] - hy);
  const ang = Math.atan2(tip[1] - hy, tip[0] - hx);
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(ang);
  ctx.fillStyle = 'rgba(10,6,3,0.25)';
  ctx.fillRect(8, 5, L, 6);
  const brass = ctx.createLinearGradient(0, -4, 0, 4);
  brass.addColorStop(0, '#d9b56a');
  brass.addColorStop(0.5, '#a5813c');
  brass.addColorStop(1, '#7c5f26');
  ctx.fillStyle = brass;
  ctx.fillRect(48, -3.5, L - 48, 7);
  rr(4, -6.5, 46, 13, 6);
  ctx.fill();
  blob(8, 0, 7, 7, 0);
  ctx.fillStyle = '#8a6a2a';
  ctx.beginPath();
  ctx.moveTo(L + 13, 0);
  ctx.lineTo(L - 3, -5.5);
  ctx.lineTo(L - 3, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Red wash over the map once the ring is on.
  if (pr > 0) {
    ctx.fillStyle = `rgba(255,64,40,${(0.1 * pr).toFixed(3)})`;
    ctx.fillRect(462, 58, 772, 620);
  }

  // The lamp swings on the wall clock; its light turns red with the pocket.
  const swing = Math.sin(t * 1.6) * 0.055;
  const lx = LAMP_X + Math.sin(swing) * 118;
  const ly = -6 + Math.cos(swing) * 118;
  ctx.strokeStyle = '#241d16';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(LAMP_X, -6);
  ctx.lineTo(lx, ly);
  ctx.stroke();
  ctx.save();
  ctx.translate(lx, ly);
  ctx.rotate(swing);
  const br = Math.round(255);
  const bg = Math.round(mix(205, 84, pr));
  const bb = Math.round(mix(140, 58, pr));
  const halo = ctx.createRadialGradient(0, 30, 6, 0, 30, 130);
  halo.addColorStop(0, `rgba(${br},${bg},${bb},${0.32 + 0.25 * pr})`);
  halo.addColorStop(1, `rgba(${br},${bg},${bb},0)`);
  ctx.fillStyle = halo;
  ctx.fillRect(-130, -40, 260, 210);
  poly([[-34, 0], [34, 0], [24, 26], [-24, 26]], '#6d5626');
  ctx.fillStyle = `rgba(${br},${bg},${bb},0.95)`;
  blob(0, 28, 22, 9, 0);
  ctx.restore();

  // Room vignette.
  const vig = ctx.createRadialGradient(640, 360, 300, 640, 360, 860);
  vig.addColorStop(0, 'rgba(5,4,3,0)');
  vig.addColorStop(1, 'rgba(5,4,3,0.5)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 1280, 720);
}

const hourEl = document.querySelector('[data-hour]');
const pocketEl = document.querySelector('[data-pocket]');
const frontEl = document.querySelector('[data-front]');
const shown = { hour: '', pocket: '', front: '' };

function frame(nowMs) {
  const t = nowMs / 1000; // seconds, converted once where the clock is made
  const p = Math.min(1, Math.max(0, state.p));
  scene(p, t);
  const hour = hhmm(hourAt(p));
  const pocket = Math.round(clamp01((p - 0.45) / 0.5) * 100);
  const front = p < 0.35 ? 'Open' : p < 0.75 ? 'Bending' : 'Closed';
  if (hour !== shown.hour) { hourEl.textContent = hour; shown.hour = hour; }
  const pocketTxt = `${pocket} %`;
  if (pocketTxt !== shown.pocket) { pocketEl.textContent = pocketTxt; shown.pocket = pocketTxt; }
  if (front !== shown.front) { frontEl.textContent = front; shown.front = front; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
