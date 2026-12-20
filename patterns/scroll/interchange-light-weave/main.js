/**
 * Interchange light weave. A stack interchange is drawn on canvas as one long exposure that
 * is a pure function of scroll progress: dusk leaves short headlamp sparks on the ramps, the
 * dash length grows until every lane merges into a continuous ribbon, and in the last
 * stretch the crossings fuse into knots of light on a night ground. A soft ground panel
 * under the copy keeps the roads and ribbons from running behind the text.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PATHS = [
  // pts: Catmull-Rom control points, normalised; dusk: trail brightness at the first stop;
  // win: [from, to] scroll progress over which the path fills to full traffic.
  { pts: [[-0.06, 0.5], [0.22, 0.465], [0.5, 0.5], [0.78, 0.535], [1.06, 0.5]], width: 30, dusk: 0.55, win: [0, 0.18] },
  { pts: [[0.47, -0.06], [0.485, 0.22], [0.5, 0.5], [0.515, 0.78], [0.53, 1.06]], width: 30, dusk: 0.42, win: [0, 0.18] },
  { pts: [[0.24, 0.5], [0.34, 0.34], [0.46, 0.2], [0.5, 0.07]], width: 15, dusk: 0.28, win: [0.02, 0.3] },
  { pts: [[0.52, 0.06], [0.6, 0.18], [0.75, 0.32], [0.85, 0.465]], width: 15, dusk: 0.16, win: [0.06, 0.36] },
  { pts: [[0.84, 0.535], [0.74, 0.72], [0.58, 0.86], [0.5, 0.95]], width: 15, dusk: 0, win: [0.14, 0.46] },
  { pts: [[0.49, 0.95], [0.4, 0.82], [0.25, 0.68], [0.16, 0.53]], width: 15, dusk: 0, win: [0.2, 0.52] },
  { pts: [[0.03, 0.74], [0.26, 0.6], [0.44, 0.42], [0.6, 0.14]], width: 13, dusk: 0, win: [0.24, 0.6] },
  { pts: [[0.97, 0.26], [0.74, 0.4], [0.56, 0.58], [0.4, 0.86]], width: 13, dusk: 0, win: [0.3, 0.66] },
  { pts: [[0.97, 0.5], [0.8, 0.58], [0.66, 0.64], [0.52, 0.72]], width: 14, dusk: 0, win: [0.55, 0.9] },
];
const PARKS = [[0.2, 0.2, 0.17, 0.13], [0.78, 0.78, 0.15, 0.12], [0.87, 0.16, 0.1, 0.09]];
const BLOOMS = [ // [x, y, radius] normalised, measured on the roads' crossings; the knot at the centre is the brightest
  [0.5, 0.5, 0.125], [0.611, 0.517, 0.06], [0.786, 0.367, 0.055], [0.823, 0.569, 0.05],
  [0.587, 0.164, 0.05], [0.523, 0.923, 0.055], [0.509, 0.66, 0.055], [0.925, 0.522, 0.045],
  [0.413, 0.836, 0.045],
];
const BLOOM_AT = 0.86; // scroll progress where the knots begin to fuse
const DASH_MIN = 16; // dash length at dusk: one car long
const DASH_MAX = 3200; // dash length at full exposure, long enough to merge into ribbons
const GAP_BASE = 30;
const CLOCK_RANGE = [19 * 60 + 42, 23 * 60 + 58];
const EXPOSURE_MIN = 24;
const EXPOSURE_MAX = 240;
const GROUND_DAY = [34, 32, 36];
const GROUND_NIGHT = [7, 9, 13];
const ASPHALT_DAY = [48, 46, 50];
const ASPHALT_NIGHT = [13, 16, 21];
const WHITE = '#fff6dd';
const RED = '#ff3b2f';
const PASSES = [
  { w: 12, a: 0.12 },
  { w: 5, a: 0.4 },
  { w: 2.2, a: 1 },
];
const VEIL_FEATHER = [ // [edge pad, alpha]; layered so the copy panel feathers into the ground
  [76, 0.2], [58, 0.26], [42, 0.32], [28, 0.38], [16, 0.45], [6, 1],
];
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const clockEl = document.querySelector('[data-clock]');
const expoEl = document.querySelector('[data-expo]');
const copyEl = document.querySelector('.copy');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const clamp01 = (t) => Math.max(0, Math.min(1, t));
const smooth = (t) => { const u = clamp01(t); return u * u * (3 - 2 * u); };
const frac = (n) => n - Math.floor(n);
const seeded = (i) => frac(Math.abs(Math.sin(i * 127.1 + 311.7)) * 43758.5453);

function catmull(points, per) {
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    for (let j = 0; j < per; j++) {
      const t = j / per;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push({
        x: 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        y: 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      });
    }
  }
  out.push({ x: points[points.length - 1][0], y: points[points.length - 1][1] });
  return out;
}

let W = 1;
let H = 1;
let paths = [];
let blocks = [];
let lamps = [];
let veil = null;
let vignette = null;

function lanePath(pts, off) {
  const p = new Path2D();
  pts.forEach((pt, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    let nx = -(b.y - a.y);
    let ny = b.x - a.x;
    const nl = Math.hypot(nx, ny) || 1;
    nx = (nx / nl) * off;
    ny = (ny / nl) * off;
    if (i === 0) p.moveTo(pt.x + nx, pt.y + ny); else p.lineTo(pt.x + nx, pt.y + ny);
  });
  return p;
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  paths = PATHS.map((def) => {
    const pts = catmull(def.pts.map(([x, y]) => [x * W, y * H]), 20);
    return {
      def,
      road: lanePath(pts, 0),
      white: lanePath(pts, def.width * 0.32),
      red: lanePath(pts, -def.width * 0.32),
      whiteIn: lanePath(pts, def.width * 0.15),
      redIn: lanePath(pts, -def.width * 0.15),
    };
  });
  blocks = [];
  for (let i = 0; i < 44; i++) {
    blocks.push([seeded(i * 3 + 1) * W, seeded(i * 3 + 2) * H, 40 + seeded(i * 3 + 3) * 90, 30 + seeded(i * 5 + 4) * 70]);
  }
  lamps = [];
  for (const index of [0, 1]) {
    const pts = catmull(PATHS[index].pts.map(([x, y]) => [x * W, y * H]), 20);
    for (const f of [0.2, 0.45, 0.7, 0.92]) {
      const pt = pts[Math.floor(f * (pts.length - 1))];
      const g = ctx.createRadialGradient(pt.x, pt.y, 4, pt.x, pt.y, 90);
      g.addColorStop(0, 'rgba(255,190,110,0.16)');
      g.addColorStop(1, 'rgba(255,190,110,0)');
      lamps.push(g);
    }
  }
  const box = copyEl.getBoundingClientRect();
  const vx = Math.max(0, box.left - 96); // the panel bleeds off the left screen edge so no trail stub pokes out beside the copy
  veil = { x: vx, y: box.top, w: box.right - vx, h: box.height };
  vignette = ctx.createRadialGradient(W * 0.5, H * 0.45, Math.min(W, H) * 0.25, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
  vignette.addColorStop(0, 'rgba(4,6,9,0)');
  vignette.addColorStop(1, 'rgba(4,6,9,0.55)');
}

function draw(p) {
  const amb = smooth(p);
  const boost = 1 + 0.75 * smooth((p - 0.5) / 0.5); // the exposure keeps accumulating
  const thicken = 1 + 0.5 * smooth((p - 0.5) / 0.5); // the ribbons fatten toward full night
  const late = smooth((p - 0.55) / 0.35); // inner lanes only once the exposure is nearly full
  const mix = (day, night) => Math.round(day + (night - day) * amb);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = `rgb(${mix(GROUND_DAY[0], GROUND_NIGHT[0])},${mix(GROUND_DAY[1], GROUND_NIGHT[1])},${mix(GROUND_DAY[2], GROUND_NIGHT[2])})`;
  ctx.fillRect(0, 0, W, H);

  // Parks, then the dim city blocks around the junction.
  ctx.fillStyle = `rgb(${mix(38, 11)},${mix(44, 15)},${mix(31, 12)})`;
  for (const [nx, ny, rx, ry] of PARKS) {
    ctx.beginPath();
    ctx.ellipse(nx * W, ny * H, rx * W, ry * H, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (const [bx, by, bw, bh] of blocks) ctx.fillRect(bx, by, bw, bh);

  // Street lamps hold the dusk and die out as night falls.
  const lampAlpha = Math.max(0, 1 - amb * 1.5);
  if (lampAlpha > 0.02) {
    ctx.globalAlpha = lampAlpha;
    for (const g of lamps) {
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.globalAlpha = 1;
  }

  // The roads: dark casing on dark asphalt, fainter by the stop.
  for (const path of paths) {
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = path.def.width + 5;
    ctx.stroke(path.road);
    ctx.strokeStyle = `rgb(${mix(ASPHALT_DAY[0], ASPHALT_NIGHT[0])},${mix(ASPHALT_DAY[1], ASPHALT_NIGHT[1])},${mix(ASPHALT_DAY[2], ASPHALT_NIGHT[2])})`;
    ctx.lineWidth = path.def.width;
    ctx.stroke(path.road);
  }

  // The exposure: dash length grows with the scroll until lanes merge into ribbons.
  const dashLen = DASH_MIN + (DASH_MAX - DASH_MIN) * p * p;
  const gap = Math.max(3, GAP_BASE * (1 - p * 0.9));
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  paths.forEach((path, i) => {
    const act = smooth((p - path.def.win[0]) / (path.def.win[1] - path.def.win[0]));
    const bright = path.def.dusk + (1 - path.def.dusk) * act;
    if (bright < 0.02) return;
    const scale = path.def.width / 15;
    for (const pass of PASSES) {
      ctx.setLineDash([dashLen, gap]);
      ctx.lineWidth = pass.w * scale * thicken;
      ctx.globalAlpha = Math.min(1, pass.a * bright * boost);
      ctx.strokeStyle = WHITE;
      ctx.lineDashOffset = i * 17;
      ctx.stroke(path.white);
      ctx.globalAlpha = Math.min(1, pass.a * bright * 0.85 * boost);
      ctx.strokeStyle = RED;
      ctx.lineDashOffset = i * 17 + 13;
      ctx.stroke(path.red);
    }
    if (late > 0.02) { // at full exposure every lane is traced, not just the outer two
      for (const pass of PASSES) {
        ctx.setLineDash([dashLen, gap]);
        ctx.lineWidth = pass.w * scale * 0.7 * thicken;
        ctx.globalAlpha = Math.min(1, pass.a * bright * boost * late * 0.8);
        ctx.strokeStyle = WHITE;
        ctx.lineDashOffset = i * 17 + 7;
        ctx.stroke(path.whiteIn);
        ctx.globalAlpha = Math.min(1, pass.a * bright * 0.85 * boost * late * 0.8);
        ctx.strokeStyle = RED;
        ctx.lineDashOffset = i * 17 + 19;
        ctx.stroke(path.redIn);
      }
    }
  });

  // The knot: in the last stretch the crossings fuse into blooms of light.
  const ba = smooth((p - BLOOM_AT) / (1 - BLOOM_AT));
  if (ba > 0) {
    ctx.globalAlpha = 1;
    BLOOMS.forEach(([bx, by, br], bi) => {
      const x = bx * W;
      const y = by * H;
      const r = br * H * (0.7 + 0.3 * ba);
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, `rgba(255,248,230,${0.9 * ba})`);
      g.addColorStop(0.35, `rgba(255,120,80,${0.5 * ba})`);
      g.addColorStop(1, 'rgba(255,60,40,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      if (bi === 0) { // the knot at the centre burns brightest, with a white core
        const c = ctx.createRadialGradient(x, y, 1, x, y, r * 0.5);
        c.addColorStop(0, `rgba(255,253,244,${0.95 * ba})`);
        c.addColorStop(0.4, `rgba(255,190,150,${0.55 * ba})`);
        c.addColorStop(1, 'rgba(255,120,80,0)');
        ctx.fillStyle = c;
        ctx.fillRect(x - r * 0.5, y - r * 0.5, r, r);
      }
    });
  }
  ctx.setLineDash([]);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  // Clean ground under the copy: a soft panel in the page's own colours holds the
  // roads and ribbons back so the copy never sits on the drawing.
  if (veil) {
    const panel = `rgb(${Math.round(mix(GROUND_DAY[0], GROUND_NIGHT[0]) * 0.82)},${Math.round(mix(GROUND_DAY[1], GROUND_NIGHT[1]) * 0.82)},${Math.round(mix(GROUND_DAY[2], GROUND_NIGHT[2]) * 0.82)})`;
    ctx.fillStyle = panel;
    for (const [pad, a] of VEIL_FEATHER) {
      ctx.globalAlpha = a;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(veil.x - pad, veil.y - pad, veil.w + pad * 2, veil.h + pad * 2, 16 + pad * 0.35);
      else ctx.rect(veil.x - pad, veil.y - pad, veil.w + pad * 2, veil.h + pad * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Readouts ride on the same progress the picture shows.
  const minutes = Math.round(CLOCK_RANGE[0] + (CLOCK_RANGE[1] - CLOCK_RANGE[0]) * p);
  if (clockEl) {
    clockEl.textContent = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  }
  if (expoEl) expoEl.textContent = `${Math.round(EXPOSURE_MIN + (EXPOSURE_MAX - EXPOSURE_MIN) * p)} S`;

  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
}

const state = { p: 0 };
const timeline = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: 0.8 },
  onUpdate() { draw(state.p); },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);

window.addEventListener('resize', () => {
  layout();
  draw(state.p);
});
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => { layout(); draw(state.p); }); // re-measure the copy panel once the real fonts are in
}
layout();
draw(0);
