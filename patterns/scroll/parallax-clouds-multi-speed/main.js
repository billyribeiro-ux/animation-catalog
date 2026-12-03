/**
 * Cloud decks at multiple parallax speeds and directions.
 *
 * Each soft cloud is one element painted with overlapping radial-gradient puffs (no blur
 * filters, so it stays cheap). The four decks sit on layers whose scroll movement — given
 * per layer as vw of x and vh of y in data-move — differs in both speed and sign, so some
 * decks slide left while others cross right and everything rises slightly, like an aircraft
 * holding altitude through broken cloud.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the drift lags behind the scroll
const FL_BASE = 300; // flight level at scroll 0
const FL_RISE = 80; // flight level gained across the scroll
// ---------------------------------------------------------------------------------------------

// layer: 1 high haze (slow, left) · 2 far cumulus (right) · 3 mid deck (left) · 4 near deck (fast, right)
// x, y: percent position · w, h: vmin · o: peak puff opacity
const CLOUDS = [
  { layer: 1, x: 10, y: 16, w: 42, h: 6, o: 0.3 },
  { layer: 1, x: 56, y: 24, w: 36, h: 5, o: 0.26 },
  { layer: 2, x: 6, y: 34, w: 20, h: 8, o: 0.55 },
  { layer: 2, x: 26, y: 15, w: 18, h: 6, o: 0.4 },
  { layer: 2, x: 44, y: 28, w: 26, h: 9, o: 0.5 },
  { layer: 2, x: 80, y: 38, w: 22, h: 7, o: 0.6 },
  { layer: 3, x: 16, y: 52, w: 34, h: 12, o: 0.85 },
  { layer: 3, x: 46, y: 60, w: 30, h: 11, o: 0.8 },
  { layer: 3, x: 64, y: 46, w: 28, h: 10, o: 0.8 },
  { layer: 4, x: 32, y: 66, w: 52, h: 16, o: 0.95 },
];

// one cloud = four soft ellipse puffs: [x %, y %, radius-x %, radius-y %]
const PUFFS = [
  [16, 66, 34, 40],
  [40, 44, 44, 52],
  [66, 64, 34, 42],
  [38, 76, 56, 26],
];

const layers = [...document.querySelectorAll('[data-layer]')].map((el) => {
  const [mx, my] = el.dataset.move.split(',').map(Number);
  return { el, mx, my, scale: parseFloat(el.dataset.scale || '0') };
});
const glow = document.querySelector('[data-glow]');
const fl = document.querySelector('[data-fl]');

for (const cloud of CLOUDS) {
  const el = document.createElement('div');
  el.className = 'cloud';
  el.style.left = `${cloud.x}%`;
  el.style.top = `${cloud.y}%`;
  el.style.width = `${cloud.w}vmin`;
  el.style.height = `${cloud.h}vmin`;
  el.style.backgroundImage = PUFFS.map(
    ([px, py, pw, ph]) =>
      `radial-gradient(${pw}% ${ph}% at ${px}% ${py}%, rgba(255,255,255,${cloud.o}) 0%, rgba(255,255,255,${(cloud.o * 0.55).toFixed(2)}) 42%, rgba(255,255,255,0) 72%)`
  ).join(',');
  layers[cloud.layer - 1].el.appendChild(el);
}

const state = { p: 0 };

function layout() {
  const p = state.p;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  for (const { el, mx, my, scale } of layers) {
    const grow = scale ? ` scale(${(1 + p * scale).toFixed(3)})` : '';
    el.style.transform = `translate3d(${(p * mx * 0.01 * vw).toFixed(1)}px, ${(p * my * 0.01 * vh).toFixed(1)}px, 0)${grow}`;
  }
  glow.style.transform = `translate3d(${(-p * 3).toFixed(1)}vw, ${(p * 4).toFixed(1)}vh, 0)`;
  fl.textContent = String(Math.round(FL_BASE + p * FL_RISE));
}

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      state.p = self.progress;
      layout();
    },
  },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);

layout();
