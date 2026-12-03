/**
 * Echo outline zoom pulse. Drives three concentric hollow-outlined duplicates behind a solid
 * centered display wordmark, phased evenly one-third of a cycle apart so concentric rings
 * expand and decay continuously while the solid core pulses subtly in sync.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_SECONDS = 2.4; // seconds for one echo ring to travel from 1.0x to MAX_SCALE
const MAX_SCALE = 1.72; // outer zoom scale of each outlined echo before fading out
const CORE_PULSE = 0.036; // subtle scale pulse amplitude on the foreground solid wordmark
const PEAK_OPACITY = 0.88; // maximum opacity of each outlined echo near mid-expansion
// ---------------------------------------------------------------------------------------------

const echoes = [...document.querySelectorAll('[data-echo]')];
const solid = document.querySelector('[data-solid]');
const scaleEl = document.querySelector('[data-scale]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function render(elapsed) {
  const count = echoes.length;

  for (let i = 0; i < count; i++) {
    const u = reduced
      ? (i + 1) / (count + 1)
      : ((elapsed / CYCLE_SECONDS) + i / count) % 1;
    // Ease outward slightly faster at launch so concentric spacing feels rhythmic.
    const eased = 1 - Math.pow(1 - u, 1.55);
    const s = 1 + eased * (MAX_SCALE - 1);
    const fadeIn = Math.min(1, u / 0.14);
    const fadeOut = Math.pow(1 - u, 1.15);
    const alpha = fadeIn * fadeOut * PEAK_OPACITY;

    echoes[i].style.transform = `scale(${s.toFixed(4)})`;
    echoes[i].style.opacity = alpha.toFixed(3);
  }

  const beat = reduced ? 0 : Math.pow(0.5 + 0.5 * Math.sin((elapsed / CYCLE_SECONDS) * Math.PI * 6), 2);
  const coreScale = 1 + beat * CORE_PULSE;
  solid.style.transform = `scale(${coreScale.toFixed(4)})`;
  scaleEl.textContent = `${coreScale.toFixed(2)}×`;
}

const t0 = performance.now();
render(0);

function frame(now) {
  render((now - t0) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
