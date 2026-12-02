/**
 * Draggable slider thumb with a growing grip.
 *
 * Grabbing or engaging the slider expands the thumb from a slim resting pill into a wide,
 * ribbed tactile grip with an elevated value bubble and live harmonic level meter. Hovering the
 * slider rail previews the growing grip and scrubs smoothly with the pointer.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const INITIAL_VALUE = 0.82; // starting normalized slider position (0..1)
const REST_SIZE = { w: 30, h: 46, gap: 4 }; // compact thumb dimensions at rest
const ENGAGED_SIZE = { w: 84, h: 72, gap: 8 }; // expanded grip dimensions while held or hovered
const MAX_DB = 24; // full-scale readout in decibels
const FOLLOW_RATE = 0.22; // smoothing factor for slider travel and grip expansion
const BAR_COUNT = 32; // level meter bars driven by slider gain
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-slider-stage]');
const thumb = document.querySelector('[data-slider-thumb]');
const fill = document.querySelector('[data-fill]');
const bubble = document.querySelector('[data-bubble]');
const dbReadout = document.querySelector('[data-db]');
const gripReadout = document.querySelector('[data-grip-size]');
const meter = document.querySelector('[data-meter]');

const bars = [];
for (let i = 0; i < BAR_COUNT; i++) {
  const bar = document.createElement('i');
  meter.appendChild(bar);
  bars.push(bar);
}

const state = {
  value: INITIAL_VALUE,
  targetValue: INITIAL_VALUE,
  grip: 0,
  targetGrip: 0,
  trackWidth: 760,
  dragging: false,
  hovered: false,
};

function measure() {
  state.trackWidth = Math.max(120, stage.clientWidth);
  render(0);
}

function valueFromEvent(event) {
  const rect = stage.getBoundingClientRect();
  return Math.max(0.04, Math.min(0.96, (event.clientX - rect.left) / rect.width));
}

function render(timeSec) {
  const w = REST_SIZE.w + (ENGAGED_SIZE.w - REST_SIZE.w) * state.grip;
  const h = REST_SIZE.h + (ENGAGED_SIZE.h - REST_SIZE.h) * state.grip;
  const gap = REST_SIZE.gap + (ENGAGED_SIZE.gap - REST_SIZE.gap) * state.grip;

  const usable = Math.max(20, state.trackWidth - w);
  const left = state.value * usable;

  thumb.style.width = `${w.toFixed(1)}px`;
  thumb.style.height = `${h.toFixed(1)}px`;
  thumb.style.gap = `${gap.toFixed(1)}px`;
  thumb.style.borderRadius = `${(12 + state.grip * 10).toFixed(1)}px`;
  gsap.set(thumb, { x: left, yPercent: -50 });

  const fillFrac = Math.min(1, (left + w * 0.5) / state.trackWidth);
  gsap.set(fill, { scaleX: fillFrac });

  gsap.set(bubble, {
    opacity: state.grip,
    scale: 0.72 + state.grip * 0.28,
    y: -state.grip * 6,
  });

  const engaged = state.grip > 0.25;
  thumb.classList.toggle('is-engaged', engaged);

  const db = (state.value * MAX_DB).toFixed(1);
  const formatted = `+${db} dB`;
  dbReadout.textContent = formatted;
  bubble.textContent = formatted;
  const mode = state.dragging ? 'HELD' : state.hovered ? 'GRIP' : 'REST';
  gripReadout.textContent = `${Math.round(w)} \u00d7 ${Math.round(h)} PX · ${mode}`;

  // Update harmonic meter bars to reflect gain level.
  for (let i = 0; i < bars.length; i++) {
    const frac = i / (bars.length - 1);
    const wave = 0.72 + 0.28 * Math.sin(i * 0.52 + timeSec * (2.2 + state.grip * 2));
    const lit = frac <= state.value;
    const heightPct = lit ? Math.max(18, (0.28 + frac * 0.72) * wave * 100) : 14 + (i % 3) * 4;
    bars[i].style.height = `${heightPct.toFixed(1)}%`;
    bars[i].classList.toggle('is-lit', lit && frac <= 0.75);
    bars[i].classList.toggle('is-hot', lit && frac > 0.75);
  }
}

stage.addEventListener('pointerenter', (event) => {
  state.hovered = true;
  if (!state.dragging) {
    state.targetValue = valueFromEvent(event);
    state.targetGrip = 0.65;
  }
});

stage.addEventListener('pointermove', (event) => {
  if (state.dragging) {
    state.targetValue = valueFromEvent(event);
    state.targetGrip = 1;
    return;
  }
  if (state.hovered) {
    const rect = stage.getBoundingClientRect();
    const nx = valueFromEvent(event);
    const ny = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
    state.targetValue = nx;
    // Grow grip even further as pointer moves deeper into the control.
    state.targetGrip = 0.62 + ny * 0.38;
  }
});

stage.addEventListener('pointerleave', () => {
  if (state.dragging) return;
  state.hovered = false;
  state.targetGrip = 0;
});

stage.addEventListener('pointerdown', (event) => {
  state.dragging = true;
  state.targetValue = valueFromEvent(event);
  state.targetGrip = 1;
  stage.setPointerCapture(event.pointerId);
  thumb.classList.add('is-dragging');
});

function releaseSlider(event) {
  if (!state.dragging) return;
  state.dragging = false;
  thumb.classList.remove('is-dragging');
  if (event.pointerId !== undefined && stage.hasPointerCapture(event.pointerId)) {
    stage.releasePointerCapture(event.pointerId);
  }
  state.targetGrip = state.hovered ? 0.65 : 0;
}

stage.addEventListener('pointerup', releaseSlider);
stage.addEventListener('pointercancel', releaseSlider);

new ResizeObserver(measure).observe(stage);
measure();

gsap.ticker.add((time) => {
  const rate = state.dragging ? 0.34 : FOLLOW_RATE;
  state.value += (state.targetValue - state.value) * rate;
  state.grip += (state.targetGrip - state.grip) * 0.18;
  render(time);
});
