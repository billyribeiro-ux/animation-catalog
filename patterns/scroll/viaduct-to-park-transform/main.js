/**
 * Viaduct to park. The scene is a pure function of one scroll-scrubbed progress value:
 * traffic and lane paint dissolve, a planting edge sweeps across the deck, railings rise,
 * figures appear between them, and lamps light the finished greenway. Because every layer
 * reads off progress, each scroll stop settles into a finished still.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8;              // seconds the scene lags behind the scroll
const LANES_FADE = [0.16, 0.48]; // progress window over which traffic and lane paint dissolve
const PLANT_EDGE = [0.28, 0.92]; // progress window over which planting sweeps across the deck
const RAIL_GROW = [0.34, 0.62];  // when the new railings rise
const TREE_COUNT = 11;
const LAMP_COUNT = 7;
const PEOPLE_COUNT = 6;
const CAR_COUNT = 9;
// ---------------------------------------------------------------------------------------------

let seed = 41;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const stars = Array.from({ length: 46 }, () => ({ u: rnd(), v: rnd() * 0.28, a: 0.12 + rnd() * 0.35, r: 0.6 + rnd() * 0.9 }));
const distant = [];
for (let i = 0; i < 17; i++) {
  const block = { u: i / 17 + rnd() * 0.015, w: 0.028 + rnd() * 0.05, h: 0.07 + rnd() * 0.15, win: [] };
  const cols = 2 + Math.floor(rnd() * 3);
  const rows = 3 + Math.floor(rnd() * 6);
  for (let c = 0; c < cols; c++)
    for (let r = 0; r < rows; r++)
      if (rnd() < 0.14) block.win.push([(c + 0.5) / cols, (r + 0.5) / rows]);
  distant.push(block);
}
const city = [];
for (let i = 0; i < 10; i++) {
  const block = { u: i / 10 + rnd() * 0.012, w: 0.07 + rnd() * 0.05, top: 0.55 + rnd() * 0.08, tank: rnd() < 0.4, win: [] };
  const cols = 3 + Math.floor(rnd() * 3);
  const rows = 5 + Math.floor(rnd() * 6);
  for (let c = 0; c < cols; c++)
    for (let r = 0; r < rows; r++)
      if (rnd() < 0.1) block.win.push([(c + 0.5) / cols, (r + 0.6) / rows]);
  city.push(block);
}
const trees = Array.from({ length: TREE_COUNT }, (_, i) => ({ u: (i + 0.5) / TREE_COUNT, k: rnd() }));
const lamps = Array.from({ length: LAMP_COUNT }, (_, i) => ({ u: (i + 0.5) / LAMP_COUNT }));
const people = Array.from({ length: PEOPLE_COUNT }, () => ({ u: 0.08 + rnd() * 0.84, lean: rnd() * 0.12 - 0.06 }))
  .sort((a, b) => a.u - b.u);
const cars = Array.from({ length: CAR_COUNT }, (_, i) => ({ u0: rnd(), lane: i % 3, dir: i % 2 ? 1 : -1 }));

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
const state = { progress: 0 };

function draw(p) {
  p = clamp(p, 0, 1);
  const deckTop = 0.46 * H;
  const deckH = 0.052 * H;
  const deckBot = deckTop + deckH;
  const laneA = 1 - smooth(LANES_FADE[0], LANES_FADE[1], p);
  const edge = W * lerp(0.03, 1.03, smooth(PLANT_EDGE[0], PLANT_EDGE[1], p));
  const rail = smooth(RAIL_GROW[0], RAIL_GROW[1], p);

  // Dusk sky and stars.
  let g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#221e3e');
  g.addColorStop(0.4, '#53355a');
  g.addColorStop(0.72, '#a25a5e');
  g.addColorStop(1, '#e2925f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#dfe4ff';
  for (const s of stars) {
    ctx.globalAlpha = s.a;
    ctx.fillRect(s.u * W, s.v * H, s.r, s.r);
  }
  ctx.globalAlpha = 1;

  // Low sun.
  const sunX = 0.17 * W;
  const sunY = 0.37 * H;
  g = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 0.24 * H);
  g.addColorStop(0, 'rgba(255, 190, 120, 0.5)');
  g.addColorStop(1, 'rgba(255, 190, 120, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(sunX - 0.24 * H, sunY - 0.24 * H, 0.48 * H, 0.48 * H);
  ctx.fillStyle = '#ffd9a4';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 0.05 * H, 0, Math.PI * 2);
  ctx.fill();

  // Distant skyline behind the deck.
  for (const b of distant) {
    const x = b.u * W;
    const w = b.w * W;
    const top = deckTop - b.h * H;
    ctx.fillStyle = '#4a3350';
    ctx.fillRect(x, top, w, b.h * H + 2);
    ctx.fillStyle = 'rgba(248, 196, 138, 0.85)';
    for (const [fu, fv] of b.win) ctx.fillRect(x + fu * w - 1, top + fv * b.h * H, 2, 2.5);
  }

  // Pillars down to the street.
  ctx.fillStyle = '#332a3e';
  for (let x = 0.04 * W; x < W; x += 0.105 * W) ctx.fillRect(x, deckBot, 0.02 * W, 0.75 * H - deckBot);

  // Deck.
  g = ctx.createLinearGradient(0, deckTop, 0, deckBot);
  g.addColorStop(0, '#5e4c5c');
  g.addColorStop(1, '#322a3c');
  ctx.fillStyle = g;
  ctx.fillRect(0, deckTop, W, deckH);
  ctx.fillStyle = '#282231';
  ctx.fillRect(0, deckTop, W, 0.016 * H);
  ctx.fillStyle = '#7a6474';
  ctx.fillRect(0, deckTop, W, 1.5);
  ctx.fillStyle = '#211b2c';
  ctx.fillRect(0, deckBot - 2, W, 2);

  // Freeway era: lane paint and creeping traffic, dissolving with progress.
  if (laneA > 0.01) {
    ctx.save();
    ctx.globalAlpha = laneA;
    ctx.strokeStyle = 'rgba(240, 226, 200, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([16, 13]);
    for (const fy of [0.006, 0.0115]) {
      ctx.beginPath();
      ctx.moveTo(0, deckTop + fy * H);
      ctx.lineTo(W, deckTop + fy * H);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    for (const car of cars) {
      const raw = car.u0 * W + car.dir * p * 1.5 * W;
      const x = ((raw % W) + W) % W;
      const cw = 0.03 * W;
      const ch = 0.016 * H;
      const y = deckTop + 0.001 * H + car.lane * 0.005 * H;
      ctx.fillStyle = '#191521';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x - cw / 2, y, cw, ch, 2);
      else ctx.rect(x - cw / 2, y, cw, ch);
      ctx.fill();
      ctx.fillStyle = '#ffedd0';
      ctx.beginPath();
      ctx.arc(x + car.dir * cw / 2, y + ch * 0.55, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff6a4a';
      ctx.beginPath();
      ctx.arc(x - car.dir * cw / 2, y + ch * 0.55, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Planting bed sweeping across the deck.
  if (edge > 4) {
    const bedBase = ctx.createLinearGradient(0, 0, edge, 0);
    bedBase.addColorStop(0, 'rgba(59, 82, 47, 0.98)');
    bedBase.addColorStop(0.85, 'rgba(74, 100, 55, 0.95)');
    bedBase.addColorStop(1, 'rgba(74, 100, 55, 0)');
    ctx.fillStyle = bedBase;
    ctx.fillRect(0, deckTop + 0.002 * H, edge, 0.024 * H);
    const bedTopG = ctx.createLinearGradient(0, 0, edge, 0);
    bedTopG.addColorStop(0, 'rgba(122, 152, 84, 0.95)');
    bedTopG.addColorStop(0.8, 'rgba(110, 140, 76, 0.7)');
    bedTopG.addColorStop(1, 'rgba(110, 140, 76, 0)');
    ctx.fillStyle = bedTopG;
    ctx.fillRect(0, deckTop + 0.002 * H, edge, 0.01 * H);
  }

  // Trees arrive where the planting edge has passed.
  for (const t of trees) {
    const x = t.u * W;
    const s = smooth(0, 1, clamp((edge - x) / (0.07 * W), 0, 1));
    if (s < 0.02) continue;
    const baseY = deckTop + 0.004 * H;
    const trunkH = 0.026 * H * s;
    ctx.strokeStyle = '#3a2f26';
    ctx.lineWidth = Math.max(1.5, 0.0022 * W * s);
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(x, baseY - trunkH);
    ctx.stroke();
    const r = 0.017 * H * s;
    ctx.fillStyle = t.k < 0.5 ? '#48663c' : '#567b45';
    ctx.beginPath();
    ctx.arc(x - r * 0.5, baseY - trunkH - r * 0.3, r * 0.8, 0, Math.PI * 2);
    ctx.arc(x + r * 0.5, baseY - trunkH - r * 0.2, r * 0.7, 0, Math.PI * 2);
    ctx.arc(x, baseY - trunkH - r * 0.9, r * 0.65, 0, Math.PI * 2);
    ctx.fill();
  }

  const railX = Math.min(edge, W);
  if (rail > 0.01) {
    ctx.strokeStyle = 'rgba(196, 182, 168, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, deckTop - 0.031 * H * rail);
    ctx.lineTo(railX, deckTop - 0.031 * H * rail);
    ctx.stroke();
  }

  // Figures between the railings.
  people.forEach((per, i) => {
    const s = smooth(0.44 + i * 0.075, 0.58 + i * 0.075, p);
    if (s < 0.02) return;
    const x = per.u * W;
    if (x > edge - 0.02 * W) return;
    const h = 0.045 * H * s;
    const y = deckTop + 0.002 * H;
    ctx.fillStyle = '#221b2d';
    ctx.beginPath();
    ctx.arc(x + per.lean * 4, y - h, 0.0075 * H * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x - 0.005 * W * s, y - h + 0.008 * H * s, 0.01 * W * s, h - 0.008 * H * s, 3);
    else ctx.rect(x - 0.005 * W * s, y - h + 0.008 * H * s, 0.01 * W * s, h - 0.008 * H * s);
    ctx.fill();
  });

  if (rail > 0.01) {
    ctx.strokeStyle = 'rgba(216, 202, 186, 0.9)';
    ctx.lineWidth = 1.4;
    for (const fy of [0.013, 0.028]) {
      ctx.beginPath();
      ctx.moveTo(0, deckTop - fy * H * rail);
      ctx.lineTo(railX, deckTop - fy * H * rail);
      ctx.stroke();
    }
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let x = 8; x < railX; x += 0.02 * W) {
      ctx.moveTo(x, deckTop);
      ctx.lineTo(x, deckTop - 0.028 * H * rail);
    }
    ctx.stroke();
  }

  // Lamps strung along the old route.
  for (const lp of lamps) {
    const rise = smooth(0.58 + lp.u * 0.22, 0.7 + lp.u * 0.22, p);
    if (rise < 0.02) continue;
    const x = lp.u * W;
    if (x > edge - 0.01 * W) continue;
    const baseY = deckTop + 0.002 * H;
    const top = baseY - 0.085 * H * rise;
    ctx.strokeStyle = '#2c2430';
    ctx.lineWidth = Math.max(1.5, 0.002 * W * rise);
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(x, top);
    ctx.quadraticCurveTo(x, top - 0.012 * H, x + 0.016 * W, top - 0.012 * H);
    ctx.stroke();
    const hx = x + 0.016 * W;
    const hy = top - 0.01 * H;
    const glowA = rise * smooth(0.8, 0.98, p);
    if (glowA > 0.01) {
      g = ctx.createRadialGradient(hx, hy, 0, hx, hy, 0.05 * H);
      g.addColorStop(0, `rgba(255, 196, 118, ${(0.6 * glowA).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255, 196, 118, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(hx - 0.05 * H, hy - 0.05 * H, 0.1 * H, 0.1 * H);
    }
    ctx.fillStyle = '#ffd9a4';
    ctx.beginPath();
    ctx.arc(hx, hy, 0.0055 * H * rise, 0, Math.PI * 2);
    ctx.fill();
  }

  // The untouched city below.
  for (const b of city) {
    const x = b.u * W;
    const w = b.w * W;
    const top = b.top * H;
    const bh = H + 40 - top;
    g = ctx.createLinearGradient(0, top, 0, top + bh);
    g.addColorStop(0, '#26203a');
    g.addColorStop(1, '#171226');
    ctx.fillStyle = g;
    ctx.fillRect(x, top, w, bh);
    if (b.tank) {
      ctx.fillStyle = '#1d1830';
      ctx.fillRect(x + w * 0.2, top - 0.014 * H, w * 0.22, 0.014 * H);
    }
    ctx.fillStyle = 'rgba(246, 195, 138, 0.9)';
    for (const [fu, fv] of b.win) ctx.fillRect(x + fu * w - 1, top + fv * bh * 0.5, 2, 3);
  }

  // Vignette.
  const vg = ctx.createRadialGradient(W / 2, H * 0.52, Math.min(W, H) * 0.35, W / 2, H * 0.52, Math.max(W, H) * 0.78);
  vg.addColorStop(0, 'rgba(10, 8, 18, 0)');
  vg.addColorStop(1, 'rgba(10, 8, 18, 0.42)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

function resize() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  draw(state.progress);
}
window.addEventListener('resize', resize);
resize();

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  onUpdate() {
    const p = clamp(state.progress, 0, 1);
    draw(p);
    if (readout) readout.textContent = String(Math.round(p * 100)).padStart(3, '0');
    if (fill) gsap.set(fill, { scaleX: p });
  },
});
timeline.to(state, { progress: 1, ease: 'none' }, 0);
