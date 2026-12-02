/**
 * Hover image hue-rotate: maps normalized pointer X and Y across the image to a smooth
 * CSS hue-rotate angle and saturation boost, synced to a rotary hue dial, floating cursor
 * badge and full-width spectrum bar.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HUE_SPAN_X = 360; // degrees swept horizontally across the plate
const HUE_SPAN_Y = 180; // diagonal hue offset contributed by vertical travel
const BASE_SATURATION = 1.15; // resting saturation multiplier
const SAT_RANGE = 0.45; // additional saturation modulation across Y
const FOLLOW_DURATION = 0.4; // seconds hue and reticle lag behind cursor motion
const RESET_DURATION = 0.65; // seconds to settle back to 0 degrees on leave
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-hue-stage]');
const img = stage.querySelector('[data-img]');
const probe = stage.querySelector('[data-probe]');
const needle = document.querySelector('[data-needle]');
const degEl = document.querySelector('[data-deg]');
const marker = document.querySelector('[data-marker]');
const readout = document.querySelector('[data-readout]');

const state = { hue: 0, sat: BASE_SATURATION, px: 50, py: 50 };

function render() {
  const normalized = ((state.hue % 360) + 360) % 360;
  const rounded = Math.round(normalized);
  const satPct = Math.round(state.sat * 100);
  const label = `${String(rounded).padStart(3, '0')}°`;

  img.style.filter = `hue-rotate(${state.hue.toFixed(1)}deg) saturate(${state.sat.toFixed(3)})`;
  needle.style.transform = `rotate(${normalized.toFixed(1)}deg)`;
  marker.style.left = `${((normalized / 360) * 100).toFixed(2)}%`;
  degEl.textContent = label;
  readout.textContent = `HUE ${label} · SAT ${satPct}%`;
  probe.textContent = `HUE ${label}`;
  probe.style.left = `${state.px.toFixed(1)}%`;
  probe.style.top = `${state.py.toFixed(1)}%`;
}

const hueTo = gsap.quickTo(state, 'hue', { duration: FOLLOW_DURATION, ease: 'power3.out', onUpdate: render });
const satTo = gsap.quickTo(state, 'sat', { duration: FOLLOW_DURATION, ease: 'power3.out', onUpdate: render });
const pxTo = gsap.quickTo(state, 'px', { duration: FOLLOW_DURATION, ease: 'power3.out', onUpdate: render });
const pyTo = gsap.quickTo(state, 'py', { duration: FOLLOW_DURATION, ease: 'power3.out', onUpdate: render });

function update(event) {
  const rect = stage.getBoundingClientRect();
  const nx = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  const ny = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
  const targetHue = nx * HUE_SPAN_X - (ny - 0.5) * HUE_SPAN_Y;
  const targetSat = BASE_SATURATION + (ny - 0.5) * SAT_RANGE;
  hueTo(targetHue);
  satTo(targetSat);
  pxTo(nx * 100);
  pyTo(ny * 100);
}

stage.addEventListener('pointerenter', (event) => {
  update(event);
  gsap.to(probe, { opacity: 1, duration: 0.3, ease: 'power2.out' });
});

stage.addEventListener('pointermove', update);

stage.addEventListener('pointerleave', () => {
  gsap.to(state, { hue: 0, sat: BASE_SATURATION, duration: RESET_DURATION, ease: 'power2.out', overwrite: 'auto', onUpdate: render });
  gsap.to(probe, { opacity: 0, duration: 0.3, ease: 'power2.out' });
});

render();
