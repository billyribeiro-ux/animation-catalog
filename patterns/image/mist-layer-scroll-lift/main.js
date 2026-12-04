/**
 * Mist layer lift. Three soft banks of fog (gradient + noise, no blur filters) sit over a
 * landscape photograph. One scrubbed timeline lifts them away in order — upper bank first,
 * dense ground bank last — while the photograph eases from a tight crop to rest.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0;      // seconds the banks lag behind the scroll
const PHOTO_ZOOM = 1.14; // starting crop of the photograph
const LIFTS = [          // per bank: [start, duration, yPercent travel] on a 0-1 scroll scale
  [0.0, 0.32, -52],
  [0.3, 0.34, -46],
  [0.62, 0.3, -38],
];
// ---------------------------------------------------------------------------------------------

const banks = [...document.querySelectorAll('[data-bank]')];
const photo = document.querySelector('.photo img');
const capA = document.querySelector('[data-cap-a]');
const capB = document.querySelector('[data-cap-b]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

gsap.set(photo, { scale: PHOTO_ZOOM });
gsap.set(banks[1], { yPercent: 5 });

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = `${Math.round((1 - self.progress) * 100)}%`;
      gsap.set(fill, { scaleX: 1 - self.progress });
    },
  },
});

timeline.to(photo, { scale: 1, duration: 1 }, 0);
LIFTS.forEach(([start, duration, travel], index) => {
  timeline.to(banks[index], { yPercent: travel, opacity: 0, duration }, start);
});
timeline.to(capA, { autoAlpha: 0, yPercent: -14, duration: 0.1 }, 0.14);
timeline.fromTo(capB, { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: 0.12, immediateRender: false }, 0.74);
