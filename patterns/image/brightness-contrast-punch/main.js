/**
 * Brightness and contrast punch: a scrubbed ScrollTrigger timeline develops the image as it
 * enters — brightness and saturation rise from a dim flat state while contrast punches up,
 * with a slight settle of the scale for the "punch in" feel.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the punch lags behind the scroll
const BRIGHTNESS_FROM = 0.45; // brightness before the punch
const BRIGHTNESS_TO = 1.07; // brightness after the punch
const CONTRAST_FROM = 0.72; // contrast before the punch
const CONTRAST_TO = 1.16; // contrast after the punch
const SATURATE_FROM = 0.6; // saturation before the punch
const SATURATE_TO = 1.02; // saturation after the punch
const SCALE_FROM = 1.05; // the image settles from this scale to 1
// ---------------------------------------------------------------------------------------------

const img = document.querySelector('.stage img');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const captions = [...document.querySelectorAll('[data-caption]')];

gsap.set(captions[0], { autoAlpha: 1 });
gsap.set(captions.slice(1), { autoAlpha: 0 });

const lerp = (from, to, p) => from + (to - from) * p;
const punch = { p: 0 };
const apply = (p) => {
  img.style.filter = [
    `brightness(${lerp(BRIGHTNESS_FROM, BRIGHTNESS_TO, p).toFixed(3)})`,
    `contrast(${lerp(CONTRAST_FROM, CONTRAST_TO, p).toFixed(3)})`,
    `saturate(${lerp(SATURATE_FROM, SATURATE_TO, p).toFixed(3)})`,
  ].join(' ');
  img.style.transform = `scale(${(SCALE_FROM + (1 - SCALE_FROM) * p).toFixed(4)})`;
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
timeline.to(punch, { p: 1, ease: 'none', duration: 1, onUpdate: () => apply(punch.p) }, 0);

timeline.to(captions[0], { autoAlpha: 0, duration: 0.05, ease: 'none' }, 0.26);
timeline.fromTo(captions[1], { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.05, ease: 'none' }, 0.34);
timeline.to(captions[1], { autoAlpha: 0, duration: 0.05, ease: 'none' }, 0.59);
timeline.fromTo(captions[2], { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.05, ease: 'none' }, 0.67);
