/**
 * Tactile dark hardware rotary knob with a 28-segment LED arc, live decibel readout,
 * and stereo output meters driven by vertical pointer drag.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LED_COUNT = 28; // number of radial LED ticks around the dial
const MIN_ANGLE = -135; // degrees at minimum gain
const MAX_ANGLE = 135; // degrees at maximum gain
const MIN_DB = -60; // dB floor
const MAX_DB = 6; // dB ceiling
const DRAG_PIXELS = 240; // vertical drag pixels spanning full 0..1 travel
const INITIAL_NORM = 0.28; // initial normalized position on load
// ---------------------------------------------------------------------------------------------

const svg = document.querySelector('[data-led-svg]');
const knob = document.querySelector('[data-knob]');
const pointer = document.querySelector('[data-pointer]');
const dbText = document.querySelector('[data-db]');
const peakBadge = document.querySelector('[data-peak]');
const peakText = document.querySelector('[data-peak-text]');
const meterL = document.querySelector('[data-meter-l]');
const meterR = document.querySelector('[data-meter-r]');
const presets = [...document.querySelectorAll('[data-preset]')];

const SVG_NS = 'http://www.w3.org/2000/svg';
const leds = [];

function ledColor(ratio) {
  if (ratio > 0.84) return '#f43f5e';
  if (ratio > 0.64) return '#fbbf24';
  return '#34d399';
}

// Build 28 radial LED ticks around center (140, 140)
for (let i = 0; i < LED_COUNT; i++) {
  const ratio = i / (LED_COUNT - 1);
  const deg = MIN_ANGLE + ratio * (MAX_ANGLE - MIN_ANGLE);
  const rad = ((deg - 90) * Math.PI) / 180;
  const rInner = 109;
  const rOuter = 126;
  const x1 = 140 + Math.cos(rad) * rInner;
  const y1 = 140 + Math.sin(rad) * rInner;
  const x2 = 140 + Math.cos(rad) * rOuter;
  const y2 = 140 + Math.sin(rad) * rOuter;

  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', x1.toFixed(2));
  line.setAttribute('y1', y1.toFixed(2));
  line.setAttribute('x2', x2.toFixed(2));
  line.setAttribute('y2', y2.toFixed(2));
  line.setAttribute('stroke-width', '4.2');
  line.setAttribute('stroke-linecap', 'round');
  line.setAttribute('stroke', '#252a36');
  svg.appendChild(line);
  leds.push({ el: line, ratio, color: ledColor(ratio) });
}

const state = { norm: INITIAL_NORM };

function renderDial(norm) {
  const clamped = Math.max(0, Math.min(1, norm));
  const angle = MIN_ANGLE + clamped * (MAX_ANGLE - MIN_ANGLE);
  const db = MIN_DB + clamped * (MAX_DB - MIN_DB);

  gsap.set(knob, { rotation: angle });
  const activeColor = ledColor(clamped);
  pointer.style.background = activeColor;
  pointer.style.boxShadow = `0 0 12px ${activeColor}`;

  const litCount = Math.round(clamped * LED_COUNT);
  for (let i = 0; i < LED_COUNT; i++) {
    const lit = i < litCount;
    leds[i].el.setAttribute('stroke', lit ? leds[i].color : '#252a36');
    leds[i].el.setAttribute('stroke-opacity', lit ? '1' : '0.65');
  }

  const sign = db > 0.05 ? '+' : '';
  dbText.textContent = `${sign}${db.toFixed(1)}`;
  knob.setAttribute('aria-valuenow', db.toFixed(1));

  const isPeak = clamped > 0.84;
  peakBadge.classList.toggle('is-hot', isPeak);
  peakText.textContent = isPeak ? 'PEAK +dB' : clamped > 0.64 ? 'HOT' : 'NOMINAL';

  gsap.set(meterL, { scaleX: Math.max(0.05, clamped * 0.98) });
  gsap.set(meterR, { scaleX: Math.max(0.04, clamped * 0.91) });
}

function setTarget(nextNorm, duration = 0.16) {
  const clamped = Math.max(0, Math.min(1, nextNorm));
  gsap.to(state, {
    norm: clamped,
    duration,
    ease: 'power2.out',
    overwrite: true,
    onUpdate: () => renderDial(state.norm),
  });
}

let dragging = false;
let dragStartY = 0;
let dragStartNorm = INITIAL_NORM;

knob.addEventListener('pointerdown', (event) => {
  dragging = true;
  dragStartY = event.clientY;
  dragStartNorm = state.norm;
  event.preventDefault();
});

window.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const deltaY = dragStartY - event.clientY;
  const next = dragStartNorm + deltaY / DRAG_PIXELS;
  setTarget(next, 0.08);
});

window.addEventListener('pointerup', () => {
  dragging = false;
});

knob.addEventListener('wheel', (event) => {
  event.preventDefault();
  setTarget(state.norm - event.deltaY * 0.0012, 0.14);
}, { passive: false });

knob.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowUp' || event.key === 'ArrowRight') {
    event.preventDefault();
    setTarget(state.norm + 0.05, 0.18);
  } else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') {
    event.preventDefault();
    setTarget(state.norm - 0.05, 0.18);
  }
});

presets.forEach((btn) => {
  btn.addEventListener('click', () => setTarget(Number(btn.dataset.preset), 0.55));
});

renderDial(INITIAL_NORM);
