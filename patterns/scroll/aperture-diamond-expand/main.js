/**
 * Aperture diamond expand: a centered 45-degree diamond polygon clip-path expands smoothly
 * across the viewport on scroll until its half-diagonal exceeds W/2 + H/2, unveiling a
 * full-bleed widescreen landscape composition.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the diamond mask lags behind scroll
const START_RADIUS = 152; // initial half-diagonal of the 45-degree diamond in pixels
const MEDIA_START_SCALE = 1.22; // gentle telephoto zoom inside the closed aperture
const CURVE_POWER = 1.15; // slight acceleration curve so mid-scroll frames the diamond cleanly
// ---------------------------------------------------------------------------------------------

const aperture = document.querySelector('[data-aperture]');
const media = document.querySelector('[data-media]');
const ring = document.querySelector('[data-ring]');
const wordLeft = document.querySelector('[data-word-left]');
const wordRight = document.querySelector('[data-word-right]');
const widescreen = document.querySelector('[data-widescreen]');
const readout = document.querySelector('[data-readout]');

const state = { progress: 0 };

function applyAperture(p) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const cx = w * 0.5;
  const cy = h * 0.5;
  // Exact half-diagonal needed for an axis-aligned diamond to cover all four corners of W x H.
  const fullRadius = cx + cy + 6;
  const shaped = Math.pow(p, CURVE_POWER);
  const r = START_RADIUS + (fullRadius - START_RADIUS) * shaped;

  const top = (cy - r).toFixed(1);
  const right = (cx + r).toFixed(1);
  const bottom = (cy + r).toFixed(1);
  const left = (cx - r).toFixed(1);

  aperture.style.clipPath = `polygon(${cx.toFixed(1)}px ${top}px, ${right}px ${cy.toFixed(1)}px, ${cx.toFixed(1)}px ${bottom}px, ${left}px ${cy.toFixed(1)}px)`;

  // Square side length corresponding to a diamond of half-diagonal r is r * sqrt(2).
  const side = r * Math.SQRT2;
  const ringAlpha = Math.max(0, 1 - Math.max(0, (p - 0.72) / 0.22));
  gsap.set(ring, { width: side, height: side, opacity: ringAlpha });

  // Subtle zoom-out on the widescreen photograph as the aperture widens.
  const scale = MEDIA_START_SCALE - (MEDIA_START_SCALE - 1) * p;
  gsap.set(media, { scale });

  // Outer editorial words part outward and fade as the diamond sweeps past them.
  const wordFade = Math.max(0, 1 - p * 1.65);
  gsap.set(wordLeft, { x: -p * 110, opacity: wordFade });
  gsap.set(wordRight, { x: p * 110, opacity: wordFade });

  // Inner widescreen headline surfaces smoothly in the final 35% of scroll.
  const copyT = Math.max(0, Math.min(1, (p - 0.62) / 0.34));
  gsap.set(widescreen, { opacity: copyT, y: 26 * (1 - copyT) });

  const fStop = (11 - 9.6 * p).toFixed(1);
  readout.textContent = `f/${fStop} · ${String(Math.round(p * 100)).padStart(3, '0')}%`;
}

applyAperture(0);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate() {
      applyAperture(state.progress);
    },
  },
});

timeline.to(state, {
  progress: 1,
  onUpdate: () => applyAperture(state.progress),
}, 0);

window.addEventListener('resize', () => {
  applyAperture(state.progress);
  ScrollTrigger.refresh();
});
