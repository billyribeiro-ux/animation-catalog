/**
 * Scroll-scrubbed shared-element lightbox.
 *
 * One <img> element is the shared element. Scroll progress flies it from its slot in the
 * index spread to a fullscreen lightbox frame (open), holds it there while the caption is
 * up, then flies it into the next article's figure slot while that section slides up over
 * the page (close). Rects are measured once and interpolated, so the scrub is fully
 * deterministic and reversible.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the zoom lags behind the scroll
const OPEN_END = 0.38; // progress at which the lightbox is fully open
const HOLD_END = 0.6; // progress where the hold ends and the close begins
const CLOSE_END = 0.9; // progress at which the image lands in the article
const PAD_X = 0.07; // lightbox side padding, viewport fraction
const PAD_TOP = 0.1; // lightbox top padding
const PAD_BOTTOM = 0.17; // lightbox bottom padding (room for the caption)
const IMAGE_AR = 1600 / 1000;
const HOLD_DRIFT = 0.02; // slow scale-up while the lightbox holds open
// ---------------------------------------------------------------------------------------------

const spread = document.querySelector('.spread');
const backdrop = document.querySelector('[data-backdrop]');
const article = document.querySelector('[data-article]');
const fly = document.querySelector('[data-fly]');
const ui = document.querySelector('[data-ui]');
const caption = document.querySelector('[data-caption]');
const thumbSlot = document.querySelector('[data-thumb]');
const dockSlot = document.querySelector('[data-dock]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const closeBtn = document.querySelector('[data-close]');

const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// Rects in viewport coordinates; the stage is fixed, so they never change with scroll.
let thumb = { x: 0, y: 0, w: 0, h: 0 };
let dock = { x: 0, y: 0, w: 0, h: 0 };
let light = { x: 0, y: 0, w: 0, h: 0 };
let progress = 0;

function measure() {
  article.style.transform = 'none'; // measure the dock at its settled position
  const tb = thumbSlot.getBoundingClientRect();
  thumb = { x: tb.left, y: tb.top, w: tb.width, h: tb.height };
  const db = dockSlot.getBoundingClientRect();
  dock = { x: db.left, y: db.top, w: db.width, h: db.height };
  const availW = window.innerWidth * (1 - PAD_X * 2);
  const availH = window.innerHeight * (1 - PAD_TOP - PAD_BOTTOM);
  let w = availW;
  let h = w / IMAGE_AR;
  if (h > availH) {
    h = availH;
    w = h * IMAGE_AR;
  }
  light = {
    x: (window.innerWidth - w) / 2,
    y: PAD_TOP * window.innerHeight + (availH - h) / 2,
    w,
    h,
  };
  apply(progress);
}

function apply(p) {
  let cx;
  let cy;
  let w;
  let h;
  let uiT;
  let open;
  if (p <= OPEN_END) {
    const t = smooth(clamp01(p / OPEN_END));
    w = lerp(thumb.w, light.w, t);
    h = lerp(thumb.h, light.h, t);
    cx = lerp(thumb.x + thumb.w / 2, light.x + light.w / 2, t);
    cy = lerp(thumb.y + thumb.h / 2, light.y + light.h / 2, t);
    uiT = clamp01((p - OPEN_END * 0.5) / (OPEN_END * 0.5));
    open = t;
  } else if (p < HOLD_END) {
    const k = HOLD_DRIFT * ((p - OPEN_END) / (HOLD_END - OPEN_END));
    w = light.w * (1 + k);
    h = light.h * (1 + k);
    cx = light.x + light.w / 2;
    cy = light.y + light.h / 2;
    uiT = 1;
    open = 1;
  } else {
    const t = smooth(clamp01((p - HOLD_END) / (CLOSE_END - HOLD_END)));
    w = lerp(light.w, dock.w, t);
    h = lerp(light.h, dock.h, t);
    cx = lerp(light.x + light.w / 2, dock.x + dock.w / 2, t);
    cy = lerp(light.y + light.h / 2, dock.y + dock.h / 2, t);
    uiT = 1 - t;
    open = 1 - t;
  }

  fly.style.left = `${(cx - w / 2).toFixed(1)}px`;
  fly.style.top = `${(cy - h / 2).toFixed(1)}px`;
  fly.style.width = `${w.toFixed(1)}px`;
  fly.style.height = `${h.toFixed(1)}px`;
  fly.style.borderRadius = `${(lerp(4, 0, open)).toFixed(1)}px`;
  const flight = 4 * open * (1 - open); // 0 at rest, 1 mid-flight
  fly.style.boxShadow =
    flight > 0.02
      ? `0 ${Math.round(20 + 30 * flight)}px ${Math.round(70 * flight)}px rgba(0, 0, 0, ${(0.5 * flight).toFixed(3)})`
      : 'none';

  backdrop.style.opacity = (open * 0.94).toFixed(3);
  spread.style.opacity = (1 - open * 0.85).toFixed(3);
  ui.style.opacity = uiT.toFixed(3);
  ui.style.visibility = uiT <= 0.001 ? 'hidden' : 'visible';
  caption.style.transform = `translateY(${((1 - uiT) * 26).toFixed(1)}px)`;

  const aT = smooth(clamp01((p - HOLD_END) / 0.18));
  article.style.transform = `translateY(${((1 - aT) * 100).toFixed(2)}%)`;

  fill.style.transform = `scaleX(${p.toFixed(4)})`;
  readout.textContent = String(Math.round(p * 100)).padStart(3, '0');
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  scrub: SCRUB,
  onUpdate(self) {
    progress = self.progress;
  },
});

closeBtn.addEventListener('click', () => {
  window.scrollTo(0, document.documentElement.scrollHeight - window.innerHeight);
});

measure();
apply(progress);
window.addEventListener('resize', measure);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

function frame() {
  apply(progress);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
