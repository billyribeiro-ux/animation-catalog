/**
 * Exploded axonometric assembly.
 *
 * Scroll scrubs an axonometric turntable through its assembly sequence: at progress 0 the
 * machine is seated, scrolling lifts each layer along its explode vector in order — feet,
 * plinth, motor, platter, slipmat, spindle, tonearm, counterweight, dust cover — each with
 * a callout that fades in once the part is on its way. Every frame is a pure function of
 * progress, so reversing the scroll reassembles the machine part by part.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ISO_X = 0.866; // axonometric x foreshortening
const ISO_Y = 0.5; // axonometric ground foreshortening
const SEPARATION = 0.3; // progress window each part takes to reach full separation
const LABEL_AT = 0.3; // separation at which a part's callout starts appearing
const INK = '#262e38';
const ACCENT = '#b8451a';
const TOP_FILL = '#f9f5ec';
const X_FILL = '#e3dccb';
const Y_FILL = '#cdc4ae';
// Parts of the deck in assembly order: geometry, explode vector and stagger start.
const PARTS = [
  { name: 'ISOLATION FEET', no: '01', kind: 'feet', r: 15, h: 14, explode: [0, 0, -70], s: 0.03, dir: [-1, 0.4] },
  { name: 'PLINTH', no: '02', kind: 'box', size: [420, 320, 56], pos: [0, 0, 42], explode: [0, 0, 40], s: 0.1, dir: [-1, 0.75] },
  { name: 'DRIVE MOTOR', no: '03', kind: 'box', size: [96, 72, 54], pos: [118, -84, 97], explode: [175, 55, 130], s: 0.17, dir: [1, 0.3] },
  { name: 'PLATTER', no: '04', kind: 'cyl', r: 148, h: 26, pos: [0, 0, 70], explode: [0, 0, 215], s: 0.24, dir: [1, 0.05], tint: '#e6c99b' },
  { name: 'SLIPMAT', no: '05', kind: 'cyl', r: 134, h: 5, pos: [0, 0, 96], explode: [0, 0, 300], s: 0.31, dir: [1, -0.3], tint: '#c05a32' },
  { name: 'SPINDLE', no: '06', kind: 'cyl', r: 7, h: 30, pos: [0, 0, 96], explode: [0, 0, 385], s: 0.38, dir: [0.35, -1], tint: '#d9d5c9' },
  { name: 'TONEARM BASE', no: '07', kind: 'cyl', r: 26, h: 36, pos: [-152, -108, 70], explode: [-135, -75, 160], s: 0.45, dir: [-1, -0.1] },
  { name: 'ARM TUBE', no: '08', kind: 'box', size: [215, 13, 13], pos: [-52, -74, 108], explode: [-95, -38, 265], s: 0.52, dir: [-0.5, -1] },
  { name: 'COUNTERWEIGHT', no: '09', kind: 'cyl', r: 21, h: 26, pos: [-168, -88, 95], explode: [-165, -60, 265], s: 0.59, dir: [-1, -0.4], tint: '#c9c2b0' },
  { name: 'DUST COVER', no: '10', kind: 'box', size: [440, 340, 7], pos: [0, 0, 133], explode: [0, 0, 520], s: 0.66, dir: [0.55, -1], glass: true },
];
const STAGES = [
  ['Seated', 0], ['Cover off', 0.14], ['Platter lift', 0.34], ['Arm & motor', 0.56], ['Full breakdown', 0.8],
];
// ----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stageEl = document.querySelector('[data-stage]');
const fillEl = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const state = { p: 0 };
let width = 1;
let height = 1;
let u = 1;
let ox = 0;
let oy = 0;
let lastStage = '';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function layout() {
  width = Math.max(1, canvas.clientWidth);
  height = Math.max(1, canvas.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.4, Math.min(1.25, Math.min((width * 0.78) / 950, (height * 0.74) / 900)));
  ox = width * 0.62;
  oy = height * 0.66;
}

const project = (x, y, z) => [ox + (x - y) * ISO_X * u, oy + (x + y) * ISO_Y * u - z * u];

// World position of a part at the current progress: its seat plus the explode vector.
function worldPos(part, p) {
  const ease = smooth(part.s, part.s + SEPARATION, p);
  if (part.kind === 'feet') return [0, 0, 0, ease];
  const [px, py, pz] = part.pos;
  const [ex, ey, ez] = part.explode;
  return [px + ex * ease, py + ey * ease, pz + ez * ease, ease];
}

function fillFace(points, color, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], index) => (index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
}

function strokeFace(points, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  points.forEach(([x, y], index) => (index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function shade(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * 0.88);
  const g = Math.round(((n >> 8) & 255) * 0.88);
  const b = Math.round((n & 255) * 0.88);
  return `rgb(${r}, ${g}, ${b})`;
}

// One axonometric cylinder: side wall plus elliptical top, standing on zBase.
function drawCyl(cx, cy, zBase, r, h, topColor) {
  const rx = r * u;
  const ry = r * ISO_Y * u;
  const [sx, cyTop] = project(cx, cy, zBase + h);
  const [, cyBot] = project(cx, cy, zBase);
  ctx.fillStyle = shade(topColor);
  ctx.beginPath();
  ctx.moveTo(sx - rx, cyTop);
  ctx.lineTo(sx - rx, cyBot);
  ctx.ellipse(sx, cyBot, rx, ry, 0, Math.PI, 0, true);
  ctx.lineTo(sx + rx, cyTop);
  ctx.ellipse(sx, cyTop, rx, ry, 0, 0, Math.PI, false);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = topColor;
  ctx.beginPath();
  ctx.ellipse(sx, cyTop, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  return [sx, cyTop];
}

function drawBox(part, p) {
  const [wx, wy, wz, ease] = worldPos(part, p);
  const [sx, sy, sz] = part.size;
  const x0 = wx - sx / 2;
  const x1 = wx + sx / 2;
  const y0 = wy - sy / 2;
  const y1 = wy + sy / 2;
  const z0 = wz - sz / 2;
  const z1 = wz + sz / 2;
  const alpha = part.glass ? 0.5 : 1;
  const A = project(x1, y1, z1);
  const B = project(x0, y1, z1);
  const C = project(x0, y0, z1);
  const D = project(x1, y0, z1);
  const E = project(x1, y1, z0);
  const F = project(x0, y1, z0);
  const G = project(x0, y0, z0);
  const H = project(x1, y0, z0);

  fillFace([A, B, C, D], part.tint || TOP_FILL, alpha);
  fillFace([D, A, E, H], X_FILL, alpha);
  fillFace([B, A, E, F], Y_FILL, alpha);
  strokeFace([A, B, C, D], alpha);
  strokeFace([D, A, E, H], alpha);
  strokeFace([B, A, E, F], alpha);
  return { anchor: [wx, wy, z1], ease };
}

function drawCylinder(part, p) {
  const [wx, wy, wz, ease] = worldPos(part, p);
  drawCyl(wx, wy, wz, part.r, part.h, part.tint || TOP_FILL);
  return { anchor: [wx, wy, wz + part.h], ease };
}

function drawFeet(part, p) {
  const ease = smooth(part.s, part.s + SEPARATION, p);
  const zBase = part.explode[2] * ease; // feet drop below the plinth line
  for (const [fx, fy] of [[-178, -128], [178, -128], [-178, 128], [178, 128]]) {
    drawCyl(fx, fy, zBase, part.r, part.h, TOP_FILL);
  }
  return { anchor: [178, -128, zBase + part.h], ease };
}

function drawLabel(part, anchor, ease) {
  const alpha = smooth(LABEL_AT, LABEL_AT + 0.4, ease);
  if (alpha <= 0.01) return;
  const [ax, ay] = project(anchor[0], anchor[1], anchor[2]);
  const len = Math.hypot(part.dir[0], part.dir[1]) || 1;
  const dx = part.dir[0] / len;
  const dy = part.dir[1] / len;
  const reach = 60 + 120 * ease;
  let lx = ax + dx * reach;
  let ly = ay + dy * reach;

  ctx.font = '600 11px "Inter Var"';
  const number = part.no;
  const name = part.name;
  const numW = ctx.measureText(`${number}  `).width;
  const nameW = ctx.measureText(name).width;
  const total = numW + nameW;
  const align = dx >= 0 ? 'left' : 'right';
  if (align === 'left') lx = Math.min(lx, width - total - 22);
  else lx = Math.max(lx, total + 22);
  ly = Math.max(26, Math.min(height - 26, ly));
  const textX = align === 'left' ? lx : lx - total;

  ctx.globalAlpha = alpha;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(ax, ay, 2.4, 0, Math.PI * 2);
  ctx.fill();
  const capX = lx + (align === 'left' ? -7 : 7);
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(capX, ly);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(capX, ly, 2.8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = ACCENT;
  ctx.fillText(number, textX, ly);
  ctx.fillStyle = INK;
  ctx.fillText(name, textX + numW, ly);
  ctx.textBaseline = 'alphabetic';
  ctx.globalAlpha = 1;
}

function draw(p) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#f1ecdf';
  ctx.fillRect(0, 0, width, height);

  // Ground shadow under the whole machine, spreading as it breaks down.
  const [gx, gy] = project(0, 0, 0);
  const shadowR = 260 * u * (1 + p * 0.35);
  const shadow = ctx.createRadialGradient(gx, gy, 10, gx, gy, shadowR);
  shadow.addColorStop(0, 'rgba(38, 46, 56, 0.15)');
  shadow.addColorStop(1, 'rgba(38, 46, 56, 0)');
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.ellipse(gx, gy, shadowR, shadowR * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  // Painter's order: far to near along the view axis.
  const ordered = PARTS.map((part) => ({ part, world: worldPos(part, p) })).sort(
    (a, b) => a.world[0] + a.world[1] + a.world[2] - (b.world[0] + b.world[1] + b.world[2])
  );

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  for (const { part, world } of ordered) {
    // A small drop shadow under each part sells the float.
    const [sx, sy] = project(world[0] + 14, world[1] - 10, 0);
    const extent = part.kind === 'box' ? Math.max(part.size[0], part.size[1]) * 0.32 : part.r * 1.1;
    ctx.fillStyle = 'rgba(38, 46, 56, 0.07)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, extent * u, extent * ISO_Y * u, 0, 0, Math.PI * 2);
    ctx.fill();

    const drawn = part.kind === 'box' ? drawBox(part, p) : part.kind === 'cyl' ? drawCylinder(part, p) : drawFeet(part, p);
    drawLabel(part, drawn.anchor, drawn.ease);
  }
}

function updateReadout(p) {
  let stage = STAGES[0][0];
  for (const [label, at] of STAGES) if (p >= at) stage = label;
  if (stage !== lastStage) {
    lastStage = stage;
    stageEl.textContent = stage;
  }
  gsap.set(fillEl, { scaleX: p });
}

await document.fonts.load('600 11px "Inter Var"');

new ResizeObserver(layout).observe(canvas.parentElement);
layout();

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  scrub: true,
  onUpdate(self) {
    state.p = self.progress;
    updateReadout(self.progress);
  },
});
updateReadout(state.p);

function frame() {
  draw(state.p);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
