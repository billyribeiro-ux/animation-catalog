import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const N = 25;
const QUIET = 2.6;

function hash2d(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function inFinderZone(r, c) {
  const tl = r < 7 && c < 7;
  const tr = r < 7 && c >= N - 7;
  const bl = r >= N - 7 && c < 7;
  return tl || tr || bl;
}

function inSeparator(r, c) {
  const tl = r < 8 && c < 8 && !inFinderZone(r, c);
  const tr = r < 8 && c >= N - 8 && !inFinderZone(r, c);
  const bl = r >= N - 8 && c < 8 && !inFinderZone(r, c);
  return tl || tr || bl;
}

function inAlignment(r, c) {
  return r >= 16 && r <= 20 && c >= 16 && c <= 20;
}

function buildMatrix() {
  const grid = Array.from({ length: N }, () => new Uint8Array(N));

  const placeFinder = (r0, c0) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const edge = r === 0 || r === 6 || c === 0 || c === 6;
        const core = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = edge || core ? 1 : 0;
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, N - 7);
  placeFinder(N - 7, 0);

  for (let r = 16; r <= 20; r++) {
    for (let c = 16; c <= 20; c++) {
      const dr = Math.abs(r - 18);
      const dc = Math.abs(c - 18);
      const d = Math.max(dr, dc);
      grid[r][c] = d === 2 || d === 0 ? 1 : 0;
    }
  }

  for (let i = 8; i < N - 8; i++) {
    const bit = i % 2 === 0 ? 1 : 0;
    grid[6][i] = bit;
    grid[i][6] = bit;
  }
  grid[N - 8][8] = 1;

  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (inFinderZone(r, c) || inSeparator(r, c) || inAlignment(r, c)) continue;
      if (r === 6 || c === 6) continue;
      const format = (r === 8 && (c < 9 || c >= N - 8)) || (c === 8 && (r < 9 || r >= N - 7));
      if (format) {
        grid[r][c] = hash2d(r + 17, c + 31) > 0.44 ? 1 : 0;
      } else {
        grid[r][c] = hash2d(r + 3, c + 11) > 0.47 ? 1 : 0;
      }
    }
  }

  return grid;
}

const matrix = buildMatrix();
const dataModules = [];
const finderModules = [];

const finderCenters = [
  { id: 0, r0: 0, c0: 0, delay: 0.46, dur: 0.28 },
  { id: 1, r0: 0, c0: N - 7, delay: 0.52, dur: 0.26 },
  { id: 2, r0: N - 7, c0: 0, delay: 0.56, dur: 0.26 },
];

for (let r = 0; r < N; r++) {
  for (let c = 0; c < N; c++) {
    if (!matrix[r][c]) continue;
    const h1 = hash2d(r * 7 + 1, c * 13 + 5);
    const h2 = hash2d(r * 19 + 3, c * 5 + 9);
    const h3 = hash2d(r * 23 + 11, c * 17 + 2);
    const h4 = hash2d(r * 31 + 4, c * 29 + 7);

    const cx = (N - 1) / 2;
    const cy = (N - 1) / 2;
    const dx = c - cx;
    const dy = r - cy;
    const dist = Math.hypot(dx, dy) || 1;
    const angle = Math.atan2(dy, dx) + (h1 - 0.5) * 1.4;
    const radialPush = 1.6 + h2 * 4.4;

    if (inFinderZone(r, c)) {
      const f =
        r < 7 && c < 7 ? finderCenters[0] : r < 7 && c >= N - 7 ? finderCenters[1] : finderCenters[2];
      const fcx = f.c0 + 3;
      const fcy = f.r0 + 3;
      const outX = c - fcx;
      const outY = r - fcy;
      const dirX = f.id === 0 ? -1 : f.id === 1 ? 1 : -1;
      const dirY = f.id === 2 ? 1 : -1;
      finderModules.push({
        r,
        c,
        ox: outX * (0.45 + h2 * 0.65) + dirX * (0.7 + h1 * 1.5),
        oy: outY * (0.45 + h3 * 0.65) + dirY * (0.7 + h4 * 1.4),
        rot: (h3 - 0.5) * 1.6,
        scale0: 0.72 + h4 * 0.35,
        start: f.delay + h1 * 0.08,
        end: Math.min(0.84, f.delay + f.dur + h1 * 0.04),
        finderId: f.id,
      });
    } else {
      const wave = (r + c) / ((N - 1) * 2);
      const start = 0.03 + wave * 0.42 + h4 * 0.05;
      const dur = 0.16 + h2 * 0.09;
      dataModules.push({
        r,
        c,
        ox: Math.cos(angle) * radialPush * (dist / 10 + 0.55) + (h2 - 0.5) * 2.2,
        oy: Math.sin(angle) * radialPush * (dist / 10 + 0.55) + (h3 - 0.5) * 2.2,
        rot: (h1 - 0.5) * 2.8,
        scale0: 0.52 + h4 * 0.46,
        start,
        end: Math.min(0.72, start + dur),
      });
    }
  }
}

