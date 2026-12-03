/**
 * Split Gate Doors.
 * Two heavy architectural doors slide apart on scroll with inner shadow depth while the
 * revealed chamber behind them subtly scales into place.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the doors lag behind scroll
const DOOR_TRAVEL = 100; // percentage each door slides outward
const BG_START_SCALE = 1.12; // subtle zoom-out on the revealed chamber
// ---------------------------------------------------------------------------------------------

const doorLeft = document.querySelector('[data-door-left]');
const doorRight = document.querySelector('[data-door-right]');
const bg = document.querySelector('[data-bg]');
const copy = document.querySelector('[data-copy]');

gsap.set(doorLeft, { xPercent: 0 });
gsap.set(doorRight, { xPercent: 0 });
gsap.set(bg, { scale: BG_START_SCALE });
gsap.set(copy, { scale: 0.94, opacity: 0.35 });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'power1.inOut' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline
  .to(doorLeft, { xPercent: -DOOR_TRAVEL }, 0)
  .to(doorRight, { xPercent: DOOR_TRAVEL }, 0)
  .to(bg, { scale: 1 }, 0)
  .to(copy, { scale: 1, opacity: 1 }, 0.15);
