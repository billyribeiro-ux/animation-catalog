/**
 * Sticky split showcase: the left column is pinned with position sticky while the right
 * column of full-height visuals scrolls past. One scrubbed timeline crossfades the pinned
 * copy in step with whichever visual is on stage, and each image gets a slow inner parallax
 * so the scroll reads through the pictures too.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the copy lags behind the scroll
const FADE = 0.08; // share of the track one copy swap takes
const PARALLAX = 6; // percent of extra image travel at each end
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const copies = [...document.querySelectorAll('[data-copy]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

gsap.set(copies, { autoAlpha: 0, y: 26 });
gsap.set(copies[0], { autoAlpha: 1, y: 0 });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const index = Math.min(copies.length - 1, Math.floor(self.progress * copies.length));
      readout.textContent = `0${index + 1} / 0${copies.length}`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

// Spine tween: keeps the timeline's total duration at exactly 1, so scroll progress maps
// onto the copy-swap times below without compression.
const spine = { t: 0 };
timeline.to(spine, { t: 1, duration: 1 }, 0);

copies.forEach((copy, index) => {
  if (index > 0) timeline.to(copy, { autoAlpha: 1, y: 0, duration: FADE }, index / copies.length - FADE / 2);
  if (index < copies.length - 1) {
    timeline.to(copy, { autoAlpha: 0, y: -18, duration: FADE }, (index + 1) / copies.length - FADE / 2);
  }
});

document.querySelectorAll('[data-panel]').forEach((panel) => {
  gsap.fromTo(
    panel.querySelector('img'),
    { yPercent: -PARALLAX / 2 },
    {
      yPercent: PARALLAX / 2,
      ease: 'none',
      scrollTrigger: { trigger: panel, start: 'top bottom', end: 'bottom top', scrub: true },
    }
  );
});
