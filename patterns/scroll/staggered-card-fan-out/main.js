/**
 * Staggered card fan out. Six swatch cards are stacked on one shared pivot placed well
 * below the deck. A single scrubbed timeline rotates and lifts every card in parallel,
 * each by a different amount: the centre card barely moves while the outer cards swing
 * widest and ride highest on the arc, so the deck opens like a swatch book under a thumb.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the fan lags behind the scroll
const FAN_ANGLE = 8.5; // degrees between neighbouring cards at full spread
const ARC_LIFT = 120; // pixels the outermost card rides up at full spread
const ARC_BIAS = 1.5; // lift curve across the deck; above 1 keeps centre cards low
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const cards = [...document.querySelectorAll('[data-card]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

// Shared pivot below the deck; a hair of per-card lift keeps the closed stack from
// reading as a single flat card.
gsap.set(cards, {
  xPercent: -50,
  yPercent: -50,
  transformOrigin: '50% 175%',
  rotation: 0,
});

const timeline = gsap.timeline({
  defaults: { ease: 'power2.out', duration: 0.78 },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

const half = (cards.length - 1) / 2;
cards.forEach((card, index) => {
  const offset = index - half;
  timeline.to(card, {
    rotation: offset * FAN_ANGLE,
    y: -index * 2 - ARC_LIFT * (Math.abs(offset) / half) ** ARC_BIAS,
  }, 0);
});
