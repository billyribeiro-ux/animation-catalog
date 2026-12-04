/**
 * Grid warp scrub. A blueprint grid is drawn as polylines through sample points; every
 * sample is displaced radially by a Gaussian lens centred on the sheet. Scroll scrubs the
 * lens strength from 0 to a strong pinch (first half) and on to a strong outward bulge
 * (second half). The dashed lens ring, crosshair and corner registration marks are drafted
 * on top, all as a pure function of scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SPACING = 26; // px between grid lines
const SAMPLE = 13; // px between displaced samples along a line
const RADIUS = 0.3; // lens radius as a share of the smaller viewport side
const WIDTH = 120; // Gaussian falloff width in px
const AMOUNT = 95; // peak displacement in px at strength 1
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const state = { p: 0 };
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let CX = 0;
let CY = 0;
let R0 = 1;

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  CX = W / 2;
  CY = H * 0.48;
  R0 = Math.min(W, H) * RADIUS;
  draw();
}
window.addEventListener('resize', layout);

function strength(p) {
  const smooth = (t) => {
    const m = Math.max(0, Math.min(1, t));
    return m * m * (3 - 2 * m);
  };
  // Flat at the top, strongest pinch mid-page, outward bulge at the bottom.
  return p < 0.5 ? -1.12 * smooth(p / 0.5) : -1.12 + 2.3 * smooth((p - 0.5) / 0.5);
}

function warp(x, y, k) {
  const dx = x - CX;
  const dy = y - CY;
  const r = Math.sqrt(dx * dx + dy * dy) || 1;
  const g = k * AMOUNT * Math.exp(-(((r - R0) / WIDTH) ** 2));
  const f = 1 + g / r;
  return [CX + dx * f, CY + dy * f];
}

function drawGridLines(vertical, k) {
  const fixed = vertical ? W : H;
  const moving = vertical ? H : W;
  let index = 0;
  for (let base = 0; base <= fixed + SPACING; base += SPACING, index++) {
    const major = index % 4 === 0;
    ctx.strokeStyle = major ? 'rgba(170, 210, 255, 0.5)' : 'rgba(126, 180, 255, 0.26)';
    ctx.lineWidth = major ? 1.3 : 1;
    ctx.beginPath();
    for (let t = 0; t <= moving; t += SAMPLE) {
      const point = vertical ? warp(base, t, k) : warp(t, base, k);
      if (t === 0) ctx.moveTo(point[0], point[1]);
      else ctx.lineTo(point[0], point[1]);
    }
    ctx.stroke();
  }
}

function draw() {
  const p = state.p;
  const k = strength(p);

  ctx.fillStyle = '#0a1526';
  ctx.fillRect(0, 0, W, H);
  drawGridLines(true, k);
  drawGridLines(false, k);

  // Lens ring and its outer echo.
  ctx.setLineDash([6, 9]);
  ctx.lineDashOffset = -p * 60;
  ctx.strokeStyle = 'rgba(242, 177, 77, 0.75)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(CX, CY, R0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
  ctx.strokeStyle = 'rgba(242, 177, 77, 0.18)';
  ctx.beginPath();
  ctx.arc(CX, CY, R0 * 1.45, 0, Math.PI * 2);
  ctx.stroke();

  // Crosshair at the lens centre.
  ctx.strokeStyle = 'rgba(242, 177, 77, 0.8)';
  ctx.beginPath();
  ctx.moveTo(CX - 16, CY);
  ctx.lineTo(CX + 16, CY);
  ctx.moveTo(CX, CY - 16);
  ctx.lineTo(CX, CY + 16);
  ctx.stroke();

  // Corner registration marks.
  ctx.strokeStyle = 'rgba(220, 234, 254, 0.3)';
  ctx.lineWidth = 1;
  const m = 24;
  const c = 14;
  ctx.beginPath();
  ctx.moveTo(m, m + c); ctx.lineTo(m, m); ctx.lineTo(m + c, m);
  ctx.moveTo(W - m - c, m); ctx.lineTo(W - m, m); ctx.lineTo(W - m, m + c);
  ctx.moveTo(W - m, H - m - c); ctx.lineTo(W - m, H - m); ctx.lineTo(W - m - c, H - m);
  ctx.moveTo(m + c, H - m); ctx.lineTo(m, H - m); ctx.lineTo(m, H - m - c);
  ctx.stroke();

  const phase = k < -0.2 ? 'PINCH' : k > 0.2 ? 'BULGE' : 'FLAT';
  readout.textContent = `${phase} ${k >= 0 ? '+' : '−'}${Math.abs(k).toFixed(2)}`;
  gsap.set(fill, { scaleX: p });
}

// Direct mapping: lens strength is a pure function of scroll progress, no scrub smoothing.
ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    state.p = self.progress;
    draw();
  },
});

layout();
