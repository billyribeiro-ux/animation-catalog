/**
 * Kinetic Counter-Rotate Rings.
 *
 * Three concentric SVG typographic rings paired with precision radial divider ticks rotate in
 * alternating directions at golden-ratio angular speeds (1, -phi, phi^2), so the nested
 * typography never falls into simple periodic lockstep.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BASE_DEG_PER_SEC = 18; // clockwise angular velocity of the outer ring (deg/s)
const GOLDEN_RATIO = 1.6180339; // multiplier between nested ring speeds
const RING_SPECS = [
  { radius: 316, tickCount: 72, majorEvery: 6, length: 9, dir: 1, power: 0 },
  { radius: 240, tickCount: 48, majorEvery: 4, length: 8, dir: -1, power: 1 },
  { radius: 164, tickCount: 36, majorEvery: 3, length: 7, dir: 1, power: 2 },
];
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const CX = 350;
const CY = 350;

const rings = RING_SPECS.map((spec, index) => ({
  spec,
  speed: BASE_DEG_PER_SEC * (GOLDEN_RATIO ** spec.power) * spec.dir,
  group: document.querySelector(`[data-ring="${index}"]`),
  ticks: document.querySelector(`[data-ticks="${index}"]`),
  readout: document.querySelector(`[data-deg="${index}"]`),
}));

// Generate crisp radial divider ticks along each concentric ring band.
for (const { spec, ticks } of rings) {
  const frag = document.createDocumentFragment();
  for (let i = 0; i < spec.tickCount; i++) {
    const angle = (i / spec.tickCount) * Math.PI * 2;
    const major = i % spec.majorEvery === 0;
    const rOuter = spec.radius;
    const rInner = rOuter - (major ? spec.length * 1.6 : spec.length);
    const line = document.createElementNS(SVG_NS, 'line');
    line.setAttribute('x1', (CX + Math.cos(angle) * rInner).toFixed(2));
    line.setAttribute('y1', (CY + Math.sin(angle) * rInner).toFixed(2));
    line.setAttribute('x2', (CX + Math.cos(angle) * rOuter).toFixed(2));
    line.setAttribute('y2', (CY + Math.sin(angle) * rOuter).toFixed(2));
    line.setAttribute('stroke', major ? '#e6c88a' : 'rgba(243, 239, 228, 0.32)');
    line.setAttribute('stroke-width', major ? '1.6' : '1');
    frag.appendChild(line);
  }
  ticks.appendChild(frag);
}

const t0 = performance.now();

function render(nowMs) {
  const elapsed = (nowMs - t0) / 1000;
  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    const angle = elapsed * r.speed;
    r.group.setAttribute('transform', `rotate(${angle.toFixed(2)} ${CX} ${CY})`);
    const norm = ((Math.round(angle) % 360) + 360) % 360;
    r.readout.textContent = `${String(norm).padStart(3, '0')}°`;
  }
}

document.fonts.ready.then(() => {
  render(performance.now());
  const loop = (ms) => {
    render(ms);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
});
