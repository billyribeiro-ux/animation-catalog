/**
 * Elastic baseline stretch.
 * Characters split with SplitText stay anchored on a visible baseline, stretch vertically as
 * a traveling beat passes through each glyph, and snap back with damped harmonic spring settle.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const BEAT_PERIOD = 3.1; // seconds for the beat to sweep across the full wordmark
const CHAR_LAG = 0.22; // seconds between adjacent characters receiving the stretch impulse
const MAX_STRETCH = 2.45; // peak vertical scaleY at the crest of the beat
const SQUASH_X = 0.86; // horizontal volume-preserving scaleX at peak stretch
const RISE_TIME = 0.22; // seconds for a character to launch up to peak stretch
const SPRING_DAMP = 5.2; // exponential decay rate of the spring rebound
const SPRING_FREQ = 18.5; // angular oscillation frequency (rad/s) of the crisp elastic snap-back
// ---------------------------------------------------------------------------------------------

const wordEl = document.querySelector('[data-word]');
const markerEl = document.querySelector('[data-marker]');
const peakEl = document.querySelector('[data-peak]');
const beatEl = document.querySelector('[data-beat]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerpColor = gsap.utils.interpolate('#121214', '#1d4ed8');

function stretchEnvelope(dt) {
  if (dt < 0 || dt > 1.65) return 0;
  if (dt < RISE_TIME) {
    const u = dt / RISE_TIME;
    return Math.sin(u * (Math.PI / 2));
  }
  const t = dt - RISE_TIME;
  return Math.exp(-SPRING_DAMP * t) * Math.cos(SPRING_FREQ * t);
}

document.fonts.ready.then(() => {
  const split = SplitText.create(wordEl, {
    type: 'chars',
    charsClass: 'stretch-char',
  });
  const chars = split.chars;
  const count = chars.length;
  const cycle = Math.max(BEAT_PERIOD, count * CHAR_LAG + 1.15);

  function render(seconds) {
    const local = (seconds + 0.35) % cycle;
    let peak = 1;
    let activeIdx = 0;

    chars.forEach((char, index) => {
      const triggerAt = index * CHAR_LAG;
      let dt = local - triggerAt;
      if (dt < -cycle * 0.5) dt += cycle;

      const env = stretchEnvelope(dt);
      const scaleY = Math.max(0.72, 1 + (MAX_STRETCH - 1) * env);
      const scaleX = 1 - (1 - SQUASH_X) * Math.max(0, env);
      const tint = Math.max(0, Math.min(1, env));

      if (scaleY > peak) {
        peak = scaleY;
        activeIdx = index;
      }

      gsap.set(char, { scaleY, scaleX, color: lerpColor(tint) });
    });

    const sweepFrac = Math.max(0, Math.min(1, local / ((count - 1) * CHAR_LAG + RISE_TIME)));
    markerEl.style.left = `${(sweepFrac * 100).toFixed(1)}%`;
    peakEl.textContent = `${peak.toFixed(2)}×`;
    beatEl.textContent = `${String(activeIdx + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`;
  }

  if (reduced) {
    render(0.9);
    return;
  }

  render(0);
  const start = performance.now();
  gsap.ticker.add(() => {
    const elapsed = (performance.now() - start) / 1000;
    render(elapsed);
  });
});
