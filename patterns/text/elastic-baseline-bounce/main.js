/**
 * Elastic Baseline Bounce.
 * Splits a display headline into characters and sweeps a damped elastic wave front across
 * them so each glyph lifts, rotates, and bounces smoothly back onto the baseline.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_SECONDS = 3.1; // seconds between traveling wave impulses
const WAVE_SPEED = 6.2; // character indices crossed per second by the leading crest
const LIFT_PX = 84; // peak upward displacement in pixels at the wave crest
const ROTATE_DEG = 24; // peak alternating rotation angle in degrees during bounce
const ELASTIC_FREQ = 2.4; // oscillation frequency of the damped spring
const DAMPING = 0.56; // exponential decay rate controlling how fast each glyph settles
const WARMUP = 0.28; // seconds offset on load so the first wave is already in motion
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('[data-wave]');
const curve = document.querySelector('[data-curve]');
const dot = document.querySelector('[data-dot]');
const readout = document.querySelector('[data-readout]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const startTime = performance.now();

let chars = [];

function waveValue(age) {
  if (age <= 0) return 0;
  return Math.sin(age * ELASTIC_FREQ) * Math.exp(-age * DAMPING);
}

function updateCurve(front, count) {
  const samples = 64;
  let path = '';
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const x = u * 1000;
    const virtualIdx = u * (count - 1);
    const age = front - virtualIdx;
    const y = 26 - waveValue(age) * 18;
    path += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(2)}`;
  }
  curve.setAttribute('d', path);

  const clamped = Math.max(0, Math.min(count - 1, front));
  const dotX = (clamped / Math.max(1, count - 1)) * 1000;
  dot.setAttribute('cx', dotX.toFixed(1));
  dot.setAttribute('cy', '26');
}

function render(seconds) {
  const count = chars.length;
  if (!count) return;

  const t = reduced ? 1.05 : (seconds + WARMUP) % CYCLE_SECONDS;
  const front = t * WAVE_SPEED - 0.8;

  chars.forEach((char, idx) => {
    const age = front - idx;
    if (age <= 0) {
      char.style.transform = 'translate3d(0, 0, 0) rotate(0deg) scaleY(1)';
      char.style.color = '#f6f2e8';
      return;
    }

    const env = Math.exp(-age * DAMPING);
    const osc = Math.sin(age * ELASTIC_FREQ) * env;
    const lift = -osc * LIFT_PX;
    const dir = idx % 2 === 0 ? -1 : 1;
    const rot = Math.sin(age * ELASTIC_FREQ - 0.35) * env * ROTATE_DEG * dir;
    const stretch = 1 + osc * 0.14;

    char.style.transform = `translate3d(0, ${lift.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scaleY(${stretch.toFixed(3)})`;

    const heat = Math.min(1, Math.abs(osc) * 1.65);
    const r = Math.round(246 + (255 - 246) * heat);
    const g = Math.round(242 + (107 - 242) * heat);
    const b = Math.round(232 + (74 - 232) * heat);
    char.style.color = `rgb(${r}, ${g}, ${b})`;
  });

  updateCurve(front, count);
  const activeIdx = Math.max(1, Math.min(count, Math.round(front) + 1));
  readout.textContent = `CREST ${String(activeIdx).padStart(2, '0')} / ${String(count).padStart(2, '0')}`;
}

function frame(now) {
  render((now - startTime) / 1000);
  if (!reduced) requestAnimationFrame(frame);
}

document.fonts.ready.then(() => {
  const split = SplitText.create(headline, { type: 'chars', charsClass: 'glyph' });
  chars = split.chars;
  render(0);
  if (!reduced) requestAnimationFrame(frame);
});
