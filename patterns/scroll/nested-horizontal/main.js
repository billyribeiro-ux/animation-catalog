/**
 * Nested horizontal. A horizontal run sits inside a normal page, with an intro above it and an
 * outro below. ScrollTrigger pins the run for exactly the width its track overflows and slides
 * the track by that distance, so vertical scroll becomes horizontal travel only while the run is
 * on screen, and the page carries on normally afterwards. Triggers scoped to the run
 * (containerAnimation) give each picture a parallax drift inside its window, and a backdrop word
 * follows the track at a slower rate for a second layer of depth.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the track lags behind the scroll
const PARALLAX = 14; // percent of its own width each picture shifts inside its window, - to +
const BACKDROP_DRIFT = 0.35; // share of the track's travel the backdrop word follows at
// ---------------------------------------------------------------------------------------------

const run = document.querySelector('[data-run]');
const track = document.querySelector('[data-track]');
const backdrop = document.querySelector('[data-backdrop]');
const panels = [...track.querySelectorAll('.panel')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const pad = (value) => String(value).padStart(2, '0');

const media = gsap.matchMedia();
media.add(
  { desktop: '(min-width: 761px) and (prefers-reduced-motion: no-preference)', fallback: '(max-width: 760px), (prefers-reduced-motion: reduce)' },
  (context) => {
    const { desktop } = context.conditions;
    run.classList.toggle('is-native', !desktop);
    if (!desktop) return;

    // offsetWidth includes the end padding, which scrollWidth drops on a flex track.
    const distance = () => Math.max(0, track.offsetWidth - window.innerWidth);
    const setBackdrop = gsap.quickSetter(backdrop, 'x', 'px');

    const travel = gsap.to(track, {
      x: () => -distance(),
      ease: 'none',
      scrollTrigger: {
        trigger: run,
        start: 'top top',
        end: () => `+=${distance()}`,
        pin: true,
        scrub: SCRUB,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate(self) {
          readout.textContent = pad(Math.min(panels.length, Math.round(self.progress * (panels.length - 1)) + 1));
          gsap.set(fill, { scaleX: self.progress });
          setBackdrop(-self.progress * distance() * BACKDROP_DRIFT);
        },
      },
    });

    // Triggers inside the run measure their position along the track instead of down the page.
    panels.forEach((panel) => {
      gsap.fromTo(
        panel.querySelector('img'),
        { xPercent: -PARALLAX },
        {
          xPercent: PARALLAX,
          ease: 'none',
          scrollTrigger: { trigger: panel, containerAnimation: travel, start: 'left right', end: 'right left', scrub: true },
        },
      );
    });
  },
);
