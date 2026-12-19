/**
 * Steamer trunk labels. A leather trunk with brass corners is drawn on canvas; scroll lands
 * lithograph-style hotel labels one destination at a time onto the lid (each drops in with a
 * tilt and settles at its own slight rotation), until the lid is a mosaic and a folded route
 * chart slides out from beneath the trunk. Everything is a pure function of scroll progress,
 * scrubbed straight off the window by one ScrollTrigger.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 560; // scroll track length, viewport heights
const LAND_AT = [0.08, 0.19, 0.3, 0.41, 0.47, 0.58, 0.68, 0.78]; // scroll progress per landing
const FLIGHT = 0.05; // progress each landing's drop takes
const CHART_FROM = 0.86; // scroll progress where the route chart starts slipping out
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const statusEl = document.querySelector('[data-status]');

const state = { p: 0 };

gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
}).to(state, { p: 1, ease: 'none', duration: 1 }, 0);

// --- helpers ----------------------------------------------------------------------------------
const mulberry = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

// --- labels -----------------------------------------------------------------------------------
const LABELS = [
  { city: 'CAIRO', year: '1929', motif: 'cairo', tint: '#a8432a' },
  { city: 'KYOTO', year: '1930', motif: 'kyoto', tint: '#2c4a63' },
  { city: 'RIO', year: '1931', motif: 'rio', tint: '#31635a' },
  { city: 'MOMBASA', year: '1931', motif: 'palmA', tint: '#8a5a24' },
  { city: 'LISBON', year: '1932', motif: 'tower', tint: '#7a3f56' },
  { city: 'HAVANA', year: '1932', motif: 'havana', tint: '#a8432a' },
  { city: 'COLOMBO', year: '1933', motif: 'palmB', tint: '#2c4a63' },
  { city: 'PORT SAID', year: '1933', motif: 'light', tint: '#31635a' },
];
const JITTER = [[0, 0], [7, -5], [-6, 4], [5, 2], [-4, -4], [6, 5], [-7, 2], [3, -5]];
const ROTS = [-3, 2.4, -2, 3.2, -4, 2, -2.6, 3];

// Lithograph halftone tile, built once.
const tile = document.createElement('canvas');
tile.width = 48;
tile.height = 48;
{
  const tctx = tile.getContext('2d');
  tctx.fillStyle = 'rgba(46, 36, 20, 0.1)';
  for (let y = 0; y < 48; y += 8) {
    for (let x = 0; x < 48; x += 8) {
      tctx.beginPath();
      tctx.arc(x + ((y / 8) % 2) * 4 + 2, y + 2, 1.2, 0, Math.PI * 2);
      tctx.fill();
    }
  }
}
let halftone = null;

// Small stroke motifs, drawn inside a box (x, y, w, h) in the label's tint.
const MOTIFS = {
  cairo(x, y, w, h, c) {
    ctx.strokeStyle = c;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.08, y + h);
    ctx.lineTo(x + w * 0.34, y + h * 0.16);
    ctx.lineTo(x + w * 0.6, y + h);
    ctx.moveTo(x + w * 0.46, y + h);
    ctx.lineTo(x + w * 0.68, y + h * 0.44);
    ctx.lineTo(x + w * 0.9, y + h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + w * 0.8, y + h * 0.2, h * 0.16, 0, Math.PI * 2);
    ctx.stroke();
  },
  kyoto(x, y, w, h, c) {
    ctx.strokeStyle = c;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.3, y + h * 0.3);
    ctx.lineTo(x + w * 0.28, y + h);
    ctx.moveTo(x + w * 0.7, y + h * 0.3);
    ctx.lineTo(x + w * 0.72, y + h);
    ctx.moveTo(x + w * 0.1, y + h * 0.22);
    ctx.quadraticCurveTo(x + w * 0.5, y + h * 0.1, x + w * 0.9, y + h * 0.22);
    ctx.moveTo(x + w * 0.2, y + h * 0.42);
    ctx.lineTo(x + w * 0.8, y + h * 0.42);
    ctx.stroke();
  },
  rio(x, y, w, h, c) {
    ctx.strokeStyle = c;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.12, y + h * 0.8);
    ctx.quadraticCurveTo(x + w * 0.3, y + h * 0.02, x + w * 0.5, y + h * 0.8);
    ctx.moveTo(x + w * 0.44, y + h * 0.8);
    ctx.quadraticCurveTo(x + w * 0.68, y + h * 0.3, x + w * 0.9, y + h * 0.8);
    ctx.moveTo(x + w * 0.06, y + h * 0.92);
    ctx.quadraticCurveTo(x + w * 0.3, y + h * 0.82, x + w * 0.5, y + h * 0.92);
    ctx.quadraticCurveTo(x + w * 0.7, y + h, x + w * 0.94, y + h * 0.9);
    ctx.stroke();
  },
  palmA(x, y, w, h, c) {
    palm(x, y, w, h, c, 1);
  },
  palmB(x, y, w, h, c) {
    palm(x, y, w, h, c, -1);
  },
  tower(x, y, w, h, c) {
    ctx.strokeStyle = c;
    ctx.beginPath();
    ctx.rect(x + w * 0.38, y + h * 0.34, w * 0.24, h * 0.6);
    ctx.moveTo(x + w * 0.34, y + h * 0.34);
    ctx.lineTo(x + w * 0.66, y + h * 0.34);
    ctx.moveTo(x + w * 0.42, y + h * 0.34);
    ctx.lineTo(x + w * 0.42, y + h * 0.24);
    ctx.moveTo(x + w * 0.5, y + h * 0.34);
    ctx.lineTo(x + w * 0.5, y + h * 0.2);
    ctx.moveTo(x + w * 0.58, y + h * 0.34);
    ctx.lineTo(x + w * 0.58, y + h * 0.24);
    ctx.moveTo(x + w * 0.5, y + h * 0.2);
    ctx.lineTo(x + w * 0.72, y + h * 0.12);
    ctx.stroke();
  },
  havana(x, y, w, h, c) {
    ctx.strokeStyle = c;
    ctx.beginPath();
    ctx.arc(x + w * 0.5, y + h * 0.52, h * 0.3, Math.PI, 0);
    ctx.stroke();
    for (let k = 0; k < 3; k++) {
      const wy = y + h * (0.68 + k * 0.12);
      ctx.beginPath();
      ctx.moveTo(x + w * 0.12, wy);
      ctx.quadraticCurveTo(x + w * 0.3, wy - h * 0.1, x + w * 0.5, wy);
      ctx.quadraticCurveTo(x + w * 0.7, wy + h * 0.1, x + w * 0.88, wy);
      ctx.stroke();
    }
  },
  light(x, y, w, h, c) {
    ctx.strokeStyle = c;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.42, y + h);
    ctx.lineTo(x + w * 0.47, y + h * 0.25);
    ctx.moveTo(x + w * 0.58, y + h);
    ctx.lineTo(x + w * 0.53, y + h * 0.25);
    ctx.moveTo(x + w * 0.44, y + h * 0.7);
    ctx.lineTo(x + w * 0.56, y + h * 0.7);
    ctx.moveTo(x + w * 0.45, y + h * 0.45);
    ctx.lineTo(x + w * 0.55, y + h * 0.45);
    ctx.moveTo(x + w * 0.4, y + h * 0.25);
    ctx.lineTo(x + w * 0.6, y + h * 0.25);
    ctx.stroke();
    for (const a of [-0.5, -Math.PI / 2, -2.6]) {
      ctx.beginPath();
      ctx.moveTo(x + w * 0.5, y + h * 0.18);
      ctx.lineTo(x + w * 0.5 + Math.cos(a) * h * 0.3, y + h * 0.18 + Math.sin(a) * h * 0.3);
      ctx.stroke();
    }
  },
};

function palm(x, y, w, h, c, lean) {
  ctx.strokeStyle = c;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.4, y + h);
  ctx.quadraticCurveTo(x + w * 0.44, y + h * 0.5, x + w * (0.44 + lean * 0.08), y + h * 0.28);
  ctx.stroke();
  const tx = x + w * (0.44 + lean * 0.08);
  const ty = y + h * 0.28;
  for (const [ex, ey] of [[-0.26, -0.12], [-0.16, 0.1], [0.18, -0.12], [0.26, 0.08]]) {
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(tx + w * ex * 0.7, ty + h * ey - h * 0.14, tx + w * ex, ty + h * ey + h * 0.1);
    ctx.stroke();
  }
}

// --- layout -----------------------------------------------------------------------------------
let W = 1;
let H = 1;
let S = 1;
const trunk = { x: 0, y: 0, w: 0, h: 0 };

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  S = Math.min(W / 1280, H / 720);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  trunk.x = W * 0.36;
  trunk.y = H * 0.28;
  trunk.w = W * 0.575;
  trunk.h = H * 0.52;
  halftone = ctx.createPattern(tile, 'repeat');
}
window.addEventListener('resize', layout);
layout();

function labelSlot(i) {
  const lw = trunk.w * 0.206;
  const lh = trunk.h * 0.26;
  const col = i % 4;
  const row = Math.floor(i / 4);
  return {
    x: trunk.x + trunk.w * 0.033 + col * lw * 1.015 + JITTER[i][0] * S,
    y: trunk.y + trunk.h * 0.03 + row * lh * 1.06 + JITTER[i][1] * S,
    w: lw,
    h: lh,
  };
}

// --- drawing ----------------------------------------------------------------------------------
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function brassPlate(x, y, w, h) {
  roundRect(x, y, w, h, 4 * S);
  ctx.fillStyle = '#c9a23e';
  ctx.fill();
  ctx.strokeStyle = '#7d5c14';
  ctx.lineWidth = 1.5 * S;
  ctx.stroke();
}

function drawTrunk() {
  const { x, y, w, h } = trunk;
  const seam = y + h * 0.54;
  const cx = x + w / 2;

  // leather body and lid
  roundRect(x, y, w, h, 10 * S);
  ctx.fillStyle = '#6e4322';
  ctx.fill();
  roundRect(x, y, w, h * 0.54, 10 * S);
  ctx.fillStyle = '#7a4d28';
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 230, 180, 0.1)';
  ctx.fillRect(x + 4 * S, y + 3 * S, w - 8 * S, 6 * S);
  ctx.strokeStyle = 'rgba(30, 15, 5, 0.55)';
  ctx.lineWidth = 3 * S;
  ctx.beginPath();
  ctx.moveTo(x, seam);
  ctx.lineTo(x + w, seam);
  ctx.stroke();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  ctx.fillRect(x, seam + 1.5 * S, w, 8 * S);

  // leather grain
  const rnd = mulberry(77);
  ctx.strokeStyle = 'rgba(45, 24, 10, 0.2)';
  for (let k = 0; k < 130; k++) {
    const gx = x + rnd() * w;
    const gy = y + rnd() * h;
    const r = (8 + rnd() * 14) * S;
    const a0 = rnd() * Math.PI * 2;
    ctx.lineWidth = (0.8 + rnd() * 1.2) * S;
    ctx.beginPath();
    ctx.arc(gx, gy, r, a0, a0 + 1.1 + rnd());
    ctx.stroke();
  }

  // straps and buckles
  for (const fx of [0.155, 0.845]) {
    const sx = x + w * fx - 16 * S;
    ctx.fillStyle = '#4a2b12';
    ctx.fillRect(sx, y, 32 * S, h);
    ctx.strokeStyle = 'rgba(240, 220, 180, 0.22)';
    ctx.lineWidth = 1.2 * S;
    ctx.beginPath();
    ctx.moveTo(sx + 5 * S, y + 4 * S);
    ctx.lineTo(sx + 5 * S, y + h - 4 * S);
    ctx.moveTo(sx + 27 * S, y + 4 * S);
    ctx.lineTo(sx + 27 * S, y + h - 4 * S);
    ctx.stroke();
    brassPlate(sx - 6 * S, seam - 17 * S, 44 * S, 34 * S);
    ctx.fillStyle = '#3a2b10';
    ctx.fillRect(sx + 8 * S, seam - 4 * S, 16 * S, 8 * S);
  }

  // brass corners
  const len = 62 * S;
  const thick = 13 * S;
  for (const [px, py, dx, dy] of [
    [x, y, 1, 1],
    [x + w, y, -1, 1],
    [x, y + h, 1, -1],
    [x + w, y + h, -1, -1],
  ]) {
    brassPlate(Math.min(px, px + dx * len), Math.min(py, py + dy * thick), len, thick);
    brassPlate(Math.min(px, px + dx * thick), Math.min(py, py + dy * len), thick, len);
    ctx.fillStyle = '#7d5c14';
    for (let k = 1; k <= 3; k++) {
      ctx.beginPath();
      ctx.arc(px + dx * (k * len / 4), py + dy * thick / 2, 2.2 * S, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // maker plate and lock
  brassPlate(cx - 86 * S, y + h * 0.66, 172 * S, 30 * S);
  ctx.fillStyle = '#4a3608';
  ctx.font = `600 ${Math.round(11 * S)}px Lora, Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('ARDEN & HALL · LONDON', cx, y + h * 0.66 + 20 * S);
  brassPlate(cx - 30 * S, y + h * 0.88, 60 * S, 24 * S);
  ctx.fillStyle = '#3a2b10';
  ctx.beginPath();
  ctx.arc(cx, y + h * 0.88 + 9 * S, 3.5 * S, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(cx - 1.5 * S, y + h * 0.88 + 10 * S, 3 * S, 8 * S);
  ctx.textAlign = 'left';
}

function drawLabel(i, p) {
  const t = LAND_AT[i];
  if (p < t) return;
  const q = clamp01((p - t) / FLIGHT);
  const slot = labelSlot(i);
  const settled = easeOutCubic(q);
  const lift = -46 * S * (1 - settled);
  const rot = ((ROTS[i] + 10 * (1 - settled)) * Math.PI) / 180;
  const scale = 1 + 0.06 * (1 - settled);
  const alpha = Math.min(1, q * 3);

  // drop shadow on the leather
  ctx.globalAlpha = 0.3 * alpha * settled;
  ctx.beginPath();
  ctx.ellipse(slot.x + slot.w / 2, slot.y + slot.h / 2 + 6 * S, slot.w * 0.5, slot.h * 0.42, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#1c0e05';
  ctx.fill();

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(slot.x + slot.w / 2, slot.y + slot.h / 2 + lift);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  const w = slot.w;
  const h = slot.h;
  const def = LABELS[i];

  roundRect(-w / 2, -h / 2, w, h, 7 * S);
  ctx.fillStyle = '#f2e8cf';
  ctx.fill();
  ctx.strokeStyle = '#d8c9a6';
  ctx.lineWidth = 1;
  ctx.stroke();

  // lithograph misregistration pass, then clean inner borders
  ctx.save();
  roundRect(-w / 2 + 5 * S, -h / 2 + 5 * S, w - 10 * S, h - 10 * S, 5 * S);
  ctx.clip();
  ctx.globalAlpha = alpha * 0.9;
  ctx.fillStyle = halftone;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.restore();
  ctx.globalAlpha = alpha * 0.45;
  ctx.strokeStyle = def.tint;
  ctx.lineWidth = 1.6;
  roundRect(-w / 2 + 5 * S + 1.5, -h / 2 + 5 * S - 1, w - 10 * S, h - 10 * S, 5 * S);
  ctx.stroke();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = def.tint;
  ctx.lineWidth = 2;
  roundRect(-w / 2 + 6 * S, -h / 2 + 6 * S, w - 12 * S, h - 12 * S, 5 * S);
  ctx.stroke();
  ctx.strokeStyle = '#2c4a63';
  ctx.lineWidth = 1.1;
  roundRect(-w / 2 + 10 * S, -h / 2 + 10 * S, w - 20 * S, h - 20 * S, 4 * S);
  ctx.stroke();

  // motif, hotel line, city, year
  MOTIFS[def.motif](-w / 2 + 16 * S, -h / 2 + 15 * S, w - 32 * S, h * 0.34, def.tint);
  ctx.textAlign = 'center';
  ctx.fillStyle = def.tint;
  ctx.font = `600 ${Math.round(8 * S)}px Inter, sans-serif`;
  ctx.fillText('G R A N D   H O T E L', 0, -h / 2 + h * 0.6);
  ctx.fillStyle = '#2e2418';
  ctx.font = `600 ${Math.round(15 * S)}px Lora, Georgia, serif`;
  ctx.fillText(def.city, 0, -h / 2 + h * 0.78);
  ctx.fillStyle = '#6b5a3c';
  ctx.font = `500 ${Math.round(9 * S)}px Inter, sans-serif`;
  ctx.fillText(def.year, 0, -h / 2 + h * 0.93);
  ctx.textAlign = 'left';
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawChart(slide) {
  const cw = W * 0.29;
  const ch = 148 * S;
  const cx = trunk.x + trunk.w * 0.335;
  const cy = trunk.y + trunk.h - ch + slide * 114 * S;

  ctx.save();
  ctx.translate(cx, cy);
  roundRect(0, 0, cw, ch, 6 * S);
  ctx.fillStyle = '#efe4c8';
  ctx.fill();
  ctx.strokeStyle = '#2c4a63';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(44, 74, 99, 0.5)';
  ctx.lineWidth = 1;
  roundRect(5 * S, 5 * S, cw - 10 * S, ch - 10 * S, 4 * S);
  ctx.stroke();
  // fold creases
  ctx.strokeStyle = 'rgba(90, 70, 40, 0.18)';
  ctx.lineWidth = 1.4;
  for (const fx of [0.33, 0.66]) {
    ctx.beginPath();
    ctx.moveTo(cw * fx, 4 * S);
    ctx.lineTo(cw * fx, ch - 4 * S);
    ctx.stroke();
  }

  // the year's route
  const ports = [
    ['LIVERPOOL', 0.11, 0.66, 1],
    ['CAIRO', 0.315, 0.42, -1],
    ['KYOTO', 0.53, 0.7, 1],
    ['RIO', 0.735, 0.44, -1],
    ['HOME', 0.9, 0.62, 1],
  ];
  ctx.strokeStyle = '#a8432a';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([6 * S, 5 * S]);
  ctx.beginPath();
  for (let k = 0; k < ports.length - 1; k++) {
    const ax = cw * ports[k][1];
    const ay = ch * ports[k][2];
    const bx = cw * ports[k + 1][1];
    const by = ch * ports[k + 1][2];
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + (k % 2 ? 16 : -16) * S, bx, by);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = `italic 500 ${Math.round(10 * S)}px Lora, Georgia, serif`;
  ctx.textAlign = 'center';
  for (const [name, fx, fy, side] of ports) {
    const px = cw * fx;
    const py = ch * fy;
    ctx.beginPath();
    ctx.arc(px, py, 4 * S, 0, Math.PI * 2);
    ctx.fillStyle = '#a8432a';
    ctx.fill();
    ctx.strokeStyle = '#efe4c8';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#2e2418';
    ctx.fillText(name, px, py + side * (10 * S) + (side > 0 ? 8 * S : -4 * S));
  }
  ctx.font = `500 ${Math.round(10 * S)}px Inter, sans-serif`;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#6b5a3c';
  ctx.fillText('S.S. ARDEN CASTLE · 1933', cw - 12 * S, ch - 10 * S);
  ctx.textAlign = 'left';
  ctx.restore();
}

let lastCount = '';
let lastStatus = '';

function draw(p) {
  ctx.fillStyle = '#14191e';
  ctx.fillRect(0, 0, W, H);
  const vig = ctx.createRadialGradient(W * 0.55, H * 0.4, H * 0.2, W * 0.55, H * 0.5, Math.max(W, H) * 0.75);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(0, 0, 0, 0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  // floor shadow
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.ellipse(trunk.x + trunk.w / 2, trunk.y + trunk.h + 16 * S, trunk.w * 0.54, 22 * S, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#05070a';
  ctx.fill();
  ctx.globalAlpha = 1;

  // folded route chart, sliding out from beneath the trunk
  if (p > CHART_FROM) {
    drawChart(smoother(clamp01((p - CHART_FROM) / (1 - CHART_FROM))));
  }

  drawTrunk();
  for (let i = 0; i < LABELS.length; i++) drawLabel(i, p);

  // readouts derived from the drawn state
  let landed = 0;
  let flying = -1;
  for (let i = 0; i < LAND_AT.length; i++) {
    if (p >= LAND_AT[i] + FLIGHT) landed = i + 1;
    if (p >= LAND_AT[i] && p < LAND_AT[i] + FLIGHT) flying = i;
  }
  const count = `${String(landed).padStart(2, '0')} / 08`;
  const status = flying >= 0
    ? `LANDING · ${LABELS[flying].city}`
    : landed === LABELS.length ? 'VOYAGE COMPLETE' : 'HOLDING STEAM';
  if (count !== lastCount) {
    countEl.textContent = count;
    lastCount = count;
  }
  if (status !== lastStatus) {
    statusEl.textContent = status;
    lastStatus = status;
  }
}

function frame() {
  draw(state.p);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
