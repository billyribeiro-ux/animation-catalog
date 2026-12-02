/**
 * Slits open: an image sits behind a row of vertical shutter columns whose paired left/right
 * blades peel apart from each column's centerline in a center-outward stagger as the page
 * scrolls, widening narrow vertical slivers into the full photograph.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the shutter blades lag behind the scroll
const SLIT_COUNT = 10; // number of vertical louver columns across the image
const INITIAL_CLOSED = 0.86; // starting blade scaleX (0.86 leaves 14% vertical slits open)
const STAGGER_SPREAD = 0.42; // total stagger span (0..1 timeline units) from center to outer edge
const IMAGE_ZOOM = 1.09; // starting image scale that settles to 1 as slits open
// ---------------------------------------------------------------------------------------------

const slitsRoot = document.querySelector('[data-slits]');
const img = document.querySelector('[data-img]');
const fill = document.querySelector('[data-fill]');
const openOut = document.querySelector('[data-open]');
const countOut = document.querySelector('[data-count]');

slitsRoot.style.gridTemplateColumns = `repeat(${SLIT_COUNT}, 1fr)`;
countOut.textContent = `${String(SLIT_COUNT).padStart(2, '0')} APERTURES`;

const leftBlades = [];
const rightBlades = [];

for (let i = 0; i < SLIT_COUNT; i++) {
  const col = document.createElement('div');
  col.className = 'slit-col';
  const left = document.createElement('div');
  left.className = 'blade left';
  const right = document.createElement('div');
  right.className = 'blade right';
  col.append(left, right);
  slitsRoot.appendChild(col);
  leftBlades.push(left);
  rightBlades.push(right);
}

// Explicit initial shutter state before constructing the scrubbed timeline.
gsap.set([...leftBlades, ...rightBlades], { scaleX: INITIAL_CLOSED });
gsap.set(img, { scale: IMAGE_ZOOM });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const openPct = Math.round(((1 - INITIAL_CLOSED) + INITIAL_CLOSED * self.progress) * 100);
      openOut.textContent = `OPEN ${String(openPct).padStart(3, '0')}%`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

const bladeDuration = 1 - STAGGER_SPREAD;
const center = (SLIT_COUNT - 1) / 2;
const maxDist = Math.max(1, center);

for (let i = 0; i < SLIT_COUNT; i++) {
  const distNorm = Math.abs(i - center) / maxDist;
  const startAt = distNorm * STAGGER_SPREAD;
  timeline
    .to(leftBlades[i], { scaleX: 0, duration: bladeDuration, ease: 'power2.inOut' }, startAt)
    .to(rightBlades[i], { scaleX: 0, duration: bladeDuration, ease: 'power2.inOut' }, startAt);
}

timeline.to(img, { scale: 1, duration: 1, ease: 'power1.out' }, 0);
