/**
 * Clip-path slice jitter: stacked copies of a headline are clipped into uneven horizontal
 * bands and jolted sideways on stepped intervals during rhythmic glitch bursts.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLICE_COUNT = 6; // horizontal clip-path bands cutting across the headline
const MAX_JITTER_PX = 48; // peak horizontal offset applied to torn bands
const BURST_DURATION = 2.05; // seconds of active stepped slicing per cycle
const REST_DURATION = 0.55; // seconds of clean locked registration between bursts
const STEP_INTERVAL = 0.12; // seconds between fresh slice cuts inside a burst
// ---------------------------------------------------------------------------------------------

const CYCLE = BURST_DURATION + REST_DURATION;
const stack = document.querySelector('[data-glitch]');
const base = stack.querySelector('.glitch-base');
const stateLabel = document.querySelector('[data-state]');
const offsetLabel = document.querySelector('[data-offset]');
const triggerBtn = document.querySelector('[data-trigger]');

const slices = Array.from({ length: SLICE_COUNT }, () => {
  const clone = base.cloneNode(true);
  clone.classList.remove('glitch-base');
  clone.classList.add('glitch-slice');
  clone.setAttribute('aria-hidden', 'true');
  stack.appendChild(clone);
  return clone;
});

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

let timeBias = 0.35; // start directly inside an early burst beat
let lastStep = -1;

function applyRest() {
  slices.forEach((slice, index) => {
    slice.classList.remove('accent-red', 'accent-blue');
    if (index === 0) {
      slice.style.clipPath = 'none';
      gsap.set(slice, { opacity: 1, x: 0, skewX: 0 });
    } else {
      gsap.set(slice, { opacity: 0, x: 0, skewX: 0 });
    }
  });
  stateLabel.textContent = 'LOCKED';
  offsetLabel.textContent = `ΔX MAX: 00PX · ${SLICE_COUNT} BANDS`;
}

function applyBurst(stepIndex, intensity) {
  // Build uneven vertical band edges spanning 0%..100%.
  const cuts = [0];
  for (let i = 1; i < SLICE_COUNT; i++) {
    const baseEdge = (i / SLICE_COUNT) * 100;
    const wobble = (hash(stepIndex * 19 + i * 7) - 0.5) * 11;
    cuts.push(Math.max(cuts[i - 1] + 5, Math.min(95, baseEdge + wobble)));
  }
  cuts.push(100);

  let peak = 0;
  slices.forEach((slice, index) => {
    const top = cuts[index];
    const bottom = 100 - cuts[index + 1];
    const r = hash(stepIndex * 31 + index * 13);
    const active = r > 0.22;
    const dir = hash(stepIndex * 43 + index * 5) > 0.5 ? 1 : -1;
    const mag = active ? (0.35 + hash(stepIndex * 59 + index * 11) * 0.65) * MAX_JITTER_PX * intensity : 0;
    const dx = Math.round(dir * mag);
    const skew = active ? dir * (hash(stepIndex * 71 + index * 3) * 4.5 * intensity) : 0;
    peak = Math.max(peak, Math.abs(dx));

    slice.classList.remove('accent-red', 'accent-blue');
    if (active && Math.abs(dx) > MAX_JITTER_PX * 0.52) {
      slice.classList.add(dir > 0 ? 'accent-red' : 'accent-blue');
    }

    slice.style.clipPath = `inset(${top.toFixed(2)}% 0 ${bottom.toFixed(2)}% 0)`;
    gsap.set(slice, { opacity: 1, x: dx, skewX: skew });
  });

  stateLabel.textContent = 'SLICE BURST';
  offsetLabel.textContent = `ΔX MAX: ${String(peak).padStart(2, '0')}PX · ${SLICE_COUNT} BANDS`;
}

function render(seconds) {
  const phase = (seconds + timeBias) % CYCLE;
  if (phase >= BURST_DURATION) {
    if (lastStep !== -2) {
      lastStep = -2;
      applyRest();
    }
    return;
  }

  const stepIndex = Math.floor((seconds + timeBias) / STEP_INTERVAL);
  if (stepIndex === lastStep) return;
  lastStep = stepIndex;

  // Envelope creates two strong surge waves inside each burst window.
  const u = phase / BURST_DURATION;
  const envelope = 0.55 + 0.45 * Math.abs(Math.sin(u * Math.PI * 2.5));
  applyBurst(stepIndex, envelope);
}

triggerBtn.addEventListener('click', () => {
  timeBias += 0.7;
  lastStep = -1;
});
stack.addEventListener('click', () => {
  timeBias += 0.7;
  lastStep = -1;
});

render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
