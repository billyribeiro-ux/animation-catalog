/**
 * Split blind slats alternate: horizontal slats stacked over a photograph slide away in
 * alternating left and right directions with a subtle wave stagger on scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SLAT_COUNT = 10; // number of horizontal blind slats covering the image
const INITIAL_OFFSET = 8; // starting alternating xPercent offset so edges peek at scroll 0
const SLAT_DURATION = 0.64; // share of timeline each slat takes to clear the frame
const ART_SCALE = 1.07; // subtle starting zoom on the underlying artwork
const SCRUB = 0.8; // seconds the slats lag behind the scroll
// ---------------------------------------------------------------------------------------------

const slatsContainer = document.querySelector('[data-slats]');
const artwork = document.querySelector('[data-art]');
const pctReadout = document.querySelector('[data-pct]');
const fill = document.querySelector('[data-fill]');

slatsContainer.style.gridTemplateRows = `repeat(${SLAT_COUNT}, 1fr)`;

const slats = [];
for (let index = 0; index < SLAT_COUNT; index++) {
  const dir = index % 2 === 0 ? -1 : 1;
  const slat = document.createElement('div');
  slat.className = `slat ${dir < 0 ? 'left' : 'right'}`;
  const num = String(index + 1).padStart(2, '0');
  slat.innerHTML = dir < 0
    ? `<span class="arrow">←</span><span>${num}</span>`
    : `<span>${num}</span><span class="arrow">→</span>`;
  slatsContainer.appendChild(slat);
  slats.push({ el: slat, dir });
}

gsap.set(artwork, { scale: ART_SCALE });
slats.forEach(({ el, dir }) => {
  gsap.set(el, { xPercent: dir * INITIAL_OFFSET });
});

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const pct = Math.round(INITIAL_OFFSET + self.progress * (100 - INITIAL_OFFSET));
      pctReadout.textContent = `${String(pct).padStart(3, '0')}%`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

timeline.to(artwork, { scale: 1, duration: 1, ease: 'power1.out' }, 0);

const staggerSpan = 1 - SLAT_DURATION;
slats.forEach(({ el, dir }, index) => {
  const start = (index / Math.max(1, SLAT_COUNT - 1)) * staggerSpan;
  timeline.to(
    el,
    {
      xPercent: dir * 102,
      duration: SLAT_DURATION,
      ease: 'power2.inOut',
    },
    start
  );
});
