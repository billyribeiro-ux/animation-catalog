/**
 * Wheel-capture horizontal section. A 460vh wrapper pins a sticky viewport while a row of
 * full-width panels travels horizontally with scroll progress. Wheel input over the pinned
 * section is captured (preventDefault) and fed back into the page scroll with a short glide,
 * so the wheel feels like it is scrolling sideways. Programmatic window.scrollTo drives the
 * same mapping, which is how the catalog exercises it; the displayed travel lags the true
 * progress slightly so both jump-scrolls and wheels read as one continuous move.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB_LAG = 0.16; // how fast displayed travel chases scroll progress (share per frame)
const WHEEL_GLIDE = 0.5; // seconds a captured wheel gesture keeps easing the page
const WHEEL_EASE = 0.14; // share of the remaining glide distance covered per frame
// ---------------------------------------------------------------------------------------------

const section = document.querySelector('[data-section]');
const row = document.querySelector('[data-row]');
const counter = document.querySelector('[data-counter]');
const fill = document.querySelector('[data-fill]');
const panels = [...document.querySelectorAll('.panel')];

const st = ScrollTrigger.create({
  trigger: section,
  start: 'top top',
  end: 'bottom bottom',
});

let shown = 0;
let glide = null;

function travel() {
  return Math.max(1, row.scrollWidth - window.innerWidth);
}

function apply() {
  gsap.set(row, { x: -shown * travel() });
  const active = Math.min(panels.length, Math.floor(shown * panels.length) + 1);
  counter.textContent = `${String(active).padStart(2, '0')} — ${String(panels.length).padStart(2, '0')}`;
  gsap.set(fill, { scaleX: shown });
}

gsap.ticker.add(() => {
  // Displayed travel chases scroll progress, so jump-scrolls settle like a scrub.
  shown += (st.progress - shown) * SCRUB_LAG;
  if (Math.abs(st.progress - shown) < 0.0005) shown = st.progress;
  apply();

  // A captured wheel gesture keeps easing the page for a short while after the last delta.
  if (!glide) return;
  if (performance.now() > glide.until) {
    glide = null;
    return;
  }
  const next = window.scrollY + (glide.target - window.scrollY) * WHEEL_EASE;
  window.scrollTo(0, Math.abs(glide.target - next) < 0.5 ? glide.target : next);
});

// Capture the wheel only while the section is pinned; outside it, native scrolling returns.
window.addEventListener(
  'wheel',
  (event) => {
    if (!st.isActive) return;
    event.preventDefault();
    const target = gsap.utils.clamp(st.start, st.end, window.scrollY + event.deltaY);
    glide = { target, until: performance.now() + WHEEL_GLIDE * 1000 };
  },
  { passive: false }
);
