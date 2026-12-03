/**
 * Sliced horizontal shear: three identically positioned copies of a display headline are clipped
 * into horizontal thirds and driven along opposed lateral pulses that snap back into registration.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'FRACTURE';
const CYCLE = 3.8; // seconds for one alternating two-beat shear cycle
const SHEAR_PX = 82; // peak lateral shear displacement in pixels
const WARMUP = 0.55; // initial cycle offset in seconds
// ---------------------------------------------------------------------------------------------

const bands = [...document.querySelectorAll('[data-band]')];
const cuts = [...document.querySelectorAll('[data-cut]')];
const readouts = [...document.querySelectorAll('[data-readout]')];
const stateEl = document.querySelector('[data-state]');

bands.forEach((el) => {
  el.textContent = WORD;
});

// Asymmetric pulse envelope: crisp shear-out, brief tension hold, elastic snap-back to 0.
function shearPulse(local) {
  if (local <= 0 || local >= 1) return 0;
  if (local < 0.42) {
    const u = local / 0.42;
    return 1 - (1 - u) ** 3;
  }
  if (local < 0.64) {
    return 1;
  }
  const u = (local - 0.64) / 0.36;
  const decay = (1 - u) ** 3;
  const ring = Math.cos(u * Math.PI * 1.5);
  return decay * ring;
}

function fmt(px) {
  const rounded = Math.round(px);
  const sign = rounded >= 0 ? '+' : '-';
  return `${sign}${String(Math.abs(rounded)).padStart(2, '0')}px`;
}

const origin = performance.now();

function render(nowMs) {
  const t = (((nowMs - origin) / 1000 + WARMUP) % CYCLE) / CYCLE;

  // Beat A (0.04..0.46) shears positive; Beat B (0.54..0.96) shears negative with inverted ratios.
  let offset0 = 0;
  let offset1 = 0;
  let offset2 = 0;

  if (t >= 0.04 && t <= 0.46) {
    const p = shearPulse((t - 0.04) / 0.42);
    offset0 = SHEAR_PX * p;
    offset1 = -SHEAR_PX * 0.65 * p;
    offset2 = SHEAR_PX * 0.92 * p;
  } else if (t >= 0.54 && t <= 0.96) {
    const p = shearPulse((t - 0.54) / 0.42);
    offset0 = -SHEAR_PX * 0.88 * p;
    offset1 = SHEAR_PX * 0.78 * p;
    offset2 = -SHEAR_PX * 1.05 * p;
  }

  const offsets = [offset0, offset1, offset2];
  const intensity = Math.min(1, Math.abs(offset0) / SHEAR_PX);

  for (let i = 0; i < 3; i++) {
    bands[i].style.transform = `translate3d(${offsets[i].toFixed(2)}px, 0, 0)`;
    readouts[i].textContent = fmt(offsets[i]);
  }

  const lineAlpha = (0.16 + intensity * 0.72).toFixed(2);
  cuts[0].style.backgroundColor = `rgba(27, 77, 255, ${lineAlpha})`;
  cuts[1].style.backgroundColor = `rgba(27, 77, 255, ${lineAlpha})`;
  stateEl.textContent = intensity < 0.06 ? 'ALIGNED · 0.0°' : 'SHEAR ACTIVE';

  requestAnimationFrame(render);
}

render(origin);
requestAnimationFrame(render);
