/**
 * Kinetic wave ribbon loop: three SVG textPath ribbons stream uppercase copy along smoothly
 * recomputed traveling sine waves, keeping glyph rotation tangent to the wave crest every frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const AMPLITUDE = 58; // vertical wave peak in SVG units
const WAVELENGTH = 760; // horizontal distance between crests in SVG units
const WAVE_SPEED = 2.1; // radians per second of wave travel
const FLOW_SPEED = 115; // SVG units per second the copy glides along the path
const SAMPLES = 44; // path points across the ribbon span
const COPY_MAIN = 'KINETIC SIGNAL · CONTINUOUS MOTION · RESONANT FORM · ';
const COPY_UPPER = 'HARMONIC WAVE · PHASE LOCK · STUDIO EDITION · ';
const COPY_LOWER = 'SMOOTH TRAJECTORY · ENDLESS LOOP · PURE VECTOR · ';
// ---------------------------------------------------------------------------------------------

const WIDTH = 1600;
const PAD = 320;
const SPAN = WIDTH + PAD * 2;
const K = (Math.PI * 2) / WAVELENGTH;

const paths = {
  upper: document.querySelector('[data-wave="upper"]'),
  main: document.querySelector('[data-wave="main"]'),
  lower: document.querySelector('[data-wave="lower"]'),
};
const guides = {
  upper: document.querySelector('[data-guide="upper"]'),
  main: document.querySelector('[data-guide="main"]'),
  mainTop: document.querySelector('[data-guide="main-top"]'),
  mainBot: document.querySelector('[data-guide="main-bot"]'),
  lower: document.querySelector('[data-guide="lower"]'),
};
const textPaths = {
  upper: document.querySelector('[data-tp="upper"]'),
  main: document.querySelector('[data-tp="main"]'),
  lower: document.querySelector('[data-tp="lower"]'),
};

textPaths.main.textContent = COPY_MAIN.repeat(5);
textPaths.upper.textContent = COPY_UPPER.repeat(6);
textPaths.lower.textContent = COPY_LOWER.repeat(6);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function buildWavePath(centerY, amp, phase) {
  let d = '';
  for (let i = 0; i <= SAMPLES; i++) {
    const x = -PAD + (SPAN * i) / SAMPLES;
    const y = centerY + Math.sin(x * K - phase) * amp;
    d += (i === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1) + ' ';
  }
  return d;
}

function render(seconds) {
  const phase = seconds * WAVE_SPEED;
  const mainD = buildWavePath(260, AMPLITUDE, phase);
  const mainTopD = buildWavePath(204, AMPLITUDE, phase);
  const mainBotD = buildWavePath(316, AMPLITUDE, phase);
  const upperD = buildWavePath(112, AMPLITUDE * 0.62, phase + 1.15);
  const lowerD = buildWavePath(408, AMPLITUDE * 0.62, phase - 1.15);

  paths.main.setAttribute('d', mainD);
  guides.main.setAttribute('d', mainD);
  guides.mainTop.setAttribute('d', mainTopD);
  guides.mainBot.setAttribute('d', mainBotD);

  paths.upper.setAttribute('d', upperD);
  guides.upper.setAttribute('d', upperD);

  paths.lower.setAttribute('d', lowerD);
  guides.lower.setAttribute('d', lowerD);

  const mainOffset = -((seconds * FLOW_SPEED) % 980);
  const upperOffset = -480 + ((seconds * FLOW_SPEED * 0.65) % 480);
  const lowerOffset = -((seconds * FLOW_SPEED * 0.8) % 620);

  textPaths.main.setAttribute('startOffset', mainOffset.toFixed(1));
  textPaths.upper.setAttribute('startOffset', upperOffset.toFixed(1));
  textPaths.lower.setAttribute('startOffset', lowerOffset.toFixed(1));
}

render(0.4);

if (!reduced) {
  const origin = performance.now();
  function frame(now) {
    render((now - origin) / 1000 + 0.4);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
