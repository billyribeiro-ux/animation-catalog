/**
 * Sun Moon Eclipse Scrub.
 *
 * Scroll scrubs a dark lunar disc diagonally across a glowing solar disc and atmospheric
 * corona, smoothly transitioning the ambient sky from daylight ingress through deep starry
 * totality to warm copper-dusk egress while updating eclipse phases and optical telemetry.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the orbital scrub lags behind scroll
const ORBIT_SPAN_X = 154; // horizontal offset in px from center at ingress/egress
const ORBIT_SPAN_Y = 48; // vertical inclination in px from center at ingress/egress
const STAR_COUNT = 54; // background star count revealed during totality
const PHASES = [
  { kicker: 'Contact I · Ingress', title: 'First Contact', desc: 'The dark lunar limb grazes the western edge of the solar photosphere.' },
  { kicker: 'Phase II · Crescent', title: 'Partial Eclipse', desc: 'Daylight cools rapidly as the solar disc narrows into a sharp arc.' },
  { kicker: 'Phase III · Syzygy', title: 'Totality', desc: 'The photosphere vanishes completely, revealing the incandescent outer corona.' },
  { kicker: 'Phase IV · Emergence', title: 'Diamond Ring', desc: 'The first bead of sunlight breaks across the trailing lunar horizon.' },
  { kicker: 'Contact IV · Egress', title: 'Fourth Contact', desc: 'The lunar shadow clears the sun beneath a warm copper-dusk atmosphere.' },
];
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const moon = document.querySelector('[data-moon]');
const coronaOuter = document.querySelector('[data-corona-outer]');
const coronaRays = document.querySelector('[data-corona-rays]');
const coronaRim = document.querySelector('[data-corona-rim]');
const skyDay = document.querySelector('[data-sky-day]');
const skyDusk = document.querySelector('[data-sky-dusk]');
const skyTotality = document.querySelector('[data-sky-totality]');
const starsSvg = document.querySelector('[data-stars]');

const phaseKickerEl = document.querySelector('[data-phase-kicker]');
const phaseTitleEl = document.querySelector('[data-phase-title]');
const phaseDescEl = document.querySelector('[data-phase-desc]');
const obscurationEl = document.querySelector('[data-obscuration]');
const luxEl = document.querySelector('[data-lux]');
const fluxEl = document.querySelector('[data-flux]');
const clockEl = document.querySelector('[data-clock]');
const steps = [...document.querySelectorAll('[data-step]')];

// Deterministic background starfield for totality.
let seed = 41;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < STAR_COUNT; i++) {
  const star = document.createElementNS(SVG_NS, 'circle');
  star.setAttribute('cx', (rand() * 1280).toFixed(1));
  star.setAttribute('cy', (rand() * 720).toFixed(1));
  star.setAttribute('r', (0.7 + rand() * 1.4).toFixed(1));
  star.setAttribute('fill', i % 5 === 0 ? '#ffe5bd' : '#e6efff');
  star.setAttribute('opacity', (0.35 + rand() * 0.65).toFixed(2));
  starsSvg.appendChild(star);
}

function renderEclipse(p) {
  // Linear orbital transit across the solar disc: p = 0.5 lands directly on totality.
  const u = (p - 0.5) * 2; // -1 to +1
  const moonX = u * ORBIT_SPAN_X;
  const moonY = u * ORBIT_SPAN_Y;

  // Smooth Gaussian peak at totality (p = 0.5).
  const totality = Math.exp(-(((p - 0.5) / 0.21) ** 2));
  const obscuration = Math.round(gsap.utils.clamp(6, 100, 6 + totality * 94));

  gsap.set(moon, { x: moonX, y: moonY });
  gsap.set(coronaOuter, { scale: 0.72 + totality * 0.42, opacity: 0.35 + totality * 0.65 });
  gsap.set(coronaRays, { scale: 0.76 + totality * 0.36, opacity: 0.08 + totality * 0.88, rotation: p * 42 });
  gsap.set(coronaRim, { scale: 0.96 + totality * 0.04, opacity: 0.06 + totality * 0.94 });

  // Sky shifts from daylight (left) -> dark starry totality (middle) -> copper dusk (right).
  gsap.set(skyDay, { opacity: 1 - p });
  gsap.set(skyDusk, { opacity: p });
  gsap.set(skyTotality, { opacity: totality * 0.96 });
  gsap.set(starsSvg, { opacity: Math.max(0, (totality - 0.28) / 0.72) });

  // Phase labels & astronomical telemetry.
  const phaseIndex = Math.min(PHASES.length - 1, Math.floor(p * PHASES.length));
  const phase = PHASES[phaseIndex];
  phaseKickerEl.textContent = phase.kicker;
  phaseTitleEl.textContent = phase.title;
  phaseDescEl.textContent = phase.desc;
  steps.forEach((step, idx) => step.classList.toggle('active', idx === phaseIndex));

  obscurationEl.textContent = `${String(obscuration).padStart(3, '0')}%`;
  luxEl.textContent = (1 - totality * 0.94).toFixed(2);
  fluxEl.textContent = (0.12 + totality * 0.88).toFixed(2);

  const totalMinutes = 13 * 60 + 42 + Math.round(p * 72);
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');
  clockEl.textContent = `${hh}:${mm}`;
}

const state = { progress: 0 };
renderEclipse(0);

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate: () => renderEclipse(state.progress),
});
