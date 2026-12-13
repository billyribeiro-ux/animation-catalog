/**
 * Isochrone reach rings. A rotated street grid, a river and two parks are drawn on canvas;
 * scroll scrubs one timeline whose progress expands three travel-time rings outward from a
 * pinned civic center. Street chunks inside the reaching frontier ink in while the far map
 * keeps its pale wash, minute labels ride each frontier, and the legend swatches fill as
 * the ten, twenty and thirty minute rings complete.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ORIGIN = { x: 0.66, y: 0.52 }; // civic center, as a fraction of the viewport
const RINGS = [
  { radius: 105, from: 0.0, to: 0.15, start: 60, band: 'rgba(198, 84, 32, 0.26)', line: 'rgba(166, 62, 22, 0.62)', label: '10 MIN' },
  { radius: 205, from: 0.16, to: 0.6, start: 0, band: 'rgba(226, 148, 44, 0.18)', line: 'rgba(166, 62, 22, 0.55)', label: '20 MIN' },
  { radius: 300, from: 0.58, to: 0.94, start: 0, band: 'rgba(235, 190, 96, 0.15)', line: 'rgba(166, 62, 22, 0.5)', label: '30 MIN' },
];
const GRID_ANGLE = -0.21; // radians the street grid is rotated
const STREET_SPACING = 60; // design px between streets at 720p
const STREET_CHUNK = 92; // design px per colourable street chunk
const SCRUB = 0.7; // seconds the map lags behind the scroll
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const minsEl = document.querySelector('[data-mins]');
const barEl = document.querySelector('[data-bar]');
const swatches = [...document.querySelectorAll('[data-sw]')];

let W = 1;
let H = 1;
let s = 1;
let streets = [];
let river = null;
let parks = [];

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  s = H / 720;

  // Two families of streets, each split into short chunks the frontier can colour one by one.
  streets = [];
  const ca = Math.cos(GRID_ANGLE);
  const sa = Math.sin(GRID_ANGLE);
  const span = W + H;
  for (let family = 0; family < 2; family++) {
    const dx = family ? -sa : ca;
    const dy = family ? ca : sa;
    const nx = family ? ca : -sa;
    const ny = family ? sa : ca;
    const lines = Math.ceil(span / (STREET_SPACING * s) / 2);
    for (let k = -lines; k <= lines; k++) {
      const bx = W / 2 + nx * k * STREET_SPACING * s;
      const by = H / 2 + ny * k * STREET_SPACING * s;
      const major = ((k % 4) + 4) % 4 === 0;
      for (let t = -span / 2; t < span / 2; t += STREET_CHUNK * s) {
        const x1 = bx + dx * t;
        const y1 = by + dy * t;
        const x2 = bx + dx * (t + STREET_CHUNK * s);
        const y2 = by + dy * (t + STREET_CHUNK * s);
        streets.push({ x1, y1, x2, y2, major, mx: (x1 + x2) / 2, my: (y1 + y2) / 2 });
      }
    }
  }
  river = { x: -60, y: H * 0.1, cx: W * 0.36, cy: H * 0.34, x2: W + 60, y2: H * 0.14 };
  parks = [
    { x: W * 0.78, y: H * 0.74, w: 150 * s, h: 92 * s },
    { x: W * 0.48, y: H * 0.15, w: 120 * s, h: 78 * s },
  ];
}

function ringRadius(ring, p) {
  const t = clamp01((p - ring.from) / (ring.to - ring.from));
  return ring.start + (ring.radius - ring.start) * smooth(t);
}

function chip(text, x, y, dot) {
  ctx.font = `700 ${Math.round(11 * s)}px "Inter Var", sans-serif`;
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(text).width;
  const pw = tw + (dot ? 28 : 20) * s;
  const ph = 22 * s;
  ctx.beginPath();
  ctx.roundRect(x - pw / 2, y - ph / 2, pw, ph, ph / 2);
  ctx.fillStyle = 'rgba(246, 242, 232, 0.95)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(38, 35, 26, 0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();
  if (dot) {
    ctx.fillStyle = dot;
    ctx.beginPath();
    ctx.arc(x - pw / 2 + 13 * s, y, 4 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#26231a';
  ctx.fillText(text, x - pw / 2 + (dot ? 23 : 10) * s, y + 0.5);
}

function draw(p) {
  const o = { x: ORIGIN.x * W, y: ORIGIN.y * H };
  const radii = RINGS.map((ring) => ringRadius(ring, p));
  const frontier = Math.max(...radii) * s;

  ctx.fillStyle = '#f4efe3';
  ctx.fillRect(0, 0, W, H);

  // River, then parks, then the street grid.
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(river.x, river.y);
  ctx.quadraticCurveTo(river.cx, river.cy, river.x2, river.y2);
  ctx.lineWidth = 30 * s;
  ctx.strokeStyle = 'rgba(151, 176, 166, 0.5)';
  ctx.stroke();
  ctx.lineWidth = 1.5 * s;
  ctx.strokeStyle = 'rgba(108, 138, 126, 0.45)';
  ctx.stroke();
  for (const park of parks) {
    ctx.save();
    ctx.translate(park.x, park.y);
    ctx.rotate(GRID_ANGLE);
    ctx.beginPath();
    ctx.roundRect(-park.w / 2, -park.h / 2, park.w, park.h, 14 * s);
    ctx.fillStyle = 'rgba(122, 140, 92, 0.3)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(90, 105, 66, 0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
  ctx.lineCap = 'butt';
  for (const seg of streets) {
    const d = Math.hypot(seg.mx - o.x, seg.my - o.y);
    const near = smooth(clamp01((frontier + 46 * s - d) / (120 * s)));
    const cr = 150 + (52 - 150) * near;
    const cg = 142 + (48 - 142) * near;
    const cb = 122 + (36 - 122) * near;
    ctx.strokeStyle = `rgba(${cr | 0}, ${cg | 0}, ${cb | 0}, ${(0.55 + 0.37 * near).toFixed(3)})`;
    ctx.lineWidth = (seg.major ? 2.1 : 1.1) * s;
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1);
    ctx.lineTo(seg.x2, seg.y2);
    ctx.stroke();
  }

  // Gradient plan: band fills outermost first, each ring stroked as it grows.
  for (let i = RINGS.length - 1; i >= 0; i--) {
    const ring = RINGS[i];
    if (radii[i] < 2) continue;
    const t = clamp01((p - ring.from) / (ring.to - ring.from));
    const r = radii[i] * s;
    ctx.globalAlpha = smooth(t);
    ctx.beginPath();
    ctx.arc(o.x, o.y, r, 0, Math.PI * 2);
    ctx.fillStyle = ring.band;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(o.x, o.y, r, 0, Math.PI * 2);
    ctx.strokeStyle = ring.line;
    ctx.lineWidth = 1.6 * s;
    ctx.stroke();
  }

  // Minute labels riding each frontier, up the north-east diagonal.
  const dir = { x: 0.64, y: -0.77 };
  const dots = ['rgba(166, 62, 22, 0.9)', 'rgba(196, 118, 30, 0.9)', 'rgba(206, 158, 52, 0.95)'];
  RINGS.forEach((ring, i) => {
    if (radii[i] < 30) return;
    chip(ring.label, o.x + dir.x * radii[i] * s, o.y + dir.y * radii[i] * s, dots[i]);
  });

  // The pinned civic center.
  ctx.beginPath();
  ctx.arc(o.x, o.y, 9 * s, 0, Math.PI * 2);
  ctx.fillStyle = '#c14a1d';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(o.x, o.y, 15 * s, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(193, 74, 29, 0.6)';
  ctx.lineWidth = 1.5 * s;
  ctx.stroke();
  chip('CIVIC CENTER', o.x, o.y + 38 * s, '#c14a1d');

  // Readouts: minutes reached, progress rail, legend swatches.
  minsEl.textContent = String(Math.round(30 * p)).padStart(2, '0');
  barEl.style.transform = `scaleX(${p})`;
  RINGS.forEach((ring, i) => {
    if (!swatches[i]) return;
    swatches[i].style.opacity = smooth(clamp01((p - ring.from) / (ring.to - ring.from))).toFixed(3);
  });
}

const state = { p: 0 };
layout();
draw(0);

gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: { trigger: '[data-run]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  onUpdate: () => draw(state.p),
}).to(state, { p: 1, duration: 1 }, 0);

document.fonts.ready.then(() => draw(state.p));
window.addEventListener('resize', () => {
  layout();
  draw(state.p);
});
