/**
 * Elastic Wave Bars: twelve vertical equalizer bars tilt and stretch smoothly toward the
 * pointer using Gaussian proximity falloff and damped spring-mass integration per column.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BAR_COUNT = 12; // number of vertical equalizer columns
const MAX_STRETCH = 2.65; // peak vertical scale under the pointer
const MAX_TILT_DEG = 16; // maximum lean angle toward the pointer in degrees
const FALLOFF_PX = 210; // horizontal influence radius across neighboring bars
const STIFFNESS = 190; // spring stiffness for stretch and lean
const DAMPING = 17; // spring damping allowing crisp elastic settle
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const barsEl = document.querySelector('[data-bars]');
const bandEl = document.querySelector('[data-band]');
const stretchEl = document.querySelector('[data-stretch]');
const tiltEl = document.querySelector('[data-tilt]');

const BANDS = ['32Hz', '64Hz', '125Hz', '250Hz', '500Hz', '1kHz', '2kHz', '4kHz', '6kHz', '8kHz', '12kHz', '16kHz'];

const bars = [];
for (let i = 0; i < BAR_COUNT; i++) {
  const slot = document.createElement('div');
  slot.className = 'bar-slot';

  const bar = document.createElement('div');
  bar.className = 'bar';
  const cap = document.createElement('div');
  cap.className = 'bar-cap';
  bar.appendChild(cap);

  const label = document.createElement('span');
  label.className = 'bar-label';
  label.textContent = String(i + 1).padStart(2, '0');

  slot.appendChild(bar);
  slot.appendChild(label);
  barsEl.appendChild(slot);

  const baseHeight = 0.78 + 0.28 * Math.sin((i / (BAR_COUNT - 1)) * Math.PI);
  bars.push({
    slot,
    bar,
    cap,
    index: i,
    cx: 0,
    baseStretch: baseHeight,
    stretch: baseHeight,
    stretchVel: 0,
    targetStretch: baseHeight,
    tilt: 0,
    tiltVel: 0,
    targetTilt: 0,
    heat: 0,
  });
}

let pointer = { x: 0, y: 0, active: false };

function measure() {
  const stageRect = stage.getBoundingClientRect();
  bars.forEach((item) => {
    const r = item.slot.getBoundingClientRect();
    item.cx = r.left - stageRect.left + r.width * 0.5;
  });
}

function updateTargets() {
  if (!pointer.active) {
    bars.forEach((item) => {
      item.targetStretch = item.baseStretch;
      item.targetTilt = 0;
    });
    bandEl.textContent = 'NEUTRAL';
    return;
  }

  const stageH = Math.max(1, stage.clientHeight);
  const verticalBoost = 0.72 + (1 - Math.max(0, Math.min(1, pointer.y / stageH))) * 0.42;

  let peakIdx = 0;
  let peakVal = -1;

  bars.forEach((item) => {
    const dx = pointer.x - item.cx;
    const dist = Math.abs(dx);
    const influence = Math.exp(-((dist / FALLOFF_PX) ** 2));
    const stretch = item.baseStretch + (MAX_STRETCH * verticalBoost - item.baseStretch) * influence;

    // Bars on either side lean smoothly toward the pointer
    const normDx = dx / FALLOFF_PX;
    const tilt = Math.tanh(normDx * 1.45) * Math.exp(-((dist / (FALLOFF_PX * 1.75)) ** 2)) * MAX_TILT_DEG;

    item.targetStretch = stretch;
    item.targetTilt = tilt;

    if (influence > peakVal) {
      peakVal = influence;
      peakIdx = item.index;
    }
  });

  bandEl.textContent = `${String(peakIdx + 1).padStart(2, '0')} · ${BANDS[peakIdx]}`;
}

function onPointer(event) {
  const rect = stage.getBoundingClientRect();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
  pointer.active = true;
  updateTargets();
}

function onLeave() {
  pointer.active = false;
  updateTargets();
}

stage.addEventListener('pointerenter', onPointer);
stage.addEventListener('pointermove', onPointer);
stage.addEventListener('pointerleave', onLeave);
new ResizeObserver(() => {
  measure();
  updateTargets();
}).observe(stage);
measure();

function stepSpring(val, vel, target, dt) {
  const force = (target - val) * STIFFNESS - vel * DAMPING;
  const nextVel = vel + force * dt;
  const nextVal = val + nextVel * dt;
  return [nextVal, nextVel];
}

let lastTime = performance.now();
function frame(now) {
  const rawDt = Math.min(0.22, Math.max(0.002, (now - lastTime) / 1000));
  lastTime = now;
  const subSteps = Math.max(1, Math.ceil(rawDt / 0.016));
  const dt = rawDt / subSteps;

  for (let s = 0; s < subSteps; s++) {
    for (const item of bars) {
      [item.stretch, item.stretchVel] = stepSpring(item.stretch, item.stretchVel, item.targetStretch, dt);
      [item.tilt, item.tiltVel] = stepSpring(item.tilt, item.tiltVel, item.targetTilt, dt);
    }
  }

  let maxStretch = 1;
  let maxAbsTilt = 0;
  for (const item of bars) {
    if (item.stretch > maxStretch) maxStretch = item.stretch;
    if (Math.abs(item.tilt) > maxAbsTilt) maxAbsTilt = Math.abs(item.tilt);

    const energy = Math.max(0, Math.min(1, (item.stretch - item.baseStretch) / (MAX_STRETCH - 0.8)));
    const r = Math.round(28 + energy * (226 - 28));
    const g = Math.round(30 + energy * (76 - 30));
    const b = Math.round(36 + energy * (40 - 36));
    item.bar.style.backgroundColor = `rgb(${r}, ${g}, ${b})`;
    item.cap.style.opacity = (0.35 + energy * 0.65).toFixed(3);
    item.bar.style.transform = `rotate(${item.tilt.toFixed(2)}deg) scaleY(${Math.max(0.4, item.stretch).toFixed(4)})`;
  }

  stretchEl.textContent = `${maxStretch.toFixed(2)}×`;
  tiltEl.textContent = `${maxAbsTilt.toFixed(1)}°`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
