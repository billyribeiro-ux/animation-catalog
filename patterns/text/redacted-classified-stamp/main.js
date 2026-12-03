/**
 * Redacted classified stamp: matte-black censor bars cover an archival dossier header and key
 * inline phrases, slide cleanly off along the horizontal axis as scroll progresses, and finish
 * with a crisp vermilion clearance stamp locking onto the page.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the reveal lags behind native scroll
const BAR_DURATION = 0.34; // timeline share for each censor bar to slide clear
const BAR_STAGGER = 0.085; // timeline offset between successive censor bars
const STAMP_AT = 0.72; // progress fraction where the clearance stamp drops in
const STAMP_ANGLE = -7; // resting tilt angle of the locked stamp in degrees
// ---------------------------------------------------------------------------------------------

const bars = gsap.utils.toArray('[data-bar]');
const stamp = document.querySelector('[data-stamp]');
const statusPill = document.querySelector('[data-status]');
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');

gsap.set(bars, { xPercent: 0 });
gsap.set(stamp, { autoAlpha: 0, scale: 2.1, rotation: STAMP_ANGLE - 9 });

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const pct = Math.round(self.progress * 100);
      readout.textContent = `${String(pct).padStart(3, '0')}%`;
      gsap.set(fill, { scaleX: self.progress });
      const cleared = self.progress >= STAMP_AT + 0.08;
      statusPill.textContent = cleared ? 'Declassified' : 'Restricted';
      statusPill.classList.toggle('cleared', cleared);
    },
  },
});

bars.forEach((bar, index) => {
  timeline.to(
    bar,
    {
      xPercent: 104,
      duration: BAR_DURATION,
      ease: 'power3.inOut',
    },
    0.05 + index * BAR_STAGGER,
  );
});

timeline.to(
  stamp,
  {
    autoAlpha: 1,
    scale: 1,
    rotation: STAMP_ANGLE,
    duration: 1 - STAMP_AT,
    ease: 'power4.out',
  },
  STAMP_AT,
);
