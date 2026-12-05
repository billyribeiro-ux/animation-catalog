/**
 * DNA replication as a living diagram. The double helix rotates in pseudo-3D; a fork
 * travels down the strand and the duplex parts behind it into two daughter duplexes, each
 * parent strand pairing fresh complementary nucleotides that glow as they snap in. Free
 * nucleotides drift in from the pool on the right. One clock drives fork, rotation and the
 * loop, so the page opens mid-replication and restarts with a fade.
 */

// --- Tunables ---------------------------------------------------------------------------------
const AMP = 46;            // helix half-width, px at 720p
const WAVELENGTH = 132;    // px per full twist at 720p
const ROT_SPEED = 1.05;    // radians per second
const REPLICATION_T = 8.6; // seconds for the fork to cross the strand
const HOLD_T = 2.4;        // seconds the finished daughters hold before the fade
const FADE_T = 1.0;        // seconds of fade before a fresh strand is threaded
const SAMPLE = 9;          // px between strand samples
const RUNG_EVERY = 2;      // samples per base pair
const NEW_POP = 1.2;       // seconds a freshly paired nucleotide glows
const MAX_SEP = 0.085;     // daughter separation at the end of the unzip, as a share of width
const SWIMMERS = 14;       // free nucleotides drifting toward the fork
const WARMUP = 3.6;        // seconds into replication when the page opens
// ---------------------------------------------------------------------------------------------

