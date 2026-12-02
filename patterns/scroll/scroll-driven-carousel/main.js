/**
 * Scroll-driven carousel. The section pins while the page keeps scrolling: a scrubbed
 * timeline cut into equal segments advances the rail exactly one still per segment, so the
 * scroll moves the carousel card by card and every fraction of the page that lands on a
 * segment boundary shows a still seated in its frame. The still nearest the seated position
 * scales up and brightens while its neighbours dim.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the rail lags behind the scroll
const STEP_EASE = 'power1.inOut'; // easing of one card-to-card advance
// ---------------------------------------------------------------------------------------------

const rail = document.querySelector('[data-rail]');
const cards = gsap.utils.toArray('.card');
const dots = gsap.utils.toArray('[data-dots] i');
const indexLabel = document.querySelector('[data-idx]');
let active = 0;

const shift = () => Math.max(1, rail.scrollWidth - window.innerWidth);

const setActive = (index) => {
  if (index === active) return;
  active = index;
  cards.forEach((card, i) => card.classList.toggle('is-active', i === index));
  dots.forEach((dot, i) => dot.classList.toggle('on', i === index));
  indexLabel.textContent = String(index + 1).padStart(2, '0');
};

const steps = cards.length - 1;
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '.reel',
    start: 'top top',
    end: () => '+=' + shift(),
    pin: true,
    scrub: SCRUB,
    invalidateOnRefresh: true,
    onUpdate(self) {
      setActive(Math.round(self.progress * steps));
    },
  },
});
for (let k = 1; k <= steps; k++) {
  timeline.to(rail, { x: () => (-shift() * k) / steps, ease: STEP_EASE, duration: 1 / steps }, (k - 1) / steps);
}
