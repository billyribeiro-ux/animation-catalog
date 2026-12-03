/**
 * Sine letters bob: letters ride directly on a live traveling SVG sine curve, updating their
 * vertical displacement and tangent tilt angle each frame while plumb lines and anchor dots
 * register every character to the wave.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PHRASE = 'RESONANCE WAVE';
const CYCLES = 1.35; // number of full sine wavelengths spanning the letter run
const OMEGA = 2.15; // wave angular frequency in radians per second
const AMP_RATIO = 0.21; // wave amplitude as a fraction of the stage height
const MAX_AMP = 86; // upper clamp on wave amplitude in pixels
const TILT_FACTOR = 0.72; // fraction of the exact curve tangent applied to each letter's tilt
const LETTER_LIFT = 14; // pixels each letter baseline sits above its sine anchor dot
const SAMPLES = 96; // polyline segments used to draw the SVG sine curve
const WARMUP = 0.35; // initial phase offset in seconds
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const CHARS = [...PHRASE];

const stageEl = document.querySelector('[data-stage]');
const svgEl = document.querySelector('[data-svg]');
const axisEl = document.querySelector('[data-axis]');
const echoPath = document.querySelector('[data-echo]');
const wavePath = document.querySelector('[data-wave]');
const plumbsGroup = document.querySelector('[data-plumbs]');
const nodesGroup = document.querySelector('[data-nodes]');
const lettersEl = document.querySelector('[data-letters]');
const phaseEl = document.querySelector('[data-phase]');
const cyclesEl = document.querySelector('[data-cycles]');
const ampEl = document.querySelector('[data-amp]');
const freqEl = document.querySelector('[data-freq]');

cyclesEl.textContent = `${CYCLES.toFixed(2)} λ`;
freqEl.textContent = `${(OMEGA / (Math.PI * 2)).toFixed(2)} HZ`;

// Build character elements, plumb lines, and anchor dots once.
const items = CHARS.map((char, i) => {
  const frac = CHARS.length > 1 ? i / (CHARS.length - 1) : 0.5;
  if (char === ' ') return { isSpace: true, frac };

  const span = document.createElement('span');
  span.className = 'wave-char';
  span.textContent = char;
  lettersEl.appendChild(span);

  const plumb = document.createElementNS(SVG_NS, 'line');
  plumb.setAttribute('class', 'plumb-line');
  plumbsGroup.appendChild(plumb);

  const dot = document.createElementNS(SVG_NS, 'circle');
  dot.setAttribute('class', 'anchor-node');
  dot.setAttribute('r', '4.8');
  nodesGroup.appendChild(dot);

  return { isSpace: false, frac, span, plumb, dot };
});

let width = 1100;
let height = 420;
let padX = 72;
let spanW = 956;
let centerY = 236;
let amp = 82;

function layout() {
  const box = stageEl.getBoundingClientRect();
  width = Math.max(200, box.width);
  height = Math.max(200, box.height);
  padX = Math.max(44, width * 0.065);
  spanW = Math.max(120, width - padX * 2);
  centerY = height * 0.56;
  amp = Math.min(MAX_AMP, height * AMP_RATIO);

  svgEl.setAttribute('viewBox', `0 0 ${width.toFixed(1)} ${height.toFixed(1)}`);
  axisEl.setAttribute('x1', '0');
  axisEl.setAttribute('x2', width.toFixed(1));
  axisEl.setAttribute('y1', centerY.toFixed(1));
  axisEl.setAttribute('y2', centerY.toFixed(1));
  ampEl.textContent = `${Math.round(amp)} PX`;
}

function buildWaveD(phaseOffset, k) {
  let d = '';
  for (let i = 0; i <= SAMPLES; i++) {
    const x = (i / SAMPLES) * width;
    const y = centerY + amp * Math.sin(k * (x - padX) - phaseOffset);
    d += (i === 0 ? 'M' : 'L') + `${x.toFixed(1)},${y.toFixed(1)}`;
  }
  return d;
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const startMs = performance.now();

function render(elapsed) {
  const phase = reduced ? 0.6 : (elapsed + WARMUP) * OMEGA;
  const k = (Math.PI * 2 * CYCLES) / spanW;

  wavePath.setAttribute('d', buildWaveD(phase, k));
  echoPath.setAttribute('d', buildWaveD(phase - 0.65, k));

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.isSpace) continue;

    const x = padX + item.frac * spanW;
    const arg = k * (x - padX) - phase;
    const sinVal = Math.sin(arg);
    const y = centerY + amp * sinVal;
    const slope = amp * k * Math.cos(arg);
    const rotDeg = Math.atan(slope) * (180 / Math.PI) * TILT_FACTOR;

    item.plumb.setAttribute('x1', x.toFixed(1));
    item.plumb.setAttribute('y1', centerY.toFixed(1));
    item.plumb.setAttribute('x2', x.toFixed(1));
    item.plumb.setAttribute('y2', y.toFixed(1));

    item.dot.setAttribute('cx', x.toFixed(1));
    item.dot.setAttribute('cy', y.toFixed(1));

    // Anchor letter bottom-center directly above its dot on the sine curve.
    item.span.style.transform = `translate3d(${x.toFixed(1)}px, ${(y - LETTER_LIFT).toFixed(1)}px, 0) translate(-50%, -100%) rotate(${rotDeg.toFixed(2)}deg)`;
    // Highlight letters near the upper crest (negative sinVal in screen Y).
    item.span.classList.toggle('is-crest', sinVal < -0.68);
  }

  const wrapped = ((phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  phaseEl.textContent = `${wrapped.toFixed(2)} RAD`;
}

layout();
render(0);

new ResizeObserver(() => {
  layout();
  render((performance.now() - startMs) / 1000);
}).observe(stageEl);

if (!reduced) {
  function frame(now) {
    render((now - startMs) / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
