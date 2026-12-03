/**
 * Tactile dial detents. A pinned circular rotary encoder turns through five detented
 * positions across a 240-degree sweep as the page scrolls. A stepped detent transfer curve
 * lingers cleanly on each notch and snaps briskly between them, lighting perimeter tick
 * marks and updating the hardware spec readout without using ScrollTrigger snap.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the dial lags behind the scroll
const SWEEP_DEG = 240; // total arc from first detent (-120) to fifth detent (+120)
const TICK_COUNT = 49; // perimeter ticks distributed across the arc (12 per detent step)
const DETENT_SHARPNESS = 0.32; // transition width between detents (smaller = snappier click)
const MODES = [
  { name: 'Standby', freq: '120 Hz', gain: '-12 dB', desc: 'Low-current monitoring stage. The encoder rests against its left mechanical stop with minimal harmonic gain.' },
  { name: 'Warm Bias', freq: '340 Hz', gain: '-6 dB', desc: 'Gentle second-order saturation wakes the transformer core while keeping transients open and articulated.' },
  { name: 'Calibrate', freq: '1.2 kHz', gain: '0 dB', desc: 'Unity reference at dead centre. Every perimeter index mark balances symmetrically around the twelve-o-clock notch.' },
  { name: 'Resonance', freq: '3.8 kHz', gain: '+6 dB', desc: 'Feedback loop tightens around the upper midrange, accentuating presence and sculpted metallic shimmer.' },
  { name: 'Overdrive', freq: '8.4 kHz', gain: '+14 dB', desc: 'Full clockwise stop. All perimeter LEDs illuminate across the 240-degree sweep for maximum harmonic density.' },
];
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const track = document.querySelector('[data-track]');
const ticksGroup = document.querySelector('[data-ticks]');
const labelsGroup = document.querySelector('[data-labels]');
const rotor = document.querySelector('[data-rotor]');
const degEl = document.querySelector('[data-deg]');
const idxEl = document.querySelector('[data-idx]');
const nameEl = document.querySelector('[data-name]');
const descEl = document.querySelector('[data-desc]');
const detentEl = document.querySelector('[data-detent]');
const freqEl = document.querySelector('[data-freq]');
const gainEl = document.querySelector('[data-gain]');
const stopBtns = [...document.querySelectorAll('[data-stop]')];

const startDeg = -SWEEP_DEG / 2;
const stepCount = MODES.length - 1;
const ticks = [];
const detentLabels = [];

for (let i = 0; i < TICK_COUNT; i++) {
  const frac = i / (TICK_COUNT - 1);
  const angle = startDeg + frac * SWEEP_DEG;
  const rad = ((angle - 90) * Math.PI) / 180;
  const major = i % ((TICK_COUNT - 1) / stepCount) === 0;
  const rInner = major ? 142 : 150;
  const rOuter = 166;
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('class', major ? 'tick is-major' : 'tick');
  line.setAttribute('x1', (220 + Math.cos(rad) * rInner).toFixed(2));
  line.setAttribute('y1', (220 + Math.sin(rad) * rInner).toFixed(2));
  line.setAttribute('x2', (220 + Math.cos(rad) * rOuter).toFixed(2));
  line.setAttribute('y2', (220 + Math.sin(rad) * rOuter).toFixed(2));
  line.setAttribute('stroke-width', major ? '2.6' : '1.4');
  ticksGroup.appendChild(line);
  ticks.push({ el: line, angle });

  if (major) {
    const detentIndex = Math.round(frac * stepCount);
    const rLabel = 184;
    const text = document.createElementNS(SVG_NS, 'text');
    text.setAttribute('class', 'detent-num');
    text.setAttribute('x', (220 + Math.cos(rad) * rLabel).toFixed(2));
    text.setAttribute('y', (224 + Math.sin(rad) * rLabel).toFixed(2));
    text.setAttribute('text-anchor', 'middle');
    text.textContent = String(detentIndex + 1).padStart(2, '0');
    labelsGroup.appendChild(text);
    detentLabels.push(text);
  }
}

// Smoothstep detent mapping: holds steady around each detent and clicks cleanly across midpoints.
function detentProgress(p) {
  const scaled = p * stepCount;
  const seg = Math.min(stepCount - 1, Math.floor(scaled));
  const local = scaled - seg;
  const half = DETENT_SHARPNESS / 2;
  const t = gsap.utils.clamp(0, 1, (local - (0.5 - half)) / DETENT_SHARPNESS);
  const eased = t * t * (3 - 2 * t);
  return (seg + eased) / stepCount;
}

const state = { p: 0 };

function render() {
  const dp = detentProgress(state.p);
  const angle = startDeg + dp * SWEEP_DEG;
  const active = Math.min(MODES.length - 1, Math.round(dp * stepCount));
  const mode = MODES[active];

  gsap.set(rotor, { rotation: angle, svgOrigin: '220 220' });
  degEl.textContent = `${angle >= 0 ? '+' : ''}${Math.round(angle)}°`;
  idxEl.textContent = String(active + 1).padStart(2, '0');
  nameEl.textContent = mode.name;
  descEl.textContent = mode.desc;
  detentEl.textContent = `${active + 1} / ${MODES.length}`;
  freqEl.textContent = mode.freq;
  gainEl.textContent = mode.gain;

  ticks.forEach((tick) => tick.el.classList.toggle('is-lit', tick.angle <= angle + 1));
  detentLabels.forEach((lbl, i) => lbl.classList.toggle('is-active', i === active));
  stopBtns.forEach((btn, i) => btn.classList.toggle('is-active', i === active));
}

gsap.set(rotor, { rotation: startDeg, svgOrigin: '220 220' });
render();

const timeline = gsap.timeline({
  onUpdate: render,
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);
