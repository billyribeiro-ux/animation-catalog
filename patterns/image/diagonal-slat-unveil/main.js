/**
 * Diagonal slat unveil: ten 45-degree architectural slats rotate open in staggered sequence
 * as the page scrolls, exposing a crisp architectural plate beneath.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SLAT_COUNT = 10; // number of diagonal blades spanning the frame
const SLAT_ANGLE = -45; // diagonal angle of the louver assembly in degrees
const STAGGER_SPAN = 0.56; // fraction of timeline across which blades begin pivoting
const SCRUB = 0.85; // seconds of scroll lag
const START_CRACK = 14; // initial degrees on the leading blade so depth reads at scroll 0
// ---------------------------------------------------------------------------------------------

const louvers = document.querySelector('[data-louvers]');
const photo = document.querySelector('[data-photo]');
const angleEl = document.querySelector('[data-angle]');
const pctEl = document.querySelector('[data-pct]');
const fillEl = document.querySelector('[data-fill]');

louvers.style.transform = `translate(-50%, -50%) rotate(${SLAT_ANGLE}deg)`;

const slats = [];
for (let i = 0; i < SLAT_COUNT; i++) {
  const slat = document.createElement('div');
  slat.className = 'slat';
  const face = document.createElement('div');
  face.className = 'slat-face';
  slat.appendChild(face);
  louvers.appendChild(slat);
  slats.push(slat);
}

// Set initial states outside the scrubbed timeline so scroll 0 always renders cleanly.
gsap.set(photo, { scale: 1.09 });
slats.forEach((slat, i) => {
  const initialAngle = i === 0 ? START_CRACK : i === 1 ? START_CRACK * 0.45 : 0;
  gsap.set(slat, { rotateY: initialAngle, scaleX: 1, opacity: 1 });
});

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      angleEl.textContent = `${String(Math.round(p * 90)).padStart(2, '0')}°`;
      pctEl.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
      gsap.set(fillEl, { scaleX: p });
    },
  },
});

timeline.to(photo, { scale: 1, duration: 1, ease: 'power2.out' }, 0);

const bladeDur = 1 - STAGGER_SPAN;
slats.forEach((slat, i) => {
  const startAt = (i / Math.max(1, SLAT_COUNT - 1)) * STAGGER_SPAN;
  timeline.to(
    slat,
    { rotateY: 92, scaleX: 0.04, duration: bladeDur, ease: 'power2.inOut' },
    startAt,
  );
  timeline.to(
    slat,
    { opacity: 0, duration: bladeDur * 0.24, ease: 'power1.in' },
    startAt + bladeDur * 0.76,
  );
});
