/**
 * Neon Sign Buzz Glow.
 * Each letter of an outline wordmark behaves as an individual glass neon tube with subtle
 * 60Hz plasma shimmer, periodic electrode sputter dips, and a coupled soft wall bloom.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 2.6; // seconds per macro plasma voltage & sputter cycle
const BASE_GLOW = 0.94; // resting wall-bloom intensity
const BLOOM_SWING = 0.56; // wall-bloom modulation depth across the cycle
const SPUTTER_DEPTH = 0.86; // how deeply an unstable tube dims during a sputter
const UNSTABLE_INDICES = [2, 5]; // letters ('C', 'R') with intermittent electrode flicker
const WARMUP = 0.45; // seconds offset so load starts inside active plasma dynamics
// ---------------------------------------------------------------------------------------------

const wordmark = document.querySelector('[data-wordmark]');
const bloom = document.querySelector('[data-bloom]');
const bloomCore = document.querySelector('[data-bloom-core]');
const frame = document.querySelector('[data-frame]');
const subTube = document.querySelector('[data-sub]');
const readout = document.querySelector('[data-readout]');

const text = wordmark.textContent.trim();
wordmark.textContent = '';
const tubes = [...text].map((char) => {
  const span = document.createElement('span');
  span.className = 'tube';
  span.dataset.char = char;
  span.textContent = char;
  wordmark.appendChild(span);
  return span;
});

function tubePower(t, index) {
  const phase = (t % CYCLE) / CYCLE;
  const hum = 0.04 * Math.sin(t * 37.0 + index * 1.1) + 0.025 * Math.cos(t * 71.0 - index * 0.7);
  let dip = 0;

  if (index === UNSTABLE_INDICES[0]) {
    // Sustained electrode sag in the first half of the cycle so sputter is unmistakable
    if (phase > 0.08 && phase < 0.44) {
      const local = (phase - 0.08) / 0.36;
      const envelope = Math.sin(local * Math.PI);
      const buzz = 0.72 + 0.28 * Math.cos(local * Math.PI * 5.0);
      dip = SPUTTER_DEPTH * envelope * buzz;
    }
  } else if (index === UNSTABLE_INDICES[1]) {
    // Sustained electrode sputter window in the second half of the cycle
    if (phase > 0.52 && phase < 0.88) {
      const local = (phase - 0.52) / 0.36;
      const envelope = Math.sin(local * Math.PI);
      const flutter = 0.75 + 0.25 * Math.sin(local * Math.PI * 6.0);
      dip = SPUTTER_DEPTH * envelope * flutter;
    }
  } else {
    // Shared ballast wave across the remaining tubes
    const wave = 0.5 + 0.5 * Math.sin((phase * Math.PI * 2) - index * 0.3);
    dip = 0.26 * (1 - wave);
  }

  return Math.max(0.14, Math.min(1.12, 1 + hum - dip));
}

function render(now) {
  const t = now + WARMUP;
  const phase = (t % CYCLE) / CYCLE;
  const ballastWave = 0.5 + 0.5 * Math.sin(phase * Math.PI * 2);

  let sumPower = 0;
  for (let i = 0; i < tubes.length; i++) {
    const power = tubePower(t, i);
    sumPower += power;
    const tube = tubes[i];
    const glowA = (0.9 * power).toFixed(2);
    const glowB = (0.68 * power).toFixed(2);
    const glowC = (0.44 * power).toFixed(2);
    tube.style.opacity = String(0.32 + 0.68 * Math.min(1, power));
    tube.style.webkitTextStrokeColor = power < 0.48 ? '#7a2548' : '#ff5698';
    tube.style.textShadow =
      `0 0 ${Math.round(8 * power)}px rgba(255, 64, 138, ${glowA}), ` +
      `0 0 ${Math.round(28 * power)}px rgba(255, 36, 118, ${glowB}), ` +
      `0 0 ${Math.round(62 * power)}px rgba(255, 24, 102, ${glowC})`;
  }

  const avg = sumPower / tubes.length;
  const wallOpacity = Math.max(0.28, Math.min(1, BASE_GLOW - BLOOM_SWING * (1 - ballastWave) * 0.85 - (1 - avg) * 0.75));
  const wallScale = 0.92 + wallOpacity * 0.22;
  bloom.style.opacity = wallOpacity.toFixed(3);
  bloom.style.transform = `scale(${wallScale.toFixed(3)})`;
  bloomCore.style.opacity = Math.max(0.15, (avg * wallOpacity).toFixed(3));

  const borderGlow = 0.55 + 0.45 * Math.cos(phase * Math.PI * 2 + 0.8);
  frame.style.borderColor = `rgba(72, 224, 255, ${(0.36 + 0.52 * borderGlow).toFixed(2)})`;
  frame.style.boxShadow =
    `0 0 ${Math.round(10 + 22 * borderGlow)}px rgba(72, 224, 255, ${(0.18 + 0.26 * borderGlow).toFixed(2)}), ` +
    `inset 0 0 ${Math.round(12 + 16 * borderGlow)}px rgba(72, 224, 255, ${(0.1 + 0.16 * borderGlow).toFixed(2)})`;
  subTube.style.opacity = String((0.68 + 0.32 * borderGlow).toFixed(2));

  const kv = (3.4 + avg * 0.95).toFixed(2);
  readout.textContent = `${kv} kV · ${Math.round(avg * 100)}%`;
}

render(0);

function loop(ms) {
  render(ms / 1000);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
