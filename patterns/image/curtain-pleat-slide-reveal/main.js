/**
 * Curtain Pleat Slide Reveal.
 *
 * Two symmetrical wings of shaded vertical pleats glide outward from the center seam while
 * compressing horizontally like gathered stage drapes, revealing a lit artwork behind them.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PLEATS_PER_SIDE = 7; // number of vertical shadow pleats on each curtain wing
const OPEN_SHIFT_PERCENT = 84; // outward slide percentage for each wing at full open
const GATHER_SCALE_X = 0.34; // horizontal compression simulating gathered cloth at edges
const ARTWORK_ZOOM_FROM = 1.12; // subtle settle zoom as the artwork is revealed
const SCRUB = 0.65; // seconds the drapes lag behind scroll
// ---------------------------------------------------------------------------------------------

const leftWing = document.querySelector('[data-wing="left"]');
const rightWing = document.querySelector('[data-wing="right"]');
const artwork = document.querySelector('[data-artwork]');
const title = document.querySelector('[data-title]');
const seam = document.querySelector('[data-seam]');
const stateEl = document.querySelector('[data-state]');
const readoutEl = document.querySelector('[data-readout]');
const fillEl = document.querySelector('[data-fill]');

function populatePleats(container) {
  const frag = document.createDocumentFragment();
  for (let i = 0; i < PLEATS_PER_SIDE; i++) {
    const pleat = document.createElement('div');
    pleat.className = 'pleat';
    // Vary fold depth subtly so the drape reads like heavy tailored fabric
    const shade = 0.92 + ((i % 2) * 0.14);
    pleat.style.filter = `brightness(${shade.toFixed(2)})`;
    frag.appendChild(pleat);
  }
  container.appendChild(frag);
}

populatePleats(leftWing);
populatePleats(rightWing);

// Set initial states explicitly before building the scrubbed timeline
gsap.set(artwork, { scale: ARTWORK_ZOOM_FROM, filter: 'brightness(0.45) contrast(1.08)' });
gsap.set(leftWing, { xPercent: 0, scaleX: 1 });
gsap.set(rightWing, { xPercent: 0, scaleX: 1 });
gsap.set(seam, { opacity: 0.95, scaleY: 1 });
gsap.set(title, { opacity: 1, y: 0 });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'power2.inOut' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      readoutEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
      stateEl.textContent = p < 0.15 ? 'Curtain Closed' : p < 0.85 ? 'Parting Drapes' : 'Full Stage';
      gsap.set(fillEl, { scaleX: p });
    },
  },
});

timeline
  .to(leftWing, { xPercent: -OPEN_SHIFT_PERCENT, scaleX: GATHER_SCALE_X }, 0)
  .to(rightWing, { xPercent: OPEN_SHIFT_PERCENT, scaleX: GATHER_SCALE_X }, 0)
  .to(seam, { opacity: 0, scaleY: 0.4, duration: 0.28, ease: 'power2.out' }, 0)
  .to(artwork, { scale: 1, filter: 'brightness(1) contrast(1)', ease: 'power1.out' }, 0)
  .to(title, { opacity: 0, y: -26, duration: 0.42, ease: 'power2.in' }, 0.05);
