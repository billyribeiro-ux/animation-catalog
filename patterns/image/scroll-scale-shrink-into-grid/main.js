/**
 * Shrink into grid: a full-bleed hero photograph shrinks, via a clip-path that closes onto
 * the first card of a three-column gallery while the photograph itself scales down into
 * that card's crop, as the page scrolls through a pinned stage.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SHRINK_END = 0.6; // timeline position where the hero has fully become a card
const TITLE_OUT = 0.22; // timeline position where the hero title has left
const CARD_RADIUS = 10; // px corner radius the hero lands with
const SCRUB = 0.7; // seconds the shrink lags behind the scroll
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const stage = document.querySelector('[data-stage]');
const hero = document.querySelector('[data-hero]');
const heroImg = document.querySelector('[data-hero-img]');
const heroTitle = document.querySelector('[data-hero-title]');
const slot = document.querySelector('[data-slot]');

// Measure where the first card sits inside the stage; the hero's clip closes onto that rect.
const stageBox = stage.getBoundingClientRect();
const slotBox = slot.getBoundingClientRect();
const inset = `inset(${(slotBox.top - stageBox.top).toFixed(1)}px ${(stageBox.right - slotBox.right).toFixed(1)}px ${(
  stageBox.bottom - slotBox.bottom
).toFixed(1)}px ${(slotBox.left - stageBox.left).toFixed(1)}px round ${CARD_RADIUS}px)`;

// The photograph scales down around the card's centre so its crop matches the card's.
const originX = (((slotBox.left - stageBox.left + slotBox.width / 2) / stageBox.width) * 100).toFixed(2);
const originY = (((slotBox.top - stageBox.top + slotBox.height / 2) / stageBox.height) * 100).toFixed(2);
const endScale = slotBox.height / stageBox.height;

const timeline = gsap.timeline({
  defaults: { ease: 'power2.inOut' },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline
  .fromTo(hero, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }, { clipPath: inset, duration: SHRINK_END }, 0)
  .fromTo(heroImg, { scale: 1, transformOrigin: `${originX}% ${originY}%` }, { scale: endScale, duration: SHRINK_END }, 0)
  .to(heroTitle, { autoAlpha: 0, y: -30, duration: TITLE_OUT }, 0);
