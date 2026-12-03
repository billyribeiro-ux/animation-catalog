/**
 * Gradient mesh drift.
 *
 * Orbits five overlapping radial gradient lobes along independent Lissajous curves via CSS
 * custom properties clipped to heavy display text, producing a fluid multi-color mesh inside
 * the letterforms.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 1.0; // global speed multiplier for the mesh drift
const AMPLITUDE = 32; // orbit radius in percentage points around each node's center
const NODES = [
  { cx: 34, cy: 38, fx: 0.41, fy: 0.29, px: 0.0, py: 0.8 },
  { cx: 68, cy: 36, fx: 0.34, fy: 0.47, px: 2.6, py: 0.4 },
  { cx: 52, cy: 66, fx: 0.49, fy: 0.31, px: 4.4, py: 2.3 },
  { cx: 70, cy: 64, fx: 0.29, fy: 0.43, px: 1.5, py: 4.1 },
  { cx: 30, cy: 66, fx: 0.44, fy: 0.36, px: 3.6, py: 5.2 },
];
// ---------------------------------------------------------------------------------------------

const mesh = document.querySelector('[data-mesh]');
const preview = document.querySelector('[data-mesh-preview]');
const coords = document.querySelector('[data-coords]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const startMs = performance.now();

function update(elapsedSec) {
  const t = elapsedSec * SPEED * Math.PI * 2;
  const positions = [];

  NODES.forEach((node, index) => {
    const x = node.cx + Math.cos(t * node.fx + node.px) * AMPLITUDE;
    const y = node.cy + Math.sin(t * node.fy + node.py) * AMPLITUDE;
    const keyX = `--x${index + 1}`;
    const keyY = `--y${index + 1}`;
    const valX = `${x.toFixed(1)}%`;
    const valY = `${y.toFixed(1)}%`;

    mesh.style.setProperty(keyX, valX);
    mesh.style.setProperty(keyY, valY);
    preview.style.setProperty(keyX, valX);
    preview.style.setProperty(keyY, valY);
    positions.push([Math.round(x), Math.round(y)]);
  });

  coords.innerHTML =
    `N1 <b>${String(positions[0][0]).padStart(2, '0')},${String(positions[0][1]).padStart(2, '0')}</b><br />` +
    `N2 <b>${String(positions[1][0]).padStart(2, '0')},${String(positions[1][1]).padStart(2, '0')}</b>`;
}

update(0.15);

if (!reduced) {
  gsap.ticker.add(() => {
    update((performance.now() - startMs) / 1000 + 0.15);
  });
}
