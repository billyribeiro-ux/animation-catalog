/**
 * Type cascade depth zoom: concentric scaled copies of a headline zoom smoothly
 * toward the viewer on an exponential scale curve, fading cleanly at the outer edge.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'VELOCITY';
const LAYERS = 7; // number of concentric zooming copies
const SPEED = 0.28; // cycles per second
const MIN_SCALE = 0.32; // starting scale near the vanishing point
const MAX_SCALE = 2.65; // outer scale where each copy fades out
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const rings = [];

for (let i = 0; i < LAYERS; i++) {
  const el = document.createElement('span');
  el.className = 'layer';
  el.textContent = WORD;
  el.setAttribute('aria-hidden', 'true');
  stage.appendChild(el);
  rings.push(el);
}

function frame(now) {
  const t = now * 0.001 * SPEED;
  const ratio = MAX_SCALE / MIN_SCALE;

  for (let i = 0; i < LAYERS; i++) {
    const p = (t + i / LAYERS) % 1;
    // Exponential zoom feels constant-velocity in perspective space.
    const scale = MIN_SCALE * Math.pow(ratio, p);
    // Smoothly fade in from the center and fade out cleanly at the outer edge.
    const fadeIn = Math.min(1, p / 0.18);
    const fadeOut = Math.min(1, (1 - p) / 0.38);
    const opacity = fadeIn * fadeOut * 0.82;

    rings[i].style.transform = `scale(${scale.toFixed(3)})`;
    rings[i].style.opacity = opacity.toFixed(3);
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
