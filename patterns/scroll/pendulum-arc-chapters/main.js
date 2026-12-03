/**
 * Pendulum arc chapters: a pinned geometric pendulum sweeps across a 120-degree arc
 * (-60 to +60 degrees) on scroll, painting a copper sweep sector and illuminating three
 * radial chapter callouts at each station.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the pendulum sweep lags behind scroll
const HALF_ARC_DEG = 60; // half-angle of the full 120-degree swing (-60 to +60 deg)
const ARM_RADIUS = 370; // SVG coordinate radius from pivot (640, 88) to the pendulum bob
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const PX = 640;
const PY = 88;
const DEG = Math.PI / 180;

const el = (tag, attrs = {}) => {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
};

const scaleGroup = document.querySelector('[data-scale]');
const stationsGroup = document.querySelector('[data-stations]');
const sectorPath = document.querySelector('[data-sector]');
const arcFillPath = document.querySelector('[data-arc-fill]');
const armGroup = document.querySelector('[data-arm]');
const angleEl = document.querySelector('[data-angle]');
const callouts = [...document.querySelectorAll('[data-ch]')];

const CHAPTER_NAMES = ['POTENTIAL', 'EQUILIBRIUM', 'AMPLITUDE'];
const STATION_ANGLES = [-HALF_ARC_DEG, 0, HALF_ARC_DEG];

// Point along the pendulum arc where deg = 0 is straight down (+Y) and -60 is left.
const arcPoint = (deg, r) => {
  const rad = deg * DEG;
  return {
    x: PX + Math.sin(rad) * r,
    y: PY + Math.cos(rad) * r,
  };
};

// Build static drafting arc and degree ticks (-60° .. +60°).
const pStart = arcPoint(-HALF_ARC_DEG, ARM_RADIUS);
const pEnd = arcPoint(HALF_ARC_DEG, ARM_RADIUS);
scaleGroup.appendChild(
  el('path', {
    d: `M ${pStart.x.toFixed(1)} ${pStart.y.toFixed(1)} A ${ARM_RADIUS} ${ARM_RADIUS} 0 0 0 ${pEnd.x.toFixed(1)} ${pEnd.y.toFixed(1)}`,
    fill: 'none',
    stroke: '#c9c0b0',
    'stroke-width': 1.6,
  }),
);
const innerR = ARM_RADIUS - 34;
const pi0 = arcPoint(-HALF_ARC_DEG, innerR);
const pi1 = arcPoint(HALF_ARC_DEG, innerR);
scaleGroup.appendChild(
  el('path', {
    d: `M ${pi0.x.toFixed(1)} ${pi0.y.toFixed(1)} A ${innerR} ${innerR} 0 0 0 ${pi1.x.toFixed(1)} ${pi1.y.toFixed(1)}`,
    fill: 'none',
    stroke: '#d6cebf',
    'stroke-width': 1,
    'stroke-dasharray': '3 6',
  }),
);

for (let d = -HALF_ARC_DEG; d <= HALF_ARC_DEG; d += 5) {
  const major = d % 15 === 0;
  const a = arcPoint(d, ARM_RADIUS + (major ? 14 : 7));
  const b = arcPoint(d, ARM_RADIUS - (major ? 10 : 4));
  scaleGroup.appendChild(
    el('line', {
      x1: a.x.toFixed(1),
      y1: a.y.toFixed(1),
      x2: b.x.toFixed(1),
      y2: b.y.toFixed(1),
      stroke: major ? '#8e8474' : '#c4bba9',
      'stroke-width': major ? 1.4 : 0.9,
    }),
  );
}

const stationNodes = STATION_ANGLES.map((deg) => {
  const pt = arcPoint(deg, ARM_RADIUS);
  const ring = el('circle', { cx: pt.x.toFixed(1), cy: pt.y.toFixed(1), r: 16, fill: 'none', stroke: '#c25828', 'stroke-width': 1.5, opacity: 0.25 });
  const dot = el('circle', { cx: pt.x.toFixed(1), cy: pt.y.toFixed(1), r: 6.5, fill: '#b8afa0', stroke: '#f4f0e8', 'stroke-width': 2 });
  stationsGroup.appendChild(ring);
  stationsGroup.appendChild(dot);
  return { deg, ring, dot };
});

const render = (p) => {
  const angle = -HALF_ARC_DEG + p * (HALF_ARC_DEG * 2);
  // SVG rotate rotates clockwise; +angle deg swings right (counter-clockwise from +Y).
  armGroup.setAttribute('transform', `rotate(${(-angle).toFixed(2)} ${PX} ${PY})`);

  const startPt = arcPoint(-HALF_ARC_DEG, ARM_RADIUS);
  const curPt = arcPoint(angle, ARM_RADIUS);
  if (p > 0.005) {
    const arcCmd = `A ${ARM_RADIUS} ${ARM_RADIUS} 0 0 0 ${curPt.x.toFixed(1)} ${curPt.y.toFixed(1)}`;
    sectorPath.setAttribute('d', `M ${PX} ${PY} L ${startPt.x.toFixed(1)} ${startPt.y.toFixed(1)} ${arcCmd} Z`);
    arcFillPath.setAttribute('d', `M ${startPt.x.toFixed(1)} ${startPt.y.toFixed(1)} ${arcCmd}`);
  } else {
    sectorPath.setAttribute('d', '');
    arcFillPath.setAttribute('d', '');
  }

  let closest = 0;
  let minDiff = Infinity;
  STATION_ANGLES.forEach((deg, idx) => {
    const diff = Math.abs(angle - deg);
    if (diff < minDiff) {
      minDiff = diff;
      closest = idx;
    }
    const warmth = Math.exp(-(((angle - deg) / 26) ** 2));
    stationNodes[idx].ring.setAttribute('opacity', (0.18 + warmth * 0.82).toFixed(2));
    stationNodes[idx].dot.setAttribute('fill', warmth > 0.45 ? '#c25828' : '#b8afa0');
    callouts[idx].classList.toggle('lit', warmth > 0.55);
    gsap.set(callouts[idx], { opacity: 0.36 + warmth * 0.64, y: (1 - warmth) * 10 });
  });

  const sign = angle > 0.05 ? '+' : '';
  angleEl.textContent = `${sign}${angle.toFixed(1)}° · ${CHAPTER_NAMES[closest]}`;
};

const state = { progress: 0 };
render(0);

gsap.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate() {
    render(state.progress);
  },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
