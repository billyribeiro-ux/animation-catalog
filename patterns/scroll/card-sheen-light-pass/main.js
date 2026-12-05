/**
 * Specular sheen pass across editorial cards.
 *
 * Each card carries a skewed gradient band parked outside its left edge. A ScrollTrigger
 * per card maps the card's crossing of viewport centre onto --sx, which translates the
 * band across the face once. A second, page-wide trigger rotates the gradient angle
 * (--gleam) with overall scroll progress, so the direction of the light itself turns as
 * the reader travels down the page.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const GLEAM_FROM = 96; // light angle in degrees at the top of the page
const GLEAM_TO = 140; // light angle in degrees at the bottom of the page
const SWEEP_START = 'top 88%'; // card position where the pass begins
const SWEEP_END = 'bottom 55%'; // card position where the pass ends
// ---------------------------------------------------------------------------------------------

const cards = gsap.utils.toArray('.card');
const root = document.documentElement;

ScrollTrigger.create({
  trigger: document.body,
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    const angle = GLEAM_FROM + (GLEAM_TO - GLEAM_FROM) * self.progress;
    root.style.setProperty('--gleam', `${angle.toFixed(1)}deg`);
  },
});

cards.forEach((card) => {
  ScrollTrigger.create({
    trigger: card,
    start: SWEEP_START,
    end: SWEEP_END,
    onUpdate(self) {
      card.style.setProperty('--sx', self.progress.toFixed(3));
    },
  });
});
