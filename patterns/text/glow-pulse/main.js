/**
 * Glow pulse: multi-layered text-shadow bloom and a synchronized backdrop aura breathe on a
 * continuous sine wave, keeping the display headline luminous without harsh flashing.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_DURATION = 1.8; // seconds for one full inhale-exhale glow cycle
const MIN_INTENSITY = 0.18; // resting glow floor (0..1)
const MAX_INTENSITY = 1.0; // peak glow ceiling (0..1)
const CORE_COLOR = 'rgba(224, 242, 254,'; // tight inner halo
const MID_COLOR = 'rgba(56, 189, 248,'; // mid cyan bloom
const FAR_COLOR = 'rgba(14, 165, 233,'; // wide ambient bloom
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('[data-glow]');
const aura = document.querySelector('[data-aura]');
const dot = document.querySelector('[data-dot]');
const readout = document.querySelector('[data-readout]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function applyGlow(intensity) {
  const core = (0.25 + intensity * 0.7).toFixed(3);
  const mid = (0.2 + intensity * 0.65).toFixed(3);
  const far = (0.12 + intensity * 0.52).toFixed(3);
  const r1 = (6 + intensity * 14).toFixed(1);
  const r2 = (18 + intensity * 38).toFixed(1);
  const r3 = (42 + intensity * 78).toFixed(1);

  headline.style.textShadow = [
    `0 0 ${r1}px ${CORE_COLOR} ${core})`,
    `0 0 ${r2}px ${MID_COLOR} ${mid})`,
    `0 0 ${r3}px ${FAR_COLOR} ${far})`,
  ].join(', ');

  gsap.set(aura, {
    opacity: 0.25 + intensity * 0.75,
    scale: 0.88 + intensity * 0.28,
  });
  gsap.set(dot, {
    scale: 0.8 + intensity * 0.55,
    opacity: 0.5 + intensity * 0.5,
  });
  readout.textContent = intensity.toFixed(2);
}

const state = { intensity: MIN_INTENSITY };
applyGlow(state.intensity);

if (!reduced) {
  gsap.to(state, {
    intensity: MAX_INTENSITY,
    duration: CYCLE_DURATION / 2,
    ease: 'sine.inOut',
    repeat: -1,
    yoyo: true,
    onUpdate: () => applyGlow(state.intensity),
  });
}
