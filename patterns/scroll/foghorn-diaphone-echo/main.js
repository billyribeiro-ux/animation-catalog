/**
 * A fog-signal diaphone heard against its own echo, scrubbed by scroll.
 *
 * Three states, all pure functions of scroll progress: the receiver charging (the air
 * needle climbs the wall gauge), the blast (sound arcs spread out through parting fog
 * banks toward the headland) and the echo (returning arcs walk back off the cliff while
 * a counter times the round trip in seconds). Nothing is animated by the clock, so each
 * captured stop is a settled state.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BLAST_AT = 0.26; // progress at which the diaphone fires
const PULSES = [0.26, 0.36, 0.46, 0.56]; // four sound pulses, fired in turn
const OUT_SPEED = 1100; // px of front radius per unit of progress, outbound
const BACK_SPEED = 800; // px per unit of progress on the echo's way home
const CLIFF_PX = 330; // horn mouth to headland face, canvas px
const CLIFF_M = 430; // the same distance in metres
const SOUND_MPS = 340; // speed of sound, for the seconds counter
const PSI_MIN = 34; // receiver pressure when the page opens
const PSI_MAX = 220; // charged pressure
// ---------------------------------------------------------------------------------------------

const DW = 1280;
const DH = 720;
const HORIZON = 470;
const MOUTH = { x: 710, y: 508 };
const TAU = Math.PI * 2;
const OUT_TIME = CLIFF_PX / OUT_SPEED;
const P_HEARD = BLAST_AT + OUT_TIME + CLIFF_PX / BACK_SPEED;
const SEC_PER_P = (2 * CLIFF_M) / SOUND_MPS / (P_HEARD - BLAST_AT);
const PX_PER_M = CLIFF_PX / CLIFF_M;

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipLabel = document.querySelector('[data-chip-label]');
const chipValue = document.querySelector('[data-chip-value]');
const stages = [...document.querySelectorAll('[data-stage]')];

let view = { s: 1, ox: 0, oy: 0 };

function layout() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const s = Math.max(w / DW, h / DH);
  view = { s, ox: (w - DW * s) / 2, oy: (h - DH * s) / 2 };
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const psi = (p) => PSI_MIN + (PSI_MAX - PSI_MIN) * clamp01(p / BLAST_AT);

let seed = 9;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const SEA_DASHES = [];
for (let i = 0; i < 64; i++) SEA_DASHES.push([rand() * 1280, 486 + rand() * 220, 18 + rand() * 46]);

const BANKS = [
  { x: 812, y: 516, ry: 26, wobble: [6, -5, 8, -7, 5] },
  { x: 902, y: 590, ry: 31, wobble: [-6, 7, -5, 6, -8] },
  { x: 828, y: 648, ry: 24, wobble: [5, -7, 6, -4, 7] },
];

function fronts(p) {
  const list = [];
  for (const fired of PULSES) {
    const rOut = (p - fired) * OUT_SPEED;
    if (rOut <= 0) continue;
    if (rOut < CLIFF_PX) list.push(rOut);
    else {
      const rBack = CLIFF_PX - (p - fired - OUT_TIME) * BACK_SPEED;
      if (rBack > 4) list.push(rBack);
    }
  }
  return list;
}

function poly(pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function ring(r, core, width) {
  const w = Math.max(4, width);
  ctx.beginPath();
  ctx.arc(MOUTH.x, MOUTH.y, Math.max(2, r), -1.32, 1.32);
  ctx.strokeStyle = core;
  ctx.globalAlpha = 0.16;
  ctx.lineWidth = w * 2.4;
  ctx.stroke();
  ctx.globalAlpha = 0.95;
  ctx.lineWidth = w;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawGauge(value) {
  const gx = 400;
  const gy = 576;
  const gr = 34;
  ctx.beginPath();
  ctx.arc(gx, gy, gr, 0, TAU);
  ctx.fillStyle = '#1d2935';
  ctx.fill();
  ctx.strokeStyle = '#46535f';
  ctx.lineWidth = 3;
  ctx.stroke();
  const a0 = (135 * Math.PI) / 180;
  const sweep = (270 * Math.PI) / 180;
  ctx.beginPath();
  ctx.arc(gx, gy, gr - 6, a0 + sweep * 0.86, a0 + sweep);
  ctx.strokeStyle = '#d4603c';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = '#8fa0ae';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 6; i++) {
    const a = a0 + (sweep * i) / 6;
    ctx.beginPath();
    ctx.moveTo(gx + Math.cos(a) * (gr - 2), gy + Math.sin(a) * (gr - 2));
    ctx.lineTo(gx + Math.cos(a) * (gr - 9), gy + Math.sin(a) * (gr - 9));
    ctx.stroke();
  }
  const a = a0 + sweep * clamp01(value / PSI_MAX);
  ctx.strokeStyle = '#f4e3ae';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(gx + Math.cos(a) * (gr - 8), gy + Math.sin(a) * (gr - 8));
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(gx, gy, 4.5, 0, TAU);
  ctx.fillStyle = '#f4e3ae';
  ctx.fill();
}

function drawBanks(p) {
  const fr = fronts(p);
  for (const bank of BANKS) {
    const d = Math.hypot(bank.x - MOUTH.x, bank.y - MOUTH.y);
    let push = 0;
    let thin = 0;
    for (const r of fr) {
      if (r > d) {
        push += Math.min(46, (r - d) * 0.14);
        thin += 1;
      } else if (d - r < 70) {
        push += (70 - (d - r)) * 0.35;
      }
    }
    const alpha = 1 - Math.min(0.42, thin * 0.14);
    for (let i = 0; i < 5; i++) {
      const ex = bank.x + (i - 2) * 38 + push * (0.7 + i * 0.12);
      const ey = bank.y + bank.wobble[i];
      ctx.globalAlpha = 0.62 * alpha;
      ctx.fillStyle = '#74899b';
      ctx.beginPath();
      ctx.ellipse(ex, ey, 46, bank.ry, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.85 * alpha;
      ctx.fillStyle = '#93a8ba';
      ctx.beginPath();
      ctx.ellipse(ex + 4, ey - 3, 34, bank.ry * 0.62, 0, 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function draw(p) {
  seed = 9;
  ctx.save();
  ctx.translate(view.ox, view.oy);
  ctx.scale(view.s, view.s);

  // Sky, sea, haze line
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
  sky.addColorStop(0, '#22313f');
  sky.addColorStop(1, '#3a4f63');
  ctx.fillStyle = sky;
  ctx.fillRect(-4, -4, DW + 8, HORIZON + 8);
  const sea = ctx.createLinearGradient(0, HORIZON, 0, DH);
  sea.addColorStop(0, '#2a3c4d');
  sea.addColorStop(1, '#182632');
  ctx.fillStyle = sea;
  ctx.fillRect(-4, HORIZON, DW + 8, DH - HORIZON + 8);
  ctx.fillStyle = 'rgba(158, 182, 200, 0.16)';
  ctx.fillRect(-4, HORIZON - 3, DW + 8, 5);
  ctx.strokeStyle = 'rgba(140, 168, 190, 0.16)';
  ctx.lineWidth = 1.6;
  for (const [x, y, len] of SEA_DASHES) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }

  // Clouds
  for (const [cx, cy, cr] of [
    [940, 108, 120],
    [1160, 74, 90],
  ]) {
    ctx.fillStyle = 'rgba(126, 152, 178, 0.45)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, cr, cr * 0.3, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(158, 182, 202, 0.5)';
    ctx.beginPath();
    ctx.ellipse(cx + cr * 0.1, cy - cr * 0.08, cr * 0.6, cr * 0.18, 0, 0, TAU);
    ctx.fill();
  }

  // Headland across the strait
  poly(
    [
      [1006, HORIZON],
      [1044, 336],
      [1092, 284],
      [1184, 256],
      [1284, 246],
      [1284, HORIZON],
    ],
    '#16222d'
  );
  ctx.beginPath();
  ctx.moveTo(1006, HORIZON);
  ctx.lineTo(1044, 336);
  ctx.lineTo(1092, 284);
  ctx.strokeStyle = 'rgba(180, 202, 220, 0.6)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#1e2b37';
  ctx.fillRect(1156, 208, 24, 46);
  ctx.fillStyle = '#f0b45c';
  ctx.beginPath();
  ctx.arc(1168, 218, 5, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240, 180, 92, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(1168, 218, 10, 0, TAU);
  ctx.stroke();

  // Echo striking the cliff face
  for (const fired of PULSES) {
    const age = p - (fired + OUT_TIME);
    if (age <= 0 || age >= 0.3) continue;
    const k = 1 - age / 0.3;
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = 0.24 + 0.4 * k;
      ctx.fillStyle = '#dfeaf1';
      ctx.beginPath();
      ctx.ellipse(1046 + i * 5, 402 + i * 26, 7 + 15 * k, 9 + 13 * k, 0, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Signal station on its rocky point
  poly(
    [
      [232, 724],
      [256, 646],
      [300, 606],
      [338, 578],
      [398, 562],
      [466, 556],
      [528, 562],
      [588, 588],
      [652, 614],
      [706, 656],
      [738, 724],
    ],
    '#182631'
  );
  poly(
    [
      [232, 724],
      [256, 646],
      [300, 606],
      [338, 578],
      [360, 724],
    ],
    '#1e2d3a'
  );
  ctx.fillStyle = '#2b3947';
  ctx.fillRect(320, 500, 300, 148);
  ctx.fillStyle = '#1e2a36';
  ctx.fillRect(308, 486, 322, 20);
  ctx.fillStyle = '#f2b761';
  ctx.fillRect(500, 560, 34, 44);
  ctx.fillRect(556, 560, 34, 44);
  ctx.fillStyle = '#d99b3f';
  ctx.fillRect(500, 560, 34, 8);
  ctx.fillRect(556, 560, 34, 8);
  ctx.fillStyle = '#1b2630';
  ctx.fillRect(448, 592, 42, 56);
  drawGauge(psi(p));
  ctx.fillStyle = '#394653';
  ctx.fillRect(640, 518, 30, 126);
  ctx.fillStyle = '#46535f';
  ctx.beginPath();
  ctx.ellipse(655, 518, 15, 6, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#46535f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(655, 512);
  ctx.lineTo(655, 476);
  ctx.lineTo(620, 476);
  ctx.lineTo(620, 490);
  ctx.stroke();
  poly(
    [
      [620, 489],
      [700, 481],
      [714, 500],
      [714, 516],
      [700, 535],
      [620, 503],
    ],
    '#4b5866'
  );
  ctx.strokeStyle = 'rgba(226, 236, 244, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(624, 490);
  ctx.lineTo(700, 483);
  ctx.stroke();
  ctx.fillStyle = '#d9c9a2';
  ctx.beginPath();
  ctx.ellipse(714, 508, 7, 27, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#0f1822';
  ctx.beginPath();
  ctx.ellipse(714, 508, 4, 21, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#31404e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(664, 512);
  ctx.lineTo(664, 530);
  ctx.stroke();

  // Fog banks, shoved aside by each passing front
  drawBanks(p);

  // The blast and its echo
  if (p >= BLAST_AT && p < BLAST_AT + 0.34) {
    ctx.fillStyle = 'rgba(244, 227, 174, 0.5)';
    ctx.beginPath();
    ctx.arc(MOUTH.x + 14, MOUTH.y, 11, 0, TAU);
    ctx.fill();
  }
  PULSES.forEach((fired, idx) => {
    const rOut = (p - fired) * OUT_SPEED;
    if (rOut <= 0) return;
    if (rOut < CLIFF_PX) {
      if (rOut > 3) ring(rOut, '#f4e3ae', 9 - idx);
    } else {
      const rBack = CLIFF_PX - (p - fired - OUT_TIME) * BACK_SPEED;
      if (rBack > 6) ring(rBack, '#c7dde9', 7);
    }
  });
  if (p >= P_HEARD) {
    ring(46, '#c7dde9', 8);
    ctx.fillStyle = 'rgba(244, 227, 174, 0.9)';
    ctx.beginPath();
    ctx.arc(MOUTH.x + 26, MOUTH.y, 5, 0, TAU);
    ctx.fill();
  }

  ctx.restore();
  updateDom(p);
}

let lastLabel = '';
let lastValue = '';
let lastStage = -1;
function updateDom(p) {
  let label;
  let value;
  let stageIdx;
  if (p < BLAST_AT) {
    label = 'Charging';
    value = `${String(Math.round(psi(p))).padStart(3, '0')} psi`;
    stageIdx = 0;
  } else if (p < BLAST_AT + OUT_TIME) {
    label = 'Blast under way';
    value = `${Math.round(Math.min((p - BLAST_AT) * OUT_SPEED, CLIFF_PX) / PX_PER_M)} of ${CLIFF_M} m`;
    stageIdx = 1;
  } else if (p < P_HEARD) {
    label = 'Echo returning';
    value = `${((p - BLAST_AT) * SEC_PER_P).toFixed(1)} s elapsed`;
    stageIdx = 2;
  } else {
    label = 'Echo heard';
    value = `round trip ${((2 * CLIFF_M) / SOUND_MPS).toFixed(1)} s`;
    stageIdx = 2;
  }
  if (label !== lastLabel) {
    chipLabel.textContent = label;
    lastLabel = label;
  }
  if (value !== lastValue) {
    chipValue.textContent = value;
    lastValue = value;
  }
  if (stageIdx !== lastStage) {
    stages.forEach((el, i) => el.classList.toggle('on', i === stageIdx));
    lastStage = stageIdx;
  }
}

const move = { p: 0 };
gsap
  .timeline({
    scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
  })
  .to(move, { p: 1, ease: 'none', duration: 1 }, 0);

function frame() {
  draw(clamp01(move.p));
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(stage);
layout();
draw(0);
requestAnimationFrame(frame);
