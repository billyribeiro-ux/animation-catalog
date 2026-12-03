/**
 * Orbital planet orrery: four planets and two resonant moons advance along concentric
 * rings at exact Keplerian angular speeds (omega proportional to r^-1.5) scrubbed by scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the orrery lags behind scroll
const INNER_ORBITS = 3.2; // revolutions completed by the innermost planet across the full track
const TOTAL_DAYS = 1460; // simulated sidereal days across the scroll span
const PLANETS = [
  { name: 'Helion', au: '0.42 AU', orbitR: 82, size: 9, color: '#f28c52', phaseDeg: -35 },
  { name: 'Aurea', au: '0.78 AU', orbitR: 138, size: 13, color: '#e6c178', phaseDeg: 40, moon: { r: 26, size: 4, ratio: 4.5, color: '#f3e5c3' } },
  { name: 'Thalassa', au: '1.24 AU', orbitR: 204, size: 15, color: '#6cb8e6', phaseDeg: 145, moon: { r: 32, size: 4.5, ratio: 6.2, color: '#cfe8f7' } },
  { name: 'Boreas', au: '1.92 AU', orbitR: 278, size: 19, color: '#b59bf0', phaseDeg: 245, ring: true },
];
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const CX = 350;
const CY = 350;
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

const el = (tag, attrs = {}) => {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
};

const bezelGroup = document.querySelector('[data-bezel]');
const orbitsGroup = document.querySelector('[data-orbits]');
const raysGroup = document.querySelector('[data-rays]');
const wakesGroup = document.querySelector('[data-wakes]');
const bodiesGroup = document.querySelector('[data-bodies]');
const ephemerisBody = document.querySelector('[data-ephemeris]');
const dayEl = document.querySelector('[data-day]');

// Outer astrolabe degree ring and cardinal sightlines.
bezelGroup.appendChild(el('circle', { cx: CX, cy: CY, r: 322, fill: 'none', stroke: 'rgba(230,191,122,0.28)', 'stroke-width': 1 }));
bezelGroup.appendChild(el('circle', { cx: CX, cy: CY, r: 308, fill: 'none', stroke: 'rgba(230,191,122,0.12)', 'stroke-width': 1 }));
for (let i = 0; i < 72; i++) {
  const a = (i / 72) * TAU;
  const major = i % 6 === 0;
  const r0 = major ? 306 : 314;
  bezelGroup.appendChild(
    el('line', {
      x1: (CX + Math.cos(a) * r0).toFixed(1),
      y1: (CY + Math.sin(a) * r0).toFixed(1),
      x2: (CX + Math.cos(a) * 322).toFixed(1),
      y2: (CY + Math.sin(a) * 322).toFixed(1),
      stroke: major ? 'rgba(230,191,122,0.5)' : 'rgba(230,191,122,0.2)',
      'stroke-width': major ? 1.4 : 0.8,
    }),
  );
}
bezelGroup.appendChild(el('line', { x1: CX - 322, y1: CY, x2: CX + 322, y2: CY, stroke: 'rgba(230,191,122,0.08)', 'stroke-width': 1 }));
bezelGroup.appendChild(el('line', { x1: CX, y1: CY - 322, x2: CX, y2: CY + 322, stroke: 'rgba(230,191,122,0.08)', 'stroke-width': 1 }));

const baseRadius = PLANETS[0].orbitR;
const nodes = PLANETS.map((planet) => {
  const periodRatio = Math.pow(planet.orbitR / baseRadius, 1.5);
  const revolutions = INNER_ORBITS / periodRatio;

  orbitsGroup.appendChild(
    el('circle', {
      cx: CX,
      cy: CY,
      r: planet.orbitR,
      fill: 'none',
      stroke: 'rgba(205,216,238,0.22)',
      'stroke-width': 1,
      'stroke-dasharray': '3 5',
    }),
  );

  const ray = el('line', { x1: CX, y1: CY, x2: CX, y2: CY, stroke: planet.color, 'stroke-opacity': 0.32, 'stroke-width': 1.2 });
  raysGroup.appendChild(ray);

  const wake = el('path', { fill: 'none', stroke: planet.color, 'stroke-opacity': 0.82, 'stroke-width': 3.4, 'stroke-linecap': 'round' });
  wakesGroup.appendChild(wake);

  const group = el('g');
  group.appendChild(el('circle', { cx: 0, cy: 0, r: planet.size * 1.9, fill: planet.color, 'fill-opacity': 0.14 }));
  if (planet.ring) {
    group.appendChild(
      el('ellipse', {
        cx: 0,
        cy: 0,
        rx: planet.size * 1.9,
        ry: planet.size * 0.68,
        fill: 'none',
        stroke: '#dec9ff',
        'stroke-opacity': 0.8,
        'stroke-width': 2.4,
        transform: 'rotate(-24)',
      }),
    );
  }
  group.appendChild(el('circle', { cx: 0, cy: 0, r: planet.size, fill: planet.color, stroke: '#06080f', 'stroke-width': 1.8 }));

  let moonNode = null;
  if (planet.moon) {
    group.appendChild(
      el('circle', { cx: 0, cy: 0, r: planet.moon.r, fill: 'none', stroke: 'rgba(237,231,218,0.24)', 'stroke-width': 0.9 }),
    );
    moonNode = el('circle', { cx: planet.moon.r, cy: 0, r: planet.moon.size, fill: planet.moon.color });
    group.appendChild(moonNode);
  }

  const label = el('text', {
    x: planet.size + 8,
    y: 4,
    fill: '#ede7da',
    'font-size': 10,
    'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
    'letter-spacing': '0.14em',
  });
  label.textContent = planet.name.toUpperCase();
  group.appendChild(label);
  bodiesGroup.appendChild(group);

  const row = document.createElement('tr');
  row.innerHTML = `<td><span class="swatch" style="background:${planet.color}"></span>${planet.name}</td><td>${planet.au}</td><td>${periodRatio.toFixed(2)}×</td><td data-lon>000.0°</td>`;
  ephemerisBody.appendChild(row);

  return { planet, revolutions, group, ray, wake, moonNode, lonCell: row.querySelector('[data-lon]') };
});

const arcPath = (r, startAngle, endAngle) => {
  const span = Math.min(TAU - 0.05, Math.max(0.02, endAngle - startAngle));
  const a0 = endAngle - span;
  const x0 = CX + Math.cos(a0) * r;
  const y0 = CY + Math.sin(a0) * r;
  const x1 = CX + Math.cos(endAngle) * r;
  const y1 = CY + Math.sin(endAngle) * r;
  const largeArc = span > Math.PI ? 1 : 0;
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
};

const render = (progress) => {
  const days = Math.round(progress * TOTAL_DAYS);
  const years = (days / 365).toFixed(2);
  dayEl.textContent = `DAY ${String(days).padStart(4, '0')} · ${years} YR`;

  nodes.forEach(({ planet, revolutions, group, ray, wake, moonNode, lonCell }) => {
    const startRad = planet.phaseDeg * DEG;
    const sweep = progress * revolutions * TAU;
    const angle = startRad + sweep;
    const x = CX + Math.cos(angle) * planet.orbitR;
    const y = CY + Math.sin(angle) * planet.orbitR;

    group.setAttribute('transform', `translate(${x.toFixed(2)}, ${y.toFixed(2)})`);
    ray.setAttribute('x2', x.toFixed(2));
    ray.setAttribute('y2', y.toFixed(2));
    const wakeArc = Math.min(1.15, 0.14 + sweep * 0.45);
    wake.setAttribute('d', arcPath(planet.orbitR, angle - wakeArc, angle));

    if (moonNode && planet.moon) {
      const mAngle = angle * planet.moon.ratio;
      moonNode.setAttribute('cx', (Math.cos(mAngle) * planet.moon.r).toFixed(2));
      moonNode.setAttribute('cy', (Math.sin(mAngle) * planet.moon.r).toFixed(2));
    }

    const deg = (((angle / DEG) % 360) + 360) % 360;
    lonCell.textContent = `${deg.toFixed(1).padStart(5, '0')}°`;
  });
};

const orbitState = { progress: 0 };
render(0);

gsap.to(orbitState, {
  progress: 1,
  ease: 'none',
  onUpdate() {
    render(orbitState.progress);
  },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
