/**
 * Aerial tramway mid-span pass. A gorge section drawn on canvas: two cabins hang from a
 * pair of sagging track ropes strung between a mountain terminal and a valley station.
 * Scroll drives the counter-reciprocating trip - the cabins leave their terminals
 * together, cross at mid-span and arrive at the opposite ends. Everything on screen is
 * a pure function of the scrubbed progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const DESIGN_W = 1280;
const DESIGN_H = 720;
const TOWER_L = { x: 210, baseY: 152, topY: 84 };  // mountain terminal tower
const TOWER_R = { x: 1072, baseY: 404, topY: 300 }; // valley tower
const SAG = 64;           // mid-span dip of the track ropes, design px
const ROPE_OFFSET = 13;   // half the vertical gap between the two track ropes
const CABIN_H = 42;       // cabin body height
const HANGER = 30;        // hanger arm length below the rope
const VALLEY_ALT = 1114;  // altitude read at the valley station
const SUMMIT_ALT = 1842;  // altitude read at the mountain terminal
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const altEl = document.querySelector('[data-alt]');
const stageEl = document.querySelector('[data-phase]');
const fill = document.querySelector('[data-fill]');

function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const mixc = (a, b, t) => 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * t) + ', ' + Math.round(a[1] + (b[1] - a[1]) * t) + ', ' + Math.round(a[2] + (b[2] - a[2]) * t) + ')';

// --- Static scenery, built once ---------------------------------------------------------------
const RIDGE = [
  [0, 168], [60, 158], [130, 150], [190, 152], [240, 172], [290, 238], [340, 330],
  [390, 430], [430, 510], [470, 556], [520, 584], [580, 600], [650, 608], [720, 602],
  [790, 588], [850, 560], [900, 506], [950, 452], [1000, 404], [1050, 398], [1100, 408],
  [1160, 416], [1230, 422], [1280, 418],
];
function surfaceAt(x) {
  for (let i = 1; i < RIDGE.length; i++) {
    if (x <= RIDGE[i][0]) {
      const x0 = RIDGE[i - 1][0];
      const y0 = RIDGE[i - 1][1];
      const x1 = RIDGE[i][0];
      const y1 = RIDGE[i][1];
      return y0 + (y1 - y0) * ((x - x0) / (x1 - x0));
    }
  }
  return RIDGE[RIDGE.length - 1][1];
}
const terrainPath = new Path2D();
RIDGE.forEach((pt, i) => (i ? terrainPath.lineTo(pt[0], pt[1]) : terrainPath.moveTo(pt[0], pt[1])));
terrainPath.lineTo(1280, 720);
terrainPath.lineTo(0, 720);
terrainPath.closePath();

const rangeA = new Path2D();
[[250, 338], [368, 246], [478, 308], [600, 222], [732, 296], [848, 238], [972, 324], [1042, 338]]
  .forEach((pt, i) => (i ? rangeA.lineTo(pt[0], pt[1]) : rangeA.moveTo(pt[0], pt[1])));
rangeA.lineTo(1042, 440);
rangeA.lineTo(250, 440);
rangeA.closePath();

const rangeB = new Path2D();
[[296, 412], [416, 334], [556, 396], [698, 332], [838, 398], [962, 352], [1060, 410]]
  .forEach((pt, i) => (i ? rangeB.lineTo(pt[0], pt[1]) : rangeB.moveTo(pt[0], pt[1])));
rangeB.lineTo(1060, 480);
rangeB.lineTo(296, 480);
rangeB.closePath();

const hatchRand = mulberry(42);
const hatch = [];
for (let i = 0; i < 110; i++) {
  const x = 16 + hatchRand() * 1248;
  const y = surfaceAt(x) + 14 + hatchRand() * 96;
  if (y > 706) continue;
  hatch.push({ x, y, a: 1.1 + (hatchRand() - 0.5) * 0.9, l: 12 + hatchRand() * 22 });
}
const treeRand = mulberry(7);
const trees = [
  [60, 152], [96, 148], [132, 144], [258, 178], [286, 240], [316, 322], [344, 406],
  [372, 474], [968, 444], [1006, 400], [1032, 396], [1120, 404], [1168, 410], [1230, 416], [1262, 412],
].map(([x, y]) => ({ x, y: y + 2, h: 12 + treeRand() * 9 }));

const ropeY = (u, off) => (TOWER_L.topY + off) + ((TOWER_R.topY + off) - (TOWER_L.topY + off)) * u + SAG * 4 * u * (1 - u);
const ropeX = (u) => TOWER_L.x + (TOWER_R.x - TOWER_L.x) * u;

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

function drawSun(p) {
  const x = 992;
  const y = 150 - 44 * p;
  const halo = ctx.createRadialGradient(x, y, 6, x, y, 120);
  halo.addColorStop(0, 'rgba(255, 246, 220, 0.55)');
  halo.addColorStop(1, 'rgba(255, 246, 220, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 248, 226, 0.95)';
  ctx.beginPath();
  ctx.arc(x, y, 26, 0, Math.PI * 2);
  ctx.fill();
}

function drawClouds(p) {
  ctx.fillStyle = 'rgba(250, 248, 240, 0.5)';
  ctx.beginPath();
  ctx.ellipse(300 + p * 150, 158, 140, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(880 + p * 90, 92, 170, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(620 - p * 60, 210, 90, 10, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawHatch() {
  ctx.strokeStyle = 'rgba(10, 15, 13, 0.28)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (const h of hatch) {
    ctx.moveTo(h.x, h.y);
    ctx.lineTo(h.x + Math.cos(h.a) * h.l, h.y + Math.sin(h.a) * h.l);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(96, 116, 108, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  RIDGE.forEach((pt, i) => (i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1])));
  ctx.stroke();
}

function drawRiver() {
  ctx.strokeStyle = 'rgba(160, 178, 172, 0.4)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(486, 616);
  ctx.lineTo(576, 607);
  ctx.lineTo(672, 618);
  ctx.lineTo(778, 609);
  ctx.lineTo(858, 620);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(214, 226, 218, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function drawTrees() {
  ctx.fillStyle = '#17201d';
  for (const t of trees) {
    ctx.beginPath();
    ctx.moveTo(t.x - t.h * 0.42, t.y);
    ctx.lineTo(t.x, t.y - t.h);
    ctx.lineTo(t.x + t.h * 0.42, t.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(t.x - 1.2, t.y, 2.4, 3);
  }
}

function drawStations() {
  ctx.fillStyle = '#2a3231';
  ctx.fillRect(84, 122, 112, 62);
  ctx.fillStyle = '#1d2523';
  ctx.beginPath();
  ctx.moveTo(78, 122);
  ctx.lineTo(140, 96);
  ctx.lineTo(202, 122);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e7d6ae';
  ctx.fillRect(102, 140, 16, 22);
  ctx.fillRect(150, 140, 16, 22);
  ctx.strokeStyle = 'rgba(230, 220, 196, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(84.5, 122.5, 111, 61);

  ctx.fillStyle = '#2e3634';
  ctx.fillRect(1128, 352, 146, 66);
  ctx.fillStyle = '#1f2725';
  ctx.fillRect(1122, 342, 158, 12);
  ctx.fillStyle = '#e7d6ae';
  for (let i = 0; i < 4; i++) ctx.fillRect(1144 + i * 32, 368, 18, 16);
  ctx.fillStyle = '#232b29';
  ctx.fillRect(1086, 366, 44, 7);
  ctx.fillRect(1090, 366, 4, 40);
  ctx.fillRect(1122, 366, 4, 40);
  ctx.fillStyle = '#d9c9a4';
  for (const fx of [1160, 1176]) {
    ctx.beginPath();
    ctx.arc(fx, 400, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(fx - 3, 403, 6, 15);
  }
}

function drawTower(t) {
  const legX = (f, side) => t.x + side * (17 - 12 * f);
  ctx.strokeStyle = '#1c2321';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(legX(0, -1), t.baseY);
  ctx.lineTo(legX(1, -1), t.topY);
  ctx.moveTo(legX(0, 1), t.baseY);
  ctx.lineTo(legX(1, 1), t.topY);
  for (let i = 0; i < 4; i++) {
    const f0 = i / 4;
    const f1 = (i + 1) / 4;
    const yA = t.baseY + (t.topY - t.baseY) * f0;
    const yB = t.baseY + (t.topY - t.baseY) * f1;
    ctx.moveTo(legX(f0, -1), yA);
    ctx.lineTo(legX(f1, 1), yB);
    ctx.moveTo(legX(f0, 1), yA);
    ctx.lineTo(legX(f1, -1), yB);
  }
  ctx.stroke();
  ctx.fillStyle = '#1c2321';
  ctx.fillRect(t.x - 24, t.baseY - 4, 48, 6);
  ctx.fillRect(t.x - 22, t.topY - 9, 44, 9);
  for (const off of [-ROPE_OFFSET, ROPE_OFFSET]) {
    ctx.fillStyle = '#181510';
    ctx.beginPath();
    ctx.arc(t.x, t.topY + off, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRopes(p) {
  ctx.strokeStyle = '#201d19';
  ctx.lineWidth = 2;
  for (const off of [-ROPE_OFFSET, ROPE_OFFSET]) {
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const u = i / 40;
      const x = ropeX(u);
      const y = ropeY(u, off);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([7, 10]);
  ctx.lineDashOffset = -p * 420;
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const u = i / 40;
    const x = ropeX(u);
    const y = ropeY(u, 0);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
  // anchor lines down to the station roofs
  ctx.strokeStyle = '#201d19';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(TOWER_L.x, TOWER_L.topY + 6);
  ctx.lineTo(160, 116);
  ctx.moveTo(TOWER_R.x, TOWER_R.topY + 6);
  ctx.lineTo(1190, 348);
  ctx.stroke();
}

const LIVERY_A = { body: '#a8402b', dark: '#7c2d21' }; // the followed cabin
const LIVERY_B = { body: '#3d5566', dark: '#2b3f4e' };

function drawCabin(u, off, livery, phase) {
  const x = ropeX(u);
  const y = ropeY(u, off);
  const sway = Math.sin(u * 9 + phase) * 0.05;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(sway);
  ctx.fillStyle = '#181510';
  for (const wx of [-10, 10]) {
    ctx.beginPath();
    ctx.arc(wx, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#181510';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.lineTo(0, HANGER);
  ctx.stroke();
  ctx.fillStyle = livery.dark;
  ctx.beginPath();
  ctx.roundRect(-31, HANGER, 62, CABIN_H + 4, 9);
  ctx.fill();
  ctx.fillStyle = livery.body;
  ctx.beginPath();
  ctx.roundRect(-31, HANGER, 62, CABIN_H, 9);
  ctx.fill();
  ctx.fillStyle = '#ead9ba';
  ctx.beginPath();
  ctx.roundRect(-24, HANGER + 8, 48, 13, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(16, 12, 8, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, HANGER + 6);
  ctx.lineTo(0, HANGER + CABIN_H - 4);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 240, 214, 0.28)';
  ctx.fillRect(-31, HANGER + CABIN_H + 2, 62, 2);
  ctx.restore();
}

// --- Render, a pure function of the scrubbed progress -----------------------------------------
const state = { p: 0 };

function render() {
  const p = state.p;
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, mixc([233, 219, 204], [213, 229, 236], p));
  sky.addColorStop(1, mixc([244, 239, 226], [225, 237, 235], p));
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  ctx.setTransform(DPR * S, 0, 0, DPR * S, DPR * OX, DPR * OY);

  drawSun(p);
  drawClouds(p);
  ctx.fillStyle = 'rgba(178, 194, 196, 0.85)';
  ctx.fill(rangeA);
  ctx.fillStyle = 'rgba(148, 166, 168, 0.9)';
  ctx.fill(rangeB);
  ctx.fillStyle = '#27302d';
  ctx.fill(terrainPath);
  drawHatch();
  drawRiver();
  drawTrees();
  drawStations();
  drawTower(TOWER_L);
  drawTower(TOWER_R);
  drawRopes(p);
  drawCabin(1 - p, -ROPE_OFFSET, LIVERY_A, 0);
  drawCabin(p, ROPE_OFFSET, LIVERY_B, 2.1);

  const alt = Math.round(VALLEY_ALT + (SUMMIT_ALT - VALLEY_ALT) * p);
  altEl.textContent = alt.toLocaleString('en-US') + ' m';
  stageEl.textContent = p < 0.16 ? 'leaving the valley station' : p < 0.84 ? 'crossing at mid-span' : 'arrival · mountain terminal';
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
