/**
 * Draggable rotary dial knob. GSAP Draggable with InertiaPlugin rotates the encoder across a
 * clamped 270-degree arc while illuminating radial LED segments and updating harmonic output
 * meters. Hovering plays a smooth clockwise-and-back sweep across the dial arc.
 */
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';

gsap.registerPlugin(Draggable, InertiaPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const MIN_ANGLE = -135; // degrees at minimum stop
const MAX_ANGLE = 135; // degrees at maximum stop
const INITIAL_ANGLE = -92; // resting start rotation in degrees
const LED_COUNT = 29; // radial indicator segments around the 270-degree arc
const WHEEL_STEP = 6; // degrees nudged per wheel notch
const AMBIENT_SWEEP_S = 1.5; // seconds to sweep from low to high while hovered
// ---------------------------------------------------------------------------------------------

const deck = document.querySelector('[data-deck]');
const rotor = document.querySelector('[data-rotor]');
const ledRing = document.querySelector('[data-led-ring]');
const barsWrap = document.querySelector('[data-bars]');
const angleReadout = document.querySelector('[data-angle-readout]');
const dbReadout = document.querySelector('[data-db]');
const hzReadout = document.querySelector('[data-hz]');
const pctReadout = document.querySelector('[data-pct]');
const busState = document.querySelector('[data-bus-state]');

const SVG_NS = 'http://www.w3.org/2000/svg';
const leds = [];
for (let i = 0; i < LED_COUNT; i++) {
  const frac = i / (LED_COUNT - 1);
  const deg = MIN_ANGLE + frac * (MAX_ANGLE - MIN_ANGLE);
  const rad = ((deg - 90) * Math.PI) / 180;
  const rInner = 128;
  const rOuter = i % 4 === 0 ? 146 : 140;
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', (155 + Math.cos(rad) * rInner).toFixed(1));
  line.setAttribute('y1', (155 + Math.sin(rad) * rInner).toFixed(1));
  line.setAttribute('x2', (155 + Math.cos(rad) * rOuter).toFixed(1));
  line.setAttribute('y2', (155 + Math.sin(rad) * rOuter).toFixed(1));
  line.setAttribute('stroke-width', i % 4 === 0 ? '3.4' : '2.4');
  line.setAttribute('stroke-linecap', 'round');
  line.setAttribute('stroke', '#2a2f39');
  ledRing.appendChild(line);
  leds.push({ line, frac });
}

const bars = [];
const BAR_WEIGHTS = [0.45, 0.62, 0.78, 0.92, 1.0, 0.88, 0.76, 0.85, 0.95, 0.82, 0.72, 0.64, 0.56, 0.5, 0.44, 0.36];
BAR_WEIGHTS.forEach((weight) => {
  const el = document.createElement('i');
  barsWrap.appendChild(el);
  bars.push({ el, weight });
});

const state = {
  angle: INITIAL_ANGLE,
  hovering: false,
  manual: false,
  hoverStart: 0,
};

function clampAngle(value) {
  return Math.max(MIN_ANGLE, Math.min(MAX_ANGLE, value));
}

function renderDial(angle, updateTransform = true) {
  state.angle = clampAngle(angle);
  if (updateTransform) {
    gsap.set(rotor, { rotation: state.angle });
  }

  const norm = (state.angle - MIN_ANGLE) / (MAX_ANGLE - MIN_ANGLE);
  const db = -48 + norm * 60;
  const hz = 0.18 * (42 ** norm);
  const pct = Math.round(norm * 100);

  leds.forEach(({ line, frac }) => {
    if (frac <= norm + 0.005) {
      line.setAttribute('stroke', frac > 0.82 ? '#ff3b30' : '#ff6b2b');
    } else {
      line.setAttribute('stroke', '#2a2f39');
    }
  });

  bars.forEach(({ el, weight }, index) => {
    const level = Math.min(1, Math.max(0.12, norm * weight * 1.12));
    el.style.height = `${Math.round(level * 100)}%`;
    const active = index / bars.length <= norm;
    el.classList.toggle('lit', active && norm <= 0.82);
    el.classList.toggle('hot', active && norm > 0.82);
  });

  const sign = state.angle >= 0 ? '+' : '';
  angleReadout.textContent = `${sign}${Math.round(state.angle)} DEG`;
  dbReadout.textContent = `${db >= 0 ? '+' : ''}${db.toFixed(1)} dB`;
  hzReadout.textContent = hz >= 1 ? `${hz.toFixed(2)} kHz` : `${Math.round(hz * 1000)} Hz`;
  pctReadout.textContent = `${String(pct).padStart(3, '0')}%`;
  busState.textContent = norm > 0.82 ? 'OVERDRIVE' : norm > 0.45 ? 'OPTIMAL' : 'NOMINAL';
}

const [draggable] = Draggable.create(rotor, {
  type: 'rotation',
  inertia: true,
  bounds: { minRotation: MIN_ANGLE, maxRotation: MAX_ANGLE },
  onPress() {
    state.manual = true;
  },
  onDrag() {
    renderDial(this.rotation, false);
  },
  onThrowUpdate() {
    renderDial(this.rotation, false);
  },
});

deck.addEventListener(
  'wheel',
  (event) => {
    event.preventDefault();
    state.manual = true;
    const next = clampAngle(state.angle - Math.sign(event.deltaY) * WHEEL_STEP);
    renderDial(next, true);
    draggable.update();
  },
  { passive: false },
);

rotor.addEventListener('dblclick', () => {
  state.manual = true;
  gsap.to(rotor, {
    rotation: 0,
    duration: 0.45,
    ease: 'power3.out',
    onUpdate: () => renderDial(gsap.getProperty(rotor, 'rotation'), false),
    onComplete: () => draggable.update(),
  });
});

deck.addEventListener('pointerenter', () => {
  state.hovering = true;
  state.manual = false;
  state.hoverStart = performance.now();
});

deck.addEventListener('pointerleave', () => {
  state.hovering = false;
});

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);

renderDial(INITIAL_ANGLE, true);
draggable.update();

function tick(now) {
  if (state.hovering && !state.manual && !draggable.isDragging) {
    const elapsed = Math.max(0, (now - state.hoverStart) / 1000);
    const fullCycle = AMBIENT_SWEEP_S * 2 + 0.6;
    const t = elapsed % fullCycle;
    let progress = 0;
    if (t < AMBIENT_SWEEP_S) {
      progress = easeInOut(t / AMBIENT_SWEEP_S);
    } else if (t < AMBIENT_SWEEP_S + 0.3) {
      progress = 1;
    } else if (t < AMBIENT_SWEEP_S * 2 + 0.3) {
      progress = 1 - easeInOut((t - AMBIENT_SWEEP_S - 0.3) / AMBIENT_SWEEP_S);
    }
    const targetAngle = INITIAL_ANGLE + (116 - INITIAL_ANGLE) * progress;
    renderDial(targetAngle, true);
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
