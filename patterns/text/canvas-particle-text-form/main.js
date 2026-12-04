/**
 * Particle display type: each word is rasterised offscreen and sampled to a lattice of target
 * points; a fixed swarm of glow sprites interpolates from the previous word's lattice (or its
 * park position) into the current one with per-particle stagger and a curved detour. Every
 * frame is a pure function of the clock, so the cycle warms up, loops, and survives a slow
 * software-rendered gate without stretching.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORDS = ['FORM', 'FLOW'];
const POINT_GAP = 4; // px between sampled target points
const FORM_TIME = 2.4; // seconds a word takes to assemble
const HOLD_TIME = 2.2; // seconds the formed word holds before morphing
const WARMUP = 0.35; // seconds of the cycle already played when the page opens
const MAX_PARTICLES = 4200;
const DOT = 5; // base sprite size in px
const TWINKLE = 1.6; // px of shimmer once formed
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const phaseEl = document.querySelector('[data-phase]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const CYCLE = (FORM_TIME + HOLD_TIME) * WORDS.length;

const sprite = document.createElement('canvas');
sprite.width = 32;
sprite.height = 32;
{
  const g = sprite.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255, 238, 205, 1)');
  grad.addColorStop(0.4, 'rgba(255, 166, 84, 0.85)');
  grad.addColorStop(1, 'rgba(255, 118, 40, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
}

const lattices = []; // per word: { pts, w, h, font }
let particles = [];
let W = 1;
let H = 1;

function sampleWord(word, fontSize) {
  const off = document.createElement('canvas');
  const g = off.getContext('2d');
  const font = `800 ${fontSize}px 'Mona Sans Var', 'Inter Var', sans-serif`;
  g.font = font;
  const w = Math.ceil(g.measureText(word).width) + 4;
  const h = Math.ceil(fontSize * 1.4);
  off.width = w;
  off.height = h;
  g.font = font;
  g.textBaseline = 'middle';
  g.fillStyle = '#fff';
  g.fillText(word, 2, h / 2);
  const data = g.getImageData(0, 0, w, h).data;
  const pts = [];
  for (let y = POINT_GAP / 2; y < h; y += POINT_GAP) {
    for (let x = POINT_GAP / 2; x < w; x += POINT_GAP) {
      if (data[(y * w + x) * 4 + 3] > 120) pts.push([x - w / 2, y - h / 2]);
    }
  }
  return { pts, w, h, font };
}

function shuffled(n, seed) {
  const arr = [];
  for (let i = 0; i < n; i++) arr.push(i);
  let s = seed;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function build() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const probe = sampleWord(WORDS[0], 100);
  const fitted = Math.min((W * 0.8) / (probe.w / 100), (H * 0.34) / (probe.h / 100), 320);
  const fontSize = Math.round(fitted);
  WORDS.forEach((word, k) => {
    lattices[k] = sampleWord(word, fontSize);
  });

  const need = Math.min(MAX_PARTICLES, Math.max(lattices[0].pts.length, lattices[1].pts.length));
  const maps = [shuffled(lattices[0].pts.length, 11), shuffled(lattices[1].pts.length, 29)];
  particles = [];
  for (let i = 0; i < need; i++) {
    particles.push({
      map0: maps[0][i % maps[0].length],
      map1: maps[1][i % maps[1].length],
      sx: (Math.random() - 0.5) * W,
      sy: (Math.random() - 0.5) * H,
      px: (Math.random() - 0.5) * W * 1.15, // park position when a word has no post for it
      py: (Math.random() - 0.5) * H * 1.15,
      phase: Math.random() * Math.PI * 2,
      swirl: 40 + Math.random() * 90,
      ang: Math.random() * Math.PI * 2,
      stag: (i % 50) * 0.012,
    });
  }
  countEl.textContent = String(need).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

let lastLabel = '';

function easeOutQuint(t) {
  return 1 - Math.pow(1 - t, 5);
}

function frame(nowMs) {
  requestAnimationFrame(frame);
  const now = nowMs / 1000;
  const t = (now + WARMUP) % CYCLE;
  const seg = FORM_TIME + HOLD_TIME;
  const wordIndex = Math.floor(t / seg) % WORDS.length;
  const prevIndex = (wordIndex + WORDS.length - 1) % WORDS.length;
  const local = t - wordIndex * seg;
  const cur = lattices[wordIndex];
  const prev = lattices[prevIndex];
  const cx = W / 2;
  const cy = H * 0.5;

  ctx.clearRect(0, 0, W, H);
  ctx.font = cur.font;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(232, 226, 210, 0.05)';
  ctx.fillText(WORDS[wordIndex], cx - cur.w / 2, cy);

  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    const to = wordIndex === 0 ? cur.pts[p.map0] : cur.pts[p.map1];
    const from = prevIndex === 0 ? prev.pts[p.map0] : prev.pts[p.map1];
    const e = easeOutQuint(Math.max(0, Math.min(1, (local - p.stag) / FORM_TIME)));
    const bow = Math.sin(e * Math.PI) * p.swirl;
    const bx = Math.cos(p.ang) * bow;
    const by = Math.sin(p.ang) * bow;
    const fx = from ? from[0] : p.px;
    const fy = from ? from[1] : p.py;
    let x;
    let y;
    let alpha;
    if (to) {
      x = cx + fx + (to[0] - fx) * e + bx;
      y = cy + fy + (to[1] - fy) * e + by;
      x += Math.sin(now * 1.7 + p.phase) * TWINKLE * e;
      y += Math.cos(now * 1.3 + p.phase) * TWINKLE * e;
      alpha = Math.min(1, 0.3 + e * 0.8);
    } else {
      x = cx + fx + (p.px - fx) * e + bx * 0.5;
      y = cy + fy + (p.py - fy) * e + by * 0.5;
      alpha = (1 - e) * 0.85;
    }
    if (alpha < 0.02) continue;
    const s = DOT + Math.sin(now * 2.3 + p.phase) * 1.6 + (1 - e) * 2;
    ctx.globalAlpha = alpha * 0.9;
    ctx.drawImage(sprite, x - s / 2, y - s / 2, s, s);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  const label =
    (local < FORM_TIME ? 'forming ' : 'holding ') +
    WORDS[wordIndex] +
    ' · ' +
    String(Math.round(Math.min(1, local / FORM_TIME) * 100)).padStart(3, '0') +
    '%';
  if (label !== lastLabel) {
    lastLabel = label;
    phaseEl.textContent = label;
  }
}

let resizeTimer = 0;
async function start() {
  try {
    await document.fonts.load("800 100px 'Mona Sans Var'");
  } catch (err) {
    // font load is best-effort; the sampling stack still works
  }
  build();
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(build, 220);
  });
  requestAnimationFrame(frame);
}
start();
