/**
 * Paper chromatography. Scroll drives one draw call: the solvent front climbs the
 * blotter strip, the ink spot resolves into four pigment bands whose heights stay at
 * their Rf fractions of the front, and the finished run is annotated with leader lines
 * and Rf values read off the drawn band positions. Every frame is a pure function of
 * scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6;            // seconds the drawing lags behind the scroll
const PIGMENTS = [
  { name: 'INDIGO', rf: 0.15, color: '#383a68' },
  { name: 'COBALT', rf: 0.32, color: '#2c62a6' },
  { name: 'OCHRE', rf: 0.55, color: '#b57f2c' },
  { name: 'GAMBOGE', rf: 0.78, color: '#d8b23c' },
];
const FRONT_TOP_Y = 140;      // final height of the solvent front, on the STOP line
const FRONT_START_Y = 612;    // where the front starts, just above the dish
const ORIGIN_Y = 540;         // pencil START line — Rf is measured from here
const RESOLVE = [0.55, 0.95]; // bands sharpen into flat, readable bars
const LABELS_AT = [0.84, 0.93]; // Rf annotation fades in
// ---------------------------------------------------------------------------------------------

const seg = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const hexA = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const frontEl = document.querySelector('[data-front]');
const runEl = document.querySelector('[data-run]');
const fillEl = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1280;
let H = 720;
let U = 1;

function layout() {
  W = Math.max(320, stage.clientWidth);
  H = Math.max(240, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.min(W / 1280, H / 720);
}

const STRIP = { x: 805, w: 130, top: 88, bottom: 622 };

let seed = 7;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const FIBERS = Array.from({ length: 16 }, () => [8 + rnd() * 114, 110 + rnd() * 480, 18 + rnd() * 44]);
const FLECKS = Array.from({ length: 40 }, () => [486 + rnd() * 126, 60 + rnd() * 630, rnd()]);

function drawBoard() {
  ctx.fillStyle = '#252a31';
  ctx.beginPath();
  ctx.roundRect(618, 36, 626, 664, 8);
  ctx.fill();
  const sheen = ctx.createRadialGradient(930, 300, 80, 930, 360, 620);
  sheen.addColorStop(0, 'rgba(255, 244, 220, 0.05)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.24)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.roundRect(618, 36, 626, 664, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 236, 217, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(619, 37, 624, 662, 8);
  ctx.stroke();
}

function drawStand() {
  ctx.fillStyle = '#a99f8a';
  ctx.fillRect(697, 64, 7, 576);
  ctx.fillStyle = '#8d8271';
  ctx.beginPath();
  ctx.ellipse(700, 646, 30, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a99f8a';
  ctx.fillRect(700, 92, 148, 6);
}

function drawClamp() {
  ctx.fillStyle = '#4a443c';
  ctx.fillRect(846, 78, 48, 28);
  ctx.fillStyle = '#2e2a24';
  ctx.beginPath();
  ctx.arc(870, 92, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawStrip(wetTop, front, res, labelA) {
  const x = STRIP.x;
  const w = STRIP.w;
  const top = STRIP.top;
  const bottom = STRIP.bottom;
  ctx.fillStyle = '#fbf9f2';
  ctx.fillRect(x, top, w, bottom - top);
  ctx.fillStyle = 'rgba(60, 54, 40, 0.3)';
  ctx.fillRect(x + w, top, 3, bottom - top);
  ctx.fillStyle = 'rgba(60, 54, 40, 0.16)';
  ctx.fillRect(x - 2, top, 2, bottom - top);
  ctx.strokeStyle = 'rgba(120, 110, 88, 0.16)';
  ctx.lineWidth = 1;
  FIBERS.forEach(([fx, fy, len]) => {
    ctx.beginPath();
    ctx.moveTo(x + fx, fy);
    ctx.lineTo(x + fx + 3, fy + len);
    ctx.stroke();
  });
  ctx.fillStyle = 'rgba(70, 62, 48, 0.7)';
  ctx.fillRect(x + 5, ORIGIN_Y - 1, w - 10, 1.5);
  ctx.fillStyle = `rgba(43, 42, 74, ${0.45 * seg(front, 8, 30)})`;
  ctx.fillRect(x + 10, ORIGIN_Y + 1, w - 20, 3);
  const spotFade = 1 - seg(front, 8, 30);
  if (spotFade > 0) {
    ctx.fillStyle = `rgba(43, 42, 74, ${0.92 * spotFade})`;
    ctx.beginPath();
    ctx.ellipse(x + w / 2, ORIGIN_Y - 4, 13, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (wetTop < bottom - 4) {
    ctx.fillStyle = 'rgba(176, 167, 141, 0.5)';
    ctx.fillRect(x, wetTop, w, Math.min(bottom, 616) - wetTop);
    ctx.fillStyle = 'rgba(140, 130, 105, 0.14)';
    for (let i = 1; i <= 3; i++) {
      const sy = lerp(wetTop + 8, 610, i / 4);
      ctx.fillRect(x + 9, sy, w - 18, 1.5);
    }
    ctx.fillStyle = 'rgba(110, 99, 76, 0.7)';
    ctx.fillRect(x, wetTop, w, 3);
    ctx.fillStyle = 'rgba(255, 253, 244, 0.95)';
    ctx.fillRect(x, wetTop - 2.5, w, 1.8);
  }
  PIGMENTS.forEach((pig, i) => {
    const dist = pig.rf * front;
    if (dist < 12) return;
    const by = ORIGIN_Y - dist;
    const h = lerp(8, 18, res);
    const core = lerp(0.66, 0.94, res);
    const g = ctx.createLinearGradient(0, by - h, 0, by + h);
    g.addColorStop(0, hexA(pig.color, 0));
    g.addColorStop(0.32, hexA(pig.color, core));
    g.addColorStop(0.68, hexA(pig.color, core));
    g.addColorStop(1, hexA(pig.color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x + 7, by - h, w - 14, h * 2);
    if (labelA > 0.01) {
      const la = Math.min(1, labelA * 1.6 - i * 0.1);
      ctx.globalAlpha = la;
      ctx.strokeStyle = 'rgba(232, 224, 202, 0.75)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + w + 2, by);
      ctx.lineTo(956, by);
      ctx.stroke();
      ctx.fillStyle = '#f2ecdf';
      ctx.font = '600 12px "Inter", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const rf = ((ORIGIN_Y - by) / (ORIGIN_Y - FRONT_TOP_Y)).toFixed(2);
      ctx.fillText(`${pig.name} — Rf ${rf}`, 964, by);
      ctx.globalAlpha = 1;
    }
  });
  ctx.fillStyle = 'rgba(70, 62, 48, 0.55)';
  ctx.fillRect(x + 5, FRONT_TOP_Y, w - 10, 1.2);
  ctx.font = '600 10px "Inter", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#d8d0bc';
  ctx.fillText('STOP', 942, FRONT_TOP_Y);
  ctx.fillText('START', 942, ORIGIN_Y + 1);
}

function drawRuler(wetTop) {
  const x = 745;
  ctx.strokeStyle = 'rgba(230, 222, 200, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, 130);
  ctx.lineTo(x, 610);
  ctx.stroke();
  ctx.font = '500 10px "Inter", sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let mm = 0; mm <= 400; mm += 20) {
    const y = ORIGIN_Y - mm;
    if (y < 130) break;
    const major = mm % 100 === 0;
    ctx.strokeStyle = major ? '#e2dac4' : 'rgba(230, 222, 200, 0.45)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (major ? 12 : 7), y);
    ctx.stroke();
    if (major) {
      ctx.fillStyle = '#e2dac4';
      ctx.fillText(String(mm), x - 6, y);
    }
  }
  const py = Math.min(608, Math.max(132, wetTop));
  ctx.fillStyle = '#e8862e';
  ctx.beginPath();
  ctx.moveTo(x + 1, py);
  ctx.lineTo(x + 12, py - 6);
  ctx.lineTo(x + 12, py + 6);
  ctx.closePath();
  ctx.fill();
}

function drawDish() {
  ctx.strokeStyle = '#c9c0ab';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(870, 622, 165, 22, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(214, 164, 92, 0.85)';
  ctx.beginPath();
  ctx.ellipse(870, 624, 152, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(150, 104, 48, 0.55)';
  ctx.beginPath();
  ctx.ellipse(870, 627, 148, 11, 0, 0, Math.PI);
  ctx.fill();
  ctx.strokeStyle = '#b3a891';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(870, 622, 165, 22, 0, 0, Math.PI);
  ctx.stroke();
}

function render(p) {
  const wetTop = lerp(FRONT_START_Y, FRONT_TOP_Y, smooth(p));
  const front = Math.max(0, ORIGIN_Y - wetTop);
  const res = smooth(seg(p, RESOLVE[0], RESOLVE[1]));
  const labelA = seg(p, LABELS_AT[0], LABELS_AT[1]);

  frontEl.textContent = `${String(Math.round(front)).padStart(3, '0')} MM`;
  runEl.textContent = front <= 0 ? 'STRIP LOADED' : p < 0.95 ? 'RUN IN PROGRESS' : 'RUN COMPLETE · 4 BANDS';
  fillEl.style.transform = `scaleX(${p})`;

  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.scale(U, U);
  ctx.fillStyle = '#f6f2e8';
  ctx.fillRect(0, 0, 1280, 720);
  FLECKS.forEach(([fx, fy, fr]) => {
    ctx.fillStyle = `rgba(120, 110, 88, ${0.05 + 0.06 * fr})`;
    ctx.fillRect(fx, fy, 2.2, 2.2);
  });
  drawBoard();
  drawStand();
  drawStrip(wetTop, front, res, labelA);
  drawClamp();
  drawRuler(wetTop);
  drawDish();
  ctx.restore();
}

const state = { p: 0 };
const timeline = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);
timeline.eventCallback('onUpdate', () => render(state.p));

layout();
render(0);
window.addEventListener('resize', () => {
  layout();
  render(state.p);
});
document.fonts.ready.then(() => render(state.p));
