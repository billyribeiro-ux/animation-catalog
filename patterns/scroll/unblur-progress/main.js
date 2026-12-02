/**
 * Unblur progress: a full-viewport image and its headline start heavily blurred and slightly
 * zoomed. The hero pins and scroll progress scrubs the blur down to zero while the zoom settles,
 * like a focus pull. A viewfinder stays crisp throughout: the aperture readout, a progress line
 * and an autofocus lamp that turns green once the frame is sharp.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BLUR = 26; // px of blur at the start of the scroll
const ZOOM = 1.16; // scale of the image before the focus pull
const TRACK = 1600; // px of scroll the hero stays pinned
const SCRUB = 0.6; // seconds the focus lags behind the scroll
const F_MAX = 22; // aperture readout at 0 progress
const F_MIN = 1.4; // aperture readout at full progress
const SHARP_AT = 0.98; // progress at which the autofocus lamp turns green
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const image = document.querySelector('[data-sharp]');
const label = document.querySelector('[data-label]');
const finder = document.querySelector('[data-finder]');
const aperture = document.querySelector('[data-aperture]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const af = document.querySelector('[data-af]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const report = (progress) => {
  const stops = F_MAX - (F_MAX - F_MIN) * progress;
  aperture.textContent = `ƒ/${stops < 10 ? stops.toFixed(1) : Math.round(stops)}`;
  readout.textContent = String(Math.round(progress * 100)).padStart(3, '0');
  const sharp = progress >= SHARP_AT;
  finder.classList.toggle('is-sharp', sharp);
  af.textContent = sharp ? 'In focus' : 'AF · seeking';
};

if (reduced) {
  report(1);
  gsap.set(fill, { scaleX: 1 });
} else {
  gsap
    .timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: hero,
        start: 'top top',
        end: `+=${TRACK}`,
        pin: true,
        scrub: SCRUB,
        onUpdate(self) {
          report(self.progress);
          gsap.set(fill, { scaleX: self.progress });
        },
      },
    })
    .fromTo([image, label], { filter: `blur(${BLUR}px)` }, { filter: 'blur(0px)', duration: 1 }, 0)
    .fromTo(image, { scale: ZOOM }, { scale: 1, duration: 1, ease: 'power1.inOut' }, 0)
    .fromTo(label, { y: 36, opacity: 0.4 }, { y: 0, opacity: 1, duration: 1, ease: 'power2.out' }, 0);
}
