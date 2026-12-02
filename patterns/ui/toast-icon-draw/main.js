/**
 * Toast icon draw: triggering the toast slides the notification card in while GSAP
 * DrawSVGPlugin traces the outer seal ring, draws the confirmation checkmark, and flashes
 * four cardinal spark ticks on completion.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const ENTER_DURATION = 0.42; // seconds for the toast card to slide into place
const RING_DURATION = 0.85; // seconds for the circular seal ring to trace 0 -> 100%
const CHECK_DURATION = 0.55; // seconds for the inner checkmark stroke to draw
const SPARK_DURATION = 0.36; // seconds for the four cardinal accent ticks to flare
// ---------------------------------------------------------------------------------------------

const trigger = document.querySelector('[data-trigger]');
const toast = document.querySelector('[data-toast]');
const ring = document.querySelector('[data-ring]');
const check = document.querySelector('[data-check]');
const sparks = document.querySelectorAll('[data-spark]');
const invStatus = document.querySelector('[data-inv-status]');
const toastPill = document.querySelector('[data-toast-pill]');

gsap.set(ring, { drawSVG: '0% 0%' });
gsap.set(check, { drawSVG: '0% 0%' });
gsap.set(sparks, { drawSVG: '0% 0%', opacity: 0 });

let tl = null;

function playToast() {
  if (tl) tl.kill();

  gsap.set(toast, { opacity: 0, y: 24, scale: 0.96 });
  gsap.set(ring, { drawSVG: '0% 0%' });
  gsap.set(check, { drawSVG: '0% 0%' });
  gsap.set(sparks, { drawSVG: '0% 0%', opacity: 0 });
  toastPill.textContent = 'Verifying';
  invStatus.textContent = 'Dispatching…';

  tl = gsap.timeline();

  tl.to(toast, {
    opacity: 1,
    y: 0,
    scale: 1,
    duration: ENTER_DURATION,
    ease: 'power3.out',
  }, 0)
    .to(ring, {
      drawSVG: '0% 100%',
      duration: RING_DURATION,
      ease: 'power2.inOut',
    }, 0.2)
    .to(check, {
      drawSVG: '0% 100%',
      duration: CHECK_DURATION,
      ease: 'power2.out',
    }, 0.2 + RING_DURATION * 0.72)
    .to(sparks, {
      opacity: 1,
      drawSVG: '0% 100%',
      duration: SPARK_DURATION,
      stagger: 0.04,
      ease: 'power2.out',
      onStart() {
        toastPill.textContent = 'Verified';
        invStatus.textContent = 'Receipt sent';
      },
    }, 0.2 + RING_DURATION + 0.12);
}

trigger.addEventListener('click', playToast);
