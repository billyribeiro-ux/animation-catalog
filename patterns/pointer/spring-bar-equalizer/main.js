/**
 * Spring bar equalizer: twenty vertical frequency bands rise smoothly on damped springs in a
 * Gaussian bell curve centered horizontally on the pointer's X coordinate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BAND_LABELS = [
  '32', '45', '63', '90', '125', '180', '250', '350', '500', '700',
  '1k', '1.4k', '2k', '2.8k', '4k', '5.6k', '8k', '11k', '14k', '16k',
];
const BASE_LEVEL = 0.11; // resting normalized height of each bar when idle
const PEAK_LEVEL = 0.92; // maximum normalized height at the bell-curve apex
const BELL_SIGMA = 0.145; // horizontal Gaussian standard deviation (fraction of console width)
const SPRING_K = 165; // spring stiffness driving bars toward the bell envelope
const SPRING_D = 15.5; // spring damping for smooth, responsive settling
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const barsWrap = document.querySelector('[data-bars]');
const bandEl = document.querySelector('[data-band]');
const gainEl = document.querySelector('[data-gain]');
const curveEl = document.querySelector('[data-curve]');

const bands = BAND_LABELS.map((label, index) => {
  const el = document.createElement('div');
  el.className = 'band';
  el.innerHTML = `<div class="slot"><div class="bar"></div><div class="cap"></div></div><span class="hz">${label}</span>`;
  barsWrap.appendChild(el);
  return {
    index,
    label,
    el,
    slot: el.querySelector('.slot'),
    bar: el.querySelector('.bar'),
    cap: el.querySelector('.cap'),
    val: BASE_LEVEL,
    vel: 0,
    peak: BASE_LEVEL,
    xFrac: (index + 0.5) / BAND_LABELS.length,
  };
});

const pointer = { xFrac: 0.5, active: false };

function setPointer(clientX) {
  const rect = barsWrap.getBoundingClientRect();
  pointer.xFrac = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
  pointer.active = true;
}

stage.addEventListener('pointerenter', (event) => setPointer(event.clientX));
stage.addEventListener('pointermove', (event) => setPointer(event.clientX));
stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

function render(dt) {
  const substeps = Math.max(1, Math.min(8, Math.ceil(dt / (1 / 60))));
  const h = dt / substeps;
  const slotHeight = bands[0]?.slot.clientHeight || 320;
  let maxVal = 0;
  let peakBand = null;

  for (let i = 0; i < bands.length; i++) {
    const b = bands[i];
    let target = BASE_LEVEL;
    if (pointer.active) {
      const norm = (b.xFrac - pointer.xFrac) / BELL_SIGMA;
      target = BASE_LEVEL + (PEAK_LEVEL - BASE_LEVEL) * Math.exp(-(norm ** 2));
    }

    for (let s = 0; s < substeps; s++) {
      b.vel += ((target - b.val) * SPRING_K - b.vel * SPRING_D) * h;
      b.val = Math.max(0.05, Math.min(0.98, b.val + b.vel * h));
    }

    if (b.val > b.peak) {
      b.peak = b.val;
    } else {
      b.peak = Math.max(b.val, b.peak - dt * 0.42);
    }

    b.bar.style.transform = `scaleY(${b.val.toFixed(4)})`;
    b.bar.style.opacity = (0.36 + 0.64 * ((b.val - BASE_LEVEL) / (PEAK_LEVEL - BASE_LEVEL))).toFixed(3);
    const capY = Math.round(b.peak * slotHeight);
    b.cap.style.transform = `translateY(${-(capY + 4)}px)`;

    if (b.val > maxVal) {
      maxVal = b.val;
      peakBand = b;
    }
  }

  for (let i = 0; i < bands.length; i++) {
    bands[i].el.classList.toggle('is-peak', pointer.active && bands[i] === peakBand);
  }

  if (pointer.active && peakBand) {
    const db = ((maxVal - BASE_LEVEL) / (PEAK_LEVEL - BASE_LEVEL)) * 24 - 12;
    bandEl.textContent = `${peakBand.label} Hz`;
    gainEl.textContent = `${db >= 0 ? '+' : ''}${db.toFixed(1)} dB`;
    curveEl.textContent = 'Gaussian Active';
  } else {
    bandEl.textContent = '---';
    gainEl.textContent = '-12.0 dB';
    curveEl.textContent = 'Idle';
  }
}

render(0.016);

let lastNow = performance.now();
function frame(now) {
  const dt = Math.min(0.12, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
