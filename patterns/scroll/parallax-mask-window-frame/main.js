/**
 * Parallax mask window frame.
 *
 * A six-pane arched casement window travels naturally through the viewport in document flow
 * while an overscaled background photograph inside the clipped frame sweeps rapidly in the
 * scroll direction, creating an accelerated view-through-a-window effect.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the masked background lags behind scroll
const TRAVEL_PERCENT = 26; // percentage of the overscaled image height swept in each direction
const METER_TRAVEL = 64; // pixel travel of the side elevation indicator dot
// ---------------------------------------------------------------------------------------------

const section = document.querySelector('[data-aperture-section]');
const bg = document.querySelector('[data-parallax-bg]');
const shiftEl = document.querySelector('[data-shift]');
const transitEl = document.querySelector('[data-transit]');
const dotEl = document.querySelector('[data-dot]');

// Set initial offset synchronously before wiring ScrollTrigger.
gsap.set(bg, { yPercent: TRAVEL_PERCENT });
gsap.set(dotEl, { y: -METER_TRAVEL });

function updateReadout(progress) {
  const pct = TRAVEL_PERCENT - 2 * TRAVEL_PERCENT * progress;
  const pxOffset = Math.round((pct / 100) * (bg.offsetHeight || 900));
  const sign = pxOffset >= 0 ? '+' : '−';
  shiftEl.textContent = `${sign}${String(Math.abs(pxOffset)).padStart(3, '0')}px`;
  transitEl.textContent = `${String(Math.round(progress * 100)).padStart(2, '0')}%`;
}

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: section,
    start: 'top bottom',
    end: 'bottom top',
    scrub: SCRUB,
    onUpdate(self) {
      updateReadout(self.progress);
    },
  },
});

timeline
  .to(bg, { yPercent: -TRAVEL_PERCENT, duration: 1, ease: 'none' }, 0)
  .to(dotEl, { y: METER_TRAVEL, duration: 1, ease: 'none' }, 0);

// Sync the initial readout once ScrollTrigger measures the element at scroll 0.
ScrollTrigger.refresh();
if (timeline.scrollTrigger) {
  updateReadout(timeline.scrollTrigger.progress);
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
