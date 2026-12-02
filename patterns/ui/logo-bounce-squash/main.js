/**
 * Logo bouncing with squash and stretch. Anchored at its bottom center, the emblem compresses
 * flat against the baseline before springing upward, stretching along its velocity vector on
 * ascent and descent while preserving visual volume (scaleX * scaleY ~ 1). A floor shadow and
 * contact ring stay locked to the bounce phase.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const JUMP_HEIGHT = 138; // pixels the mark rises to its apex
const SQUASH_X = 1.34; // horizontal scale on impact
const SQUASH_Y = 0.68; // vertical scale on impact
const STRETCH_X = 0.78; // horizontal scale during launch and fall
const STRETCH_Y = 1.26; // vertical scale during launch and fall
const CYCLE = 1.65; // seconds for one complete bounce cycle
const PRESETS = {
  snappy: { height: JUMP_HEIGHT, squashX: SQUASH_X, squashY: SQUASH_Y, stretchX: STRETCH_X, stretchY: STRETCH_Y, duration: CYCLE },
  rubber: { height: 158, squashX: 1.44, squashY: 0.62, stretchX: 0.72, stretchY: 1.34, duration: 1.8 },
  heavy: { height: 96, squashX: 1.38, squashY: 0.64, stretchX: 0.86, stretchY: 1.15, duration: 1.45 },
};
// ---------------------------------------------------------------------------------------------

const mark = document.querySelector('[data-mark]');
const shadow = document.querySelector('[data-shadow]');
const ring = document.querySelector('[data-ring]');
const phase = document.querySelector('[data-phase]');
const buttons = [...document.querySelectorAll('[data-mode]')];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let loop = null;

function build(preset) {
  if (loop) loop.kill();
  const t = preset.duration;
  const setPhase = (label) => () => {
    phase.textContent = label;
  };

  gsap.set(mark, { y: 0, scaleX: preset.squashX, scaleY: preset.squashY, rotation: 0 });
  gsap.set(shadow, { scaleX: 1.28, opacity: 0.9 });
  gsap.set(ring, { scale: 0.85, opacity: 0 });

  const tl = gsap.timeline({ repeat: -1 });

  // Launch stretch off the baseline.
  tl.call(setPhase('LAUNCH'), null, 0)
    .to(mark, { y: -preset.height * 0.22, scaleX: preset.stretchX, scaleY: preset.stretchY, rotation: -4, duration: t * 0.14, ease: 'power2.out' }, 0)
    .to(shadow, { scaleX: 0.76, opacity: 0.45, duration: t * 0.14, ease: 'power2.out' }, 0);

  // Climb to apex and relax back to neutral volume.
  tl.call(setPhase('APEX'), null, t * 0.14)
    .to(mark, { y: -preset.height, scaleX: 1.03, scaleY: 0.97, rotation: 5, duration: t * 0.34, ease: 'power2.out' }, t * 0.14)
    .to(shadow, { scaleX: 0.42, opacity: 0.22, duration: t * 0.34, ease: 'power2.out' }, t * 0.14);

  // Accelerate downward and stretch vertically ahead of impact.
  tl.call(setPhase('DROP'), null, t * 0.48)
    .to(mark, { y: -preset.height * 0.14, scaleX: preset.stretchX * 1.03, scaleY: preset.stretchY * 0.98, rotation: -3, duration: t * 0.31, ease: 'power2.in' }, t * 0.48)
    .to(shadow, { scaleX: 0.88, opacity: 0.6, duration: t * 0.31, ease: 'power2.in' }, t * 0.48);

  // Impact squash against the baseline with a quick ring flare.
  tl.call(setPhase('SQUASH'), null, t * 0.79)
    .to(mark, { y: 0, scaleX: preset.squashX, scaleY: preset.squashY, rotation: 0, duration: t * 0.11, ease: 'power3.out' }, t * 0.79)
    .to(shadow, { scaleX: 1.32, opacity: 0.95, duration: t * 0.11, ease: 'power3.out' }, t * 0.79)
    .fromTo(ring, { scale: 0.82, opacity: 0.65 }, { scale: 1.62, opacity: 0, duration: t * 0.28, ease: 'power2.out', immediateRender: false }, t * 0.8);

  // Hold the coiled compression briefly before the next jump.
  tl.to(mark, { scaleX: preset.squashX * 0.97, scaleY: preset.squashY * 1.04, duration: t * 0.1, ease: 'sine.inOut' }, t * 0.9);

  loop = tl;
}

if (reduced) {
  gsap.set(mark, { y: 0, scaleX: 1, scaleY: 1, rotation: 0 });
  phase.textContent = 'REST';
} else {
  build(PRESETS.snappy);
  buttons.forEach((button) => {
    button.addEventListener('click', () => {
      buttons.forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
      build(PRESETS[button.dataset.mode]);
    });
  });
  document.querySelector('[data-stage]').addEventListener('click', () => {
    if (loop) loop.restart();
  });
}
