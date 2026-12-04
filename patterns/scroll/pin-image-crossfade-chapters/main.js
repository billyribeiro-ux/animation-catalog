/**
 * Pinned image crossfade chapters: the right-hand frame is sticky while the left-hand
 * chapters scroll past. One scrubbed timeline crossfades the stacked images inside the
 * frame and relaxes each from a slight zoom, so every chapter change reads as a clean cut.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the frame lags behind the scroll
const FADE = 0.08; // crossfade length as a share of the track
const ZOOM = 1.07; // scale each plate relaxes from while it is on stage
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const layers = [...document.querySelectorAll('[data-layer]')];
const chapters = [...document.querySelectorAll('[data-chapter]')];
const plateName = document.querySelector('[data-plate-name]');
const plateNo = document.querySelector('[data-plate-no]');
const NAMES = ['Pigment study', 'Woven ground', 'Dip bath', 'Finished panel'];

gsap.set(layers, { autoAlpha: 0 });
gsap.set(layers[0], { autoAlpha: 1 });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const index = Math.min(layers.length - 1, Math.round(self.progress * (layers.length - 1)));
      plateName.textContent = NAMES[index];
      plateNo.textContent = `Plate 0${index + 1} / 0${layers.length}`;
    },
  },
});

layers.forEach((layer, index) => {
  timeline.fromTo(layer, { scale: ZOOM }, { scale: 1, duration: 1 / layers.length }, index / layers.length);
  if (index > 0) timeline.to(layer, { autoAlpha: 1, duration: FADE }, index / layers.length - FADE / 2);
  if (index < layers.length - 1) {
    timeline.to(layer, { autoAlpha: 0, duration: FADE }, (index + 1) / layers.length - FADE / 2);
  }
});

chapters.forEach((chapter) => {
  gsap.from(chapter, {
    autoAlpha: 0,
    y: 44,
    ease: 'power2.out',
    scrollTrigger: { trigger: chapter, start: 'top 96%', end: 'top 64%', scrub: true },
  });
});
