/**
 * Spotlight cone pan: sweeps a warm overhead theatrical spotlight across three dark gallery
 * sculptures on scroll, dynamically lighting each sculpture and its curatorial plaque in turn.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the spotlight lags behind scroll
const BEAM_SPREAD = 205; // half-width of the spotlight beam at floor level in SVG units
const AMBIENT_OPACITY = 0.16; // minimum lit-layer opacity when outside the spotlight cone
// ---------------------------------------------------------------------------------------------

const EXHIBITS = [
  { x: 250, label: 'I · Torus Monolith' },
  { x: 640, label: 'II · Split Obelisk' },
  { x: 1030, label: 'III · Nested Arch' },
];

const cone = document.querySelector('[data-cone]');
const lamp = document.querySelector('[data-lamp]');
const pool = document.querySelector('[data-pool]');
const activeName = document.querySelector('[data-active-name]');
const litLayers = EXHIBITS.map((_, i) => document.querySelector(`[data-lit="${i}"]`));
const plaques = EXHIBITS.map((_, i) => document.querySelector(`[data-plaque="${i}"]`));

const state = { progress: 0 };

function apply(p) {
  const minX = EXHIBITS[0].x;
  const maxX = EXHIBITS[EXHIBITS.length - 1].x;
  const beamX = minX + (maxX - minX) * p;
  // Lamp carriage travels slightly narrower than floor center so the beam subtly angles outward.
  const lampX = 640 + (beamX - 640) * 0.78;
  const tiltDeg = ((lampX - beamX) / 420) * 32;

  lamp.setAttribute('transform', `translate(${lampX.toFixed(1)}, 74) rotate(${tiltDeg.toFixed(2)})`);
  cone.setAttribute(
    'points',
    `${(lampX - 14).toFixed(1)},95 ${(lampX + 14).toFixed(1)},95 ${(beamX + BEAM_SPREAD).toFixed(1)},516 ${(beamX - BEAM_SPREAD).toFixed(1)},516`
  );
  pool.setAttribute('cx', beamX.toFixed(1));

  let bestIdx = 0;
  let bestFocus = -1;

  EXHIBITS.forEach((ex, i) => {
    const dist = Math.abs(beamX - ex.x);
    const focus = Math.exp(-((dist / 205) ** 2));
    if (focus > bestFocus) {
      bestFocus = focus;
      bestIdx = i;
    }

    litLayers[i].setAttribute('opacity', (AMBIENT_OPACITY + (1 - AMBIENT_OPACITY) * focus).toFixed(3));
    gsap.set(plaques[i], {
      opacity: 0.22 + 0.78 * focus,
      y: (1 - focus) * 10,
      borderTopColor: `rgba(255, 208, 137, ${(0.18 + 0.78 * focus).toFixed(2)})`,
    });
  });

  activeName.textContent = EXHIBITS[bestIdx].label;
}

apply(0);

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(state, {
  progress: 1,
  onUpdate: () => apply(state.progress),
});
