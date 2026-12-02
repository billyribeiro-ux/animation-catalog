/**
 * Long shadow grow: scroll progress extrudes a stepped diagonal text-shadow out of the headline,
 * shifting from a crisp flat letterform to a bold poster-style long shadow.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MAX_DEPTH = 96; // maximum shadow extrusion in px
const ANGLE_DEG = 38; // shadow cast angle in degrees from horizontal
const SCRUB = 0.6; // seconds the shadow lags behind scroll
const SHADOW_START = '#c24b22'; // near-letter shadow color
const SHADOW_END = '#e6c3a5'; // far-tail shadow color
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('[data-shadow]');
const readout = document.querySelector('[data-readout]');

const angleRad = (ANGLE_DEG * Math.PI) / 180;
const dx = Math.cos(angleRad);
const dy = Math.sin(angleRad);
const blendColor = gsap.utils.interpolate(SHADOW_START, SHADOW_END);

function renderShadow(depth) {
  const steps = Math.max(0, Math.round(depth));
  if (steps === 0) {
    headline.style.textShadow = '2px 2px 0 #181410';
  } else {
    const layers = [];
    for (let i = 1; i <= steps; i++) {
      const t = i / MAX_DEPTH;
      const x = (dx * i).toFixed(1);
      const y = (dy * i).toFixed(1);
      layers.push(`${x}px ${y}px 0 ${blendColor(t)}`);
    }
    headline.style.textShadow = layers.join(', ');
  }
  readout.textContent = `DEPTH ${String(steps).padStart(3, '0')} PX`;
}

const state = { depth: 4 };
renderShadow(state.depth);

const tl = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(state, {
  depth: MAX_DEPTH,
  ease: 'none',
  onUpdate: () => renderShadow(state.depth),
}, 0);
