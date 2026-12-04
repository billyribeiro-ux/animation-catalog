/**
 * Split-apart hero exit.
 *
 * The hero headline is two giant words. A scrubbed ScrollTrigger over the hero sends the
 * left word accelerating west and the right word east — each measured in its own width, so
 * both leave the viewport — while the surrounding hero copy fades up and away. The exit has
 * no timer; the scroll alone decides how far the halves have parted.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const EXIT_PERCENT = 280; // xPercent of its own width that each half travels
const EXIT_EASE = 'power2.in'; // halves accelerate as they leave
const FADE = 0.45; // timeline seconds for the hero meta copy to leave
const SCRUB = 0.6; // seconds the exit lags behind the scroll
// ---------------------------------------------------------------------------------------------

const left = document.querySelector('[data-left]');
const right = document.querySelector('[data-right]');

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '.hero',
    start: 'top top',
    end: 'bottom top',
    scrub: SCRUB,
  },
});

timeline.to(left, { xPercent: -EXIT_PERCENT, duration: 1, ease: EXIT_EASE }, 0);
timeline.to(right, { xPercent: EXIT_PERCENT, duration: 1, ease: EXIT_EASE }, 0);
timeline.to('.hero .kicker, [data-cue]', { autoAlpha: 0, y: -24, duration: FADE, ease: 'power1.out' }, 0);
