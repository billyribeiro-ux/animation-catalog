/**
 * Horizontal gallery. ScrollTrigger pins the section and translates the track sideways by the
 * width that overflows, so one pixel of vertical scroll is one pixel of horizontal travel. Each
 * picture drifts inside its window along the same travel, and a progress line follows the run.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the track lags behind the scroll
const DRIFT = 7; // percent of its own width each picture shifts inside its window, - to +
// ---------------------------------------------------------------------------------------------

const section = document.querySelector('[data-gallery]');
const track = document.querySelector('[data-track]');
const pieces = [...track.querySelectorAll('.piece')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const pad = (index) => String(index).padStart(2, '0');

// Wide screens with motion: the page scroll takes over. Elsewhere the section stays a native scroller.
const media = gsap.matchMedia();
media.add('(min-width: 761px) and (prefers-reduced-motion: no-preference)', () => {
  section.classList.add('is-run');
  section.scrollLeft = 0;

  // offsetWidth includes the end padding, which scrollWidth drops on a flex track.
  const distance = () => Math.max(0, track.offsetWidth - window.innerWidth);

  const run = gsap.to(track, {
    x: () => -distance(),
    ease: 'none',
    scrollTrigger: {
      trigger: section,
      start: 'top top',
      end: () => `+=${distance()}`,
      pin: true,
      scrub: SCRUB,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate(self) {
        readout.textContent = `${pad(Math.min(pieces.length, Math.round(self.progress * (pieces.length - 1)) + 1))} / ${pad(pieces.length)}`;
        gsap.set(fill, { scaleX: self.progress });
      },
    },
  });

  // Triggers inside the run measure their position along the track instead of down the page.
  pieces.forEach((piece) => {
    gsap.fromTo(
      piece.querySelector('img'),
      { xPercent: -DRIFT },
      {
        xPercent: DRIFT,
        ease: 'none',
        scrollTrigger: { trigger: piece, containerAnimation: run, start: 'left right', end: 'right left', scrub: true },
      },
    );
  });

  // Keyboard focus on an off-screen piece scrolls the page to where the piece is in view.
  const onFocus = (event) => {
    const piece = event.target.closest('.piece');
    if (!piece || !event.target.matches(':focus-visible')) return;
    const trigger = run.scrollTrigger;
    const travel = distance();
    const left = piece.offsetLeft - section.clientLeft;
    const x = gsap.utils.clamp(0, travel, left - (window.innerWidth - piece.offsetWidth) / 2);
    window.scrollTo(0, trigger.start + (x / travel) * (trigger.end - trigger.start));
  };
  track.addEventListener('focusin', onFocus);

  return () => {
    track.removeEventListener('focusin', onFocus);
    section.classList.remove('is-run');
    readout.textContent = `${pad(1)} / ${pad(pieces.length)}`;
  };
});
