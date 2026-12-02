/**
 * Crop expand: the picture is laid out for its final full-viewport frame, but only a short
 * rounded strip of it shows. Scroll opens the strip to full height while the picture settles
 * from a slight zoom, so the reveal reads as a crop opening rather than a zoom. The headline
 * above the strip clears out first and a caption rises over the full-bleed picture at the end.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the crop lags behind the scroll
const STRIP_HEIGHT = 32; // height of the cropped strip at the top of the track, in vh
const RADIUS = 22; // corner radius of the strip before it opens, in px
const ZOOM_FROM = 1.28; // zoom on the picture inside the strip; it settles to 1 as the strip opens
const OPEN_END = 0.82; // scroll progress at which the picture fills the viewport
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const holder = document.querySelector('[data-holder]');
const windowEl = document.querySelector('[data-window]');
const picture = document.querySelector('.picture img');
const intro = document.querySelector('[data-intro]');
const label = document.querySelector('[data-label]');
const shade = document.querySelector('[data-shade]');
const outro = document.querySelector('[data-outro]');
const readout = document.querySelector('[data-readout]');

stage.style.setProperty('--strip', `${STRIP_HEIGHT}vh`);

// One timeline spans the track, so every element maps to the same scroll progress.
const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const opened = Math.min(100, Math.round((self.progress / OPEN_END) * 100));
      readout.textContent = String(opened).padStart(3, '0');
    },
  },
});

timeline
  .fromTo(holder, { height: `${STRIP_HEIGHT}vh` }, { height: '100vh', duration: OPEN_END }, 0)
  .fromTo(windowEl, { borderRadius: RADIUS }, { borderRadius: 0, duration: OPEN_END }, 0)
  .fromTo(picture, { scale: ZOOM_FROM }, { scale: 1, duration: OPEN_END }, 0)
  .to(intro, { autoAlpha: 0, yPercent: -45, duration: 0.26, ease: 'power2.in' }, 0.05)
  .fromTo(shade, { opacity: 0 }, { opacity: 1, duration: 0.32 }, 0.45)
  .to(label, { autoAlpha: 0, duration: 0.1 }, 0.58)
  .fromTo(outro, { autoAlpha: 0, y: 36 }, { autoAlpha: 1, y: 0, duration: 0.32, ease: 'power2.out' }, 0.68);
