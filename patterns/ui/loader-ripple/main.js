/**
 * Ripple loader: rings are born at the centre and expand to the rim while thinning and fading,
 * a new one launching every quarter of a cycle.
 *
 * The radius is tweened as an attribute rather than with a scale transform, so the stroke keeps
 * an even weight while the ring grows; only its thickness and opacity change. Each ring runs its
 * own looping timeline, started part-way into the cycle, so the ripple is in full swing at once.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 2.4; // seconds for one ring to travel from the centre to the rim
const START = 10; // radius a ring is born with, in SVG units
const END = 92; // radius at which a ring has faded out
const EASE = 'none'; // expansion curve; even speed spreads the rings out like a real wave
const FADE = 'power1.in'; // a ring holds its weight first, then dissolves
const CAP = 100; // percent the counter reaches when the report is done
const CREEP = 22; // seconds the counter takes to get there
// ---------------------------------------------------------------------------------------------

const rings = gsap.utils.toArray('[data-ring]');
const readout = document.querySelector('[data-readout]');

gsap.set(rings, { attr: { r: START }, opacity: 0.9, strokeWidth: 3.5 });

rings.forEach((ring, index) => {
  const loop = gsap
    .timeline({ repeat: -1, paused: true })
    .to(ring, { attr: { r: END }, duration: CYCLE, ease: EASE }, 0)
    .to(ring, { opacity: 0, strokeWidth: 0.8, duration: CYCLE, ease: FADE }, 0);
  // Rings are spaced evenly around the cycle instead of waiting for their turn.
  loop.progress(index / rings.length).play();
});

const progress = { value: 6 };
gsap.to(progress, {
  value: CAP,
  duration: CREEP,
  ease: 'none',
  onUpdate: () => (readout.textContent = Math.round(progress.value)),
});
