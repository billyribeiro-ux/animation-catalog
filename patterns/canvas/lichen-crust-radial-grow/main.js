/**
 * Map lichen on a granite face, drawn as a slow cartographic survey. Radially lobed
 * thalli creep outward year by year; where fronts meet they fuse and the remaining seams
 * read like borders on a chart. The granite plate with its speckle, contours and
 * coordinate ticks is rendered once to an offscreen canvas; the thalli are redrawn each
 * frame from the year clock, and the legend stage is derived from the same radii so it
 * always agrees with the map.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GROW_S = 10.5; // seconds to reach the final year
const FINAL_YEARS = 64; // years the survey spans
const R0 = 9; // thallus radius at year 0, plate units
const KG = 7; // plate units of radius per year^0.78
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const yearEl = document.querySelector('[data-year]');
const stageEl = document.querySelector('[data-stage]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Thallus sites, kept clear of the title cartouche (top left) and the legend (bottom right).
const SITES = [
  [0.48, 0.24],
  [0.66, 0.2],
  [0.84, 0.34],
  [0.55, 0.44],
  [0.76, 0.56],
  [0.38, 0.62],
  [0.6, 0.76],
  [0.88, 0.72],
  [0.3, 0.86],
];
const rand = mulberry32(20261);
const TINTS = ['#5d6c72', '#56656b', '#63727a', '#52616a'];
const TH = SITES.map(([fx, fy], i) => {
  const s1 = rand() * TAU;
  const s2 = rand() * TAU;
  const s3 = rand() * TAU;
  const areoles = Array.from({ length: 26 }, () => ({ a: rand() * TAU, f: 0.15 + rand() * 0.72, r: 1.2 + rand() * 1.8 }));
  const apoth = Array.from({ length: 12 }, () => ({ a: rand() * TAU, f: 0.12 + rand() * 0.62 }));
  return { fx, fy, s1, s2, s3, tint: TINTS[i % 4], rate: 0.85 + ((i * 37) % 10) / 33, areoles, apoth };
});
const N = TH.length;
const R = new Array(N);
const CX = new Array(N);
const CY = new Array(N);

const G = {};
let rock = null;
let startMs = -1;

function buildRock(w, h, U) {
  rock = document.createElement('canvas');
  rock.width = Math.max(2, w);
  rock.height = Math.max(2, h);
  const c = rock.getContext('2d');
  const base = c.createLinearGradient(0, 0, w * 0.3, h);
  base.addColorStop(0, '#c2bcae');
  base.addColorStop(0.5, '#b3aea0');
  base.addColorStop(1, '#a39e90');
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);
  const r = mulberry32(7);
  for (let i = 0; i < 1600; i++) {
    const x = r() * w;
    const y = r() * h;
    c.fillStyle = ['#d7d2c2', '#96917f', '#837e70', '#c6bfa9', '#6f6b60'][Math.floor(r() * 5)];
    c.globalAlpha = 0.5 + r() * 0.5;
    c.beginPath();
    c.arc(x, y, 0.6 + r() * 2.1, 0, TAU);
    c.fill();
  }
  c.globalAlpha = 1;
  c.strokeStyle = 'rgba(74, 72, 62, 0.13)';
  c.lineWidth = 1;
  for (let k = 0; k < 5; k++) {
    c.beginPath();
    for (let x = 0; x <= w; x += 26) {
      const y = h * (0.16 + k * 0.17) + Math.sin(x * 0.006 + k * 2.2) * 26 * U + Math.sin(x * 0.017 + k) * 9 * U;
      if (x === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  }
  c.fillStyle = 'rgba(74, 72, 62, 0.55)';
  c.font = '500 10px ui-monospace, Menlo, monospace';
  const letters = 'ABCDEFGHJ';
  for (let i = 0; i < 9; i++) {
    const x = (w / 9) * (i + 0.5);
    c.fillRect(x - 0.5, 0, 1, 7);
    c.fillRect(x - 0.5, h - 7, 1, 7);
    c.textAlign = 'center';
    c.fillText(letters[i], x, 20);
  }
  for (let i = 0; i < 5; i++) {
    const y = (h / 5) * (i + 0.5);
    c.fillRect(0, y - 0.5, 7, 1);
    c.fillRect(w - 7, y - 0.5, 7, 1);
    c.textAlign = 'left';
    c.fillText(String(i + 1), 12, y + 3.5);
  }
}

function layout() {
  const w = Math.max(1, hero.clientWidth);
  const h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  G.W = w;
  G.H = h;
  G.U = Math.max(0.55, Math.min(1.3, Math.min(w / 1280, h / 720)));
  buildRock(w, h, G.U);
}

function lobedPath(cx, cy, r, s1, s2, s3, lobiness) {
  ctx.beginPath();
  const steps = 44;
  for (let k = 0; k <= steps; k++) {
    const a = (k / steps) * TAU;
    const rr = r * (1 + lobiness * (0.16 * Math.sin(4 * a + s1) + 0.1 * Math.sin(7 * a + s2) + 0.05 * Math.sin(11 * a + s3)));
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr * 0.92;
    if (k === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function render(nowMs) {
  if (startMs < 0) startMs = nowMs;
  const t = (nowMs - startMs) / 1000;
  const year = Math.min(1, t / GROW_S) * FINAL_YEARS;
  const U = G.U;
  const lob = Math.min(1, 0.45 + year / 44);

  for (let i = 0; i < N; i++) {
    const s = TH[i];
    CX[i] = s.fx * G.W;
    CY[i] = s.fy * G.H;
    R[i] = (R0 + KG * Math.pow(year, 0.78)) * s.rate * U;
  }

  ctx.drawImage(rock, 0, 0);

  // Thallus bodies.
  for (let i = 0; i < N; i++) {
    const s = TH[i];
    ctx.fillStyle = s.tint;
    lobedPath(CX[i], CY[i], R[i], s.s1, s.s2, s.s3, lob);
    ctx.fill();
  }
  // Areole texture and black apothecia, growing with the crust.
  for (let i = 0; i < N; i++) {
    const s = TH[i];
    ctx.fillStyle = 'rgba(58, 72, 78, 0.5)';
    const nA = Math.min(s.areoles.length, Math.floor(year / 3) + 4);
    for (let j = 0; j < nA; j++) {
      const q = s.areoles[j];
      const rr = R[i] * q.f;
      ctx.beginPath();
      ctx.arc(CX[i] + Math.cos(q.a) * rr, CY[i] + Math.sin(q.a) * rr * 0.92, Math.min(q.r * U * (0.6 + year / 60), 4.5 * U), 0, TAU);
      ctx.fill();
    }
    if (year > 18) {
      ctx.fillStyle = 'rgba(28, 34, 38, 0.85)';
      const nP = Math.min(s.apoth.length, Math.floor((year - 18) / 3.5) + 1);
      for (let j = 0; j < nP; j++) {
        const q = s.apoth[j];
        const rr = R[i] * q.f;
        ctx.beginPath();
        ctx.arc(CX[i] + Math.cos(q.a) * rr, CY[i] + Math.sin(q.a) * rr * 0.92, 2.1 * U, 0, TAU);
        ctx.fill();
      }
    }
  }
  // Ochre rims, then the dark seam ink that reads as borders where fronts fused.
  for (let i = 0; i < N; i++) {
    const s = TH[i];
    lobedPath(CX[i], CY[i], R[i] + 1.5 * U, s.s1, s.s2, s.s3, lob);
    ctx.strokeStyle = 'rgba(185, 140, 52, 0.85)';
    ctx.lineWidth = 2.4 * U;
    ctx.stroke();
    lobedPath(CX[i], CY[i], R[i], s.s1, s.s2, s.s3, lob);
    ctx.strokeStyle = 'rgba(40, 48, 52, 0.55)';
    ctx.lineWidth = 1.4 * U;
    ctx.stroke();
  }

  // Legend state, derived from the same radii the map was drawn with.
  let touching = false;
  for (let i = 0; i < N; i++) {
    for (let j = i + 1; j < N; j++) {
      if (Math.hypot(CX[i] - CX[j], CY[i] - CY[j]) < R[i] + R[j]) touching = true;
    }
  }
  const fused = touching && year > 44;
  yearEl.textContent = String(Math.round(year));
  stageEl.textContent = fused ? 'Colony fused · one map' : touching ? 'Fronts meeting' : 'Seedling crusts';
}

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
