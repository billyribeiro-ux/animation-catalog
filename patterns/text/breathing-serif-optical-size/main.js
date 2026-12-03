/**
 * Breathing serif optical size: oscillates a variable serif headline across weight (Lora
 * wght 400–700), letter-spacing, and gentle vertical optical scale on a calm sinusoidal
 * breath curve, while syncing an Inter optical-size eyebrow and central breath hairline.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BREATH_PERIOD = 3.4; // seconds per complete inhale-and-exhale cycle
const MIN_WEIGHT = 400; // Lora variable weight at exhale trough
const MAX_WEIGHT = 700; // Lora variable weight at inhale peak
const MIN_TRACKING = -0.032; // em letter-spacing at exhale
const MAX_TRACKING = 0.048; // em letter-spacing at inhale
const MIN_SCALE_Y = 0.94; // subtle vertical compression at exhale
const MAX_SCALE_Y = 1.09; // gentle vertical optical expansion at inhale
const LINE_PHASE = 0.42; // radian phase ripple between stacked lines
// ---------------------------------------------------------------------------------------------

const lines = [...document.querySelectorAll('[data-line]')];
const eyebrow = document.querySelector('[data-eyebrow]');
const fill = document.querySelector('[data-fill]');
const phaseLabel = document.querySelector('[data-phase-label]');
const wghtEl = document.querySelector('[data-wght]');
const trackEl = document.querySelector('[data-track]');
const scaleEl = document.querySelector('[data-scale]');

const startTime = performance.now();

function update() {
  const elapsed = (performance.now() - startTime) / 1000;
  // Start near the exhale trough so frames 0 -> 1 -> 2 capture exhale, mid-rise, and inhale peak.
  const theta = (elapsed / BREATH_PERIOD) * Math.PI * 2 - Math.PI * 0.5;
  const master = 0.5 + 0.5 * Math.sin(theta);
  const rising = Math.cos(theta) >= 0;

  let refWght = MIN_WEIGHT;
  let refTrack = MIN_TRACKING;
  let refScaleY = MIN_SCALE_Y;

  lines.forEach((line, idx) => {
    const wave = 0.5 + 0.5 * Math.sin(theta - idx * LINE_PHASE);
    const wght = MIN_WEIGHT + (MAX_WEIGHT - MIN_WEIGHT) * wave;
    const track = MIN_TRACKING + (MAX_TRACKING - MIN_TRACKING) * wave;
    const scaleY = MIN_SCALE_Y + (MAX_SCALE_Y - MIN_SCALE_Y) * wave;
    const scaleX = 0.985 + 0.03 * wave;

    line.style.fontVariationSettings = `'wght' ${wght.toFixed(1)}`;
    line.style.letterSpacing = `${track.toFixed(4)}em`;
    gsap.set(line, { scaleX, scaleY, opacity: 0.78 + 0.22 * wave });

    if (idx === 1) {
      refWght = wght;
      refTrack = track;
      refScaleY = scaleY;
    }
  });

  // Modulate Inter's real optical-size axis ('opsz' 14..32) on the eyebrow.
  const opsz = 14 + 18 * master;
  eyebrow.style.fontVariationSettings = `'opsz' ${opsz.toFixed(1)}, 'wght' ${(400 + 180 * master).toFixed(0)}`;

  gsap.set(fill, { scaleX: 0.2 + 0.8 * master, opacity: 0.45 + 0.55 * master });

  phaseLabel.textContent = rising ? 'INHALE' : 'EXHALE';
  wghtEl.textContent = String(Math.round(refWght));
  trackEl.textContent = `${refTrack >= 0 ? '+' : ''}${refTrack.toFixed(3)}EM`;
  scaleEl.textContent = refScaleY.toFixed(2);
}

document.fonts.ready.then(() => {
  update();
  gsap.ticker.add(update);
});
