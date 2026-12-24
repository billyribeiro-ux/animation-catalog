/**
 * Cappuccino Stencil Cocoa Dust.
 *
 * Scroll scrubs a three-stage barista dusting sequence over an overhead espresso cup:
 * 0.0 -> brushed brass stencil hovering above golden crema with cutouts aligned;
 * 0.5 -> stencil lifting aside as cocoa powder particles fall and settle into a crisp word;
 * 1.0 -> stencil cleared, word fully dusted on crema, stray specks resting and drifting off the rim.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'AROMA'; // stencil word dusted onto the crema
const COCOA_PARTICLES = 3600; // grains forming the settled word
const RIM_SPECKS = 380; // stray specks dusting the porcelain rim and table
const LIFT_START = 0.22; // scroll progress where the brass stencil begins lifting away
const LIFT_END = 0.84; // scroll progress where the stencil clears the cup
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stepRows = [...document.querySelectorAll('[data-step]')];
const fillEl = document.querySelector('[data-fill]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// Deterministic PRNG for consistent grain & wood texture across frames
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let W = 1280;
let H = 720;
let dpr = 1;
let cx = 0;
let cy = 0;
let rSaucer = 0;
let rCupOuter = 0;
let rCupInner = 0;

let woodCanvas = null;
let cremaCanvas = null;
let stencilCanvas = null;
let wordPoints = [];
let rimSpecks = [];
let currentProgress = 0;

function buildTableTexture() {
  const off = document.createElement('canvas');
  off.width = W;
  off.height = H;
  const g = off.getContext('2d');
  const rng = mulberry32(101);

  const bg = g.createRadialGradient(cx, cy, rSaucer * 0.2, cx, cy, Math.max(W, H) * 0.85);
  bg.addColorStop(0, '#2a1e16');
  bg.addColorStop(0.55, '#1b130e');
  bg.addColorStop(1, '#110c09');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  // Subtle horizontal walnut wood grain
  g.save();
  for (let i = 0; i < 160; i++) {
    const y = rng() * H;
    const h = 1 + rng() * 3.5;
    g.fillStyle = rng() > 0.5 ? `rgba(68, 46, 31, ${0.05 + rng() * 0.08})` : `rgba(8, 5, 3, ${0.06 + rng() * 0.1})`;
    g.fillRect(0, y, W, h);
  }
  g.restore();

  // Warm counter key light from upper-left
  const light = g.createRadialGradient(W * 0.35, H * 0.12, 10, W * 0.45, H * 0.25, W * 0.7);
  light.addColorStop(0, 'rgba(255, 206, 148, 0.09)');
  light.addColorStop(1, 'rgba(255, 206, 148, 0)');
  g.fillStyle = light;
  g.fillRect(0, 0, W, H);

  woodCanvas = off;
}

function buildCremaTexture() {
  const size = Math.ceil(rCupInner * 2 + 4);
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const g = off.getContext('2d');
  const half = size / 2;
  const rng = mulberry32(204);

  g.save();
  g.beginPath();
  g.arc(half, half, rCupInner, 0, Math.PI * 2);
  g.clip();

  // Base golden-caramel crema gradient
  const base = g.createRadialGradient(half - rCupInner * 0.18, half - rCupInner * 0.18, rCupInner * 0.08, half, half, rCupInner);
  base.addColorStop(0, '#e3b884');
  base.addColorStop(0.45, '#cb8e4f');
  base.addColorStop(0.82, '#9d5f2b');
  base.addColorStop(1, '#6b3b18');
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);

  // Velvety microfoam swirls
  for (let i = 0; i < 18; i++) {
    const angle = rng() * Math.PI * 2;
    const rad = rCupInner * (0.18 + rng() * 0.72);
    g.beginPath();
    g.arc(half + Math.cos(angle) * rCupInner * 0.08, half + Math.sin(angle) * rCupInner * 0.08, rad, angle, angle + 1.4 + rng() * 2.2);
    g.strokeStyle = i % 2 === 0 ? `rgba(247, 224, 190, ${0.09 + rng() * 0.12})` : `rgba(92, 48, 18, ${0.08 + rng() * 0.12})`;
    g.lineWidth = 3 + rng() * 10;
    g.lineCap = 'round';
    g.stroke();
  }

  // Fine crema micro-bubbles
  for (let i = 0; i < 420; i++) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * rCupInner * 0.96;
    const x = half + Math.cos(a) * d;
    const y = half + Math.sin(a) * d;
    const rr = 0.6 + rng() * 1.4;
    g.fillStyle = rng() > 0.45 ? 'rgba(255, 236, 206, 0.22)' : 'rgba(72, 36, 12, 0.2)';
    g.beginPath();
    g.arc(x, y, rr, 0, Math.PI * 2);
    g.fill();
  }

  // Soft recessed rim shadow inside cup
  const innerShadow = g.createRadialGradient(half, half, rCupInner * 0.82, half, half, rCupInner);
  innerShadow.addColorStop(0, 'rgba(38, 18, 6, 0)');
  innerShadow.addColorStop(1, 'rgba(38, 18, 6, 0.46)');
  g.fillStyle = innerShadow;
  g.fillRect(0, 0, size, size);
  g.restore();

  cremaCanvas = off;
}

function buildStencilAndParticles() {
  const discR = rCupOuter * 1.04;
  const pad = Math.ceil(discR * 0.42);
  const size = Math.ceil(discR * 2 + pad * 2);
  const half = size / 2;

  // 1) Render crisp letter mask for sampling cocoa grains & punching stencil holes
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = size;
  maskCanvas.height = size;
  const mg = maskCanvas.getContext('2d');

  const fontSize = Math.round(rCupInner * 0.43);
  mg.fillStyle = '#ffffff';
  mg.textAlign = 'center';
  mg.textBaseline = 'middle';
  mg.font = `900 ${fontSize}px "Mona Sans Var", "Inter Var", sans-serif`;
  mg.fillText(WORD, half, half + fontSize * 0.04);

  // Decorative hairline rules above & below word in the brass stencil
  mg.fillRect(half - rCupInner * 0.36, half - fontSize * 0.72, rCupInner * 0.72, Math.max(3, rCupInner * 0.02));
  mg.fillRect(half - rCupInner * 0.28, half + fontSize * 0.68, rCupInner * 0.56, Math.max(3, rCupInner * 0.02));

  // Sample particles inside the word mask
  const imgData = mg.getImageData(0, 0, size, size).data;
  const hits = [];
  const step = Math.max(2, Math.floor(size / 220));
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      if (imgData[(y * size + x) * 4 + 3] > 140) {
        hits.push([x - half, y - half]);
      }
    }
  }

  const rng = mulberry32(309);
  wordPoints = [];
  for (let i = 0; i < COCOA_PARTICLES && hits.length > 0; i++) {
    const pick = hits[Math.floor(rng() * hits.length)];
    const jitterX = (rng() - 0.5) * step * 1.45;
    const jitterY = (rng() - 0.5) * step * 1.45;
    const tx = pick[0] + jitterX;
    const ty = pick[1] + jitterY;
    // Particles begin hovering near the stencil plane and fall onto the crema
    wordPoints.push({
      tx,
      ty,
      startDx: (rng() - 0.5) * 14,
      startDy: -28 - rng() * 44,
      delay: rng() * 0.36,
      size: 1.0 + rng() * 2.1,
      tone: rng(),
    });
  }

  // Rim & drifting stray cocoa specks
  rimSpecks = [];
  for (let i = 0; i < RIM_SPECKS; i++) {
    const angle = rng() * Math.PI * 2;
    const onRim = rng() < 0.62;
    const baseDist = onRim
      ? rCupInner + (rCupOuter - rCupInner) * (0.12 + rng() * 0.86)
      : rCupOuter + rng() * (rSaucer - rCupOuter) * 1.15;
    const driftDist = onRim ? 6 + rng() * 22 : 18 + rng() * 58;
    const driftAngle = angle + (rng() - 0.5) * 0.45;
    rimSpecks.push({
      bx: Math.cos(angle) * baseDist,
      by: Math.sin(angle) * baseDist,
      dx: Math.cos(driftAngle) * driftDist,
      dy: Math.sin(driftAngle) * driftDist,
      size: 0.8 + rng() * 2.0,
      tone: rng(),
      appearAt: 0.35 + rng() * 0.38,
    });
  }

  // 2) Build brushed brass stencil disc with punched-out word
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const sg = off.getContext('2d');

  // Brass tab handle extending to upper-right
  sg.save();
  sg.translate(half, half);
  sg.rotate(-Math.PI * 0.18);
  const tabGrad = sg.createLinearGradient(discR - 6, -16, discR + pad * 0.82, 16);
  tabGrad.addColorStop(0, '#a67b36');
  tabGrad.addColorStop(0.5, '#e8c97a');
  tabGrad.addColorStop(1, '#9b702e');
  sg.fillStyle = tabGrad;
  sg.beginPath();
  sg.roundRect(discR - 10, -15, pad * 0.82, 30, 12);
  sg.fill();
  sg.strokeStyle = 'rgba(255, 240, 194, 0.55)';
  sg.lineWidth = 1.5;
  sg.stroke();
  // Hanging hole in tab
  sg.globalCompositeOperation = 'destination-out';
  sg.beginPath();
  sg.arc(discR + pad * 0.52, 0, 5, 0, Math.PI * 2);
  sg.fill();
  sg.restore();

  // Main circular brass disc
  const brass = sg.createLinearGradient(half - discR, half - discR, half + discR, half + discR);
  brass.addColorStop(0, '#f0d58c');
  brass.addColorStop(0.28, '#c69948');
  brass.addColorStop(0.52, '#f5de9c');
  brass.addColorStop(0.76, '#a87c32');
  brass.addColorStop(1, '#d7b05c');

  sg.fillStyle = brass;
  sg.beginPath();
  sg.arc(half, half, discR, 0, Math.PI * 2);
  sg.fill();

  // Fine concentric brushed-metal lathe rings
  sg.save();
  sg.beginPath();
  sg.arc(half, half, discR - 2, 0, Math.PI * 2);
  sg.clip();
  for (let rr = 14; rr < discR; rr += 3.5) {
    sg.beginPath();
    sg.arc(half, half, rr, 0, Math.PI * 2);
    sg.strokeStyle = rr % 7 < 3.5 ? 'rgba(255, 245, 210, 0.09)' : 'rgba(65, 42, 12, 0.08)';
    sg.lineWidth = 1;
    sg.stroke();
  }
  sg.restore();

  // Rim bevel highlight
  sg.beginPath();
  sg.arc(half, half, discR - 2, 0, Math.PI * 2);
  sg.strokeStyle = 'rgba(255, 244, 206, 0.65)';
  sg.lineWidth = 2.5;
  sg.stroke();

  sg.beginPath();
  sg.arc(half, half, discR - 9, 0, Math.PI * 2);
  sg.strokeStyle = 'rgba(84, 56, 18, 0.45)';
  sg.lineWidth = 1.2;
  sg.stroke();

  // Punch out the stencil letters cleanly
  sg.globalCompositeOperation = 'destination-out';
  sg.drawImage(maskCanvas, 0, 0);
  sg.globalCompositeOperation = 'source-over';

  stencilCanvas = off;
}

function drawCupAndSaucer() {
  // Saucer drop shadow on walnut table
  ctx.save();
  ctx.shadowColor = 'rgba(5, 3, 2, 0.72)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetX = 14;
  ctx.shadowOffsetY = 20;
  ctx.fillStyle = '#e7dfd3';
  ctx.beginPath();
  ctx.arc(cx, cy, rSaucer, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Saucer porcelain shading
  const saucerGrad = ctx.createRadialGradient(cx - rSaucer * 0.25, cy - rSaucer * 0.25, rSaucer * 0.15, cx, cy, rSaucer);
  saucerGrad.addColorStop(0, '#f7f2ea');
  saucerGrad.addColorStop(0.68, '#e4dbd0');
  saucerGrad.addColorStop(0.92, '#cdc1b2');
  saucerGrad.addColorStop(1, '#b5a695');
  ctx.fillStyle = saucerGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, rSaucer, 0, Math.PI * 2);
  ctx.fill();

  // Saucer recessed well ring
  ctx.beginPath();
  ctx.arc(cx, cy, rCupOuter * 1.12, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(130, 114, 96, 0.34)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Cup handle pointing lower-right
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(0.42);
  ctx.shadowColor = 'rgba(28, 18, 10, 0.42)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetX = 6;
  ctx.shadowOffsetY = 9;
  const handleGrad = ctx.createLinearGradient(rCupOuter - 8, -18, rCupOuter + rCupOuter * 0.36, 18);
  handleGrad.addColorStop(0, '#f3ede4');
  handleGrad.addColorStop(0.55, '#ded4c6');
  handleGrad.addColorStop(1, '#c3b5a4');
  ctx.fillStyle = handleGrad;
  ctx.beginPath();
  ctx.roundRect(rCupOuter - 14, -17, rCupOuter * 0.38, 34, 16);
  ctx.fill();
  ctx.restore();

  // Cup body shadow on saucer
  ctx.save();
  ctx.shadowColor = 'rgba(34, 22, 12, 0.48)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetX = 9;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#f3ede5';
  ctx.beginPath();
  ctx.arc(cx, cy, rCupOuter, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Porcelain cup rim gradient
  const rimGrad = ctx.createLinearGradient(cx - rCupOuter, cy - rCupOuter, cx + rCupOuter, cy + rCupOuter);
  rimGrad.addColorStop(0, '#ffffff');
  rimGrad.addColorStop(0.5, '#ede6dc');
  rimGrad.addColorStop(1, '#c8bcae');
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, rCupOuter, 0, Math.PI * 2);
  ctx.fill();

  // Crema fill
  if (cremaCanvas) {
    ctx.drawImage(cremaCanvas, cx - cremaCanvas.width / 2, cy - cremaCanvas.height / 2);
  }
}

function drawCocoaDust(p) {
  // Dust settles primarily between p = 0.08 and p = 0.78
  const dustPhase = smoothstep(0.06, 0.78, p);
  if (dustPhase <= 0.001) return;

  // Soft cocoa halo underneath letters once dust starts landing
  const settledGlow = smoothstep(0.28, 0.85, p);
  if (settledGlow > 0.01) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rCupInner, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalAlpha = settledGlow * 0.32;
    ctx.fillStyle = '#3c1e0e';
    const fontSize = Math.round(rCupInner * 0.43);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${fontSize}px "Mona Sans Var", "Inter Var", sans-serif`;
    ctx.fillText(WORD, cx, cy + fontSize * 0.04);
    ctx.restore();
  }

  // Individual cocoa powder grains falling & settling into crisp letters
  for (let i = 0; i < wordPoints.length; i++) {
    const pt = wordPoints[i];
    const local = clamp((dustPhase - pt.delay * 0.55) / (1 - pt.delay * 0.55), 0, 1);
    if (local <= 0) continue;

    // Ease out cubic for falling grains
    const ease = 1 - (1 - local) ** 3;
    const x = cx + pt.tx + pt.startDx * (1 - ease);
    const y = cy + pt.ty + pt.startDy * (1 - ease);
    const alpha = clamp(local * 1.4, 0, 0.94);

    if (pt.tone < 0.35) {
      ctx.fillStyle = `rgba(43, 20, 10, ${alpha})`;
    } else if (pt.tone < 0.72) {
      ctx.fillStyle = `rgba(68, 33, 17, ${alpha})`;
    } else {
      ctx.fillStyle = `rgba(94, 48, 25, ${alpha * 0.9})`;
    }
    const r = pt.size * (1 + (1 - ease) * 0.65);
    ctx.fillRect(x - r * 0.5, y - r * 0.5, r, r);
  }

  // Airborne cocoa cloud haze during active tapping (peaking around p = 0.45)
  const cloudIntensity = Math.sin(clamp((p - 0.1) / 0.7, 0, 1) * Math.PI);
  if (cloudIntensity > 0.02) {
    const puff = ctx.createRadialGradient(cx, cy - 12, rCupInner * 0.08, cx, cy - 12, rCupInner * 0.95);
    puff.addColorStop(0, `rgba(74, 38, 19, ${cloudIntensity * 0.22})`);
    puff.addColorStop(0.6, `rgba(92, 48, 24, ${cloudIntensity * 0.1})`);
    puff.addColorStop(1, 'rgba(92, 48, 24, 0)');
    ctx.fillStyle = puff;
    ctx.beginPath();
    ctx.arc(cx, cy - 12, rCupInner * 0.95, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRimSpecks(p) {
  const driftPhase = smoothstep(0.45, 1.0, p);
  if (p < 0.34) return;

  for (let i = 0; i < rimSpecks.length; i++) {
    const s = rimSpecks[i];
    const appear = smoothstep(s.appearAt, s.appearAt + 0.18, p);
    if (appear <= 0.01) continue;

    const x = cx + s.bx + s.dx * driftPhase;
    const y = cy + s.by + s.dy * driftPhase;
    const alpha = appear * (0.55 + s.tone * 0.35) * (1 - driftPhase * 0.18);

    ctx.fillStyle = s.tone > 0.45 ? `rgba(54, 26, 13, ${alpha})` : `rgba(82, 42, 21, ${alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBrassStencil(p) {
  if (!stencilCanvas) return;
  const lift = smoothstep(LIFT_START, LIFT_END, p);
  if (lift >= 0.995) return;

  // Hovering at p=0 (slightly elevated shadow), lifting up-right as p -> 0.84
  const offsetX = lift * (rSaucer * 1.45);
  const offsetY = -lift * (rSaucer * 1.05);
  const scale = 1 + lift * 0.12;
  const rot = lift * 0.24;
  const alpha = 1 - smoothstep(0.72, 0.98, lift);

  // Elevated shadow cast onto the crema & rim
  const shadowOffsetX = 10 + lift * 36;
  const shadowOffsetY = 14 + lift * 42;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx + offsetX, cy + offsetY);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  ctx.shadowColor = `rgba(20, 10, 4, ${0.42 * (1 - lift * 0.55)})`;
  ctx.shadowBlur = 16 + lift * 24;
  ctx.shadowOffsetX = shadowOffsetX;
  ctx.shadowOffsetY = shadowOffsetY;

  ctx.drawImage(stencilCanvas, -stencilCanvas.width / 2, -stencilCanvas.height / 2);

  // Fine cocoa dust resting on top of the brass stencil surface
  if (p > 0.02 && p < 0.78) {
    const tapAmt = smoothstep(0.0, 0.45, p) * (1 - smoothstep(0.55, 0.82, p));
    ctx.shadowColor = 'transparent';
    const dustGrad = ctx.createRadialGradient(0, 0, rCupInner * 0.1, 0, 0, rCupOuter * 0.9);
    dustGrad.addColorStop(0, `rgba(62, 30, 14, ${0.26 * tapAmt})`);
    dustGrad.addColorStop(1, 'rgba(62, 30, 14, 0)');
    ctx.fillStyle = dustGrad;
    ctx.beginPath();
    ctx.arc(0, 0, rCupOuter * 0.95, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function updateUI(p) {
  const activeIdx = p < 0.34 ? 0 : p < 0.76 ? 1 : 2;
  stepRows.forEach((row, idx) => {
    row.classList.toggle('is-active', idx === activeIdx);
  });
  fillEl.style.transform = `scaleX(${clamp(p, 0, 1)})`;
}

function draw(progress) {
  currentProgress = clamp(progress, 0, 1);
  const p = reduced ? (currentProgress > 0.5 ? 1 : 0) : currentProgress;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (woodCanvas) {
    ctx.drawImage(woodCanvas, 0, 0, W, H);
  } else {
    ctx.fillStyle = '#17110d';
    ctx.fillRect(0, 0, W, H);
  }

  drawCupAndSaucer();
  drawCocoaDust(p);
  drawRimSpecks(p);
  drawBrassStencil(p);
  updateUI(currentProgress);
}

function resize() {
  W = window.innerWidth;
  H = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;

  cx = W * 0.675;
  cy = H * 0.5;
  rSaucer = Math.min(H * 0.42, W * 0.255);
  rCupOuter = rSaucer * 0.72;
  rCupInner = rCupOuter * 0.85;

  buildTableTexture();
  buildCremaTexture();
  buildStencilAndParticles();
  draw(currentProgress);
}

async function init() {
  try {
    await document.fonts.load('900 110px "Mona Sans Var"');
  } catch (_) {
    // fallback font if load rejects
  }
  await document.fonts.ready;
  resize();

  ScrollTrigger.create({
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate(self) {
      draw(self.progress);
    },
  });

  window.addEventListener('resize', resize);
}

init();
