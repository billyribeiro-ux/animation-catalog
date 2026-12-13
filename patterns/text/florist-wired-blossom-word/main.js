/**
 * Wired blossom word. Florist foam is cut as letters; wired chrysanthemums are planted into
 * it one bloom at a time as the page scrolls. Bloom centres are sampled from the glyph's own
 * pixels, so the tribute always fills the letterforms, and each freshly seated stem quivers
 * for under a second, so the page comes to rest after every scroll stop.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'MUMS'; // the word cut into the foam
const WORD_WIDTH = 0.86; // share of the viewport the foam word spans
const WORD_CENTER = 0.61; // vertical centre of the word, as a share of the height
const CAP_MAX = 0.34; // tallest the word's cap height may get, as a share of the height
const BLOOM_TARGET = 240; // blooms sampled into the letterforms
const BLOOM_MIN = 10; // smallest bloom radius, px at 720p scale
const BLOOM_MAX = 19; // largest bloom radius
const SEAT_WINDOW = 0.035; // scroll progress one bloom takes to open
const WOBBLE_MS = 950; // how long a freshly seated stem quivers
const STEM_PILE = 22; // wired stems waiting on the bench
const BENCH_Y = 0.83; // bench line, as a share of the height
// ---------------------------------------------------------------------------------------------

const RINGS = [
  { k: 1.0, n: 13 },
  { k: 0.72, n: 10 },
  { k: 0.46, n: 7 },
];
const PALETTE = [
  ['#c14a26', '#e8703f'], // rust
  ['#cf9334', '#eab654'], // ochre
  ['#e6d9bf', '#f7efdd'], // cream
  ['#b97e88', '#d9a3ac'], // rose
  ['#8c2f44', '#b04a5f'], // burgundy
  ['#d3a94a', '#ecc768'], // gold
];
const FOAM_TOP = '#31543a';
const FOAM_BOTTOM = '#1e3626';

let seed = 20261212;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 0;
let height = 0;
let unit = 1;
let blooms = [];
let stems = [];
let petals = [];
let foamPlate = null;
let bgGrad = null;
let glowGrad = null;
let progress = 0;
let dirty = true;
let lastPlant = -1e9;

const pad3 = (n) => String(n).padStart(3, '0');
const easeOut = (t) => 1 - (1 - t) ** 3;

function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.72, Math.min(1.3, Math.min(width / 1280, height / 720)));

  bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#131b12');
  bgGrad.addColorStop(0.6, '#10160f');
  bgGrad.addColorStop(1, '#0a0e0a');
  const cy = height * WORD_CENTER;
  glowGrad = ctx.createRadialGradient(width * 0.5, cy, 0, width * 0.5, cy, Math.max(width, height) * 0.55);
  glowGrad.addColorStop(0, 'rgba(223, 164, 62, 0.12)');
  glowGrad.addColorStop(0.55, 'rgba(223, 164, 62, 0.04)');
  glowGrad.addColorStop(1, 'rgba(223, 164, 62, 0)');

  // Fit the word: measure at 100px, scale to the target width, cap the cap height.
  ctx.font = '800 100px "Mona Sans Var", "Inter Var", sans-serif';
  const probe = ctx.measureText(WORD);
  if (!probe.width) return;
  let size = (100 * WORD_WIDTH * width) / probe.width;
  const capProbe = probe.actualBoundingBoxAscent || 72;
  if ((size * capProbe) / 100 > height * CAP_MAX) size = (height * CAP_MAX * 100) / capProbe;
  const font = `800 ${Math.round(size)}px "Mona Sans Var", "Inter Var", sans-serif`;
  ctx.font = font;
  const m = ctx.measureText(WORD);
  const capH = m.actualBoundingBoxAscent || size * 0.72;
  const baseline = cy + capH / 2;

  // The foam plate: the word filled like soaked foam, with cell speckle and a soft edge.
  foamPlate = document.createElement('canvas');
  foamPlate.width = canvas.width;
  foamPlate.height = canvas.height;
  const fx = foamPlate.getContext('2d');
  fx.setTransform(DPR, 0, 0, DPR, 0, 0);
  fx.font = font;
  fx.textAlign = 'center';
  fx.textBaseline = 'alphabetic';
  const foamGrad = fx.createLinearGradient(0, baseline - capH, 0, baseline);
  foamGrad.addColorStop(0, FOAM_TOP);
  foamGrad.addColorStop(1, FOAM_BOTTOM);
  fx.fillStyle = foamGrad;
  fx.fillText(WORD, width / 2, baseline);
  fx.lineWidth = 2;
  fx.strokeStyle = 'rgba(233, 240, 222, 0.12)';
  fx.strokeText(WORD, width / 2, baseline);

  // Sample the glyph's own pixels for bloom centres and foam speckle.
  const data = fx.getImageData(0, 0, foamPlate.width, foamPlate.height).data;
  const solid = (x, y) => {
    const px = Math.min(foamPlate.width - 1, Math.max(0, Math.round(x * DPR)));
    const py = Math.min(foamPlate.height - 1, Math.max(0, Math.round(y * DPR)));
    return data[(py * foamPlate.width + px) * 4 + 3] > 140;
  };
  const minX = width * 0.04;
  const maxX = width * 0.96;
  const minY = baseline - capH - 2;
  const maxY = baseline + 2;
  blooms = [];
  let attempts = 0;
  while (blooms.length < BLOOM_TARGET && attempts < 9000) {
    attempts++;
    const x = minX + rnd() * (maxX - minX);
    const y = minY + rnd() * (maxY - minY);
    if (!solid(x, y)) continue;
    const r = (BLOOM_MIN + rnd() * (BLOOM_MAX - BLOOM_MIN)) * unit;
    let clear = true;
    for (const b of blooms) {
      const dx = b.x - x;
      const dy = b.y - y;
      if (dx * dx + dy * dy < ((b.r + r) * 0.52) ** 2) {
        clear = false;
        break;
      }
    }
    if (!clear) continue;
    blooms.push({ x, y, r, tint: Math.floor(rnd() * PALETTE.length), rot: rnd() * Math.PI * 2, phase: rnd() * Math.PI * 2, raw: 0, plantT: -1 });
  }

  // Planting order: a left-to-right sweep loosened with jitter, one bloom at a time.
  let lo = Infinity;
  let hi = -Infinity;
  for (const b of blooms) {
    lo = Math.min(lo, b.x);
    hi = Math.max(hi, b.x);
  }
  const span = Math.max(1, hi - lo);
  for (const b of blooms) {
    b.raw = Math.min(0.99, Math.max(0.01, ((b.x - lo) / span) * 0.68 + rnd() * 0.32));
  }
  blooms.sort((a, b) => a.raw - b.raw);

  let dots = 0;
  while (dots < 520) {
    dots++;
    const x = minX + rnd() * (maxX - minX);
    const y = minY + rnd() * (maxY - minY);
    if (!solid(x, y)) continue;
    fx.fillStyle = rnd() > 0.5 ? 'rgba(0, 0, 0, 0.28)' : 'rgba(255, 255, 255, 0.06)';
    fx.beginPath();
    fx.arc(x, y, 0.7 + rnd() * 1.3, 0, Math.PI * 2);
    fx.fill();
  }

  // Wired stems waiting on the bench, loose fallen petals, a spool of wire.
  stems = [];
  for (let i = 0; i < STEM_PILE; i++) {
    stems.push({
      x: width * (0.38 + rnd() * 0.42),
      y: height * BENCH_Y + 6 + rnd() * 16,
      len: (52 + rnd() * 36) * unit,
      ang: -0.16 + rnd() * 0.32,
      tint: Math.floor(rnd() * PALETTE.length),
      bud: (5 + rnd() * 2.5) * unit,
    });
  }
  stems.sort((a, b) => a.x - b.x);
  petals = [];
  for (let i = 0; i < 14; i++) {
    petals.push({
      x: width * (0.36 + rnd() * 0.5),
      y: height * (BENCH_Y + 0.02) + rnd() * 34 * unit,
      a: rnd() * Math.PI,
      len: (7 + rnd() * 6) * unit,
      wid: (2.6 + rnd() * 1.6) * unit,
      tint: Math.floor(rnd() * PALETTE.length),
    });
  }
}

function drawStem(s) {
  const tipX = s.x + Math.cos(s.ang) * s.len;
  const tipY = s.y + Math.sin(s.ang) * s.len;
  ctx.strokeStyle = '#2c4030';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(s.x, s.y);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  const [dark, light] = PALETTE[s.tint];
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.ellipse(tipX, tipY, s.bud * 1.3, s.bud, s.ang, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.arc(tipX + Math.cos(s.ang) * s.bud * 0.2, tipY + Math.sin(s.ang) * s.bud * 0.2, s.bud * 0.45, 0, Math.PI * 2);
  ctx.fill();
}

function drawBloom(b, now) {
  const seat = Math.min(1, (progress - b.raw) / SEAT_WINDOW);
  if (seat <= 0) return;
  if (b.plantT < 0) {
    b.plantT = now;
    lastPlant = now;
  }
  const open = 0.35 + 0.65 * easeOut(seat);
  const wob = reduced ? 0 : Math.max(0, 1 - (now - b.plantT) / WOBBLE_MS);
  const shake = Math.sin(now * 0.028 + b.phase) * 0.24 * wob;
  const [dark, light] = PALETTE[b.tint];
  // The wire stub seating into the foam.
  ctx.strokeStyle = 'rgba(14, 22, 14, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(b.x, b.y + b.r * open * 0.6);
  ctx.lineTo(b.x, b.y + b.r * open * 0.6 + 7 * unit);
  ctx.stroke();
  // Petal rings, outer first, the inner ring a lighter shade of the same bloom.
  for (let k = 0; k < RINGS.length; k++) {
    const ring = RINGS[k];
    const rr = b.r * open * ring.k;
    const len = rr * 0.56;
    const wid = rr * 0.3;
    const dist = rr * 0.6;
    ctx.fillStyle = k === RINGS.length - 1 ? light : dark;
    for (let i = 0; i < ring.n; i++) {
      const a = b.rot + shake * (k % 2 ? 1 : -0.6) + k * 0.41 + (i * Math.PI * 2) / ring.n;
      ctx.beginPath();
      ctx.ellipse(b.x + Math.cos(a) * dist, b.y + Math.sin(a) * dist, len, wid, a, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Heart of the bloom.
  ctx.fillStyle = '#43301a';
  ctx.beginPath();
  ctx.arc(b.x, b.y, Math.max(2.2, b.r * open * 0.2), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f0d489';
  const heart = b.r * open * 0.13;
  for (let i = 0; i < 4; i++) {
    const a = b.phase + i * 1.7;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * heart, b.y + Math.sin(a) * heart, Math.max(0.8, b.r * 0.045), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSpool() {
  const x = width * 0.915;
  const y = height * BENCH_Y + 26 * unit;
  const r = 13 * unit;
  ctx.strokeStyle = 'rgba(233, 240, 222, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(233, 240, 222, 0.3)';
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.bezierCurveTo(x + 46 * unit, y - 6 * unit, x + 60 * unit, y + 10 * unit, x + 84 * unit, y + 4 * unit);
  ctx.stroke();
}

function draw(now) {
  const p = progress;
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 0, width, height);

  const benchY = height * BENCH_Y;
  ctx.fillStyle = 'rgba(240, 231, 211, 0.025)';
  ctx.fillRect(0, benchY, width, height - benchY);
  ctx.fillStyle = 'rgba(240, 231, 211, 0.1)';
  ctx.fillRect(0, benchY, width, 1);
  drawSpool();

  // Loose petals fallen on the bench.
  for (const petal of petals) {
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = PALETTE[petal.tint][0];
    ctx.beginPath();
    ctx.ellipse(petal.x, petal.y, petal.len, petal.wid, petal.a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The pile of wired stems is consumed as blooms seat, from the left first.
  const left = Math.round(STEM_PILE * (1 - p));
  for (let i = STEM_PILE - left; i < STEM_PILE; i++) drawStem(stems[i]);

  ctx.drawImage(foamPlate, 0, 0, width, height);

  for (const b of blooms) {
    if (b.raw > p) break;
    drawBloom(b, now);
  }
}

function updateRail(p) {
  let count = 0;
  for (const b of blooms) if (b.raw <= p) count++;
  readout.textContent = `${pad3(count)} / ${pad3(blooms.length)}`;
  fill.style.transform = `scaleX(${p})`;
}

function frame(now) {
  if (dirty || (!reduced && now - lastPlant < WOBBLE_MS + 160)) {
    dirty = false;
    draw(now);
  }
  requestAnimationFrame(frame);
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    progress = self.progress;
    dirty = true;
    updateRail(progress);
  },
});

window.addEventListener('resize', () => {
  layout();
  dirty = true;
});

(async () => {
  try {
    await document.fonts.load('800 100px "Mona Sans Var"');
    await document.fonts.ready;
  } catch {
    // Fall back to whatever the canvas resolves; the layout still works.
  }
  layout();
  updateRail(progress);
  draw(performance.now());
  requestAnimationFrame(frame);
})();
