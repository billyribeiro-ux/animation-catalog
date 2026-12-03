/**
 * Spiral vortex ring type: constructs five concentric SVG circular text paths at nested radii
 * and counter-rotates alternating rings around a still central focal point.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RINGS = [
  { r: 102, size: 11.5, speed: 36, opacity: 0.96, phrase: 'STILL CENTER · ORBITAL AXIS · STILL CENTER · ORBITAL AXIS · ' },
  { r: 148, size: 11.2, speed: -28, opacity: 0.82, phrase: 'COUNTER ROTATING HARMONICS · CONCENTRIC MEASURE · COUNTER ROTATING · ' },
  { r: 196, size: 11.0, speed: 22, opacity: 0.68, phrase: 'EQUINOX MERIDIAN · ANGULAR VELOCITY · EQUINOX MERIDIAN · ANGULAR VELOCITY · ' },
  { r: 244, size: 10.8, speed: -16, opacity: 0.54, phrase: 'CELESTIAL CHRONOMETRY · NESTED RADII · CELESTIAL CHRONOMETRY · NESTED RADII · ' },
  { r: 292, size: 10.5, speed: 12, opacity: 0.4, phrase: 'OUTER HORIZON · CONTINUOUS PRECESSION · OUTER HORIZON · CONTINUOUS PRECESSION · ' },
];
const SPEED_SCALE = 1.0; // global multiplier for all ring angular speeds
const WARMUP = 2.4; // initial elapsed seconds for staggered starting orientations
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const CX = 320;
const CY = 320;

const svg = document.querySelector('[data-vortex]');
const degAEl = document.querySelector('[data-deg-a]');
const degBEl = document.querySelector('[data-deg-b]');

function add(parent, tag, attrs = {}) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  parent.appendChild(node);
  return node;
}

const defs = add(svg, 'defs');

// Subtle radial crosshair guides behind the rings.
const guides = add(svg, 'g', { opacity: '0.16' });
add(guides, 'line', { x1: CX - 308, y1: CY, x2: CX - 72, y2: CY, stroke: '#9aa6bd', 'stroke-width': 0.8 });
add(guides, 'line', { x1: CX + 72, y1: CY, x2: CX + 308, y2: CY, stroke: '#9aa6bd', 'stroke-width': 0.8 });
add(guides, 'line', { x1: CX, y1: CY - 308, x2: CX, y2: CY - 72, stroke: '#9aa6bd', 'stroke-width': 0.8 });
add(guides, 'line', { x1: CX, y1: CY + 72, x2: CX, y2: CY + 308, stroke: '#9aa6bd', 'stroke-width': 0.8 });

const ringGroups = RINGS.map((ring, idx) => {
  const id = `ring-path-${idx}`;
  const r = ring.r;
  // Full circular path centered at (CX, CY), starting at 12 o'clock.
  const d = `M ${CX} ${CY - r} A ${r} ${r} 0 1 1 ${CX - 0.01} ${CY - r}`;
  add(defs, 'path', { id, d, fill: 'none' });

  // Delicate static orbital track line.
  add(svg, 'circle', {
    cx: CX,
    cy: CY,
    r: r - 12,
    fill: 'none',
    stroke: 'rgba(220, 226, 240, 0.08)',
    'stroke-width': 0.8,
  });

  const group = add(svg, 'g');

  // Brass registration tick on each ring so directional counter-rotation reads immediately.
  add(group, 'circle', {
    cx: CX,
    cy: CY - (r - 12),
    r: 2.8,
    fill: '#dfb064',
    opacity: (0.45 + (1 - idx / RINGS.length) * 0.55).toFixed(2),
  });

  const text = add(group, 'text', {
    class: 'ring-text',
    'font-size': ring.size,
    fill: '#e4e8f0',
    opacity: ring.opacity,
  });

  const textPath = add(text, 'textPath', {
    href: `#${id}`,
    textLength: Math.round(2 * Math.PI * r * 0.96),
  });
  textPath.textContent = ring.phrase;

  return { group, speed: ring.speed, offset: idx * 37 };
});

// Quiet central focal point: delicate brass ring, dot and stillness label.
const core = add(svg, 'g');
add(core, 'circle', { cx: CX, cy: CY, r: 58, fill: 'rgba(13, 17, 26, 0.85)', stroke: 'rgba(223, 176, 100, 0.35)', 'stroke-width': 1 });
add(core, 'circle', { cx: CX, cy: CY - 24, r: 2.5, fill: '#dfb064' });
const centerText = add(core, 'text', { x: CX, y: CY + 4, class: 'center-word' });
centerText.textContent = 'ZENITH';

const origin = performance.now();

function render(nowMs) {
  const elapsed = (nowMs - origin) / 1000 + WARMUP;

  for (let i = 0; i < ringGroups.length; i++) {
    const rg = ringGroups[i];
    const deg = (rg.offset + elapsed * rg.speed * SPEED_SCALE) % 360;
    rg.group.setAttribute('transform', `rotate(${deg.toFixed(2)} ${CX} ${CY})`);
  }

  const innerDeg = (((ringGroups[0].offset + elapsed * ringGroups[0].speed * SPEED_SCALE) % 360) + 360) % 360;
  const outerDeg = (((ringGroups[4].offset + elapsed * ringGroups[4].speed * SPEED_SCALE) % 360) + 360) % 360;
  degAEl.textContent = `${String(Math.round(innerDeg)).padStart(3, '0')}°`;
  degBEl.textContent = `${String(Math.round(outerDeg)).padStart(3, '0')}°`;

  requestAnimationFrame(render);
}

render(origin);
requestAnimationFrame(render);
