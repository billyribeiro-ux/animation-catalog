/**
 * Particle morph scrub. Each of 2,600 particles holds unit-space homes on three shapes
 * (annulus, triangle, square lattice). Scroll progress picks the blend between consecutive
 * shapes; in the frame loop every particle eases toward its blended home, so the cloud
 * morphs, overshoots nothing and comes fully to rest when the scroll settles.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 2600; // particles
const RATE = 7; // easing rate toward the blended home (per second)
const SCRUB = 1; // seconds the morph lags behind the scroll
const PAPER = '#f4efe4';
const INK = '#26211a';
const ACCENT = '#cf4a1d';
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const state = { p: 0 };
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let S = 1;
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
const rnd = mulberry32(20261204);

// Unit-space homes: three shapes, each an array of COUNT (x, y) pairs around the origin.
function makeRing() {
  const out = new Float32Array(COUNT * 2);
  for (let i = 0; i < COUNT; i++) {
    const u = rnd();
    const r = u < 0.62 ? 0.36 : u < 0.9 ? 0.295 : 0.105;
    const a = rnd() * Math.PI * 2;
    out[i * 2] = Math.cos(a) * r + (rnd() - 0.5) * 0.004;
    out[i * 2 + 1] = Math.sin(a) * r + (rnd() - 0.5) * 0.004;
  }
  return out;
}
function makeDelta() {
  const out = new Float32Array(COUNT * 2);
  const R = 0.4;
  const v = [
    [0, -R],
    [R * 0.866, R * 0.5],
    [-R * 0.866, R * 0.5],
  ];
  for (let i = 0; i < COUNT; i++) {
    const s = rnd() >= 0.72 ? 0.51 : 1; // 72% on the outer edge, the rest on the inner echo
    const e = Math.floor(rnd() * 3);
    const t = rnd();
    const p0 = v[e];
    const p1 = v[(e + 1) % 3];
    out[i * 2] = (p0[0] + (p1[0] - p0[0]) * t) * s + (rnd() - 0.5) * 0.005;
    out[i * 2 + 1] = (p0[1] + (p1[1] - p0[1]) * t) * s + (rnd() - 0.5) * 0.005;
  }
  return out;
}
function makeLattice() {
  const out = new Float32Array(COUNT * 2);
  const HALF = 0.34;
  const GAP = 0.085;
  for (let i = 0; i < COUNT; i++) {
    if (rnd() < 0.4) {
      const e = Math.floor(rnd() * 4);
      const t = rnd() * 2 - 1;
      const edge = [
        [t * HALF, -HALF],
        [HALF, t * HALF],
        [t * HALF, HALF],
        [-HALF, t * HALF],
      ][e];
      out[i * 2] = edge[0] + (rnd() - 0.5) * 0.004;
      out[i * 2 + 1] = edge[1] + (rnd() - 0.5) * 0.004;
    } else {
      const ix = Math.floor(rnd() * 9) - 4;
      const iy = Math.floor(rnd() * 9) - 4;
      out[i * 2] = ix * GAP + (rnd() - 0.5) * 0.004;
      out[i * 2 + 1] = iy * GAP + (rnd() - 0.5) * 0.004;
    }
  }
  return out;
}

const shapes = [makeRing(), makeDelta(), makeLattice()];
const pos = new Float32Array(COUNT * 2);
let energy = 1;

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  S = Math.min(W * 0.62, H * 0.6);
  CX = W / 2;
  CY = H * 0.54;
  snap();
  draw(0);
}

function weights(p) {
  if (p < 0.5) {
    const m = p * 2;
    const s = m * m * (3 - 2 * m);
    return [1 - s, s, 0];
  }
  const m = (p - 0.5) * 2;
  const s = m * m * (3 - 2 * m);
  return [0, 1 - s, s];
}

function snap() {
  const [wa, wb, wc] = weights(state.p);
  const A = shapes[0];
  const B = shapes[1];
  const C = shapes[2];
  for (let i = 0; i < COUNT; i++) {
    const j = i * 2;
    pos[j] = (A[j] * wa + B[j] * wb + C[j] * wc) * S + CX;
    pos[j + 1] = (A[j + 1] * wa + B[j + 1] * wb + C[j + 1] * wc) * S + CY;
  }
}

function step(dt) {
  const [wa, wb, wc] = weights(state.p);
  const A = shapes[0];
  const B = shapes[1];
  const C = shapes[2];
  const k = 1 - Math.exp(-dt * RATE);
  let maxd = 0;
  for (let i = 0; i < COUNT; i++) {
    const j = i * 2;
    const dx = (A[j] * wa + B[j] * wb + C[j] * wc) * S + CX - pos[j];
    const dy = (A[j + 1] * wa + B[j + 1] * wb + C[j + 1] * wc) * S + CY - pos[j + 1];
    pos[j] += dx * k;
    pos[j + 1] += dy * k;
    const d = Math.abs(dx) + Math.abs(dy);
    if (d > maxd) maxd = d;
  }
  energy = maxd;
}

function draw(time) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = INK;
  for (let i = 0; i < COUNT; i++) {
    if (i % 11 === 0) continue;
    const j = i * 2;
    const jx = Math.sin(time * 1.3 + i * 1.71) * 0.9;
    const jy = Math.cos(time * 1.1 + i * 2.3) * 0.9;
    ctx.fillRect(pos[j] + jx - 1.1, pos[j + 1] + jy - 1.1, 2.2, 2.2);
  }
  ctx.fillStyle = ACCENT;
  for (let i = 0; i < COUNT; i += 11) {
    const j = i * 2;
    const jx = Math.sin(time * 1.3 + i * 1.71) * 0.9;
    const jy = Math.cos(time * 1.1 + i * 2.3) * 0.9;
    ctx.fillRect(pos[j] + jx - 1.6, pos[j + 1] + jy - 1.6, 3.2, 3.2);
  }
}

let needs = true;
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.12, (now - last) / 1000);
  last = now;
  if (needs || energy > 0.5) {
    step(dt);
    draw(now / 1000);
    needs = false;
  }
  requestAnimationFrame(frame);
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
        const pct = Math.round((self.progress < 0.5 ? self.progress * 2 : (self.progress - 0.5) * 2) * 100);
        const from = self.progress < 0.5 ? '01 Annulus' : '02 Delta';
        const to = self.progress < 0.5 ? '02 Delta' : '03 Lattice';
        readout.textContent = `${from} → ${to} · ${pct}%`;
        gsap.set(fill, { scaleX: self.progress });
        needs = true;
      },
    },
  })
  .to(state, { p: 1, ease: 'none', duration: 1 }, 0);

window.addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
