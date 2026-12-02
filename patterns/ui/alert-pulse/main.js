/**
 * Alert pulse. Each status dot beats on a fixed period: rings leave the dot, widen and fade,
 * the dot itself swells, and the alert's edge glows in step. Two rings are always in flight
 * so the cue never blinks off. Use it for one thing on a page that must not be missed.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PULSE = 1.6; // seconds between beats
const RINGS = 2; // rings in flight, spaced evenly across the period
const REACH = 4.2; // how far a ring travels, as a multiple of the dot's size
const RING_OPACITY = 0.75; // opacity of a ring as it leaves the dot
const BEAT = 1.35; // how far the dot swells on each beat
const BEAT_TIME = 0.22; // seconds for the swell
const GLOW = 18; // pixels the alert's glow travels outward on each beat
const EASE = 'power2.out';
// ---------------------------------------------------------------------------------------------

// Under reduced motion the alert is simply shown; nothing pulses.
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) document.documentElement.classList.add('reduced');
const seconds = (value) => (reduced ? 0 : value);

// Works for HTML dots and SVG dots alike: every ring is a circle the size of the dot.
gsap.utils.toArray('[data-pulse]').forEach((pulse) => {
  const rings = pulse.querySelectorAll('.ring');
  const core = pulse.querySelector('.core');
  const origin = { transformOrigin: '50% 50%' };
  gsap.fromTo(
    rings,
    { ...origin, scale: 1, opacity: RING_OPACITY },
    { scale: REACH, opacity: 0, duration: seconds(PULSE) || 0.01, ease: EASE, repeat: reduced ? 0 : -1, stagger: seconds(PULSE / rings.length) },
  );
  gsap.fromTo(
    core,
    { ...origin, scale: 1 },
    { scale: BEAT, duration: seconds(BEAT_TIME), ease: 'power2.out', yoyo: true, repeat: reduced ? 0 : -1, repeatDelay: seconds(PULSE - BEAT_TIME * 2) },
  );
});

// The alert's edge brightens and throws a soft glow that thins out as it leaves.
const alert = document.querySelector('[data-alert]');
if (alert && !reduced) {
  gsap.fromTo(
    alert,
    { boxShadow: '0 0 0 0 rgba(255, 82, 82, 0.42)', borderColor: 'rgba(255, 82, 82, 0.8)' },
    {
      boxShadow: `0 0 0 ${GLOW}px rgba(255, 82, 82, 0)`,
      borderColor: 'rgba(255, 82, 82, 0.3)',
      duration: PULSE / RINGS,
      ease: EASE,
      repeat: -1,
    },
  );
}
