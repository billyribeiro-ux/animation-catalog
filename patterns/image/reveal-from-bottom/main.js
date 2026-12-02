/**
 * Reveal From Bottom: framed photographs slide upward from beneath the bottom edge of their
 * overflow-hidden apertures on scroll, paired with a subtle inner scale release.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the reveal lags behind scroll
const LEAD_PEEK_Y = 76; // initial yPercent of plate 01 so its top edge peeks from the bottom
const INNER_SCALE = 1.12; // subtle inner zoom that releases to 1 as each image seats
const TRACK_VH = 320; // scroll runway height in viewport heights
const STAGGER_SLOTS = [
  { start: 0.0, duration: 0.42 }, // Plate 01 (lead)
  { start: 0.16, duration: 0.56 }, // Plate 02
  { start: 0.34, duration: 0.60 }, // Plate 03
];
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const readout = document.querySelector('[data-readout]');

// DOM order has Plate 03 in the left column, Plates 01 and 02 on the right; order them 01, 02, 03.
const domMovers = [...document.querySelectorAll('[data-mover]')];
const domImages = [...document.querySelectorAll('[data-img]')];
const domBars = [...document.querySelectorAll('[data-bar]')];
const order = [1, 2, 0];

const movers = order.map((i) => domMovers[i]);
const images = order.map((i) => domImages[i]);
const bars = order.map((i) => domBars[i]);

track.style.height = `${TRACK_VH}vh`;

// Establish resting initial states before creating the scrubbed timeline.
movers.forEach((mover, index) => {
  gsap.set(mover, { yPercent: index === 0 ? LEAD_PEEK_Y : 100 });
  gsap.set(images[index], { scale: INNER_SCALE, transformOrigin: '50% 0%' });
  gsap.set(bars[index], { scaleX: index === 0 ? (100 - LEAD_PEEK_Y) / 100 : 0 });
});

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'power2.out' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = `${String(Math.round(self.progress * 100)).padStart(2, '0')}%`;
    },
  },
});

// Anchor total timeline duration cleanly to 1.0.
timeline.to({}, { duration: 1 }, 0);

movers.forEach((mover, index) => {
  const slot = STAGGER_SLOTS[index];
  timeline.to(mover, { yPercent: 0, duration: slot.duration, ease: 'power2.out' }, slot.start);
  timeline.to(images[index], { scale: 1, duration: slot.duration, ease: 'power2.out' }, slot.start);
  timeline.to(bars[index], { scaleX: 1, duration: slot.duration, ease: 'power2.out' }, slot.start);
});
