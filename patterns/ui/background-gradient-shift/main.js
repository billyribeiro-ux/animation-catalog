/**
 * Background Gradient Shift: multi-layered radial and linear gradients interpolate smoothly
 * through distinct chromatic palettes over time while their focal anchors orbit gently.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_DURATION = 6.0; // seconds for a full loop through all color palettes
const PALETTES = [
  { name: 'Indigo · Coral', base: '#111334', a: '#3b4cff', b: '#ff5d6c', c: '#7b2ff7', angle: 125 },
  { name: 'Amber · Rose', base: '#24101f', a: '#ff7a2f', b: '#e83e8c', c: '#ffb84d', angle: 215 },
  { name: 'Aurora · Teal', base: '#0a1f26', a: '#00c9a7', b: '#2b8cff', c: '#845ec2', angle: 305 },
  { name: 'Emerald · Gold', base: '#0f2219', a: '#1dd177', b: '#f7b731', c: '#26a0da', angle: 35 },
];
const ORBIT_RADIUS = 18; // percentage travel of each radial focal point
// ---------------------------------------------------------------------------------------------

const backdrop = document.querySelector('[data-backdrop]');
const swatch = document.querySelector('[data-swatch]');
const label = document.querySelector('[data-label]');
const paletteReadout = document.querySelector('[data-palette]');
const angleReadout = document.querySelector('[data-angle]');

const colorInterps = PALETTES.map((p, i) => {
  const next = PALETTES[(i + 1) % PALETTES.length];
  return {
    base: gsap.utils.interpolate(p.base, next.base),
    a: gsap.utils.interpolate(p.a, next.a),
    b: gsap.utils.interpolate(p.b, next.b),
    c: gsap.utils.interpolate(p.c, next.c),
    angleA: p.angle,
    angleB: next.angle < p.angle ? next.angle + 360 : next.angle,
    name: p.name,
  };
});

function render(nowSec) {
  const count = PALETTES.length;
  const phase = ((nowSec % CYCLE_DURATION) / CYCLE_DURATION) * count;
  const idx = Math.floor(phase) % count;
  const t = phase - Math.floor(phase);
  const smooth = t * t * (3 - 2 * t);
  const seg = colorInterps[idx];

  const base = seg.base(smooth);
  const colA = seg.a(smooth);
  const colB = seg.b(smooth);
  const colC = seg.c(smooth);
  const angle = (seg.angleA + (seg.angleB - seg.angleA) * smooth) % 360;

  const rad = (nowSec / CYCLE_DURATION) * Math.PI * 2;
  const ax = 24 + Math.cos(rad) * ORBIT_RADIUS;
  const ay = 28 + Math.sin(rad * 1.2) * ORBIT_RADIUS;
  const bx = 76 + Math.sin(rad + 1.4) * ORBIT_RADIUS;
  const by = 66 + Math.cos(rad * 0.9) * ORBIT_RADIUS;
  const cx = 54 + Math.cos(rad * 0.8 + 2.6) * (ORBIT_RADIUS * 1.15);
  const cy = 22 + Math.sin(rad * 1.1 + 1.8) * ORBIT_RADIUS;

  backdrop.style.background = [
    `radial-gradient(64% 74% at ${ax.toFixed(1)}% ${ay.toFixed(1)}%, ${colA} 0%, transparent 70%)`,
    `radial-gradient(60% 70% at ${bx.toFixed(1)}% ${by.toFixed(1)}%, ${colB} 0%, transparent 72%)`,
    `radial-gradient(54% 62% at ${cx.toFixed(1)}% ${cy.toFixed(1)}%, ${colC} 0%, transparent 68%)`,
    `linear-gradient(${angle.toFixed(1)}deg, ${base} 0%, ${colA} 52%, ${colB} 100%)`,
  ].join(', ');

  swatch.style.background = colA;
  label.textContent = `SPECTRUM ${String(Math.round(angle)).padStart(3, '0')}°`;
  paletteReadout.textContent = PALETTES[Math.round(phase) % count].name;
  angleReadout.textContent = `${Math.round(angle)}°`;
}

// Render initial frame synchronously so the first capture is painted immediately.
render(0);

const start = performance.now();
function tick(now) {
  render((now - start) / 1000);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
