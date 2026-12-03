/**
 * Chromatic pulse wordmark: red and cyan screen-blended channel layers separate horizontally
 * and soften into halos along a double-peak heartbeat curve around a centered display wordmark.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 2.15; // seconds per heartbeat cycle
const MAX_SPLIT = 18; // peak horizontal channel separation in px
const MAX_BLUR = 3.2; // peak halo softness on the chromatic channels in px
const VERTICAL_DRIFT = 2.5; // slight vertical counter-shift in px for lens feel
// ---------------------------------------------------------------------------------------------

const red = document.querySelector('[data-red]');
const cyan = document.querySelector('[data-cyan]');
const core = document.querySelector('[data-core]');
const halo = document.querySelector('[data-halo]');
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { pulse: 0.14 };

function apply(p) {
  const shift = p * MAX_SPLIT;
  const dy = p * VERTICAL_DRIFT;
  const blur = (0.4 + p * MAX_BLUR).toFixed(2);

  gsap.set(red, {
    x: -shift,
    y: -dy,
    opacity: 0.35 + p * 0.65,
    filter: `blur(${blur}px)`,
  });
  gsap.set(cyan, {
    x: shift,
    y: dy,
    opacity: 0.35 + p * 0.65,
    filter: `blur(${blur}px)`,
  });
  gsap.set(core, {
    scale: 1 + p * 0.018,
  });
  gsap.set(halo, {
    scale: 0.88 + p * 0.36,
    opacity: 0.18 + p * 0.56,
  });
  gsap.set(fill, { scaleX: Math.max(0.06, p) });
  readout.textContent = `${shift.toFixed(1).padStart(4, '0')} PX`;
}

apply(state.pulse);

if (!reduced) {
  // Double-beat heartbeat envelope: primary systolic peak, crisp secondary peak, gentle rest.
  const tl = gsap.timeline({
    repeat: -1,
    onUpdate: () => apply(state.pulse),
  });

  tl.to(state, { pulse: 1.0, duration: CYCLE * 0.13, ease: 'power3.out' }, 0)
    .to(state, { pulse: 0.24, duration: CYCLE * 0.14, ease: 'power2.inOut' }, CYCLE * 0.13)
    .to(state, { pulse: 0.78, duration: CYCLE * 0.11, ease: 'power3.out' }, CYCLE * 0.27)
    .to(state, { pulse: 0.08, duration: CYCLE * 0.34, ease: 'power2.out' }, CYCLE * 0.38)
    .to(state, { pulse: 0.22, duration: CYCLE * 0.16, ease: 'sine.inOut' }, CYCLE * 0.72)
    .to(state, { pulse: 0.14, duration: CYCLE * 0.12, ease: 'sine.inOut' }, CYCLE * 0.88);
}
