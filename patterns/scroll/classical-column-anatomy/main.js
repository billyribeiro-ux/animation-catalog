/**
 * Classical column anatomy. The whole sheet is one canvas drawing that is a pure function
 * of scroll progress: the pedestal is annotated first, the entasis taper draws itself
 * against a dashed true line, flutes are carved one by one, and the five orders arrive in
 * a labelled row at the foot of the finished column.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FLUTES = 7; // flutes carved down the shaft face
const ENTASIS_BULGE = 11; // px the shaft swells past the straight taper
const GUIDE_AT = 0.26; // progress where the dashed true line appears
const CURVE_AT = 0.34; // progress where the entasis curve starts drawing
const ROW_AT = 0.74; // progress where the five orders begin to arrive
// ----------------------------------------------------------------------------------------------

const MONO = 'ui-monospace, Menlo, monospace';
const INK = '#3a332a';
const ACCENT = '#b8451a';
const MARBLE = '#f2e9d4';
const PAPER = '#ece5d8';
const CX = 430;
const GROUND = 652;
const TOP = 168;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const seg = (p, a, b) => clamp01((p - a) / (b - a));
const ease = (t) => t * t * (3 - 2 * t);

const shaftHW = (y) => {
  const t = (602 - y) / 364;
  return 70 - 12 * t + ENTASIS_BULGE * Math.sin(Math.PI * Math.min(t / 0.75, 1));
};
const guideX = (y) => CX + 70 - 12 * ((602 - y) / 364);
const echinusHW = (y) => 62 + 34 * Math.pow((228 - y) / 32, 0.65);

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const steps = [...document.querySelectorAll('[data-step]')];
const readout = document.querySelector('[data-readout]');
const fillBar = document.querySelector('[data-fill]');
let DPR = 1, u = 1, ox = 0, oy = 0, lastP = 0;

function layout() {
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  u = Math.min(w / 1280, h / 720);
  ox = (w - 1280 * u) / 2;
  oy = (h - 720 * u) / 2;
}

function columnPath() {
  const pts = [
    [CX - 125, GROUND], [CX - 125, 622], [CX - 105, 622], [CX - 105, 602],
  ];
  for (let y = 602; y >= 238; y -= 4) pts.push([CX - shaftHW(y), y]);
  pts.push([CX - 64, 238], [CX - 64, 228]);
  for (let y = 228; y >= 196; y -= 2) pts.push([CX - echinusHW(y), y]);
  pts.push([CX - 96, 196], [CX - 96, TOP], [CX + 96, TOP], [CX + 96, 196]);
  for (let y = 196; y <= 228; y += 2) pts.push([CX + echinusHW(y), y]);
  pts.push([CX + 64, 228], [CX + 64, 238]);
  for (let y = 238; y <= 602; y += 4) pts.push([CX + shaftHW(y), y]);
  pts.push([CX + 105, 602], [CX + 105, 622], [CX + 125, 622], [CX + 125, GROUND]);
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

function linePartial(xFn, yFrom, yTo, frac) {
  const n = 26;
  const yEnd = yFrom + (yTo - yFrom) * frac;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const y = yFrom + (yEnd - yFrom) * (i / n);
    const x = xFn(y);
    if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
  }
  ctx.stroke();
}

function label(text, lx, ly, tx, ty, alpha, color = INK, side = 1) {
  if (alpha <= 0.02) return;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.font = `500 11px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, lx, ly);
  const w = ctx.measureText(text).width;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(side > 0 ? lx + w + 8 : lx - 8, ly);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(tx, ty, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function spiral(cx0, cy0, r0) {
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const th = -0.5 * Math.PI + (i / 40) * Math.PI * 2.6;
    const r = r0 * (1 - 0.75 * (i / 40));
    const x = cx0 + Math.cos(th) * r;
    const y = cy0 + Math.sin(th) * r * 0.9;
    if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
  }
  ctx.stroke();
}

function leaves(y) {
  for (let i = -2; i <= 2; i++) {
    const x = i * 13;
    ctx.beginPath();
    ctx.moveTo(x - 6, y + 11);
    ctx.lineTo(x, y);
    ctx.lineTo(x + 6, y + 11);
    ctx.closePath();
    ctx.fillStyle = MARBLE;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

function order(cx0, kind, a, drop) {
  if (a <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(cx0, drop);
  const shape = (pts) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = MARBLE;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  };
  const bar = (w, y, h) => shape([[-w / 2, y], [w / 2, y], [w / 2, y + h], [-w / 2, y + h]]);
  bar(84, 560, 12);
  if (kind === 0) {
    shape([[-32, 572], [32, 572], [24, 588], [-24, 588]]);
    bar(28, 588, 64);
  } else if (kind === 1) {
    shape([[-30, 572], [30, 572], [20, 590], [-20, 590]]);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    for (let y = 578; y <= 592; y += 5) {
      ctx.beginPath();
      ctx.moveTo(-16, y);
      ctx.lineTo(16, y);
      ctx.stroke();
    }
    bar(28, 596, 56);
  } else if (kind === 2) {
    bar(56, 572, 8);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    spiral(-26, 590, 11);
    spiral(26, 590, 11);
    bar(20, 596, 56);
  } else if (kind === 3) {
    leaves(574);
    leaves(586);
    bar(24, 598, 54);
  } else {
    leaves(572);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    spiral(-25, 592, 10);
    spiral(25, 592, 10);
    bar(22, 598, 54);
  }
  ctx.font = `500 11px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(['TUSCAN', 'DORIC', 'IONIC', 'CORINTHIAN', 'COMPOSITE'][kind], 0, 676 - drop + drop);
  ctx.restore();
}

function drawFlute(i, q) {
  if (q <= 0.01) return;
  const f = -0.75 + (1.5 * i) / (FLUTES - 1);
  const y0 = 246;
  const y1 = 592;
  const yT = y0 + (y1 - y0) * q;
  const x = (y) => CX + f * shaftHW(y) * 0.92;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(58,51,42,0.7)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(x(y0), y0);
  ctx.lineTo(x(yT), yT);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x(y0) + 2.6, y0 + 2);
  ctx.lineTo(x(yT) + 2.6, yT + 2);
  ctx.stroke();
}

function render(p) {
  lastP = p;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, canvas.width / DPR, canvas.height / DPR);
  ctx.setTransform(DPR * u, 0, 0, DPR * u, DPR * ox, DPR * oy);

  // drafting-paper grid
  ctx.lineWidth = 1;
  for (let i = 0; i <= 32; i++) {
    ctx.strokeStyle = `rgba(58,51,42,${i % 5 ? 0.045 : 0.085})`;
    ctx.beginPath();
    ctx.moveTo(i * 40, 0);
    ctx.lineTo(i * 40, 720);
    ctx.moveTo(0, i * 22.5);
    ctx.lineTo(1280, i * 22.5);
    ctx.stroke();
  }

  // ground line, hatching and the plinth shadow
  ctx.strokeStyle = 'rgba(58,51,42,0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(230, GROUND);
  ctx.lineTo(628, GROUND);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(58,51,42,0.2)';
  ctx.lineWidth = 1;
  for (let x = 250; x <= 610; x += 30) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND + 2);
    ctx.lineTo(x - 9, GROUND + 11);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(58,51,42,0.1)';
  ctx.beginPath();
  ctx.ellipse(CX, GROUND + 6, 150, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // the five orders, arriving one by one at the foot
  const aRow = ease(seg(p, 0.7, 0.78));
  if (aRow > 0.02) {
    ctx.globalAlpha = aRow;
    ctx.strokeStyle = 'rgba(58,51,42,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(700, GROUND);
    ctx.lineTo(1224, GROUND);
    ctx.stroke();
    ctx.font = `500 12px ${MONO}`;
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('THE FIVE ORDERS', 700, 540);
    ctx.globalAlpha = 1;
  }
  for (let i = 0; i < 5; i++) {
    const a = ease(seg(p, ROW_AT + i * 0.03, ROW_AT + 0.07 + i * 0.03));
    order(742 + i * 108, i, a, (1 - a) * 16);
  }

  // the column itself
  columnPath();
  ctx.fillStyle = MARBLE;
  ctx.fill();
  ctx.save();
  ctx.clip();
  const shade = ctx.createLinearGradient(CX - 130, 0, CX + 130, 0);
  shade.addColorStop(0, 'rgba(255,255,255,0.3)');
  shade.addColorStop(0.55, 'rgba(255,255,255,0)');
  shade.addColorStop(1, 'rgba(58,51,42,0.24)');
  ctx.fillStyle = shade;
  ctx.fillRect(CX - 130, TOP, 260, GROUND - TOP);
  const aBaseHi = 0.3 * (1 - ease(seg(p, 0.14, 0.34)));
  const aCapHi = 0.3 * ease(seg(p, 0.62, 0.74));
  if (aBaseHi > 0.01) {
    ctx.fillStyle = `rgba(184,69,26,${aBaseHi})`;
    ctx.fillRect(CX - 125, 602, 250, 50);
  }
  if (aCapHi > 0.01) {
    ctx.fillStyle = `rgba(184,69,26,${aCapHi})`;
    ctx.fillRect(CX - 96, 168, 192, 60);
  }
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();

  // band seams and drum joints
  ctx.strokeStyle = 'rgba(58,51,42,0.22)';
  ctx.lineWidth = 1;
  [[622, 105], [602, 70], [480, 0], [372, 0], [238, 64], [228, 64], [196, 96]].forEach(([y, hw]) => {
    const w = hw || shaftHW(y);
    ctx.beginPath();
    ctx.moveTo(CX - w, y);
    ctx.lineTo(CX + w, y);
    ctx.stroke();
  });

  // entasis: dashed true line, then the real curve drawing over it
  const gReveal = ease(seg(p, GUIDE_AT, GUIDE_AT + 0.08));
  const cReveal = ease(seg(p, CURVE_AT, CURVE_AT + 0.18));
  if (gReveal > 0.01) {
    ctx.strokeStyle = `rgba(58,51,42,${0.7 - 0.35 * ease(seg(p, 0.55, 0.7))})`;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([7, 7]);
    linePartial(guideX, 596, 244, gReveal);
    ctx.setLineDash([]);
  }
  if (cReveal > 0.01) {
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 4;
    linePartial((y) => CX + shaftHW(y), 596, 244, cReveal);
  }
  label('TRUE LINE', 548, 318, guideX(318), 318, ease(seg(p, 0.32, 0.38)) * 0.8);
  label('ENTASIS', 548, 470, CX + shaftHW(470), 470, ease(seg(p, 0.5, 0.56)), ACCENT, -1);

  // flutes carve in one by one
  for (let i = 0; i < FLUTES; i++) drawFlute(i, ease(seg(p, 0.4 + i * 0.028, 0.49 + i * 0.028)));

  // band annotations
  const aBase = 1 - 0.82 * ease(seg(p, 0.14, 0.3));
  label('PLINTH', 120, 641, CX - 125, 641, aBase);
  label('TORUS', 120, 611, CX - 105, 611, aBase);
  label('SHAFT', 120, 548, CX - shaftHW(548), 548, aBase);
  const aCap = ease(seg(p, 0.68, 0.76));
  label('ABACUS', 120, 182, CX - 96, 182, aCap);
  label('ECHINUS', 120, 214, CX - echinusHW(214), 214, aCap);

  // readouts
  const idx = p < 0.34 ? 0 : p < 0.64 ? 1 : 2;
  steps.forEach((el, i) => el.classList.toggle('active', i === idx));
  readout.textContent = String(Math.round(p * 100)).padStart(3, '0');
  fillBar.style.transform = `scaleX(${p})`;
}

layout();
render(0);

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    render(self.progress);
  },
});

document.fonts.ready.then(() => render(lastP));
window.addEventListener('resize', () => {
  layout();
  render(lastP);
});
