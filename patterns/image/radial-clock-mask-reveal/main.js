/**
 * Radial clock mask reveal.
 *
 * A scrubbed ScrollTrigger timeline rotates a CSS custom property (--angle) driving a crisp
 * conic-gradient mask over a full-bleed photograph, paired with a synchronized brass sweep
 * hand radiating from center.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const START_ANGLE = 42; // initial revealed wedge in degrees at scroll 0%
const END_ANGLE = 360; // full-circle reveal angle at scroll 100%
const SCRUB = 0.7; // seconds the radial sweep lags behind scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const hand = document.querySelector('[data-hand]');
const hub = document.querySelector('[data-hub]');
const angleEl = document.querySelector('[data-angle]');

const sweep = { angle: START_ANGLE };

function applyAngle() {
  const deg = sweep.angle;
  stage.style.setProperty('--angle', `${deg.toFixed(2)}deg`);
  angleEl.textContent = `${String(Math.round(deg)).padStart(3, '0')}°`;

  // Gently dissolve the sweep hand and center hub as the reveal locks at 360 degrees.
  const handAlpha = deg > 348 ? Math.max(0, 1 - (deg - 348) / 12) : 1;
  hand.style.opacity = handAlpha.toFixed(3);
  hub.style.opacity = handAlpha.toFixed(3);
}

applyAngle();

gsap.to(sweep, {
  angle: END_ANGLE,
  ease: 'none',
  onUpdate: applyAngle,
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