const totalModules = dataModules.length + finderModules.length;

const canvas = document.getElementById('qrCanvas');
const ctx = canvas.getContext('2d');
const wrap = document.getElementById('canvasWrap');
const statusPill = document.getElementById('statusPill');
const statusText = document.getElementById('statusText');
const moduleReadout = document.getElementById('moduleReadout');
const meterFill = document.getElementById('meterFill');
const verifiedTag = document.getElementById('verifiedTag');
const phaseLabel = document.getElementById('phaseLabel');
const scrollHint = document.getElementById('scrollHint');
const corners = Array.from(document.querySelectorAll('[data-corner]'));

function easeOutCubic(x) {
  return 1 - Math.pow(1 - x, 3);
}

function easeOutBack(x) {
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

let width = 420;
let height = 420;
let dpr = 1;

function resize() {
  const rect = wrap.getBoundingClientRect();
  width = Math.max(120, Math.floor(rect.width));
  height = Math.max(120, Math.floor(rect.height));
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  render(proxy.t);
}

function drawGhostGrid(originX, originY, cell, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.strokeStyle = `rgba(15, 16, 18, ${(alpha * 0.14).toFixed(3)})`;
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 4]);
  for (const f of finderCenters) {
    ctx.strokeRect(
      originX + f.c0 * cell,
      originY + f.r0 * cell,
      7 * cell,
      7 * cell
    );
  }
  ctx.setLineDash([]);
  ctx.fillStyle = `rgba(15, 16, 18, ${(alpha * 0.06).toFixed(3)})`;
  for (let i = 0; i < N; i += 2) {
    ctx.fillRect(originX + i * cell + cell * 0.35, originY + 6 * cell + cell * 0.35, cell * 0.3, cell * 0.3);
    ctx.fillRect(originX + 6 * cell + cell * 0.35, originY + i * cell + cell * 0.35, cell * 0.3, cell * 0.3);
  }
  ctx.restore();
}

