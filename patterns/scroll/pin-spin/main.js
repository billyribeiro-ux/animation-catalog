/**
 * Pin and spin: a fixed stage holds a portrait card and an orbiting caption ring. One scrubbed
 * timeline turns the card a full circle while it grows to its final size, turns the ring the
 * other way and lights a degree scale; the face label flips at the half turn.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the turn lags behind the scroll
const TURNS = 1; // full turns the card makes across the track
const SCALE_FROM = 0.84; // card scale at the top of the track; it grows to 1 as it turns
const FLIP_AT = 0.5; // progress at which the label changes from obverse to reverse
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const ring = document.querySelector('[data-ring]');
const lit = document.querySelector('[data-lit]');
const readout = document.querySelector('[data-readout]');
const face = document.querySelector('[data-face]');

// The angle lives on a plain object so the readout can be scrubbed from the same timeline.
const turn = { degrees: 0 };

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  // The readout rides on the timeline, not the trigger: a scrubbed value keeps easing after
  // the last scroll event, and a trigger onUpdate would freeze the label behind the card.
  // GSAP calls the callback with the animation bound as `this`.
  onUpdate() {
    readout.textContent = `${String(Math.round(turn.degrees)).padStart(3, '0')}°`;
    face.textContent = this.progress() < FLIP_AT ? 'Obverse' : 'Reverse';
  },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline
  .to(turn, { degrees: 360 * TURNS }, 0)
  .fromTo(card, { rotation: 0, scale: SCALE_FROM }, { rotation: 360 * TURNS, scale: 1 }, 0)
  .fromTo(ring, { rotation: 0 }, { rotation: -360 * TURNS }, 0)
  .fromTo(lit, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)' }, 0);
