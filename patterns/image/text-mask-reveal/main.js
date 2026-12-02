/**
 * Image revealed through moving text masks.
 *
 * Three huge marquee rows use background-clip: text so their glyphs are transparent masks
 * over one photograph. Script keeps each row's background-position synced to the shared
 * viewport-sized cover image (offset by the row's own top and its live translateX), so the
 * letters behave like windows onto a single continuous picture. Scroll progress — scrubbed by
 * ScrollTrigger and smoothed with a small lerp — slides the rows in from alternating edges,
 * crosses them through the viewport, and settles them into a three-line typographic cover.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 520; // height of the scroll track, in viewport heights
const SMOOTH = 4.2; // lerp rate the rows follow the scroll target with
const ROWS = [
  { from: 'left', rest: -0.06, win: [0.02, 0.6] }, // fraction of viewport width at rest
  { from: 'right', rest: -0.34, win: [0.1, 0.68] },
  { from: 'left', rest: -0.18, win: [0.18, 0.76] },
];
const INTRO_OUT = 0.22; // scroll progress by which the intro copy has left
const OUTRO_IN = [0.8, 0.95]; // scroll window in which the end caption arrives
const IMAGE_URL = '/assets/abstract-08.jpg';
// ---------------------------------------------------------------------------------------------

const stageEl = document.querySelector('[data-stage]');
const rowEls = [...document.querySelectorAll('[data-row]')];
const introEl = document.querySelector('[data-intro]');
const outroEl = document.querySelector('[data-outro]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const layout = rowEls.map((el) => ({
  el,
  enterX: 0,
  restX: 0,
  bgBaseX: 0,
  bgBaseY: 0,
}));

let target = 0;
let smoothed = 0;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => {
  const k = clamp01((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};

// Wait for both the fonts (row widths) and the image (cover fit) before measuring.
const imageReady = new Promise((resolve, reject) => {
  const probe = new Image();
  probe.onload = () => resolve(probe.naturalWidth / probe.naturalHeight);
  probe.onerror = () => reject(new Error('mask image failed to load'));
  probe.src = IMAGE_URL;
});

function measure(imageAspect) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  // Cover-fit the shared photograph to the viewport once, then offset per row.
  let coverW = vw;
  let coverH = vw / imageAspect;
  if (coverH < vh) {
    coverH = vh;
    coverW = vh * imageAspect;
  }
  const originX = (vw - coverW) / 2;
  const originY = (vh - coverH) / 2;

  rowEls.forEach((el, i) => {
    const spec = ROWS[i];
    const rowWidth = el.offsetWidth;
    const rowTop = el.offsetTop;
    layout[i].enterX = spec.from === 'left' ? -(rowWidth + vw * 0.08) : vw * 1.02;
    layout[i].restX = spec.rest * vw;
    layout[i].bgBaseX = originX;
    layout[i].bgBaseY = originY - rowTop;
    el.style.backgroundSize = `${coverW}px ${coverH}px`;
  });
}

function apply(progress) {
  const introK = smooth(0, INTRO_OUT, progress);
  introEl.style.opacity = String(1 - introK);
  introEl.style.transform = `translateY(-50%) translate3d(0, ${(-70 * introK).toFixed(1)}px, 0)`;

  const outroK = smooth(OUTRO_IN[0], OUTRO_IN[1], progress);
  outroEl.style.opacity = String(outroK);
  outroEl.style.transform = `translate3d(0, ${((1 - outroK) * 26).toFixed(1)}px, 0)`;

  layout.forEach((row, i) => {
    const [a, b] = ROWS[i].win;
    const k = smooth(a, b, progress);
    const x = row.enterX + (row.restX - row.enterX) * k;
    row.el.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
    row.el.style.backgroundPosition = `${(row.bgBaseX - x).toFixed(1)}px ${row.bgBaseY.toFixed(1)}px`;
  });
}

Promise.all([document.fonts.ready, imageReady]).then(([_, imageAspect]) => {
  measure(imageAspect);
  apply(reduced ? 1 : 0);

  if (reduced) return;

  ScrollTrigger.create({
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate(self) {
      target = self.progress;
    },
  });

  let lastT = performance.now();
  const tick = (t) => {
    const dt = Math.min(0.1, (t - lastT) / 1000);
    lastT = t;
    smoothed += (target - smoothed) * (1 - Math.exp(-dt * SMOOTH));
    apply(smoothed);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  window.addEventListener('resize', () => {
    measure(imageAspect);
    apply(smoothed);
  });

  ScrollTrigger.refresh();
});
