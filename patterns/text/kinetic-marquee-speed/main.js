/**
 * Kinetic marquee with per-word speed modulation.
 *
 * Each word carries a tempo multiplier. From the measured word spans we precompute a smooth
 * velocity profile v(u) across one loop and integrate exact travel time T(u) = integral du / v(u).
 * Every frame inverts T(u) against wall-clock time so the marquee stays frame-rate independent
 * while surging through fast words and lingering over slow ones.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WORDS = [
  { text: 'STILLNESS', tempo: 0.42, mood: 'slow' },
  { text: 'ACCELERATE', tempo: 1.72, mood: 'fast' },
  { text: 'GRAVITY', tempo: 0.42, mood: 'slow' },
  { text: 'VELOCITY', tempo: 1.78, mood: 'fast' },
  { text: 'DRIFT', tempo: 0.44, mood: 'slow' },
  { text: 'IMPULSE', tempo: 1.75, mood: 'fast' },
];
const BASE_SPEED = 1020; // px/s at 1.0x tempo
const MAX_SKEW = 10.5; // degrees of kinetic forward lean at peak velocity
const SMOOTH_RADIUS = 10; // samples used to cosine-blend velocity across word seams
const WARMUP = 0.55; // seconds offset into the cycle at page open
const COUNTER_RATIO = 0.58; // relative speed of the secondary counter-scrolling band
// ---------------------------------------------------------------------------------------------

const primaryRail = document.querySelector('[data-primary]');
const secondaryRail = document.querySelector('[data-secondary]');
const badgeEl = document.querySelector('[data-badge]');
const dotEl = document.querySelector('[data-dot]');
const speedEl = document.querySelector('[data-speed]');
const fillEl = document.querySelector('[data-fill]');
const skewEl = document.querySelector('[data-skew]');
const waveLine = document.querySelector('[data-wave-line]');
const waveDot = document.querySelector('[data-wave-dot]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const SAMPLES = 360;
const COLOR_SLOW = '#1b49d4';
const COLOR_FAST = '#e5401a';
const mixAccent = gsap.utils.interpolate(COLOR_SLOW, COLOR_FAST);

function buildPrimaryCopy() {
  const seg = document.createElement('div');
  seg.className = 'segment';
  WORDS.forEach((word) => {
    const token = document.createElement('span');
    token.className = `token ${word.mood}`;
    token.innerHTML = `<span class="token-word">${word.text}</span><span class="token-rate">${word.tempo.toFixed(1)}×</span>`;
    seg.appendChild(token);
  });
  return seg;
}

function buildSecondaryCopy() {
  const seg = document.createElement('div');
  seg.className = 'segment';
  const items = [
    'ADAGIO 0.4×',
    'PRESTO 1.9×',
    'LARGO 0.4×',
    'VIVACE 2.0×',
    'LENTO 0.4×',
    'ALLEGRO 1.9×',
  ];
  items.forEach((label) => {
    const span = document.createElement('span');
    span.className = 'sub-token';
    span.textContent = label;
    seg.appendChild(span);
  });
  return seg;
}

for (let i = 0; i < 3; i++) {
  primaryRail.appendChild(buildPrimaryCopy());
  secondaryRail.appendChild(buildSecondaryCopy());
}

let loopWidth = 1000;
let subLoopWidth = 1000;
let totalDuration = 4;
let minTempo = 0.4;
let maxTempo = 2.0;
const sampleSpeed = new Float64Array(SAMPLES + 1);
const sampleTempo = new Float64Array(SAMPLES + 1);
const sampleTime = new Float64Array(SAMPLES + 1);
const sampleWord = new Int16Array(SAMPLES + 1);

function compileCurve() {
  const firstSeg = primaryRail.children[0];
  const tokens = [...firstSeg.children];
  loopWidth = Math.max(1, firstSeg.offsetWidth);
  subLoopWidth = Math.max(1, secondaryRail.children[0].offsetWidth);

  const ranges = tokens.map((el, index) => ({
    start: el.offsetLeft,
    end: el.offsetLeft + el.offsetWidth,
    tempo: WORDS[index].tempo,
    index,
  }));

  const rawTempo = new Float64Array(SAMPLES);
  for (let i = 0; i < SAMPLES; i++) {
    const u = (i / SAMPLES) * loopWidth;
    let found = ranges[0];
    for (let r = 0; r < ranges.length; r++) {
      if (u >= ranges[r].start && u < ranges[r].end) {
        found = ranges[r];
        break;
      }
    }
    rawTempo[i] = found.tempo;
    sampleWord[i] = found.index;
  }
  sampleWord[SAMPLES] = sampleWord[0];

  // Circular raised-cosine smoothing so speed transitions gracefully between adjacent words.
  minTempo = Infinity;
  maxTempo = 0;
  for (let i = 0; i < SAMPLES; i++) {
    let sum = 0;
    let wSum = 0;
    for (let k = -SMOOTH_RADIUS; k <= SMOOTH_RADIUS; k++) {
      const idx = (i + k + SAMPLES) % SAMPLES;
      const w = 0.5 * (1 + Math.cos((Math.PI * k) / (SMOOTH_RADIUS + 1)));
      sum += rawTempo[idx] * w;
      wSum += w;
    }
    const tempo = sum / wSum;
    sampleTempo[i] = tempo;
    sampleSpeed[i] = BASE_SPEED * tempo;
    if (tempo < minTempo) minTempo = tempo;
    if (tempo > maxTempo) maxTempo = tempo;
  }
  sampleTempo[SAMPLES] = sampleTempo[0];
  sampleSpeed[SAMPLES] = sampleSpeed[0];

  const ds = loopWidth / SAMPLES;
  sampleTime[0] = 0;
  for (let i = 1; i <= SAMPLES; i++) {
    const invPrev = 1 / sampleSpeed[i - 1];
    const invCurr = 1 / sampleSpeed[i];
    sampleTime[i] = sampleTime[i - 1] + ds * 0.5 * (invPrev + invCurr);
  }
  totalDuration = sampleTime[SAMPLES];

  // Build SVG waveform polyline across the 600x44 coordinate space.
  const pts = [];
  const span = Math.max(0.01, maxTempo - minTempo);
  for (let i = 0; i <= SAMPLES; i += 3) {
    const x = (i / SAMPLES) * 600;
    const norm = (sampleTempo[i] - minTempo) / span;
    const y = 38 - norm * 32;
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  waveLine.setAttribute('points', pts.join(' '));
}

function sampleAtTime(clockSec) {
  const tau = ((clockSec % totalDuration) + totalDuration) % totalDuration;
  let lo = 0;
  let hi = SAMPLES;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (sampleTime[mid] <= tau) lo = mid;
    else hi = mid;
  }
  const dt = Math.max(1e-6, sampleTime[hi] - sampleTime[lo]);
  const frac = (tau - sampleTime[lo]) / dt;
  const idxFloat = lo + frac;
  const u = (idxFloat / SAMPLES) * loopWidth;
  const tempo = sampleTempo[lo] + (sampleTempo[hi] - sampleTempo[lo]) * frac;
  const speed = sampleSpeed[lo] + (sampleSpeed[hi] - sampleSpeed[lo]) * frac;
  const wordIndex = sampleWord[Math.round(idxFloat) % SAMPLES];
  return { u, tempo, speed, wordIndex, cycleFrac: idxFloat / SAMPLES };
}

let originMs = performance.now();

function render(nowSec) {
  const state = sampleAtTime(nowSec + WARMUP);
  const vw = window.innerWidth;

  // Position primary track so loop coordinate state.u sits right at the center tempo gate.
  const shift = ((state.u - vw * 0.5) % loopWidth + loopWidth) % loopWidth;
  const span = Math.max(0.01, maxTempo - minTempo);
  const norm = Math.max(0, Math.min(1, (state.tempo - minTempo) / span));
  const skew = -(1 + norm * (MAX_SKEW - 1));
  const accent = mixAccent(norm);

  gsap.set(primaryRail, { x: -shift, skewX: skew });

  const subShift = ((state.u * COUNTER_RATIO) % subLoopWidth + subLoopWidth) % subLoopWidth;
  gsap.set(secondaryRail, { x: subShift - subLoopWidth, skewX: -skew * 0.45 });

  const word = WORDS[state.wordIndex];
  badgeEl.textContent = `${word.text} · ${state.tempo.toFixed(2)}×`;
  dotEl.style.background = accent;
  speedEl.textContent = `${Math.round(state.speed)} px/s`;
  skewEl.textContent = `SKEW ${skew.toFixed(1)}°`;
  gsap.set(fillEl, { scaleX: 0.14 + norm * 0.86, backgroundColor: accent });

  waveDot.setAttribute('cx', (state.cycleFrac * 600).toFixed(1));
  waveDot.setAttribute('cy', (38 - norm * 32).toFixed(1));
  waveDot.setAttribute('fill', accent);
}

document.fonts.ready.then(() => {
  originMs = performance.now();
  compileCurve();
  render(0);

  if (reduced) return;

  gsap.ticker.add(() => {
    render((performance.now() - originMs) / 1000);
  });

  window.addEventListener('resize', () => {
    compileCurve();
    render((performance.now() - originMs) / 1000);
  });
});