function render(t) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const side = Math.min(width, height);
  const cell = side / (N + QUIET * 2);
  const qrSize = cell * N;
  const originX = (width - qrSize) / 2;
  const originY = (height - qrSize) / 2;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  const ghostAlpha = 1 - clamp01((t - 0.55) / 0.3);
  drawGhostGrid(originX, originY, cell, ghostAlpha);

  if (t > 0.12 && t < 0.78) {
    const wavePos = ((t - 0.08) / 0.68) * (qrSize * 2.1);
    ctx.save();
    ctx.beginPath();
    ctx.rect(originX - cell * 0.5, originY - cell * 0.5, qrSize + cell, qrSize + cell);
    ctx.clip();
    const grad = ctx.createLinearGradient(
      originX + wavePos * 0.5 - 42,
      originY + wavePos * 0.5 - 42,
      originX + wavePos * 0.5 + 42,
      originY + wavePos * 0.5 + 42
    );
    grad.addColorStop(0, 'rgba(10, 143, 84, 0)');
    grad.addColorStop(0.5, 'rgba(10, 143, 84, 0.14)');
    grad.addColorStop(1, 'rgba(10, 143, 84, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(originX - cell, originY - cell, qrSize + cell * 2, qrSize + cell * 2);
    ctx.restore();
  }

  let lockedCount = 0;

  const drawModule = (m, isFinder) => {
    const raw = clamp01((t - m.start) / (m.end - m.start));
    const eased = isFinder ? easeOutBack(raw) : easeOutCubic(raw);
    const snap = clamp01(eased);
    if (raw >= 0.99) lockedCount += 1;

    const restX = originX + (m.c + 0.5) * cell;
    const restY = originY + (m.r + 0.5) * cell;
    const x = restX + m.ox * cell * (1 - eased);
    const y = restY + m.oy * cell * (1 - eased);

    const drawSize = cell * 1.02 * (m.scale0 + (1 - m.scale0) * snap);
    const rot = m.rot * (1 - eased);
    const alpha = 0.38 + 0.62 * clamp01(raw * 1.35 + 0.18);

    let isSnapping = raw > 0.2 && raw < 0.94;
    if (t >= 0.999) isSnapping = false;

    const margin = drawSize * 0.5;
    const cx = Math.max(margin + 2, Math.min(width - margin - 2, x));
    const cy = Math.max(margin + 2, Math.min(height - margin - 2, y));

    if (raw >= 0.999) {
      ctx.fillStyle = '#0c0c0e';
      ctx.fillRect(
        Math.round((originX + m.c * cell) * dpr) / dpr,
        Math.round((originY + m.r * cell) * dpr) / dpr,
        Math.ceil(cell * dpr) / dpr,
        Math.ceil(cell * dpr) / dpr
      );
      return;
    }

    ctx.save();
    ctx.translate(cx, cy);
    if (Math.abs(rot) > 0.002) ctx.rotate(rot);
    if (isSnapping && !isFinder) {
      ctx.fillStyle = `rgba(10, 143, 84, ${(0.88 * alpha).toFixed(3)})`;
    } else if (isFinder && raw > 0.05 && raw < 0.96) {
      ctx.fillStyle = `rgba(15, 16, 18, ${(alpha * 0.92).toFixed(3)})`;
    } else {
      ctx.fillStyle = `rgba(12, 12, 14, ${alpha.toFixed(3)})`;
    }
    ctx.fillRect(-drawSize / 2, -drawSize / 2, drawSize, drawSize);
    ctx.restore();
  };

  for (let i = 0; i < dataModules.length; i++) {
    drawModule(dataModules[i], false);
  }
  for (let i = 0; i < finderModules.length; i++) {
    drawModule(finderModules[i], true);
  }

  const scanPhase = clamp01((t - 0.78) / 0.22);
  if (scanPhase > 0.001) {
    const scanY = originY + cell * 0.4 + scanPhase * (qrSize - cell * 2.8);
    const trailH = cell * 4.4;

    ctx.save();
    const beamGrad = ctx.createLinearGradient(0, scanY - trailH, 0, scanY);
    beamGrad.addColorStop(0, 'rgba(10, 166, 94, 0)');
    beamGrad.addColorStop(1, `rgba(10, 166, 94, ${(0.28 * Math.min(1, scanPhase * 2)).toFixed(3)})`);
    ctx.fillStyle = beamGrad;
    ctx.fillRect(originX - cell * 0.9, scanY - trailH, qrSize + cell * 1.8, trailH);

    ctx.fillStyle = '#0aa65e';
    ctx.fillRect(originX - cell * 1.15, scanY - 1.5, qrSize + cell * 2.3, 3);

    const pulseA = clamp01((t - 0.86) / 0.14);
    if (pulseA > 0) {
      const centerX = originX + qrSize / 2;
      const centerY = originY + qrSize / 2;
      const rings = [0.56, 0.67, 0.78];
      for (let i = 0; i < rings.length; i++) {
        const r = qrSize * (rings[i] + (1 - pulseA) * -0.05);
        const alpha = pulseA * (0.42 - i * 0.12);
        ctx.beginPath();
        ctx.roundRect(centerX - r, centerY - r, r * 2, r * 2, 14 + i * 6);
        ctx.strokeStyle = `rgba(10, 166, 94, ${alpha.toFixed(3)})`;
        ctx.lineWidth = i === 0 ? 2.2 : 1.3;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  const pct = Math.round((lockedCount / totalModules) * 100);
  moduleReadout.textContent = `${lockedCount} / ${totalModules} locked`;
  meterFill.style.width = `${pct}%`;

  const locked = t >= 0.82;
  if (locked) {
    statusPill.className = 'status-pill is-locked';
    statusText.textContent = 'Confirmed';
    meterFill.style.background = '#0a8f54';
    verifiedTag.style.opacity = String(clamp01((t - 0.82) / 0.12));
    phaseLabel.textContent = 'Stage 03 · Verified lock';
    scrollHint.textContent = 'Code verified';
  } else if (t >= 0.18) {
    statusPill.className = 'status-pill is-wave';
    statusText.textContent = 'Regional wave';
    meterFill.style.background = '#0f1012';
    verifiedTag.style.opacity = '0';
    phaseLabel.textContent = 'Stage 02 · Finders pending';
    scrollHint.textContent = 'Scroll to lock finders';
  } else {
    statusPill.className = 'status-pill';
    statusText.textContent = 'Scattered';
    meterFill.style.background = '#0f1012';
    verifiedTag.style.opacity = '0';
    phaseLabel.textContent = 'Stage 01 · Unaligned';
    scrollHint.textContent = 'Scroll to assemble';
  }

  const cornerColor = locked ? '#0a8f54' : '#0f1012';
  for (const el of corners) {
    el.style.borderColor = cornerColor;
  }
}

const proxy = { t: 0 };

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

resize();
window.addEventListener('resize', resize);

if (prefersReduced) {
  proxy.t = 1;
  render(1);
} else {
  gsap.to(proxy, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => render(proxy.t),
  });
}
