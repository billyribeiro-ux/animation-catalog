/**
 * Sepia vintage fade: a scrubbed ScrollTrigger timeline grades a photograph from its clean
 * chrome state into a faded archive print — sepia rises while contrast falls, the blacks
 * lift under a warm "lighten" layer, and film grain settles over the frame.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the grade lags behind the scroll
const SEPIA = 0.82; // sepia amount at the end of the grade
const CONTRAST_FLOOR = 0.84; // contrast the fade drops to
const BRIGHTNESS_LIFT = 1.12; // brightness the fade rises to
const SATURATE_FLOOR = 0.7; // saturation the fade drops to
const BLACK_LIFT = 0.5; // opacity of the warm layer that lifts the blacks
const GRAIN_OPACITY = 0.42; // opacity the film grain settles at
// ---------------------------------------------------------------------------------------------

const img = document.querySelector('.stage img');
const lift = document.querySelector('[data-lift]');
const grain = document.querySelector('[data-grain]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const captions = [...document.querySelectorAll('[data-caption]')];

gsap.set(captions[0], { autoAlpha: 1 });
gsap.set(captions.slice(1), { autoAlpha: 0 });

// The whole grade is a function of one progress value, so every layer moves in lockstep.
const grade = { p: 0 };
const apply = (p) => {
  img.style.filter = [
    `sepia(${(SEPIA * p).toFixed(3)})`,
    `brightness(${(1 + (BRIGHTNESS_LIFT - 1) * p).toFixed(3)})`,
    `contrast(${(1 - (1 - CONTRAST_FLOOR) * p).toFixed(3)})`,
    `saturate(${(1 - (1 - SATURATE_FLOOR) * p).toFixed(3)})`,
  ].join(' ');
  lift.style.opacity = (BLACK_LIFT * p).toFixed(3);
  grain.style.opacity = (GRAIN_OPACITY * p).toFixed(3);
};
apply(0);

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(grade, { p: 1, ease: 'none', duration: 1, onUpdate: () => apply(grade.p) }, 0);

// Stage captions crossfade while the grade travels between its three states.
timeline.to(captions[0], { autoAlpha: 0, duration: 0.05, ease: 'none' }, 0.26);
timeline.fromTo(captions[1], { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.05, ease: 'none' }, 0.34);
timeline.to(captions[1], { autoAlpha: 0, duration: 0.05, ease: 'none' }, 0.59);
timeline.fromTo(captions[2], { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.05, ease: 'none' }, 0.67);
