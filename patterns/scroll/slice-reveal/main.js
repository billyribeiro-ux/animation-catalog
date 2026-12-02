/**
 * Slice reveal. A photograph is cut into vertical slices, each a narrow window that holds the
 * whole picture. Scroll lifts the picture into each window from below, the centre slices
 * first, so the image arrives as a fan of bars before it becomes one picture.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the slices lag behind the scroll
const COUNT = 11; // number of vertical slices (odd, so one sits in the centre)
const START = 0.25; // scroll progress at which the centre slice begins to rise
const RISE = 0.3; // share of the scroll one slice takes to rise fully
const STAGGER = 0.05; // share of the scroll between neighbouring slices
const ZOOM = 1.08; // extra scale inside each slice before it settles
// ---------------------------------------------------------------------------------------------

const holder = document.querySelector('[data-slices]');
const readout = document.querySelector('[data-readout]');
const slices = [];

for (let i = 0; i < COUNT; i++) {
  const slice = document.createElement('div');
  slice.className = 'slice';
  slice.style.setProperty('--i', i);
  slice.innerHTML = '<i></i>';
  holder.appendChild(slice);
  slices.push(slice.firstElementChild);
}

// One timeline spans the whole track. Its last tween only pads it to a duration of 1.
gsap
  .timeline({
    defaults: { ease: 'power2.out' },
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        const shown = gsap.utils.clamp(0, 1, (self.progress - START) / 0.55);
        readout.textContent = String(Math.round(shown * 100)).padStart(2, '0');
      },
    },
  })
  .from(slices, { yPercent: 101, scale: ZOOM, duration: RISE, stagger: { each: STAGGER, from: 'center' } }, START)
  .to('[data-ghost]', { opacity: 0, duration: 0.2 }, START)
  .fromTo('figcaption', { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.12 }, 0.8)
  .to({}, { duration: 0.08 }, 0.92);
