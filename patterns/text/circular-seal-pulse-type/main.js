/**
 * Circular seal pulse type. Rotates curved uppercase SVG textPath lettering smoothly around
 * a centered emblem while its concentric inner ring and halo pulse rhythmically in radius
 * and opacity.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ROTATION_DEG_PER_SEC = 42; // clockwise rotation speed of the circular lettering
const TICK_COUNT = 36; // perimeter registration ticks around the outer ring
const PULSE_PERIOD = 1.9; // seconds per full breathing cycle of the inner ring
const INNER_BASE_R = 72; // resting radius of the inner ring in SVG units
const INNER_PULSE_AMP = 18; // radial expansion amplitude in SVG units
// ---------------------------------------------------------------------------------------------

const rotor = document.querySelector('[data-rotor]');
const ticksGroup = document.querySelector('[data-ticks]');
const pulseRing = document.querySelector('[data-pulse-ring]');
const pulseHalo = document.querySelector('[data-pulse-halo]');
const angleEl = document.querySelector('[data-angle]');
const radiusEl = document.querySelector('[data-radius]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const NS = 'http://www.w3.org/2000/svg';
for (let i = 0; i < TICK_COUNT; i++) {
  const rad = (i / TICK_COUNT) * Math.PI * 2;
  const major = i % 9 === 0;
  const r0 = major ? 184 : 189;
  const r1 = 196;
  const line = document.createElementNS(NS, 'line');
  line.setAttribute('x1', (210 + Math.cos(rad) * r0).toFixed(2));
  line.setAttribute('y1', (210 + Math.sin(rad) * r0).toFixed(2));
  line.setAttribute('x2', (210 + Math.cos(rad) * r1).toFixed(2));
  line.setAttribute('y2', (210 + Math.sin(rad) * r1).toFixed(2));
  line.setAttribute('stroke', major ? '#d9c59a' : 'rgba(217,197,154,0.34)');
  line.setAttribute('stroke-width', major ? '1.8' : '1');
  ticksGroup.appendChild(line);
}

function render(elapsed) {
  const angle = reduced ? 0 : (elapsed * ROTATION_DEG_PER_SEC) % 360;
  const tickAngle = reduced ? 0 : (-elapsed * ROTATION_DEG_PER_SEC * 0.25) % 360;
  const wave = reduced ? 0.5 : 0.5 - 0.5 * Math.cos((elapsed / PULSE_PERIOD) * Math.PI * 2);

  rotor.setAttribute('transform', `rotate(${angle.toFixed(2)} 210 210)`);
  ticksGroup.setAttribute('transform', `rotate(${tickAngle.toFixed(2)} 210 210)`);

  const innerR = INNER_BASE_R + wave * INNER_PULSE_AMP;
  const haloR = innerR + 10 + wave * 18;
  pulseRing.setAttribute('r', innerR.toFixed(2));
  pulseRing.setAttribute('stroke-width', (1.6 + wave * 1.4).toFixed(2));
  pulseHalo.setAttribute('r', haloR.toFixed(2));
  pulseHalo.setAttribute('stroke-opacity', (0.7 - wave * 0.48).toFixed(3));
  pulseHalo.setAttribute('fill-opacity', (0.04 + wave * 0.08).toFixed(3));

  angleEl.textContent = `${String(Math.round(angle)).padStart(3, '0')}°`;
  radiusEl.textContent = `${String(Math.round(innerR)).padStart(3, '0')} PX`;
}

const t0 = performance.now();
render(0);

function frame(now) {
  render((now - t0) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
