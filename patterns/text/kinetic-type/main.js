/**
 * Kinetic type. A stacked headline slams into place line by line: each line shoots in from
 * alternating sides, tilted and sheared by its speed, then snaps straight with a CustomEase
 * that overshoots once and settles. A replay control runs the sequence again.
 */
import gsap from 'gsap';
import { CustomEase } from 'gsap/CustomEase';

gsap.registerPlugin(CustomEase);

// --- Tunables ---------------------------------------------------------------------------------
// Time on the horizontal axis, progress on the vertical: a fast arrival, one overshoot,
// a small dip and a clean stop.
const SNAP = CustomEase.create('snap', 'M0,0 C0.3,0 0.36,1.12 0.47,1.12 C0.6,1.12 0.62,0.985 0.73,0.985 C0.87,0.985 0.87,1 1,1');
const DURATION = 1.1; // seconds for a line to arrive
const STAGGER = 0.24; // seconds between lines
const DELAY = 0.15; // seconds before the first line moves
const TILT = 5; // degrees a line is rotated while it travels; odd lines lean the other way
const SHEAR = -14; // degrees a line is skewed while it travels
const AFTER = 1.35; // when the supporting copy follows
const REDUCED_EASE = 'power3.out'; // what the supporting copy uses
// ---------------------------------------------------------------------------------------------

const lines = gsap.utils.toArray('[data-line]');
const support = document.querySelector('[data-support]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Without motion the headline is simply there.
if (!reduced) {
  const intro = gsap.timeline({ defaults: { ease: SNAP, duration: DURATION } });

  lines.forEach((line, index) => {
    const fromLeft = index % 2 === 0;
    intro.from(
      line,
      {
        x: () => (fromLeft ? -1 : 1) * (window.innerWidth + line.offsetWidth),
        rotation: fromLeft ? -TILT : TILT,
        skewX: fromLeft ? SHEAR : -SHEAR,
        transformOrigin: '50% 100%',
      },
      DELAY + index * STAGGER,
    );
  });

  intro.from(support, { x: -80, skewX: SHEAR, autoAlpha: 0, duration: 1, ease: REDUCED_EASE }, AFTER);

  document.querySelector('[data-replay]').addEventListener('click', () => intro.restart());
}
