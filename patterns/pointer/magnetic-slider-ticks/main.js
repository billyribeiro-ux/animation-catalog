/**
 * Magnetic slider ticks: a horizontal ruler of 40 vertical ticks grows taller and brighter
 * in a smooth Gaussian wave beneath the pointer's X coordinate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TICK_COUNT = 40; // number of vertical ticks along the ruler
const BASE_SCALE = 0.18; // resting height fraction for minor ticks
const MAJOR_SCALE = 0.28; // resting height fraction for every 5th tick
const PEAK_SCALE = 0.98; // maximum height fraction directly under the pointer
const WAVE_RADIUS = 135; // horizontal Gaussian falloff radius in px
const FOLLOW_RATE = 13; // horizontal pointer smoothing rate (1/s)
const ACTIVE_RATE = 9; // fade-in/out rate of the magnetic wave amplitude (1/s)
// ---------------------------------------------------------------------------------------------

const ruler = document.querySelector('[data-ruler]');
const ticksEl = document.querySelector('[data-ticks]');
const readoutEl = document.querySelector('[data-readout]');
const indicatorEl = document.querySelector('[data-indicator]');

const ticks = [];
for (let i = 0; i < TICK_COUNT; i++) {
  const isMajor = i % 5 === 0 || i === TICK_COUNT - 1;
  const tick = document.createElement('div');
  tick.className = isMajor ? 'tick is-major' : 'tick';
  const bar = document.createElement('div');
  bar.className = 'tick-bar';
  tick.appendChild(bar);
  if (isMajor) {
    const label = document.createElement('span');
    label.className = 'tick-label';
    label.textContent = String(i + 1).padStart(2, '0');
    tick.appendChild(label);
  }
  ticksEl.appendChild(tick);
  ticks.push({ el: tick, bar, isMajor, cx: 0 });
}

let rulerRect = ruler.getBoundingClientRect();
let ticksRect = ticksEl.getBoundingClientRect();

function measure() {
  rulerRect = ruler.getBoundingClientRect();
  ticksRect = ticksEl.getBoundingClientRect();
  ticks.forEach((t) => {
    const r = t.el.getBoundingClientRect();
    t.cx = r.left - rulerRect.left + r.width / 2;
  });
}

new ResizeObserver(measure).observe(ruler);
measure();

const state = {
  active: false,
  targetX: rulerRect.width * 0.5,
  smoothX: rulerRect.width * 0.5,
  strength: 0,
};

function updatePointer(event) {
  const localX = event.clientX - rulerRect.left;
  const minX = ticks[0].cx;
  const maxX = ticks[ticks.length - 1].cx;
  state.targetX = Math.max(minX, Math.min(maxX, localX));
  if (!state.active) {
    state.smoothX = state.targetX;
    state.active = true;
    ruler.classList.add('is-active');
  }
}

ruler.addEventListener('pointerenter', updatePointer);
ruler.addEventListener('pointermove', updatePointer);
ruler.addEventListener('pointerleave', () => {
  state.active = false;
  ruler.classList.remove('is-active');
});

function lerp(a, b, t) {
  return a + (b - a) * t;
}

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.2, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  const xLerp = 1 - Math.exp(-FOLLOW_RATE * dt);
  const aLerp = 1 - Math.exp(-ACTIVE_RATE * dt);
  state.smoothX += (state.targetX - state.smoothX) * xLerp;
  state.strength += ((state.active ? 1 : 0) - state.strength) * aLerp;

  const minX = ticks[0].cx;
  const maxX = ticks[ticks.length - 1].cx;
  const norm = maxX > minX ? (state.smoothX - minX) / (maxX - minX) : 0;
  const focalMm = (12 + norm * 73).toFixed(1);

  if (state.strength > 0.02) {
    readoutEl.textContent = `${focalMm} mm`;
    indicatorEl.textContent = `${focalMm} mm`;
    indicatorEl.style.left = `${state.smoothX.toFixed(1)}px`;
  } else {
    readoutEl.textContent = '--.- mm';
  }

  for (let i = 0; i < ticks.length; i++) {
    const t = ticks[i];
    const dx = t.cx - state.smoothX;
    const wave = Math.exp(-((dx / WAVE_RADIUS) ** 2)) * state.strength;
    const rest = t.isMajor ? MAJOR_SCALE : BASE_SCALE;
    const scale = rest + (PEAK_SCALE - rest) * wave;

    // Color shifts from cool muted slate through warm amber to bright ivory at the peak
    const r = Math.round(lerp(185, 255, Math.min(1, wave * 1.4)));
    const g = Math.round(lerp(195, wave > 0.6 ? lerp(138, 242, (wave - 0.6) / 0.4) : 138, wave));
    const b = Math.round(lerp(210, wave > 0.7 ? lerp(61, 224, (wave - 0.7) / 0.3) : 61, wave));
    const alpha = lerp(t.isMajor ? 0.42 : 0.24, 1, wave);

    t.bar.style.transform = `scaleY(${scale.toFixed(3)})`;
    t.bar.style.backgroundColor = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
    t.bar.style.boxShadow = wave > 0.35 ? `0 0 ${Math.round(wave * 14)}px rgba(255, 138, 61, ${(wave * 0.55).toFixed(2)})` : 'none';
  }

  requestAnimationFrame(frame);
}

frame(lastTime);
