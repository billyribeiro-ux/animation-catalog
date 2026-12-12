/**
 * Oculus light disc travel. A frontal interior elevation of a concrete rotunda - a
 * coffered dome bowl over a drum wall and a marble floor with a central rosette. Scroll
 * drags the sun across the sky: the oculus throws a hard-edged disc that rides the dome
 * rings, slips down the drum wall and lands dead centre on the floor rosette. The whole
 * scene is a pure function of the scrubbed progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const DESIGN_W = 1280;
const DESIGN_H = 720;
const CX = 640;
const APEX_Y = 126;      // dome apex
const SPRING_Y = 442;    // dome springing line
const HALF_W = 566;      // dome half width at the springing
const BANDS = 6;         // ring bands in the coffered bowl
const COFFERS = 20;      // coffers per ring band
const WALL_TOP = 474;
const WALL_BOT = 600;
const KEYS = [           // disc centre at each scroll keyframe
  [0.0, 905, 500],       // dawn: high on the drum
  [0.28, 645, 252],      // riding the dome rings
  [0.55, 478, 338],      // across the bowl
  [0.78, 552, 540],      // down the drum wall
  [1.0, 640, 660],       // dead centre on the floor rosette
];
const DISC_RX = 96;      // half-width of the light disc
const DAWN_MIN = 460;    // 07:40
const NOON_MIN = 720;    // 12:00
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const altEl = document.querySelector('[data-alt]');
const clockEl = document.querySelector('[data-clock]');
const fill = document.querySelector('[data-fill]');

const DOME_H = SPRING_Y - APEX_Y;
const halfWidthAt = (y) => {
  const f = (SPRING_Y - y) / DOME_H;
  return HALF_W * Math.sqrt(Math.max(0, 1 - f * f));
};

// Catmull-Rom through the keyframes, on x and y.
function sampleDisc(t) {
  const seg = Math.min(KEYS.length - 2, Math.floor(t * (KEYS.length - 1)));
  const local = t * (KEYS.length - 1) - seg;
  const p0 = KEYS[Math.max(0, seg - 1)];
  const p1 = KEYS[seg];
  const p2 = KEYS[seg + 1];
  const p3 = KEYS[Math.min(KEYS.length - 1, seg + 2)];
  const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * local + (2 * a - 5 * b + 4 * c - d) * local * local + (-a + 3 * b - 3 * c + d) * local * local * local);
  return [cr(p0[1], p1[1], p2[1], p3[1]), cr(p0[2], p1[2], p2[2], p3[2])];
}

// Drum wall: pilaster positions, the central doorway bay, and which bays get pediments.
const PILASTERS = [138, 284, 430, 576, 704, 850, 996, 1142];
const NICHES = [
  { x: 69, pediment: false },
  { x: 211, pediment: true },
  { x: 357, pediment: false },
  { x: 503, pediment: true },
  { x: 640, door: true },
  { x: 777, pediment: true },
  { x: 923, pediment: false },
  { x: 1069, pediment: true },
  { x: 1211, pediment: false },
];
const FLOOR_C = { x: CX, y: 664 };
const FLOOR_RINGS = [500, 400, 300, 200, 110];

// --- Stage sizing -----------------------------------------------------------------------------
let W = 1;
let H = 1;
let S = 1;
let OX = 0;
let OY = 0;
let DPR = 1;
function resize() {
  const box = stage.getBoundingClientRect();
  W = Math.max(1, box.width);
  H = Math.max(1, box.height);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  S = Math.max(W / DESIGN_W, H / DESIGN_H);
  OX = (W - DESIGN_W * S) / 2;
  OY = (H - DESIGN_H * S) / 2;
}

function drawDome() {
  // ring bands as shallow trapezoids rising to the oculus
  for (let k = 0; k < BANDS; k++) {
    const y1 = SPRING_Y - (DOME_H * k) / BANDS;
    const y2 = SPRING_Y - (DOME_H * (k + 1)) / BANDS;
    const w1 = halfWidthAt(y1);
    const w2 = halfWidthAt(y2);
    const wm = halfWidthAt((y1 + y2) / 2);
    const ym = (y1 + y2) / 2;
    ctx.fillStyle = k % 2 === 0 ? '#241c13' : '#211a12';
    ctx.beginPath();
    ctx.moveTo(CX - w1, y1);
    ctx.quadraticCurveTo(CX - wm, ym, CX - w2, y2);
    ctx.lineTo(CX + w2, y2);
    ctx.quadraticCurveTo(CX + wm, ym, CX + w1, y1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(12, 8, 5, 0.6)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(CX - w2, y2);
    ctx.lineTo(CX + w2, y2);
    ctx.stroke();
    // coffers, foreshortened toward the silhouette
    const base = (2 * wm) / COFFERS;
    for (let j = 0; j < COFFERS; j++) {
      const phi = ((j + 0.5) / COFFERS - 0.5) * 1.62;
      const x = CX + Math.sin(phi) * wm;
      const cw = base * Math.cos(phi) * 0.72;
      const ch = (y1 - y2) * 0.7;
      if (cw < 7) continue;
      ctx.fillStyle = '#120d08';
      ctx.fillRect(x - cw / 2, ym - ch / 2, cw, ch);
      ctx.fillStyle = 'rgba(210, 180, 130, 0.14)';
      ctx.fillRect(x - cw / 2, ym - ch / 2, cw, 2.5);
    }
  }
  // the oculus itself, sky bright at the apex
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(CX, APEX_Y + 10, 4, CX, APEX_Y + 10, 70);
  glow.addColorStop(0, 'rgba(255, 240, 205, 0.4)');
  glow.addColorStop(1, 'rgba(255, 240, 205, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(CX, APEX_Y + 10, 70, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#f8ecd0';
  ctx.beginPath();
  ctx.ellipse(CX, APEX_Y + 10, 30, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(11, 8, 5, 0.75)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(CX, APEX_Y + 10, 30, 16, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawEntablature() {
  ctx.fillStyle = '#2b2218';
  ctx.fillRect(0, SPRING_Y, DESIGN_W, 32);
  ctx.fillStyle = '#3a2f20';
  ctx.fillRect(0, SPRING_Y, DESIGN_W, 4);
  ctx.fillStyle = '#191208';
  for (let x = 56; x < 1230; x += 18) ctx.fillRect(x, 448, 9, 12);
}

function drawWall() {
  ctx.fillStyle = '#1a140e';
  ctx.fillRect(0, WALL_TOP, DESIGN_W, WALL_BOT - WALL_TOP);
  for (const px of PILASTERS) {
    ctx.fillStyle = '#251d14';
    ctx.fillRect(px - 13, WALL_TOP, 26, WALL_BOT - WALL_TOP);
    ctx.fillStyle = '#38301f';
    ctx.fillRect(px - 13, WALL_TOP, 3, WALL_BOT - WALL_TOP);
    ctx.fillStyle = '#2e251a';
    ctx.fillRect(px - 16, WALL_TOP, 32, 9);
  }
  for (const n of NICHES) {
    if (n.door) {
      ctx.fillStyle = '#0d0906';
      ctx.fillRect(n.x - 42, 484, 84, WALL_BOT - 484);
      ctx.strokeStyle = 'rgba(96, 76, 50, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(n.x - 42, 484, 84, WALL_BOT - 484);
      ctx.fillStyle = '#2b2216';
      ctx.beginPath();
      ctx.moveTo(n.x - 50, 482);
      ctx.lineTo(n.x, 462);
      ctx.lineTo(n.x + 50, 482);
      ctx.closePath();
      ctx.fill();
      continue;
    }
    ctx.fillStyle = '#0f0a06';
    ctx.beginPath();
    ctx.moveTo(n.x - 31, 586);
    ctx.lineTo(n.x - 31, 528);
    ctx.quadraticCurveTo(n.x - 31, 504, n.x, 504);
    ctx.quadraticCurveTo(n.x + 31, 504, n.x + 31, 528);
    ctx.lineTo(n.x + 31, 586);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(96, 76, 50, 0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (n.pediment) {
      ctx.fillStyle = '#2b2216';
      ctx.beginPath();
      ctx.moveTo(n.x - 37, 502);
      ctx.lineTo(n.x, 484);
      ctx.lineTo(n.x + 37, 502);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawFloor() {
  ctx.fillStyle = '#1f1811';
  ctx.fillRect(0, WALL_BOT, DESIGN_W, DESIGN_H - WALL_BOT);
  ctx.strokeStyle = 'rgba(122, 96, 60, 0.35)';
  ctx.lineWidth = 2;
  for (const r of FLOOR_RINGS) {
    ctx.beginPath();
    ctx.ellipse(FLOOR_C.x, FLOOR_C.y, r, r * 0.16, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(122, 96, 60, 0.16)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(FLOOR_C.x + Math.cos(a) * 110, FLOOR_C.y + Math.sin(a) * 18);
    ctx.lineTo(FLOOR_C.x + Math.cos(a) * 500, FLOOR_C.y + Math.sin(a) * 80);
    ctx.stroke();
  }
  // the rosette the disc lands on
  ctx.fillStyle = '#4c3b25';
  ctx.beginPath();
  ctx.ellipse(FLOOR_C.x, FLOOR_C.y, 48, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5d4930';
  ctx.beginPath();
  ctx.ellipse(FLOOR_C.x, FLOOR_C.y, 36, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(193, 149, 90, 0.6)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(FLOOR_C.x + Math.cos(a) * 26, FLOOR_C.y + Math.sin(a) * 8, 5, 8.5, a, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#caa25e';
  ctx.beginPath();
  ctx.ellipse(FLOOR_C.x, FLOOR_C.y, 8, 4, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBeam(x, y) {
  const ox = CX;
  const oy = APEX_Y + 12;
  const dx = x - ox;
  const dy = y - oy;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const w0 = 16;
  const w1 = DISC_RX * 0.8;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = 'rgba(255, 230, 185, 0.06)';
  ctx.beginPath();
  ctx.moveTo(ox + nx * w0, oy + ny * w0);
  ctx.lineTo(x + nx * w1, y + ny * w1);
  ctx.lineTo(x - nx * w1, y - ny * w1);
  ctx.lineTo(ox - nx * w0, oy - ny * w0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawDisc(x, y, ry) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = 'rgba(255, 226, 170, 0.09)';
  ctx.beginPath();
  ctx.ellipse(x, y, DISC_RX + 20, ry + 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(x, y);
  ctx.scale(1, ry / DISC_RX);
  const g = ctx.createRadialGradient(0, 0, 4, 0, 0, DISC_RX);
  g.addColorStop(0, 'rgba(255, 240, 205, 0.46)');
  g.addColorStop(0.86, 'rgba(255, 238, 200, 0.4)');
  g.addColorStop(0.93, 'rgba(255, 236, 196, 0.16)');
  g.addColorStop(1, 'rgba(255, 236, 196, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, DISC_RX, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 243, 216, 0.9)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, DISC_RX * 0.985, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// --- Render, a pure function of the scrubbed progress -----------------------------------------
const state = { p: 0 };

function render() {
  const p = state.p;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#14100c';
  ctx.fillRect(0, 0, W, H);
  ctx.setTransform(DPR * S, 0, 0, DPR * S, DPR * OX, DPR * OY);

  drawFloor();
  drawWall();
  drawEntablature();
  drawDome();

  const [dx, dy] = sampleDisc(p);
  const ry = 72 - 16 * p;
  drawBeam(dx, dy);
  drawDisc(dx, dy, ry);

  const alt = Math.round(19 + 33 * p);
  altEl.textContent = alt + '°';
  const mins = Math.round(DAWN_MIN + (NOON_MIN - DAWN_MIN) * p);
  const hh = String(Math.floor(mins / 60)).padStart(2, '0');
  const mm = String(mins % 60).padStart(2, '0');
  clockEl.textContent = hh + ':' + mm + (p < 0.85 ? ' · sun climbing' : ' · noon');
  fill.style.transform = 'scaleX(' + p + ')';
}

resize();
render();

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1,
  },
});
timeline.to(state, { p: 1, onUpdate: render }, 0);

window.addEventListener('resize', () => {
  resize();
  render();
});
