/**
 * Starfield depth scrub. A thousand stars keep fixed (x, y, z0) coordinates; scroll maps
 * to travel T, and each star's live depth is (z0 - T) wrapped into [0, DEPTH), then
 * perspective-projected. Because positions are a pure function of T, scrolling down flies
 * the field forward and scrolling up rewinds it exactly. Streaks are drawn from each
 * star's projection back toward a more distant depth, so speed reads as motion blur.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STARS = 1000; // star count
const DEPTH = 1400; // world depth the field wraps within
const LOOPS = 2.2; // depth loops travelled across the full scroll range
const SCRUB = 0.8; // seconds the travel lags behind the scroll
// ---------------------------------------------------------------------------------------------

const COLORS = ['#f4f8ff', '#ffffff', '#ffe7c2', '#b9d4ff'];
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const state = { p: 0 };
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let F = 1;
let CX = 0;
let CY = 0;

function mulberry32(seed) {
  let a = seed;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(7);

const sx = new Float32Array(STARS);
const sy = new Float32Array(STARS);
const sz = new Float32Array(STARS);
const sci = new Uint8Array(STARS);
const groups = COLORS.map(() => []);
for (let i = 0; i < STARS; i++) {
  sx[i] = rnd() * 2.5 - 1.25;
  sy[i] = rnd() * 2.5 - 1.25;
  sz[i] = rnd() * DEPTH;
  sci[i] = Math.floor(rnd() * COLORS.length);
  groups[sci[i]].push(i);
}

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  F = H * 0.95;
  CX = W / 2;
  CY = H * 0.5;
  draw();
}
window.addEventListener('resize', layout);

function draw() {
  const p = state.p;
  const T = p * LOOPS * DEPTH;
  const trail = 14 + 30 * p;

  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(CX, CY, 0, CX, CY, H * 0.65);
  glow.addColorStop(0, 'rgba(96, 118, 190, 0.13)');
  glow.addColorStop(1, 'rgba(96, 118, 190, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  for (let g = 0; g < COLORS.length; g++) {
    ctx.strokeStyle = COLORS[g];
    const list = groups[g];
    for (let k = 0; k < list.length; k++) {
      const i = list[k];
      let z = sz[i] - T;
      z = ((z % DEPTH) + DEPTH) % DEPTH;
      if (z < 12) continue;
      const s = F / z;
      const x = CX + sx[i] * s;
      const y = CY + sy[i] * s;
      if (x < -40 || x > W + 40 || y < -40 || y > H + 40) continue;
      const z2 = Math.min(DEPTH - 1, z + trail);
      const s2 = F / z2;
      ctx.globalAlpha = Math.max(0.1, Math.min(0.95, 1.5 - (z / DEPTH) * 1.7));
      ctx.lineWidth = Math.max(0.6, Math.min(2.6, 110 / z));
      ctx.beginPath();
      ctx.moveTo(CX + sx[i] * s2, CY + sy[i] * s2);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  // Registration marks, drafting-table style.
  ctx.strokeStyle = 'rgba(200, 215, 255, 0.25)';
  ctx.lineWidth = 1;
  const m = 26;
  const c = 14;
  ctx.beginPath();
  ctx.moveTo(m, m + c); ctx.lineTo(m, m); ctx.lineTo(m + c, m);
  ctx.moveTo(W - m - c, m); ctx.lineTo(W - m, m); ctx.lineTo(W - m, m + c);
  ctx.moveTo(W - m, H - m - c); ctx.lineTo(W - m, H - m); ctx.lineTo(W - m - c, H - m);
  ctx.moveTo(m + c, H - m); ctx.lineTo(m, H - m); ctx.lineTo(m, H - m - c);
  ctx.stroke();

  readout.textContent = `${(p * 3.4).toFixed(2)} pc`;
  gsap.set(fill, { scaleX: p });
}

gsap
  .timeline({
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        state.p = self.progress;
        draw();
      },
    },
  })
  .to(state, { p: 1, ease: 'none', duration: 1 }, 0);

layout();
