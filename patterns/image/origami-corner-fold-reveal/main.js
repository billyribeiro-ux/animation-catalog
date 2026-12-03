/**
 * Origami corner fold reveal: clips a protective cover sheet along a moving 45-degree
 * crease and reflects the peeled polygon across the crease to form a crisp triangular
 * paper flap unfolding across the framed photograph.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const START_PEEL = 0.14; // initial fold fraction at scroll 0 so the triangular corner is visible
const SCRUB = 0.85; // seconds the paper fold lags smoothly behind scroll
// ---------------------------------------------------------------------------------------------

const box = document.querySelector('[data-box]');
const cover = document.querySelector('[data-cover]');
const svg = document.querySelector('[data-svg]');
const flapEl = document.querySelector('[data-flap]');
const sh1 = document.querySelector('[data-sh1]');
const sh2 = document.querySelector('[data-sh2]');
const sh3 = document.querySelector('[data-sh3]');
const pctEl = document.querySelector('[data-pct]');

let width = 720;
let height = 450;
const fold = { p: START_PEEL };

// Sutherland-Hodgman half-plane clip for a 45-degree crease (x - y = c).
function clipHalfPlane(poly, c, keepNegative) {
  const out = [];
  const sign = keepNegative ? 1 : -1;
  const evalPt = (pt) => ((pt[0] - pt[1]) - c) * sign;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const da = evalPt(a);
    const db = evalPt(b);
    const insideA = da <= 0;
    const insideB = db <= 0;
    if (insideA) out.push(a);
    if (insideA !== insideB) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

const toSvgPoints = (pts, dx = 0, dy = 0) =>
  pts.map(([x, y]) => `${(x + dx).toFixed(1)},${(y + dy).toFixed(1)}`).join(' ');

function renderFold(p) {
  const rect = [
    [0, 0],
    [width, 0],
    [width, height],
    [0, height],
  ];
  const s = p * (width + height + 16);
  const c = width - s;

  const remaining = clipHalfPlane(rect, c, true);
  if (remaining.length >= 3) {
    cover.style.opacity = '1';
    cover.style.clipPath = `polygon(${remaining.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(', ')})`;
  } else {
    cover.style.opacity = '0';
    cover.style.clipPath = 'polygon(0 0, 0 0, 0 0)';
  }

  const peeled = clipHalfPlane(rect, c, false);
  const fadeOut = p > 0.92 ? Math.max(0, 1 - (p - 0.92) / 0.08) : 1;

  if (peeled.length >= 3 && fadeOut > 0.01) {
    // Reflect every peeled vertex across x - y = c -> (y + c, x - c) and clip softly to viewport.
    const reflected = peeled.map(([x, y]) => [y + c, x - c]);
    flapEl.setAttribute('points', toSvgPoints(reflected));
    sh1.setAttribute('points', toSvgPoints(reflected, -6, 8));
    sh2.setAttribute('points', toSvgPoints(reflected, -12, 16));
    sh3.setAttribute('points', toSvgPoints(reflected, -20, 26));
    svg.style.opacity = String(fadeOut);
  } else {
    flapEl.setAttribute('points', '');
    sh1.setAttribute('points', '');
    sh2.setAttribute('points', '');
    sh3.setAttribute('points', '');
    svg.style.opacity = '0';
  }

  const displayPct = Math.round(((p - START_PEEL) / (1 - START_PEEL)) * 100);
  pctEl.textContent = `${String(Math.max(0, Math.min(100, displayPct))).padStart(2, '0')}%`;
}

function measure() {
  const rect = box.getBoundingClientRect();
  width = Math.max(100, rect.width);
  height = Math.max(100, rect.height);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  renderFold(fold.p);
}

measure();
window.addEventListener('resize', measure);

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(fold, {
  p: 1.02,
  duration: 1,
  ease: 'power1.inOut',
  onUpdate: () => renderFold(fold.p),
}, 0);
