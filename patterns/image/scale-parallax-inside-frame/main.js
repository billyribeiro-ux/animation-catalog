/**
 * Scale parallax inside frame.
 *
 * Each image is oversized above 1.0x so it never reveals the frame edges while it simultaneously
 * scales larger and pans inside its overflow-hidden container along a scrubbed ScrollTrigger.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the inside-frame motion lags behind the scroll
const SCALE_START = 1.24; // minimum overscan scale (keeps 12% safety bleed per edge)
const SCALE_END = 1.54; // peak scale reached at the end of scroll
const PAN_Y_PERCENT = 8.5; // vertical pan amplitude inside the frame (-PAN to +PAN)
const PAN_X_PERCENT = 3.2; // subtle horizontal counter-drift on the companion plate
// ---------------------------------------------------------------------------------------------

const primaryImg = document.querySelector('[data-parallax-img="primary"]');
const secondaryImg = document.querySelector('[data-parallax-img="secondary"]');
const scaleReadout = document.querySelector('[data-scale]');
const panReadout = document.querySelector('[data-pan]');

gsap.set(primaryImg, { scale: SCALE_START, yPercent: -PAN_Y_PERCENT, xPercent: 0 });
gsap.set(secondaryImg, {
  scale: SCALE_START,
  yPercent: PAN_Y_PERCENT * 0.85,
  xPercent: -PAN_X_PERCENT,
});

const telemetry = { scale: SCALE_START, pan: -PAN_Y_PERCENT };

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  onUpdate() {
    scaleReadout.textContent = `${telemetry.scale.toFixed(2)}×`;
    const sign = telemetry.pan >= 0 ? '+' : '-';
    panReadout.textContent = `${sign}${Math.abs(telemetry.pan).toFixed(1).padStart(4, '0')}%`;
  },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline
  .to(primaryImg, { scale: SCALE_END, yPercent: PAN_Y_PERCENT, duration: 1 }, 0)
  .to(
    secondaryImg,
    { scale: SCALE_END - 0.06, yPercent: -PAN_Y_PERCENT * 0.85, xPercent: PAN_X_PERCENT, duration: 1 },
    0,
  )
  .to(telemetry, { scale: SCALE_END, pan: PAN_Y_PERCENT, duration: 1 }, 0);
