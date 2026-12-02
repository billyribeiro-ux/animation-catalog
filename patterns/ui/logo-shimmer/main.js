/**
 * Shimmer passing over a logo lockup. An angled champagne-gold specular light bar sits inside
 * an SVG mask matching the sun emblem and wordmark, then sweeps continuously across the lockup
 * so a single metallic glint glides over mark and type together, punctuated by a crest sparkle.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP = 2.4; // seconds a highlight pass takes to cross the lockup
const HOLD = 0.3; // seconds of rest between passes
const X_START = -60; // viewBox x where each pass begins
const X_END = 840; // viewBox x where each pass exits
const SPARK_AT = 0.44; // fraction through the sweep when the sun crest sparkles
// ---------------------------------------------------------------------------------------------

const sheen = document.querySelector('[data-sheen]');
const spark = document.querySelector('[data-spark]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  gsap.set(sheen, { x: 380 });
} else {
  gsap.set(sheen, { x: X_START });
  gsap.set(spark, { scale: 0.4, opacity: 0, transformOrigin: '412px 52px' });

  const pass = gsap.timeline({ repeat: -1, repeatDelay: HOLD });
  pass
    .fromTo(sheen, { x: X_START }, { x: X_END, duration: SWEEP, ease: 'none' }, 0)
    .to(spark, { scale: 1.15, opacity: 0.95, duration: 0.24, ease: 'power2.out' }, SWEEP * SPARK_AT)
    .to(spark, { scale: 0.4, opacity: 0, duration: 0.34, ease: 'power2.in' }, SWEEP * SPARK_AT + 0.24);

  // Subtle breathing warmth behind the lockup.
  gsap.to('.glow', { opacity: 0.62, duration: 2.2, yoyo: true, repeat: -1, ease: 'sine.inOut' });
}
