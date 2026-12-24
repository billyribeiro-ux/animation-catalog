/**
 * Flashbulb Negative Ghost.
 *
 * Clicking the shutter pops a vintage flashbulb: the viewport whites out briefly, rebounds
 * into a crisp photographic negative with a glowing filament corona, and then slowly fades
 * back to positive while a violet retinal afterimage ghost drifts and dissolves.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLASH_HOLD = 0.18; // seconds the blinding white-out holds at full brightness
const FLASH_DECAY = 0.3; // seconds for the white-out to clear into the negative
const NEGATIVE_HOLD = 0.44; // seconds the page holds in stark photographic negative
const NEGATIVE_FADE = 0.46; // seconds for the negative to dissolve cleanly back to positive
const GHOST_PEAK = 0.95; // peak opacity of the violet retinal afterimage
const GHOST_DECAY = 2.0; // seconds for the violet ghost to fade completely
const GHOST_DRIFT_PX = 24; // subtle saccade drift of the retinal afterimage in pixels
// ---------------------------------------------------------------------------------------------

const shell = document.querySelector('[data-shell]');
const trigger = document.querySelector('[data-trigger]');
const flash = document.querySelector('[data-flash]');
const corona = document.querySelector('[data-corona]');
const ghost = document.querySelector('[data-ghost]');
const statusEl = document.querySelector('[data-status]');
const phaseEl = document.querySelector('[data-phase]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const state = {
  invert: 0,
  contrast: 1,
  saturate: 1,
};

let activeTl = null;

function applyFilter() {
  if (state.invert <= 0.002) {
    shell.style.filter = 'none';
  } else {
    shell.style.filter = `invert(${state.invert.toFixed(3)}) contrast(${state.contrast.toFixed(3)}) saturate(${state.saturate.toFixed(3)})`;
  }
}

function popFlashbulb() {
  if (activeTl) activeTl.kill();

  if (reduced) {
    // Non-strobing perceptual preview for reduced-motion visitors
    state.invert = 1;
    state.contrast = 1.1;
    state.saturate = 1.1;
    applyFilter();
    statusEl.textContent = 'EXPOSED · NEGATIVE';
    phaseEl.textContent = 'NEGATIVE PLATE';
    activeTl = gsap.timeline({
      onComplete() {
        statusEl.textContent = 'READY · 1/500 SEC';
        phaseEl.textContent = 'POSITIVE PRINT';
      },
    });
    activeTl
      .to(state, {
        invert: 0,
        contrast: 1,
        saturate: 1,
        duration: 1.2,
        delay: 0.75,
        ease: 'power2.inOut',
        onUpdate: applyFilter,
      }, 0)
      .fromTo(ghost, { opacity: 0 }, { opacity: GHOST_PEAK * 0.75, duration: 0.35 }, 0.75)
      .to(ghost, { opacity: 0, duration: 1.4, ease: 'power2.out' }, 1.5);
    return;
  }

  // Stage 1: Instant magnesium flashbulb pop + full negative underneath
  state.invert = 1;
  state.contrast = 1.18;
  state.saturate = 1.15;
  applyFilter();

  gsap.set(flash, { opacity: 1 });
  gsap.set(corona, { opacity: 1, scale: 1.04 });
  gsap.set(ghost, { opacity: 0, x: 0, y: 0, scale: 1 });

  statusEl.textContent = 'FLASH POP · 5600K';
  phaseEl.textContent = 'EXPOSING NEGATIVE';

  const tNegClear = FLASH_HOLD + FLASH_DECAY;
  const tFadeStart = tNegClear + NEGATIVE_HOLD;
  const tGhostStart = tFadeStart + 0.12;

  activeTl = gsap.timeline();

  // White-out clears to reveal the full photographic negative
  activeTl.to(flash, {
    opacity: 0,
    duration: FLASH_DECAY,
    ease: 'power2.out',
    onComplete() {
      statusEl.textContent = 'RETENTION · NEGATIVE';
      phaseEl.textContent = 'FULL PHOTO NEGATIVE';
    },
  }, FLASH_HOLD);

  // Bulb filament corona lingers over the negative, then fades as positive returns
  activeTl.to(corona, {
    opacity: 0.78,
    scale: 1,
    duration: FLASH_DECAY,
    ease: 'power2.out',
  }, FLASH_HOLD);

  activeTl.to(corona, {
    opacity: 0,
    scale: 0.92,
    duration: 0.7,
    ease: 'power2.in',
  }, tFadeStart);

  // Photo negative slowly fades back to the normal positive print
  activeTl.to(state, {
    invert: 0,
    contrast: 1,
    saturate: 1,
    duration: NEGATIVE_FADE,
    ease: 'power1.inOut',
    onStart() {
      statusEl.textContent = 'DECAY · AFTERIMAGE';
      phaseEl.textContent = 'VIOLET RETINAL GHOST';
    },
    onUpdate: applyFilter,
  }, tFadeStart);

  // Violet retinal afterimage blooms as the negative recedes, then drifts and dissolves
  activeTl.to(ghost, {
    opacity: GHOST_PEAK,
    x: -GHOST_DRIFT_PX * 0.45,
    y: GHOST_DRIFT_PX * 0.25,
    scale: 1.015,
    duration: 0.45,
    ease: 'power2.out',
  }, tGhostStart);

  activeTl.to(ghost, {
    opacity: 0,
    x: -GHOST_DRIFT_PX,
    y: GHOST_DRIFT_PX * 0.6,
    scale: 1.03,
    duration: GHOST_DECAY,
    ease: 'power2.inOut',
    onComplete() {
      statusEl.textContent = 'READY · 1/500 SEC';
      phaseEl.textContent = 'POSITIVE PRINT';
    },
  }, tGhostStart + 0.55);
}

trigger.addEventListener('click', popFlashbulb);
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && e.target === document.body) {
    e.preventDefault();
    popFlashbulb();
  }
});
