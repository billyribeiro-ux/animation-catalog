/**
 * Ribbon weave: six flat sine ribbons are drawn in vertical slices, and the stacking
 * order rotates from slice to slice, so where the bands cross they read as an over-under
 * braid. Scroll keys amplitude and phase: calm parallel strips weave into a tight braid
 * mid-page and untangle again by the end.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SLICE_W = 34; // px width of one weaving slice; smaller = finer braid
const SCRUB = 0.7; // seconds the weave lags behind the scroll
const RIBBONS = [
  { name: 'Vermilion', color: '#c24d21', base: 0.16, amp0: 12, amp1: 96, freq: 0.9, phase0: 0.0, drift: -6.5, travel: -34, th: 44 },
  { name: 'Indigo', color: '#31415e', base: 0.29, amp0: 12, amp1: 118, freq: 1.12, phase0: 1.1, drift: 5.2, travel: 30, th: 58 },
  { name: 'Ink', color: '#221d15', base: 0.42, amp0: 12, amp1: 104, freq: 1.34, phase0: 2.2, drift: -4.1, travel: -22, th: 40 },
  { name: 'Sage', color: '#6f7d57', base: 0.55, amp0: 12, amp1: 126, freq: 1.05, phase0: 3.3, drift: 6.0, travel: 26, th: 62 },
  { name: 'Ochre', color: '#c9962e', base: 0.68, amp0: 12, amp1: 92, freq: 1.5, phase0: 4.4, drift: -5.4, travel: -30, th: 42 },
  { name: 'Plum', color: '#6d4250', base: 0.81, amp0: 12, amp1: 112, freq: 0.98, phase0: 5.5, drift: 4.6, travel: 34, th: 52 },
];
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const weaveOut = document.querySelector('[data-weave]');
const legend = document.querySelector('[data-legend]');
const items = RIBBONS.map((rib) => {
  const li = document.createElement('li');
  const dot = document.createElement('i');
  dot.style.background = rib.color;
  li.appendChild(dot);
  li.appendChild(document.createTextNode(rib.name));
  legend.appendChild(li);
  return li;
});

let w = 1;
let h = 1;
let lastTop = -1;

function layout() {
  w = Math.max(1, window.innerWidth);
  h = Math.max(1, window.innerHeight);
  canvas.width = Math.round(w * Math.min(window.devicePixelRatio || 1, 1.5));
  canvas.height = Math.round(h * Math.min(window.devicePixelRatio || 1, 1.5));
  ctx.setTransform(ctx.canvas.width / w, 0, 0, ctx.canvas.height / h, 0, 0);
}

function render() {
  const p = Math.min(1, Math.max(0, state.p));
  const weave = Math.sin(p * Math.PI); // 0 at rest, 1 at the tightest braid
  const n = RIBBONS.length;

  ctx.clearRect(0, 0, w, h);

  // Per-ribbon centre line; amplitude swells and phases drift as the page scrolls.
  const yAt = (x, rib) =>
    h * rib.base +
    (rib.amp0 + (rib.amp1 - rib.amp0) * weave) * Math.sin((x / w) * rib.freq * Math.PI * 2 + rib.phase0 + p * rib.drift) +
    rib.travel * p;

  const slices = Math.ceil(w / SLICE_W);
  for (let s = 0; s < slices; s++) {
    const x0 = s * SLICE_W;
    const x1 = Math.min(w, x0 + SLICE_W);
    const xm = (x0 + x1) / 2;
    // The stacking order rotates every two slices: each ribbon passes over, then under.
    const shift = Math.floor(s / 2) % n;
    for (let k = 0; k < n; k++) {
      const rib = RIBBONS[(k + shift) % n];
      const th = rib.th / 2;
      const y0 = yAt(x0, rib);
      const y1 = yAt(xm, rib);
      const y2 = yAt(x1, rib);
      ctx.beginPath();
      ctx.moveTo(x0, y0 - th);
      ctx.lineTo(xm, y1 - th);
      ctx.lineTo(x1, y2 - th);
      ctx.lineTo(x1, y2 + th);
      ctx.lineTo(xm, y1 + th);
      ctx.lineTo(x0, y0 + th);
      ctx.closePath();
      ctx.fillStyle = rib.color;
      ctx.fill();
    }
  }

  weaveOut.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  // Name the ribbon that sits on top at mid-screen.
  const top = ((n - 1 + Math.floor(Math.floor(w / 2 / SLICE_W) / 2)) % n + n) % n;
  if (top !== lastTop) {
    if (lastTop >= 0) items[lastTop].classList.remove('on');
    items[top].classList.add('on');
    lastTop = top;
  }
}

// --- Scroll wiring ----------------------------------------------------------------------------
const state = { p: 0 };

gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
}).to(state, { p: 1, ease: 'none', duration: 1 }, 0);

function loop() {
  render();
  requestAnimationFrame(loop);
}
window.addEventListener('resize', layout);
layout();
requestAnimationFrame(loop);
