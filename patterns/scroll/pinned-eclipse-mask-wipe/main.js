/**
 * Pinned eclipse circular mask wipe.
 *
 * Scroll drives a circular CSS clip-path along a shallow celestial arc across a pinned
 * full-bleed image, revealing a nocturnal umbra plate inside the disc while a synchronized
 * corona ring traces the perimeter and flares around totality.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the eclipse disc lags behind the scroll
const BASE_RADIUS_RATIO = 0.34; // disc radius relative to the shorter viewport edge
const TOTALITY_SWELL = 0.16; // extra radius fraction gained at the midpoint (totality)
const ARC_START_X = 0.17; // horizontal fraction of viewport at scroll 0
const ARC_END_X = 0.83; // horizontal fraction of viewport at scroll 1
const ARC_LIFT = 0.055; // vertical arch height fraction around totality
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const solarImg = document.querySelector('[data-solar] img');
const umbraLayer = document.querySelector('[data-umbra]');
const corona = document.querySelector('[data-corona]');
const occultEl = document.querySelector('[data-occult]');
const azimuthEl = document.querySelector('[data-azimuth]');
const phaseEl = document.querySelector('[data-phase]');
const progressEl = document.querySelector('[data-progress]');
const fillEl = document.querySelector('[data-fill]');

const transit = { progress: 0 };

function renderEclipse(t) {
  const width = stage.clientWidth || window.innerWidth;
  const height = stage.clientHeight || window.innerHeight;
  const minEdge = Math.min(width, height);

  // Bell curve peaking at t = 0.5 (totality).
  const totality = Math.sin(t * Math.PI);
  const radius = minEdge * BASE_RADIUS_RATIO * (1 + TOTALITY_SWELL * totality);

  const cx = width * (ARC_START_X + (ARC_END_X - ARC_START_X) * t);
  const cy = height * (0.54 - 0.08 * t - ARC_LIFT * totality);

  umbraLayer.style.clipPath = `circle(${radius.toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`;

  const diameter = radius * 2;
  corona.style.width = `${diameter.toFixed(1)}px`;
  corona.style.height = `${diameter.toFixed(1)}px`;
  gsap.set(corona, {
    x: cx - radius,
    y: cy - radius,
    opacity: 0.65 + 0.35 * totality,
  });

  // Subtle ambient dimming of the outer sunlit plate as totality peaks.
  const brightness = 0.96 - 0.34 * totality;
  const scale = 1 + 0.04 * totality;
  solarImg.style.filter = `saturate(1.12) contrast(1.06) brightness(${brightness.toFixed(3)})`;
  gsap.set(solarImg, { scale });

  const occultPct = Math.round(18 + 82 * totality);
  const azimuth = (112.4 + 49.2 * t).toFixed(1);
  occultEl.textContent = `${String(occultPct).padStart(3, '0')}%`;
  azimuthEl.textContent = `${azimuth}°`;
  progressEl.textContent = `${String(Math.round(t * 100)).padStart(2, '0')}%`;
  gsap.set(fillEl, { scaleX: t });

  if (t < 0.3) {
    phaseEl.textContent = 'Phase 01 · First Contact';
  } else if (t < 0.7) {
    phaseEl.textContent = 'Phase 02 · Totality';
  } else {
    phaseEl.textContent = 'Phase 03 · Emergence';
  }
}

renderEclipse(0);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  transit,
  {
    progress: 1,
    onUpdate: () => renderEclipse(transit.progress),
  },
  0
);

window.addEventListener('resize', () => {
  renderEclipse(transit.progress);
  ScrollTrigger.refresh();
});
