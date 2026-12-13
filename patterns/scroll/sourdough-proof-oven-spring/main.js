/**
 * Sourdough proof → oven spring, scrubbed by scroll.
 *
 * One canvas scene is a pure function of scroll progress: a glass jar proofs its dough past
 * three rubber-band marks, the scene dissolves to a scored boule whose oven spring lifts it
 * inside a glowing oven arch with steam curls, the crust deepens from pale gold to mahogany,
 * and the last stretch cuts a crumb cross-section and sets the slice on the board. A slow
 * flour-dust drift and the steam sway are the only clock-driven motion.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 700;   // scroll track length in viewport heights
const PROOF_END = 0.34; // progress where the jar proof gives way to the shaped boule
const RISE_GAIN = 0.52; // extra dome height oven spring adds
const CUT_START = 0.86; // progress where the crumb cross-section opens
const HOURS = 14;       // what the bake clock reads at the end of the scroll
const DUST_N = 44;      // flour-dust motes drifting through the air
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, v) => {
  const x = clamp01((v - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const SPRING_SPAN = (0.62 - 0.42) / 0.58; // bake fraction the oven spring occupies

// Bake clock: scroll progress → hour of the fourteen.
const HOUR_KEYS = [[0, 0], [PROOF_END, 8], [0.44, 8.8], [0.5, 9.6], [0.62, 10.5], [0.78, 12.3], [CUT_START, 12.9], [1, HOURS]];
function hours(p) {
  for (let i = 1; i < HOUR_KEYS.length; i++) {
    if (p <= HOUR_KEYS[i][0]) {
      const [a, ha] = HOUR_KEYS[i - 1];
      const [b, hb] = HOUR_KEYS[i];
      return ha + (hb - ha) * ((p - a) / (b - a));
    }
  }
  return HOURS;
}
const STAGES = [[0.3, 'Bulk proof'], [0.44, 'Shape & score'], [0.62, 'Oven spring'], [0.86, 'The bake'], [2, 'The cut']];
const stageName = (p) => STAGES.find(([limit]) => p < limit)[1];

// Deterministic detail, computed once: dough speckles, crumb holes, dust motes.
let seed = 41;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const SPECKS = Array.from({ length: 56 }, () => ({ x: rnd(), y: rnd(), r: 1 + rnd() * 1.8, a: 0.1 + rnd() * 0.16 }));
const HOLES = Array.from({ length: 26 }, () => ({
  x: (rnd() * 2 - 1) * 0.72, y: (rnd() * 2 - 1) * 0.6,
  rx: 2.5 + rnd() * rnd() * 17, ry: 2.5 + rnd() * rnd() * 12,
  rot: rnd() * Math.PI, dark: rnd(),
}));
const DUST = Array.from({ length: DUST_N }, () => ({
  x: rnd(), y: rnd(), ph: rnd() * Math.PI * 2, sp: 0.12 + rnd() * 0.3, s: 1.2 + rnd() * 2.2, a: 0.1 + rnd() * 0.2,
}));

const BARK = ['#ecd3a2', '#d99a4e', '#a55a20', '#5e2c12'];
const bark = (k) => {
  const kk = clamp01(k) * 2.999;
  const i = Math.floor(kk);
  return gsap.utils.interpolate(BARK[i], BARK[i + 1], kk - i);
};

const wrap = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const hourEl = document.querySelector('[data-hour]');
const stageEl = document.querySelector('[data-stage]');
const fillEl = document.querySelector('[data-fill]');
document.querySelector('[data-track]').style.height = `${TRACK_VH}vh`;

let W = 1;
let H = 1;
let U = 1;
function layout() {
  W = Math.max(1, wrap.clientWidth);
  H = Math.max(1, wrap.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  U = Math.min(W / 1280, H / 720);
}
new ResizeObserver(layout).observe(wrap);
layout();
document.fonts.load('600 12px "Inter Var"').catch(() => {});

function jarPath(jx, jw, jtop, jh) {
  ctx.beginPath();
  ctx.roundRect(jx - jw / 2, jtop, jw, jh, 26 * U);
}
function doughPath(cx, hw, surfY, dome, bottom) {
  ctx.beginPath();
  ctx.moveTo(cx - hw, bottom);
  ctx.lineTo(cx - hw, surfY + dome * 0.3);
  ctx.quadraticCurveTo(cx - hw * 0.92, surfY - dome * 0.1, cx - hw * 0.35, surfY - dome * 0.6);
  ctx.quadraticCurveTo(cx, surfY - dome * 1.15, cx + hw * 0.35, surfY - dome * 0.6);
  ctx.quadraticCurveTo(cx + hw * 0.92, surfY - dome * 0.1, cx + hw, surfY + dome * 0.3);
  ctx.lineTo(cx + hw, bottom);
  ctx.closePath();
}
function archPath(cx, base, aw, ah) {
  const r = aw / 2;
  ctx.beginPath();
  ctx.moveTo(cx - r, base);
  ctx.lineTo(cx - r, base - ah + r);
  ctx.arc(cx, base - ah + r, r, Math.PI, 0);
  ctx.lineTo(cx + r, base);
  ctx.closePath();
}
function steam(x, y, t) {
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const off = (i - 1) * 44 * U;
    const sway = Math.sin(t * 0.5 + i * 2.1) * 13 * U;
    const h = (150 + i * 34) * U;
    ctx.beginPath();
    ctx.moveTo(x + off, y);
    ctx.bezierCurveTo(x + off - 20 * U, y - h * 0.35, x + off + sway + 24 * U, y - h * 0.62, x + off + sway, y - h);
    ctx.strokeStyle = 'rgba(255, 250, 238, 0.32)';
    ctx.lineWidth = 15 * U;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 250, 238, 0.5)';
    ctx.lineWidth = 7 * U;
    ctx.stroke();
  }
}

function drawJar(cx, counter, p, alpha) {
  const jw = 320 * U;
  const jh = 460 * U;
  const jbase = counter + 6 * U;
  const jtop = jbase - jh;
  const inset = 18 * U;
  const ih = jh - inset * 2;
  const hw = (jw - inset * 2) / 2;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(80, 50, 25, 0.2)';
  ctx.beginPath();
  ctx.ellipse(cx, jbase + 8 * U, jw * 0.58, 14 * U, 0, 0, 7);
  ctx.fill();
  jarPath(cx, jw, jtop, jh);
  ctx.fillStyle = 'rgba(252, 253, 255, 0.4)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(116, 128, 138, 0.55)';
  ctx.lineWidth = 2.5 * U;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 6 * U;
  ctx.beginPath();
  ctx.moveTo(cx - jw / 2 + 14 * U, jtop + 34 * U);
  ctx.lineTo(cx - jw / 2 + 14 * U, jbase - 44 * U);
  ctx.stroke();
  // the dough level climbs past the marks as the proof runs
  const lvl = 0.26 + 0.62 * smooth(0, 1, p / PROOF_END);
  const surfY = jbase - inset - lvl * ih;
  const dome = Math.min(18 + 60 * (lvl - 0.26), Math.max(18, (surfY - jtop - inset) / 1.15)) * U;
  doughPath(cx, hw, surfY, dome, jbase - inset);
  ctx.fillStyle = '#e9cb96';
  ctx.fill();
  ctx.strokeStyle = '#c8a165';
  ctx.lineWidth = 2 * U;
  ctx.stroke();
  ctx.save();
  doughPath(cx, hw, surfY, dome, jbase - inset);
  ctx.clip();
  for (const s of SPECKS) {
    ctx.fillStyle = `rgba(140, 100, 60, ${s.a})`;
    ctx.beginPath();
    ctx.arc(cx - hw + s.x * hw * 2, surfY + s.y * (jbase - inset - surfY), s.r * U, 0, 7);
    ctx.fill();
  }
  ctx.restore();
  // rubber-band marks, each labelled beside the jar
  const bands = [[0.3, 'Mark 1 · start'], [0.52, 'Mark 2 · 1½ ×'], [0.74, 'Mark 3 · 2 ×']];
  ctx.font = `600 ${Math.round(12 * U)}px "Inter Var", Inter, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const xr = cx + jw / 2 + 5 * U;
  for (const [f, label] of bands) {
    const y = jbase - inset - f * ih;
    ctx.strokeStyle = '#a8481f';
    ctx.lineWidth = 7 * U;
    ctx.beginPath();
    ctx.moveTo(cx - jw / 2 - 5 * U, y);
    ctx.lineTo(xr, y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(43, 32, 22, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(xr + 4 * U, y);
    ctx.lineTo(xr + 18 * U, y);
    ctx.stroke();
    ctx.fillStyle = 'rgba(43, 32, 22, 0.72)';
    ctx.fillText(label, xr + 22 * U, y);
  }
  ctx.restore();
}

function drawBloom(cx, by, rx, ry, bloom, barkK) {
  const gap = (2 + 13 * bloom) * U;
  const lip = Math.max(1.5, 3 * U * (0.5 + bloom));
  const sx = cx;
  const sy = by - ry * 0.97;
  const petals = [[-0.9, 0.95], [-0.45, 0.72], [0.05, 0.85], [0.52, 0.78], [0.95, 0.9]];
  for (const [ang, len] of petals) {
    const ex = cx + Math.sin(ang) * rx * len * 0.9;
    const ey = by - Math.cos(ang) * ry * (0.3 + len * 0.62);
    const mx = (sx + ex) / 2 + Math.sin(ang) * 16 * U;
    const my = (sy + ey) / 2 - 10 * U;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.strokeStyle = `rgba(255, 238, 202, ${0.85 - barkK * 0.6})`;
    ctx.lineWidth = gap + lip * 2;
    ctx.stroke();
    ctx.strokeStyle = '#b9834a';
    ctx.lineWidth = gap + lip;
    ctx.stroke();
    ctx.strokeStyle = '#f2e2b8';
    ctx.lineWidth = Math.max(1.5, gap - 2 * U);
    ctx.stroke();
  }
}

function drawCut(cx, by, rx, ry, crust, cut) {
  // the cut face sits inside the loaf silhouette, rimmed with crust
  const frx = (60 + 36 * cut) * U;
  const fryh = ry * 0.44;
  const fry = by - ry * 0.48;
  const fx = cx + rx * 0.28;
  const face = () => {
    ctx.beginPath();
    ctx.ellipse(fx, fry, frx, fryh, -0.1, 0, 7);
  };
  face();
  ctx.strokeStyle = crust;
  ctx.lineWidth = 12 * U;
  ctx.stroke();
  face();
  ctx.fillStyle = '#f1e2ba';
  ctx.fill();
  ctx.strokeStyle = '#c8a165';
  ctx.lineWidth = 2 * U;
  ctx.stroke();
  ctx.save();
  face();
  ctx.clip();
  const dep = ctx.createLinearGradient(fx - frx, 0, fx + frx * 0.2, 0);
  dep.addColorStop(0, 'rgba(60, 30, 10, 0.35)');
  dep.addColorStop(1, 'rgba(60, 30, 10, 0)');
  ctx.fillStyle = dep;
  ctx.fillRect(fx - frx - 4, fry - fryh - 4, frx * 1.35, fryh * 2 + 8);
  for (const h of HOLES) {
    ctx.fillStyle = h.dark > 0.62 ? 'rgba(122, 74, 28, 0.85)' : 'rgba(170, 122, 60, 0.72)';
    ctx.beginPath();
    ctx.ellipse(fx + h.x * frx * 0.78, fry + h.y * fryh * 0.78, h.rx * U * 0.85, h.ry * U * 0.85, h.rot, 0, 7);
    ctx.fill();
  }
  ctx.restore();
  // the cut slice leans on the board in front
  const rot = -0.5;
  const sx = cx + rx * 0.6;
  const sy = by + 18 * U;
  const srx = 84 * U;
  const sry = 44 * U;
  ctx.save();
  ctx.globalAlpha *= cut;
  ctx.beginPath();
  ctx.ellipse(sx, sy, srx, sry, rot, 0, 7);
  ctx.fillStyle = crust;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(sx, sy, srx - 10 * U, sry - 10 * U, rot, 0, 7);
  ctx.fillStyle = '#f1e2ba';
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(sx, sy, srx - 10 * U, sry - 10 * U, rot, 0, 7);
  ctx.clip();
  for (const h of HOLES) {
    ctx.fillStyle = h.dark > 0.62 ? 'rgba(122, 74, 28, 0.8)' : 'rgba(170, 122, 60, 0.66)';
    ctx.beginPath();
    ctx.ellipse(sx + h.x * (srx - 20 * U), sy + h.y * (sry - 20 * U), h.rx * U * 0.55, h.ry * U * 0.55, h.rot, 0, 7);
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

function drawBoule(cx, counter, spring, bloom, barkK, cut, alpha) {
  const by = counter + 8 * U;
  const rx = 260 * U * (1 + 0.08 * spring);
  const ry = 200 * U * (1 + RISE_GAIN * spring);
  const crust = bark(barkK);
  const dome = () => {
    ctx.beginPath();
    ctx.ellipse(cx, by, rx, ry, 0, Math.PI, 0);
    ctx.closePath();
  };
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(80, 50, 25, 0.25)';
  ctx.beginPath();
  ctx.ellipse(cx, by + 8 * U, rx * 1.04, 15 * U, 0, 0, 7);
  ctx.fill();
  dome();
  ctx.fillStyle = crust;
  ctx.fill();
  ctx.save();
  dome();
  ctx.clip();
  const rl = ctx.createLinearGradient(cx - rx, by - ry, cx + rx * 0.5, by);
  rl.addColorStop(0, `rgba(255, 240, 205, ${0.5 - barkK * 0.32})`);
  rl.addColorStop(0.55, 'rgba(255, 240, 205, 0)');
  ctx.fillStyle = rl;
  ctx.fillRect(cx - rx - 4, by - ry - 4, rx * 2 + 8, ry + 8);
  const shade = ctx.createLinearGradient(0, by - ry * 0.4, 0, by);
  shade.addColorStop(0, 'rgba(46, 22, 8, 0)');
  shade.addColorStop(1, `rgba(46, 22, 8, ${0.24 + barkK * 0.12})`);
  ctx.fillStyle = shade;
  ctx.fillRect(cx - rx - 4, by - ry, rx * 2 + 8, ry + 8);
  ctx.restore();
  dome();
  ctx.strokeStyle = 'rgba(56, 30, 12, 0.4)';
  ctx.lineWidth = 2 * U;
  ctx.stroke();
  drawBloom(cx, by, rx, ry, bloom, barkK);
  if (cut > 0.01) drawCut(cx, by, rx, ry, crust, cut);
  ctx.restore();
}

function draw(p, t) {
  const cx = W * 0.71;
  const counter = H * 0.845;
  const jarA = 1 - smooth(0.3, 0.4, p);
  const bouleA = smooth(0.34, 0.4, p);
  const b = clamp01((p - 0.42) / 0.58);
  const oven = smooth(0.4, 0.47, p) * (1 - smooth(0.7, 0.8, p));
  const spring = 1 - Math.pow(1 - clamp01(b / SPRING_SPAN), 2);
  const bloom = smooth(0, 0.22, b);
  const barkK = smooth(0.08, 0.74, b);
  const cut = smooth(CUT_START + 0.02, 0.985, p);
  const flourA = smooth(CUT_START, 0.96, p);

  // wall, window light, counter
  const wall = ctx.createLinearGradient(0, 0, W * 0.5, H);
  wall.addColorStop(0, '#f7eeda');
  wall.addColorStop(1, '#eee1c4');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, H);
  const light = ctx.createRadialGradient(W * 0.1, H * 0.12, 10, W * 0.1, H * 0.12, H);
  light.addColorStop(0, 'rgba(255, 246, 216, 0.85)');
  light.addColorStop(1, 'rgba(255, 246, 216, 0)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#d3ac74';
  ctx.fillRect(0, counter, W, H - counter);
  ctx.fillStyle = 'rgba(112, 74, 36, 0.3)';
  ctx.fillRect(0, counter, W, 3 * U);
  ctx.strokeStyle = 'rgba(112, 74, 36, 0.16)';
  ctx.lineWidth = 1;
  for (const f of [0.22, 0.5, 0.78]) {
    ctx.beginPath();
    ctx.moveTo(W * f, counter + 6 * U);
    ctx.lineTo(W * f + 22 * U, H);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 251, 240, 0.4)';
  ctx.beginPath();
  ctx.ellipse(cx - 140 * U, counter + 26 * U, 130 * U, 12 * U, 0, 0, 7);
  ctx.fill();

  if (jarA > 0.01) drawJar(cx, counter, p, jarA);

  if (oven > 0.01) {
    const aw = 520 * U;
    const ah = 470 * U;
    ctx.save();
    ctx.globalAlpha = oven;
    archPath(cx, counter, aw, ah);
    ctx.fillStyle = '#211310';
    ctx.fill();
    const flicker = 0.45 + 0.07 * Math.sin(t * 2.2);
    const glow = ctx.createRadialGradient(cx, counter - ah * 0.4, 20 * U, cx, counter - ah * 0.4, aw * 0.72);
    glow.addColorStop(0, `rgba(255, 140, 58, ${flicker})`);
    glow.addColorStop(1, 'rgba(255, 140, 58, 0)');
    ctx.fillStyle = glow;
    ctx.fill();
    ctx.fillStyle = '#3a2417';
    ctx.fillRect(cx - aw / 2, counter - 14 * U, aw, 20 * U);
    archPath(cx, counter, aw, ah);
    ctx.save();
    ctx.clip();
    steam(cx, counter - 200 * U * (1 + RISE_GAIN * spring) - 16 * U, t);
    ctx.restore();
    ctx.restore();
  }

  if (bouleA > 0.01) drawBoule(cx, counter, spring, bloom, barkK, cut, bouleA);

  // settled flour around the board once the loaf is cut
  if (flourA > 0.01) {
    ctx.fillStyle = `rgba(255, 251, 240, ${0.5 * flourA})`;
    ctx.beginPath();
    ctx.ellipse(cx + 120 * U, counter + 30 * U, 150 * U, 16 * U, 0, 0, 7);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx - 200 * U, counter + 22 * U, 90 * U, 10 * U, 0, 0, 7);
    ctx.fill();
  }

  // flour dust drifting on the art side of the page
  for (const d of DUST) {
    const x = (0.45 + d.x * 0.54) * W;
    const y = d.y * H * 0.78 + Math.sin(t * d.sp + d.ph) * 10 * U;
    ctx.fillStyle = `rgba(150, 116, 80, ${d.a})`;
    ctx.beginPath();
    ctx.arc(x, y, d.s * U, 0, 7);
    ctx.fill();
  }

  const hr = hours(p);
  hourEl.textContent = `${String(Math.floor(hr)).padStart(2, '0')}:${String(Math.floor((hr % 1) * 60)).padStart(2, '0')}`;
  stageEl.textContent = stageName(p);
  fillEl.style.transform = `scaleX(${p})`;
}

// One timeline spans the whole track, so scroll progress maps onto the full bake.
const state = { p: 0 };
gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
}).to(state, { p: 1, ease: 'none', duration: 1 }, 0);

function frame(nowMs) {
  draw(state.p, nowMs / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
