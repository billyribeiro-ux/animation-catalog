/**
 * VHS tracking jitter. The subtitle's cyan and magenta bleed copies sway slowly around
 * their registration offsets; every so often the tape's horizontal sync slips and the
 * whole line shoves sideways in hard stepped jumps, puffing up the drifting tracking
 * band as it passes. The timecode and tracking readouts keep counting on their own.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SYNC_EVERY = [1.4, 2.6]; // seconds between sync slips, as a [min, max] range
const SYNC_X = 6; // px of the largest single sync shove
const BLEED = 2.6; // px registration offset of each bleed copy at rest
const BLEED_SWAY = 1.6; // px the bleed copies sway either side of their offset
const SWAY_TIME = 1.9; // seconds of one sway in each direction
const TC_START = 7 * 60 + 43; // seconds the tape counter starts from
const TRACKING_REST = 12; // tracking value the readout settles back to
// ---------------------------------------------------------------------------------------------

const sub = document.querySelector('[data-subtitle]');
const band = document.querySelector('.band');
const timecodeEl = document.querySelector('[data-timecode]');
const trackingEl = document.querySelector('[data-tracking]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const rand = ([min, max]) => min + Math.random() * (max - min);

// Keep the CSS centring translateX(-50%) as an explicit percentage the tweens preserve.
gsap.set(sub, { xPercent: -50 });

// Soft chroma bleed: each copy sways either side of its resting offset.
if (!reduced) {
  gsap.set('.bleed.c', { x: -BLEED });
  gsap.set('.bleed.m', { x: BLEED });
  gsap.to('.bleed.c', { x: -BLEED + BLEED_SWAY, duration: SWAY_TIME, ease: 'sine.inOut', yoyo: true, repeat: -1 });
  gsap.to('.bleed.m', { x: BLEED - BLEED_SWAY, duration: SWAY_TIME, ease: 'sine.inOut', yoyo: true, repeat: -1 });
}

const slip = () => {
  const dir = Math.random() < 0.5 ? -1 : 1;
  const dx = dir * (SYNC_X * 0.5 + Math.random() * SYNC_X * 0.5);
  gsap
    .timeline({ onComplete: () => setTimeout(slip, rand(SYNC_EVERY) * 1000) })
    .to(sub, { x: dx, skewX: dir * -5, duration: 0.09, ease: 'steps(2)' })
    .to(sub, { x: dx * -0.45, skewX: 2, duration: 0.07, ease: 'steps(2)' })
    .to(sub, { x: 0, skewX: 0, duration: 0.08, ease: 'steps(2)' });
  gsap.fromTo(band, { scaleY: 2.8, opacity: 0.32 }, { scaleY: 1, opacity: 0.12, duration: 0.8, ease: 'power2.out' });
  const value = Math.round(TRACKING_REST + (Math.random() * 44 - 30));
  trackingEl.textContent = 'TRACKING ' + (value < 0 ? '\u2212' : '+') + String(Math.abs(value)).padStart(2, '0');
  setTimeout(() => {
    trackingEl.textContent = 'TRACKING +' + String(TRACKING_REST).padStart(2, '0');
  }, 1100);
};

if (!reduced) setTimeout(slip, 1100);

// Tape counter: ticks forward from TC_START on the wall clock.
let lastStamp = -1;
gsap.ticker.add(() => {
  const total = Math.floor(TC_START + gsap.ticker.time);
  if (total === lastStamp) return;
  lastStamp = total;
  const h = Math.floor(total / 3600);
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  timecodeEl.textContent = `${h}:${m}:${s}`;
});
