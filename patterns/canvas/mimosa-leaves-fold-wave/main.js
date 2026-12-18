/**
 * Mimosa leaves fold in a wave — a self-running canvas loop. A touch pulse at the frond
 * tip sends a folding wave down each pinna: leaflet pairs hinge shut one after another,
 * the petiole droops under the stimulus, then the leaf climbs open again. Every pose is a
 * pure function of the loop clock, so the loop can be warm-started and seeked.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 6.2; // seconds per cycle
const PULSE_T0 = 0.6; // touch pulse appears at the tip
const PULSE_T1 = 1.6; // touch pulse fades out
const WAVE_T0 = 0.75; // folding wave starts at the tip
const WAVE_T1 = 2.25; // folding wave reaches the base
const HOLD_T1 = 2.5; // fully folded, drooped hold
const OPEN_T0 = 2.5; // recovery wave starts at the base
const OPEN_T1 = 3.05; // frond fully open again
const PINNA_PAIRS = 6; // pinna pairs along the petiole
const LEAFLET_PAIRS = 13; // leaflet pairs per pinna
const REST_ANG = -1.14; // petiole angle while open, radians
const DROOP_DELTA = 0.74; // radians the petiole sinks when folded
const PETIOLE_LEN = 470; // design px
const BASE = [150, 700];
// ----------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, u) => a + (b - a) * u;
const rand = (s) => {
  const x = Math.sin(s * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
function ease(u) {
  u = clamp(u, 0, 1);
  return u * u * (3 - 2 * u);
}

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chip = document.querySelector('[data-stage]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let offX = 0;
let offY = 0;
let paper = null;

const FILLS = ['#3a7434', '#437e3a', '#356d31', '#4a863e'];

// One row per leaflet joint: where it hangs, how big it is, how far from the tip it sits.
const joints = [];
for (let k = 0; k < PINNA_PAIRS; k++) {
  const s = 0.16 + k * 0.13;
  const len = 205 * (1 - 0.11 * k);
  for (let side = -1; side <= 1; side += 2) {
    for (let j = 0; j < LEAFLET_PAIRS; j++) {
      joints.push({
        s,
        side,
        d: ((j + 1.2) / (LEAFLET_PAIRS + 1)) * len,
        leafLen: len * 0.34 * (1 - 0.52 * (j / LEAFLET_PAIRS)),
        pos: (k + j / LEAFLET_PAIRS) / PINNA_PAIRS,
        pinna: (k + 0.5) / PINNA_PAIRS,
        fill: FILLS[Math.floor(rand(joints.length + 1) * FILLS.length) % FILLS.length],
        seed: rand(joints.length + 91),
      });
    }
  }
}

function waveFront(t) {
  if (t < WAVE_T0) return 1.15;
  if (t < WAVE_T1) return 1.15 - ((t - WAVE_T0) / (WAVE_T1 - WAVE_T0)) * 1.45;
  return -0.3;
}
function openFront(t) {
  if (t < OPEN_T0) return -0.3;
  if (t < OPEN_T1) return -0.3 + ((t - OPEN_T0) / (OPEN_T1 - OPEN_T0)) * 1.65;
  return 1.35;
}
function foldAt(t, pos) {
  const folded = clamp((pos - waveFront(t)) / 0.2, 0, 1);
  const opened = clamp((openFront(t) - pos) / 0.15, 0, 1);
  return folded * (1 - opened);
}
function droopAt(t) {
  if (t < WAVE_T0) return 0;
  if (t < WAVE_T1) return ease((t - WAVE_T0) / (WAVE_T1 - WAVE_T0));
  if (t < OPEN_T0) return 1;
  if (t < OPEN_T1) return 1 - ease((t - OPEN_T0) / (OPEN_T1 - OPEN_T0));
  return 0;
}

function leaflet(hx, hy, ang, len, fill) {
  const tx = hx + Math.cos(ang) * len;
  const ty = hy + Math.sin(ang) * len;
  const px = Math.cos(ang + Math.PI / 2) * len * 0.15;
  const py = Math.sin(ang + Math.PI / 2) * len * 0.15;
  const mx = hx + Math.cos(ang) * len * 0.5 + px * 0.4;
  const my = hy + Math.sin(ang) * len * 0.5 + py * 0.4;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(hx + px, hy + py);
  ctx.quadraticCurveTo(mx + px * 0.5, my + py * 0.5, tx, ty);
  ctx.quadraticCurveTo(mx - px * 0.5, my - py * 0.5, hx - px, hy - py);
  ctx.closePath();
  ctx.fill();
}

function buildPaper() {
  paper = document.createElement('canvas');
  paper.width = canvas.width;
  paper.height = canvas.height;
  const b = paper.getContext('2d');
  b.setTransform(DPR * unit, 0, 0, DPR * unit, DPR * offX, DPR * offY);
  const fullW = width / unit;
  const fullH = height / unit;
  const ox = -offX / unit;
  const oy = -offY / unit;
  b.fillStyle = '#f2ecdc';
  b.fillRect(ox, oy, fullW, fullH);
  const tint = b.createRadialGradient(400, 330, 200, 400, 360, 860);
  tint.addColorStop(0, 'rgba(120,108,70,0)');
  tint.addColorStop(1, 'rgba(120,108,70,0.1)');
  b.fillStyle = tint;
  b.fillRect(ox, oy, fullW, fullH);
  // Soil mound the frond grows from.
  b.fillStyle = '#6b5a40';
  b.beginPath();
  b.ellipse(165, 712, 92, 26, 0, Math.PI, TAU);
  b.fill();
  b.fillStyle = 'rgba(52,42,28,0.12)';
  b.beginPath();
  b.ellipse(300, 716, 240, 16, 0, 0, TAU);
  b.fill();
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  unit = clamp(Math.min(width / 1280, height / 720), 0.7, 1.35);
  offX = Math.round((width - 1280 * unit) / 2);
  offY = Math.round((height - 720 * unit) / 2);
  buildPaper();
}

function stageText(t) {
  if (t < PULSE_T0) return 'RESTING · FROND OPEN';
  if (t < WAVE_T0) return 'TOUCHED · PULSE AT TIP';
  if (t < WAVE_T1) return 'FOLDING WAVE · SWEEPING DOWN';
  if (t < HOLD_T1) return 'FOLDED · PETIOLE DROOPED';
  if (t < OPEN_T1) return 'RECOVERING · CLIMBING OPEN';
  return 'RECOVERED · FROND OPEN';
}

let chipText = '';
function setChip(text) {
  if (text !== chipText) {
    chipText = text;
    chip.textContent = text;
  }
}

function render(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(paper, 0, 0, width, height);
  ctx.setTransform(DPR * unit, 0, 0, DPR * unit, DPR * offX, DPR * offY);

  const droop = droopAt(t);
  const petAng = REST_ANG + DROOP_DELTA * droop + Math.sin(t * 0.85) * 0.02;
  const ex = BASE[0] + Math.cos(petAng) * PETIOLE_LEN;
  const ey = BASE[1] + Math.sin(petAng) * PETIOLE_LEN;
  const quiver = t > PULSE_T0 && t < PULSE_T1 ? Math.sin((t - PULSE_T0) * Math.PI / (PULSE_T1 - PULSE_T0)) : 0;

  // Petiole.
  ctx.strokeStyle = '#57743a';
  ctx.lineCap = 'round';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(BASE[0], BASE[1]);
  ctx.lineTo(ex, ey);
  ctx.stroke();

  // Pinnae and leaflets, base to tip.
  let lastK = -1;
  let ax = 0;
  let ay = 0;
  let dirL = 0;
  let dirR = 0;
  let len = 0;
  for (let i = 0; i < joints.length; i++) {
    const jt = joints[i];
    if (jt.s !== (lastK === -1 ? null : joints[i - 1].s) || i === 0) {
      lastK = i;
    }
    const k = Math.round(((jt.s - 0.16) / 0.13) * 10) / 10;
    if (i === 0 || joints[i - 1].s !== jt.s) {
      ax = BASE[0] + Math.cos(petAng) * PETIOLE_LEN * jt.s;
      ay = BASE[1] + Math.sin(petAng) * PETIOLE_LEN * jt.s;
      const fp = foldAt(t, jt.pinna);
      const lift = lerp(0.92, 0.26, fp);
      len = 205 * (1 - 0.11 * ((jt.s - 0.16) / 0.13));
      dirL = petAng + lift;
      dirR = petAng - lift;
      ctx.strokeStyle = '#57743a';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax + Math.cos(dirL) * len, ay + Math.sin(dirL) * len);
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax + Math.cos(dirR) * len, ay + Math.sin(dirR) * len);
      ctx.stroke();
    }
    const dir = jt.side > 0 ? dirL : dirR;
    const hx = ax + Math.cos(dir) * jt.d;
    const hy = ay + Math.sin(dir) * jt.d;
    const f = foldAt(t, jt.pos);
    const flutter = (1 - f) * Math.sin(t * 2.3 + jt.pos * 9 + jt.seed * 6) * 0.03;
    const spread = lerp(1.05, 0.12, f) + flutter;
    const leafAng = dir + spread;
    leaflet(hx, hy, leafAng, jt.leafLen * (1 - 0.15 * f), jt.fill);
    const active = f > 0.04 && f < 0.96;
    ctx.fillStyle = active ? '#b4462f' : f >= 0.96 ? '#8a5a35' : '#5d7741';
    ctx.beginPath();
    ctx.arc(hx, hy, 2.6, 0, TAU);
    ctx.fill();
  }

  // Terminal leaflet pair with the touch pulse at its tip.
  const fT = foldAt(t, 1);
  for (let side = -1; side <= 1; side += 2) {
    const ang = petAng + side * lerp(0.55, 0.12, fT) + quiver * Math.sin(t * 38) * 0.07 * side;
    leaflet(ex, ey, ang, 95 * (1 - 0.15 * fT), '#437e3a');
    ctx.fillStyle = quiver > 0 ? '#b4462f' : '#5d7741';
    ctx.beginPath();
    ctx.arc(ex, ey, 3, 0, TAU);
    ctx.fill();
  }

  if (t > PULSE_T0 && t < PULSE_T1) {
    const p = (t - PULSE_T0) / (PULSE_T1 - PULSE_T0);
    const tx = ex + Math.cos(petAng) * 46;
    const ty = ey + Math.sin(petAng) * 46;
    ctx.strokeStyle = `rgba(180,70,47,${0.85 * (1 - p)})`;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(tx, ty, 9 + p * 46, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = `rgba(180,70,47,${0.9 * (1 - p * 0.6)})`;
    ctx.beginPath();
    ctx.arc(tx, ty, 5, 0, TAU);
    ctx.fill();
  }

  setChip(stageText(t));
}

let epoch = null;
document.fonts.ready.then(() => {
  epoch = performance.now();
});

function frame(now) {
  const t = epoch === null ? 0 : ((now - epoch) / 1000) % LOOP;
  render(t);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
