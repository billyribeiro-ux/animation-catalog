/**
 * Kinetic marquee text scale: each horizontal marquee ribbon measures its untransformed wrapper's
 * distance from the vertical center of the viewport. Inside a Gaussian focus bell centered on the
 * viewport midline, the ribbon swells in scale, rises to full contrast, and multiplies its
 * horizontal velocity.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MIN_SCALE = 0.66; // resting scale near viewport edges
const MAX_SCALE = 1.4; // peak scale when centered in the viewport
const BASE_SPEED = 42; // ambient px/s outside the focus zone
const CENTER_BOOST = 3.2; // extra speed multiplier added at peak focus (total 4.2x)
const FOCUS_SPREAD = 0.28; // viewport-height fraction controlling focus bell width
const SCROLL_SHIFT = 0.42; // horizontal px coupled to vertical scroll travel
// ---------------------------------------------------------------------------------------------

const bands = [...document.querySelectorAll('[data-band]')].map((el, index) => {
  const scaleEl = el.querySelector('[data-scale]');
  const trackEl = el.querySelector('[data-track]');
  const speedEl = el.querySelector('[data-speed]');
  const chunk = trackEl.firstElementChild;

  // Clone the chunk once so modulo wrapping stays seamless across any viewport width.
  trackEl.appendChild(chunk.cloneNode(true));

  return {
    el,
    scaleEl,
    trackEl,
    speedEl,
    dir: Number(el.dataset.dir) || -1,
    offset: index * 140,
    loopWidth: 1,
    focus: 0,
  };
});

function measure() {
  for (const band of bands) {
    band.loopWidth = Math.max(1, band.trackEl.firstElementChild.getBoundingClientRect().width);
  }
}

function update(dt) {
  const vh = window.innerHeight || 720;
  const centerY = vh * 0.5;
  const spreadPx = vh * FOCUS_SPREAD;
  const scrollY = window.scrollY;

  for (const band of bands) {
    // Measure the untransformed band container so scaling never shifts the focus window.
    const rect = band.el.getBoundingClientRect();
    const bandCenter = rect.top + rect.height * 0.5;
    const dist = (bandCenter - centerY) / spreadPx;
    const focus = Math.exp(-(dist ** 2));
    band.focus = focus;

    const multiplier = 1 + CENTER_BOOST * focus;
    band.offset += band.dir * BASE_SPEED * multiplier * dt;

    // Combine ambient travel and scroll-linked phase so programmatic jumps shift cleanly.
    const combined = band.offset + band.dir * scrollY * SCROLL_SHIFT * multiplier;
    const wrapped = ((combined % band.loopWidth) + band.loopWidth) % band.loopWidth - band.loopWidth;

    const scale = MIN_SCALE + (MAX_SCALE - MIN_SCALE) * focus;
    const opacity = 0.28 + 0.72 * focus;

    gsap.set(band.scaleEl, { scale, opacity });
    gsap.set(band.trackEl, { x: wrapped });

    band.el.classList.toggle('is-focused', focus > 0.62);
    band.speedEl.textContent = `${multiplier.toFixed(1)}×`;
  }
}

document.fonts.ready.then(() => {
  measure();
  ScrollTrigger.refresh();
  update(0);
});

measure();
update(0);

// Keep ScrollTrigger synced and run immediate updates when the page scrolls programmatically.
ScrollTrigger.create({
  start: 0,
  end: 'max',
  onUpdate: () => update(0),
});

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  update(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  measure();
  ScrollTrigger.refresh();
  update(0);
});
