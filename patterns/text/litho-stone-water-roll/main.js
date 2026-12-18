/**
 * Stone lithography as a five-step loop: greasy crayon lettering draws onto the limestone
 * wrong-reading (a lithographer draws the stone in mirror), the etch fixes it, a water sheen
 * sweeps the wet stone, rollers ink only the greasy drawing while the water-logged stone
 * rejects ink, and the first proof pulls onto paper reading right.
 * Everything on the canvas is a pure function of the loop clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 11.6; // seconds of the whole press loop
const WATER_AT = 3.2; // the sponge pass begins
const INK_AT = 5.6; // the first roller pass begins
const PROOF_AT = 8.2; // the sheet slides in
const SHEEN_SWEEP = 1.2; // seconds for the water band to cross the stone
// ---------------------------------------------------------------------------------------------

const STAGES = [
  { at: 0, chip: '1 · DRAWING — GREASY CRAYON' },
  { at: 2.2, chip: '2 · ETCH — ACID & GUM ARABIC' },
  { at: WATER_AT, chip: '3 · WATER — SHEEN REPELS INK' },
  { at: INK_AT, chip: '4 · ROLLING — INK TAKES THE GREASE' },
  { at: PROOF_AT, chip: '5 · FIRST PULL — PROOF READS RIGHT' },
  { at: 11.0, chip: 'WIPING THE STONE — READY' },
];

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipEl = document.querySelector('[data-chip]');
const steps = [...document.querySelectorAll('[data-step]')];
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const CRAYON = '#474c54';
const INK = '#17191d';
let W = 1;
let H = 1;
let slab = { x: 0, y: 0, w: 1, h: 1 };
let stoneTex = null;
let sparkles = [];

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (p) => p * p * (3 - 2 * p);

// The hand-lettered word, one stroke list in stone-local coordinates.
const oPts = [];
for (let i = 0; i <= 16; i++) {
  const a = -Math.PI / 2 + (i / 16) * Math.PI * 2;
  oPts.push([0.82 + Math.cos(a) * 0.075, 0.43 + Math.sin(a) * 0.19]);
}
const MOTIF = [
  { p: [[0.145, 0.24], [0.145, 0.62]], w: 3.2 },
  { p: [[0.145, 0.62], [0.255, 0.61]], w: 3.2 },
  { p: [[0.315, 0.24], [0.315, 0.62]], w: 3.4 },
  { p: [[0.375, 0.235], [0.505, 0.235]], w: 3.2 },
  { p: [[0.44, 0.235], [0.44, 0.62]], w: 3.2 },
  { p: [[0.565, 0.24], [0.565, 0.62]], w: 3.4 },
  { p: [[0.695, 0.24], [0.695, 0.62]], w: 3.4 },
  { p: [[0.565, 0.43], [0.695, 0.43]], w: 3.2 },
  { p: oPts, w: 3.2 },
  { p: [[0.1, 0.7], [0.3, 0.685], [0.55, 0.7], [0.88, 0.685]], w: 2.4 },
];

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  slab = { x: W * 0.19, y: H * 0.24, w: W * 0.62, h: H * 0.46 };
  buildStone();
  sparkles = Array.from({ length: 46 }, () => ({
    u: Math.random(),
    v: Math.random(),
    p: Math.random() * 6.28,
    r: 1 + Math.random() * 1.6,
  }));
}

function buildStone() {
  stoneTex = document.createElement('canvas');
  stoneTex.width = Math.max(2, Math.round(slab.w));
  stoneTex.height = Math.max(2, Math.round(slab.h));
  const c = stoneTex.getContext('2d');
  const w = stoneTex.width;
  const h = stoneTex.height;
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#a2a7ad');
  g.addColorStop(0.5, '#969ba2');
  g.addColorStop(1, '#8b9097');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 700; i++) {
    const dark = Math.random() > 0.5;
    c.fillStyle = dark ? 'rgba(58,62,68,0.09)' : 'rgba(235,238,242,0.09)';
    c.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 1.5);
  }
  c.strokeStyle = 'rgba(70,75,82,0.22)';
  c.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const y = (0.12 + Math.random() * 0.76) * h;
    c.beginPath();
    c.moveTo(0, y);
    c.bezierCurveTo(w * 0.3, y + (Math.random() - 0.5) * 30, w * 0.7, y + (Math.random() - 0.5) * 30, w, y + (Math.random() - 0.5) * 16);
    c.stroke();
  }
  c.strokeStyle = 'rgba(255,255,255,0.3)';
  c.beginPath();
  c.moveTo(2, 2);
  c.lineTo(w - 2, 2);
  c.stroke();
  c.strokeStyle = 'rgba(40,44,50,0.35)';
  c.beginPath();
  c.moveTo(2, h - 2);
  c.lineTo(w - 2, h - 2);
  c.stroke();
}
window.addEventListener('resize', layout);
layout();

// Draw the lettering; progress reveals it stroke by stroke, mirror draws it wrong-reading on the stone.
function drawMotif(box, color, alpha, progress, mirror) {
  const { x, y, w, h } = box;
  const lens = MOTIF.map((s) => {
    let l = 0;
    for (let k = 1; k < s.p.length; k++) {
      const ax = x + s.p[k - 1][0] * w;
      const ay = y + s.p[k - 1][1] * h;
      const bx = x + s.p[k][0] * w;
      const by = y + s.p[k][1] * h;
      l += Math.hypot(bx - ax, by - ay);
    }
    return l;
  });
  ctx.save();
  if (mirror) {
    ctx.translate(2 * x + w, 0);
    ctx.scale(-1, 1);
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  let travelled = progress * lens.reduce((a, b) => a + b, 0);
  for (let i = 0; i < MOTIF.length; i++) {
    if (travelled <= 0.5) break;
    const s = MOTIF[i];
    ctx.lineWidth = Math.max(3, s.w * h * 0.011);
    ctx.setLineDash([travelled, travelled + lens[i] + 10]);
    ctx.beginPath();
    ctx.moveTo(x + s.p[0][0] * w, y + s.p[0][1] * h);
    for (let k = 1; k < s.p.length; k++) ctx.lineTo(x + s.p[k][0] * w, y + s.p[k][1] * h);
    ctx.stroke();
    travelled -= lens[i];
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  ctx.restore();
}

function rollerPass(t, from, to, leftToRight) {
  const p = ease(clamp01((t - from) / (to - from)));
  const x = leftToRight ? slab.x - 60 + (slab.w + 120) * p : slab.x + slab.w + 60 - (slab.w + 120) * p;
  return { p, x, alpha: Math.min(clamp01((t - from) / 0.12), clamp01((to - t) / 0.12)) };
}

function drawRoller(x, alpha) {
  const rw = slab.w * 0.26;
  const rh = Math.max(16, slab.h * 0.07);
  const ry = slab.y + slab.h * 0.52;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#2a2d33';
  ctx.fillRect(x - 3, ry - rh / 2 - 30, 6, 30);
  ctx.beginPath();
  ctx.arc(x, ry - rh / 2 - 34, 7, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(x - rw / 2, 0, x + rw / 2, 0);
  g.addColorStop(0, '#3d4147');
  g.addColorStop(0.5, '#26292f');
  g.addColorStop(1, '#1b1e23');
  ctx.beginPath();
  ctx.roundRect(x - rw / 2, ry - rh / 2, rw, rh, 10);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
}

let stageIdx = -1;
function setStage(i) {
  if (i === stageIdx) return;
  stageIdx = i;
  chipEl.textContent = STAGES[i].chip;
  steps.forEach((el, k) => el.classList.toggle('active', k === Math.min(i, 4)));
}

let t0 = null;
function frame(now) {
  if (t0 === null) t0 = now;
  const t = ((now - t0) / 1000) % LOOP;
  let si = 0;
  for (let k = 0; k < STAGES.length; k++) if (t >= STAGES[k].at) si = k;
  setStage(si);

  ctx.fillStyle = '#ece7dc';
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.shadowColor = 'rgba(23,21,15,0.28)';
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 14;
  ctx.beginPath();
  ctx.roundRect(slab.x, slab.y, slab.w, slab.h, 14);
  ctx.fillStyle = '#969ba2';
  ctx.fill();
  ctx.restore();
  ctx.drawImage(stoneTex, slab.x, slab.y, slab.w, slab.h);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(slab.x, slab.y, slab.w, slab.h, 14);
  ctx.clip();

  if (si >= 1 && si < 3) {
    const eb = Math.sin(clamp01((t - 2.2) / 1.2) * Math.PI);
    ctx.fillStyle = `rgba(96,132,164,${0.16 * eb})`;
    ctx.fillRect(slab.x, slab.y, slab.w, slab.h);
  }

  const drawProgress = si === 0 ? clamp01((t - 0.15) / 1.9) : 1;
  const baseColor = si >= 4 ? INK : CRAYON;
  drawMotif(slab, baseColor, si === 0 ? 0.95 : 1, drawProgress, true);

  if (t >= WATER_AT) {
    const wet = clamp01((t - WATER_AT) / 0.4);
    ctx.fillStyle = `rgba(48,70,92,${0.16 * wet})`;
    ctx.fillRect(slab.x, slab.y, slab.w, slab.h);
    let bx;
    let ba;
    if (t < WATER_AT + 1.5) {
      const p = ease(clamp01((t - WATER_AT + 0.3) / SHEEN_SWEEP));
      bx = slab.x - slab.w * 0.45 + slab.w * 1.9 * p;
      ba = 1;
    } else {
      bx = slab.x + slab.w * 0.45;
      ba = 0.8 + 0.2 * Math.sin(t * 2.1);
    }
    const fade = t < INK_AT + 1.0 ? 1 : clamp01(1 - (t - INK_AT - 1.0) / 1.2);
    const g = ctx.createLinearGradient(bx, 0, bx + slab.w * 0.45, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, `rgba(255,255,255,${0.55 * ba * fade})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(slab.x, slab.y, slab.w, slab.h);
    if (t < INK_AT + 1.4) {
      const env = Math.min(clamp01((t - WATER_AT) / 0.4), clamp01((INK_AT + 1.4 - t) / 0.6));
      for (const s of sparkles) {
        const a = env * (0.3 + 0.45 * Math.max(0, Math.sin(t * 3.2 + s.p)));
        if (a < 0.03) continue;
        ctx.fillStyle = `rgba(255,255,255,${a})`;
        ctx.beginPath();
        ctx.arc(slab.x + s.u * slab.w, slab.y + s.v * slab.h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  if (si === 3) {
    const p1 = rollerPass(t, INK_AT, INK_AT + 1.2, true);
    if (p1.alpha > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(slab.x - 4, slab.y, p1.x - slab.x + 4, slab.h);
      ctx.clip();
      drawMotif(slab, INK, 1, 1, true);
      ctx.restore();
    }
    const p2 = rollerPass(t, INK_AT + 1.2, INK_AT + 2.4, false);
    if (p2.alpha > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(p2.x, slab.y, slab.x + slab.w + 4 - p2.x, slab.h);
      ctx.clip();
      drawMotif(slab, INK, 1, 1, true);
      ctx.restore();
    }
  }
  ctx.restore();

  if (si === 3) {
    const p1 = rollerPass(t, INK_AT, INK_AT + 1.2, true);
    const p2 = rollerPass(t, INK_AT + 1.2, INK_AT + 2.4, false);
    if (p1.alpha > 0) drawRoller(p1.x, p1.alpha);
    else if (p2.alpha > 0) drawRoller(p2.x, p2.alpha);
  }

  drawPaper(t);
  requestAnimationFrame(frame);
}

function drawPaper(t) {
  if (t < PROOF_AT) return;
  const pw = slab.w * 0.88;
  const ph = slab.h * 0.84;
  const cx = slab.x + slab.w / 2;
  const cy = slab.y + slab.h / 2;
  let x = cx;
  let a = 1;
  let rot = -0.02;
  if (t < PROOF_AT + 0.4) {
    const e = ease(clamp01((t - PROOF_AT) / 0.4));
    x = slab.x + slab.w + pw * 0.5 + (cx - slab.x - slab.w - pw * 0.5) * e;
    a = e;
  } else if (t >= 11.0) {
    const e = clamp01((t - 11.0) / 0.6);
    x = cx - (cx - slab.x + pw * 0.7) * e * e;
    a = 1 - e;
    rot = -0.02 - 0.05 * e;
    if (a <= 0.01) return;
  }
  if (t >= 8.6 && t < 8.88) {
    const b = Math.sin(((t - 8.6) / 0.28) * Math.PI);
    ctx.fillStyle = `rgba(255,255,255,${0.13 * b})`;
    ctx.fillRect(slab.x - 6, slab.y - 6, slab.w + 12, slab.h + 12);
  }
  ctx.save();
  ctx.translate(x, cy);
  ctx.rotate(rot);
  ctx.globalAlpha = a;
  ctx.shadowColor = 'rgba(23,21,15,0.3)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 10;
  ctx.beginPath();
  ctx.roundRect(-pw / 2, -ph / 2, pw, ph, 6);
  ctx.fillStyle = '#f6f1e6';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  drawMotif({ x: -pw / 2 + pw * 0.05, y: -ph / 2 + ph * 0.07, w: pw * 0.9, h: ph * 0.86 }, '#1d2025', 1, 1, false);
  ctx.strokeStyle = '#c0392b';
  ctx.lineWidth = 1.5;
  const rx = -pw / 2 + 24;
  const ry = -ph / 2 + 24;
  ctx.beginPath();
  ctx.moveTo(rx - 8, ry);
  ctx.lineTo(rx + 8, ry);
  ctx.moveTo(rx, ry - 8);
  ctx.lineTo(rx, ry + 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(rx, ry, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

requestAnimationFrame(frame);