const LOOP = REPLICATION_T + HOLD_T + FADE_T;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const basesReadout = document.querySelector('[data-bases]');
const forkReadout = document.querySelector('[data-fork]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let unit = 1;
let topY = 0;
let botY = 1;
let cx = 0;
let amp = 1;
let k = 1;
let synthPx = 1;
let maxSep = 1;

const ss = (x) => {
  x = x < 0 ? 0 : x > 1 ? 1 : x;
  return x * x * (3 - 2 * x);
};

const BASE_COLORS = ['#2e7d4f', '#b8451a', '#c99a2e', '#3e5fa8']; // A T G C
const INK = 'rgba(58, 44, 28, 0.22)';
const STRAND_A = '#4a3826';
const STRAND_B = '#a4431e';
const STRAND_NEW_A = '#9a7d55';
const STRAND_NEW_B = '#c67a4e';

function seqBase(i) {
  const h = Math.abs(Math.sin(i * 127.1) * 43758.5453) % 1;
  return Math.floor(h * 4) % 4;
}

// Free nucleotides: they drift from the pool on the right toward the fork.
const swimmers = [];
for (let i = 0; i < SWIMMERS; i++) {
  swimmers.push({
    x: 0.55 + Math.random() * 0.45,
    y: 0.25 + Math.random() * 0.55,
    v: 0.05 + Math.random() * 0.05,
    ph: Math.random() * Math.PI * 2,
    base: Math.floor(Math.random() * 4),
  });
}

function makeGlow(size, r, g, b, inner) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g2 = c.getContext('2d');
  const grad = g2.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${inner})`);
  grad.addColorStop(0.4, `rgba(${r}, ${g}, ${b}, ${inner * 0.3})`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  g2.fillStyle = grad;
  g2.fillRect(0, 0, size, size);
  return c;
}
const forkGlow = makeGlow(72, 184, 69, 26, 0.55);

function strandPoint(y, phase, center) {
  const ph = (y - topY) * k + phase;
  return { x: center + Math.sin(ph) * amp, z: Math.cos(ph), ph };
}

// One backbone track over [y0, y1]; center(y) resolved by the caller's closure.
function drawTrack(y0, y1, phase, centerFn, color, freshFn, a) {
  let prev = null;
  for (let y = y0; y <= y1 + 0.001; y += SAMPLE) {
    const yy = Math.min(y, y1);
    const p = strandPoint(yy, phase, centerFn(yy));
    const edge = Math.min(1, (yy - topY) / 14) * Math.min(1, (botY - yy) / 14);
    const d = (p.z + 1) / 2;
    let alpha = (0.3 + 0.45 * d) * edge * a;
    let width = (1.4 + 1.5 * d) * unit;
    if (freshFn) {
      const f = freshFn(yy);
      alpha = Math.min(0.95, alpha + 0.3 * f * edge);
      width += 0.7 * f * unit;
    }
    if (prev !== null) {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(p.x, yy);
      ctx.stroke();
    }
    prev = { x: p.x, y: yy };
  }
  ctx.globalAlpha = 1;
}

function draw(tc, nowSec, dt) {
  ctx.clearRect(0, 0, W, H);
  const rot = nowSec * ROT_SPEED;
  const f = ss(Math.min(1, tc / REPLICATION_T));
  const forkY = topY + (botY - topY) * f;
  const breathe = tc > REPLICATION_T ? 1 + 0.04 * Math.sin(tc * 2) : 1;
  const fadeIn = Math.min(1, tc / 0.4);
  const fadeOut = tc > REPLICATION_T + HOLD_T ? Math.max(0, 1 - (tc - REPLICATION_T - HOLD_T) / FADE_T) : 1;
  const a = fadeIn * fadeOut;

  const sepAt = (y) => ss(Math.min(1, (y - forkY) / (0.3 * H))) * maxSep * breathe;
  const freshAt = (y) => Math.max(0, 1 - (y - forkY) / (NEW_POP * synthPx));

  // Backbones. Above the fork one duplex; below it, two daughters parting.
  drawTrack(topY, botY, rot, (y) => (y < forkY ? cx : cx - sepAt(y)), STRAND_A, null, a);
  drawTrack(topY, botY, rot + Math.PI, (y) => (y < forkY ? cx : cx + sepAt(y)), STRAND_B, null, a);
  drawTrack(Math.max(topY, forkY), botY, rot + Math.PI, (y) => cx - sepAt(y), STRAND_NEW_A, freshAt, a);
  drawTrack(Math.max(topY, forkY), botY, rot, (y) => cx + sepAt(y), STRAND_NEW_B, freshAt, a);

  // Base pairs: batched lines, then coloured nucleotide squares.
  let laid = 0;
  ctx.globalAlpha = 1;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1 * unit;
  ctx.beginPath();
  const rungs = [];
  for (let i = 0, y = topY; y <= botY; i++, y += SAMPLE * RUNG_EVERY) {
    const b = seqBase(i);
    const bc = b ^ 1;
    const ph = (y - topY) * k + rot;
    const xo = Math.sin(ph) * amp;
    const xo2 = Math.sin(ph + Math.PI) * amp;
    const edge = Math.min(1, (y - topY) / 14) * Math.min(1, (botY - y) / 14);
    if (edge <= 0.05) continue;
    if (y < forkY) {
      const d = (Math.cos(ph) + 1) / 2;
      if (Math.abs(xo - xo2) < 10 * unit) continue;
      rungs.push({ x1: cx + xo, x2: cx + xo2, y, b, bc, fresh: 0, a: (0.28 + 0.5 * d) * edge * a });
      ctx.moveTo(cx + xo, y);
      ctx.lineTo(cx + xo2, y);
    } else {
      laid++;
      const sep = sepAt(y);
      const fresh = freshAt(y);
      const d = (Math.cos(ph) + 1) / 2;
      const alpha = Math.min(0.95, (0.3 + 0.5 * d + 0.35 * fresh) * edge * a);
      rungs.push({ x1: cx - sep + xo, x2: cx - sep + xo2, y, b, bc, fresh, a: alpha });
      ctx.moveTo(cx - sep + xo, y);
      ctx.lineTo(cx - sep + xo2, y);
      rungs.push({ x1: cx + sep + xo2, x2: cx + sep + xo, y, b: bc, bc: b, fresh, a: alpha });
      ctx.moveTo(cx + sep + xo2, y);
      ctx.lineTo(cx + sep + xo, y);
    }
  }
  ctx.stroke();

  const dot = 4.4 * unit;
  for (const r of rungs) {
    ctx.globalAlpha = r.a;
    ctx.fillStyle = BASE_COLORS[r.b];
    ctx.fillRect(r.x1 - dot / 2, r.y - dot / 2, dot, dot);
    ctx.fillStyle = BASE_COLORS[r.bc];
    ctx.fillRect(r.x2 - dot / 2, r.y - dot / 2, dot, dot);
    if (r.fresh > 0.25) {
      ctx.globalAlpha = r.a * r.fresh;
      ctx.fillStyle = '#fff8ec';
      const core = dot * 0.5;
      ctx.fillRect(r.x2 - core / 2, r.y - core / 2, core, core);
    }
  }
  laid = laid * 2;
  ctx.globalAlpha = 1;

  // Polymerase glow riding the fork.
  if (f > 0.001 && f < 0.999) {
    const s = 60 * unit;
    ctx.globalAlpha = a * 0.9;
    ctx.drawImage(forkGlow, cx - s / 2, forkY - s / 2, s, s);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#b8451a';
    ctx.fillRect(cx - 1.2 * unit, forkY - 5 * unit, 2.4 * unit, 10 * unit);
  }

  // Free nucleotides drifting in from the pool.
  for (const sw of swimmers) {
    sw.x -= sw.v * dt;
    if (sw.x < 0.52) {
      sw.x = 1.03;
      sw.y = 0.25 + Math.random() * 0.55;
      sw.v = 0.05 + Math.random() * 0.05;
      sw.base = Math.floor(Math.random() * 4);
    }
    const sx = sw.x * W;
    const sy = sw.y * H + Math.sin(nowSec * 1.3 + sw.ph) * 12 * unit;
    const alpha = Math.max(0, Math.min(1, (sx - (cx + 50 * unit)) / 130)) * a;
    if (alpha <= 0.01) continue;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = BASE_COLORS[sw.base];
    const d2 = 4.4 * unit;
    ctx.fillRect(sx - d2 / 2, sy - d2 / 2, d2, d2);
  }
  ctx.globalAlpha = 1;

  basesReadout.textContent = String(laid);
  forkReadout.textContent = `${Math.round(Math.min(1, tc / REPLICATION_T) * 100)}%`;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.lineCap = 'round';
  unit = Math.max(0.7, Math.min(1.3, Math.min(W / 1280, H / 720)));
  topY = H * 0.1;
  botY = H * 0.92;
  cx = W * 0.66;
  amp = AMP * unit;
  k = (Math.PI * 2) / (WAVELENGTH * unit);
  synthPx = (botY - topY) / REPLICATION_T;
  maxSep = MAX_SEP * W;
}

new ResizeObserver(layout).observe(hero);
layout();

let last = performance.now();
let simT = WARMUP % LOOP;
draw(simT, simT, 0);
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  simT += dt;
  draw(simT % LOOP, simT, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
