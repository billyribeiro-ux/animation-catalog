/**
 * Mirror horizon title: a crisp display headline rests directly on a glowing atmospheric horizon
 * line while its inverted reflection is sliced into horizontal water bands that fade softly into
 * the depths and sway gently on superimposed sine swells.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SLICE_COUNT = 22; // horizontal reflection bands for smooth liquid distortion
const MAX_SWAY_PX = 34; // horizontal water sway amplitude near the bottom of the reflection
const WAVE_FREQ = 10.5; // spatial wave frequency across reflection depth
const WAVE_SPEED = 2.2; // angular wave speed in rad/s
const FADE_POWER = 1.45; // vertical attenuation exponent into the dark water
const SHIMMER_COUNT = 12; // subtle horizontal light caustics drifting across the water surface
// ---------------------------------------------------------------------------------------------

const titleText = document.querySelector('[data-title]').textContent;
const reflectionBox = document.querySelector('[data-reflection]');
const shimmerLayer = document.querySelector('[data-shimmer]');
const flareEl = document.querySelector('[data-flare]');
const swellEl = document.querySelector('[data-swell]');

const slices = [];
for (let i = 0; i < SLICE_COUNT; i++) {
  const topPct = (i / SLICE_COUNT) * 100;
  const bottomPct = Math.max(0, 100 - ((i + 1.06) / SLICE_COUNT) * 100);
  const depth = (i + 0.5) / SLICE_COUNT;

  const slice = document.createElement('div');
  slice.className = 'reflect-slice';
  slice.style.clipPath = `inset(${topPct.toFixed(2)}% 0 ${bottomPct.toFixed(2)}% 0)`;
  slice.style.opacity = String((Math.pow(1 - depth, FADE_POWER) * 0.72).toFixed(3));

  const inner = document.createElement('div');
  inner.className = 'title-text';
  inner.textContent = titleText;
  slice.appendChild(inner);
  reflectionBox.appendChild(slice);

  slices.push({ el: slice, depth });
}

const shimmers = [];
for (let i = 0; i < SHIMMER_COUNT; i++) {
  const depth = (i + 0.5) / SHIMMER_COUNT;
  const band = document.createElement('span');
  band.className = 'shimmer-band';
  band.style.top = `${(4 + depth * depth * 78).toFixed(1)}%`;
  band.style.width = `${Math.round(52 - depth * 28)}vw`;
  shimmerLayer.appendChild(band);
  shimmers.push({ el: band, depth, phase: i * 1.37 });
}

function render(now) {
  const t = now / 1000;

  const flareShift = Math.sin(t * 0.9) * 110;
  const flareScale = 0.92 + 0.14 * Math.sin(t * 1.6);
  flareEl.style.transform = `translate(calc(-50% + ${flareShift.toFixed(1)}px), -50%) scaleX(${flareScale.toFixed(3)})`;

  let midSway = 0;
  for (const slice of slices) {
    const d = slice.depth;
    const primary = Math.sin(d * WAVE_FREQ - t * WAVE_SPEED) * (d * d * MAX_SWAY_PX + 2.5);
    const secondary = Math.sin(d * WAVE_FREQ * 1.85 + t * WAVE_SPEED * 0.75) * (d * 7.5);
    const sway = primary + secondary;
    const skew = Math.cos(d * WAVE_FREQ - t * WAVE_SPEED) * d * 5.5;
    slice.el.style.transform = `translate3d(${sway.toFixed(1)}px, 0, 0) skewX(${skew.toFixed(2)}deg)`;
    if (Math.abs(d - 0.65) < 0.05) midSway = sway;
  }

  for (const s of shimmers) {
    const drift = Math.sin(t * 1.35 + s.phase) * (28 + s.depth * 95);
    const alpha = (1 - s.depth * 0.75) * (0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2.1 + s.phase)));
    s.el.style.transform = `translate3d(calc(-50% + ${drift.toFixed(1)}px), 0, 0)`;
    s.el.style.opacity = alpha.toFixed(3);
  }

  const sign = midSway >= 0 ? '+' : '-';
  swellEl.textContent = `SWELL ${sign}${Math.abs(midSway).toFixed(1).padStart(4, '0')}PX`;
  requestAnimationFrame(render);
}

requestAnimationFrame(render);
