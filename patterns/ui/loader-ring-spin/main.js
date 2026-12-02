/**
 * Spinner ring with a sweep. A round-capped arc grows from a dot, then shrinks back into one while
 * its tail chases its head around the ring. The ring turns by exactly the angle that closes the
 * loop, so the dot that ends a cycle is the dot that starts the next one.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 52; // ring radius in the SVG's units
const HALF = 0.8; // seconds for the sweep to grow; it shrinks in the same time
const SWEEP = 0.56; // share of the ring the sweep covers at its longest
const CYCLE_EASE = 'power2.inOut'; // how the sweep grows and shrinks
const TURN = 360 * (1 - SWEEP); // degrees the ring turns per cycle to close the loop seamlessly
// ---------------------------------------------------------------------------------------------

// A loader keeps wall-clock time: when frames drop, the sweep still completes on schedule.
gsap.ticker.lagSmoothing(0);

const ring = document.querySelector('[data-ring]');
const arc = document.querySelector('[data-sweep]');
const circumference = 2 * Math.PI * RADIUS;
const sweep = { arc: 0.01, shift: 0 };

// `shift` is the dash offset: a negative value moves the start of the arc forward around the ring.
function paint() {
  arc.setAttribute('stroke-dasharray', `${sweep.arc} ${circumference - sweep.arc}`);
  arc.setAttribute('stroke-dashoffset', sweep.shift);
}

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  sweep.arc = SWEEP * circumference; // no spin; a static three-quarter ring
  paint();
} else {
  paint();
  gsap
    .timeline({ repeat: -1, defaults: { duration: HALF, ease: CYCLE_EASE, onUpdate: paint } })
    .to(sweep, { arc: SWEEP * circumference })
    .to(sweep, { arc: 0.01, shift: -SWEEP * circumference })
    .set(sweep, { shift: 0 });
  gsap.to(ring, { rotation: TURN, duration: HALF * 2, ease: 'none', repeat: -1, transformOrigin: '50% 50%' });
}
