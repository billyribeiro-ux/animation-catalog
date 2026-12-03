/**
 * Mirror Split Axis Expand.
 * A monumental display wordmark is clipped cleanly at its horizontal equator into upper and
 * lower mirrored halves. Scroll scrubs both halves apart alongside faint outline echoes to
 * open a crisp editorial subtitle corridor at center.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the split lags behind scroll
const SPLIT_OFFSET = 128; // vertical pixels each half travels away from the central axis
const ECHO_OFFSET = 168; // slightly deeper travel for the outline mirror ghosts
const REVEAL_START = 0.24; // normalized progress when the subtitle begins appearing
// ---------------------------------------------------------------------------------------------

const topHalf = document.querySelector('[data-top]');
const bottomHalf = document.querySelector('[data-bottom]');
const echoTop = document.querySelector('[data-echo-top]');
const echoBottom = document.querySelector('[data-echo-bottom]');
const axisLine = document.querySelector('[data-axis]');
const reveal = document.querySelector('[data-reveal]');
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');

// Set resting joined state before building the scrubbed timeline.
gsap.set([topHalf, bottomHalf, echoTop, echoBottom], { y: 0 });
gsap.set([echoTop, echoBottom], { autoAlpha: 0 });
gsap.set(axisLine, { scaleX: 0.12, autoAlpha: 0.35 });
gsap.set(reveal, { autoAlpha: 0, scale: 0.94, clipPath: 'inset(50% 0% 50% 0%)' });
gsap.set(fill, { scaleX: 0 });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'power2.out' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = `${String(Math.round(self.progress * 100)).padStart(3, '0')}%`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

timeline
  .to(topHalf, { y: -SPLIT_OFFSET }, 0)
  .to(bottomHalf, { y: SPLIT_OFFSET }, 0)
  .to(echoTop, { y: -ECHO_OFFSET, autoAlpha: 0.75 }, 0)
  .to(echoBottom, { y: ECHO_OFFSET, autoAlpha: 0.75 }, 0)
  .to(axisLine, { scaleX: 1, autoAlpha: 0.24, duration: 0.65 }, 0)
  .to(axisLine, { autoAlpha: 0.08, duration: 0.35 }, 0.65)
  .to(reveal, { autoAlpha: 1, scale: 1, clipPath: 'inset(0% 0% 0% 0%)', duration: 1 - REVEAL_START, ease: 'power2.out' }, REVEAL_START);
