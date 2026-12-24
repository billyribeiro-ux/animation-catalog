/**
 * Violin plot density bloom driven by scroll.
 *
 * Five kernel-density distributions bloom symmetrically from their centre stems as the
 * page scrolls: the first two start blooming immediately at the top stop, all five reach
 * mid-width with inner IQR boxes forming by the middle stop, and all five reach full
 * density width with orange median dots landing at the final stop.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the bloom lags behind scroll
const MAX_HALF_WIDTH = 66; // maximum half-width of the widest violin in SVG units
const SAMPLES = 44; // vertical density samples per violin
const COHORTS = [
  {
    name: 'Baseline',
    unit: '42 ms',
    spread: 'σ 11.2 ms',
    median: 0.42,
    q1: 0.30,
    q3: 0.56,
    min: 0.14,
    max: 0.78,
    widthScale: 0.74,
    peaks: [
      { mu: 0.40, sigma: 0.11, weight: 0.92 },
      { mu: 0.62, sigma: 0.09, weight: 0.32 },
    ],
  },
  {
    name: 'Cached',
    unit: '58 ms',
    spread: 'σ 13.8 ms',
    median: 0.58,
    q1: 0.41,
    q3: 0.71,
    min: 0.20,
    max: 0.88,
    widthScale: 0.82,
    peaks: [
      { mu: 0.36, sigma: 0.09, weight: 0.48 },
      { mu: 0.62, sigma: 0.11, weight: 0.95 },
    ],
  },
  {
    name: 'Parallel',
    unit: '51 ms',
    spread: 'σ 18.4 ms',
    median: 0.51,
    q1: 0.33,
    q3: 0.69,
    min: 0.10,
    max: 0.93,
    widthScale: 1.0,
    widest: true,
    peaks: [
      { mu: 0.49, sigma: 0.16, weight: 1.0 },
      { mu: 0.76, sigma: 0.10, weight: 0.40 },
    ],
  },
  {
    name: 'Batched',
    unit: '66 ms',
    spread: 'σ 12.1 ms',
    median: 0.66,
    q1: 0.52,
    q3: 0.78,
    min: 0.28,
    max: 0.92,
    widthScale: 0.78,
    peaks: [
      { mu: 0.67, sigma: 0.10, weight: 0.96 },
      { mu: 0.44, sigma: 0.08, weight: 0.36 },
    ],
  },
  {
    name: 'Streamed',
    unit: '47 ms',
    spread: 'σ 14.6 ms',
    median: 0.47,
    q1: 0.31,
    q3: 0.66,
    min: 0.12,
    max: 0.86,
    widthScale: 0.80,
    peaks: [
      { mu: 0.34, sigma: 0.09, weight: 0.78 },
      { mu: 0.64, sigma: 0.095, weight: 0.76 },
    ],
  },
];
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const svg = document.querySelector('[data-chart]');
const widestText = document.querySelector('[data-widest-text]');
const stagePill = document.querySelector('[data-stage-pill]');
const phaseLabel = document.querySelector('[data-phase-label]');

const PLOT_TOP = 30;
const PLOT_BOTTOM = 382;
const PLOT_LEFT = 68;
const PLOT_RIGHT = 892;
const PLOT_HEIGHT = PLOT_BOTTOM - PLOT_TOP;

function el(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

function yOf(val) {
  return PLOT_BOTTOM - val * PLOT_HEIGHT;
}

function densityAt(cohort, t) {
  let sum = 0;
  for (const peak of cohort.peaks) {
    const z = (t - peak.mu) / peak.sigma;
    sum += peak.weight * Math.exp(-0.5 * (z ** 2));
  }
  // Taper cleanly to 0 at cohort min/max bounds
  const lowFade = gsap.utils.clamp(0, 1, (t - cohort.min) / 0.08);
  const highFade = gsap.utils.clamp(0, 1, (cohort.max - t) / 0.08);
  return sum * lowFade * highFade;
}

// Precompute normalized vertical density profile for each cohort
const profiles = COHORTS.map((cohort) => {
  const pts = [];
  let maxD = 0;
  for (let i = 0; i <= SAMPLES; i++) {
    const t = cohort.min + (cohort.max - cohort.min) * (i / SAMPLES);
    const d = densityAt(cohort, t);
    if (d > maxD) maxD = d;
    pts.push({ y: yOf(t), d });
  }
  return pts.map((p) => ({ y: p.y, w: (p.d / (maxD || 1)) * MAX_HALF_WIDTH * cohort.widthScale }));
});

function buildViolinPath(cx, profile, scaleX) {
  const right = profile.map((p) => `${(cx + p.w * scaleX).toFixed(2)},${p.y.toFixed(2)}`);
  const left = [...profile].reverse().map((p) => `${(cx - p.w * scaleX).toFixed(2)},${p.y.toFixed(2)}`);
  return `M ${right[0]} L ${right.slice(1).join(' L ')} L ${left.join(' L ')} Z`;
}

// Build SVG defs and grid
const defs = el('defs');
const gradMint = el('linearGradient', { id: 'mintViolin', x1: '0', y1: '0', x2: '0', y2: '1' });
gradMint.appendChild(el('stop', { offset: '0%', 'stop-color': '#7ef2d4', 'stop-opacity': '0.46' }));
gradMint.appendChild(el('stop', { offset: '55%', 'stop-color': '#53dcb8', 'stop-opacity': '0.30' }));
gradMint.appendChild(el('stop', { offset: '100%', 'stop-color': '#2ba98c', 'stop-opacity': '0.18' }));
defs.appendChild(gradMint);

const gradWidest = el('linearGradient', { id: 'mintWidest', x1: '0', y1: '0', x2: '0', y2: '1' });
gradWidest.appendChild(el('stop', { offset: '0%', 'stop-color': '#a2fae3', 'stop-opacity': '0.58' }));
gradWidest.appendChild(el('stop', { offset: '55%', 'stop-color': '#63e6c4', 'stop-opacity': '0.38' }));
gradWidest.appendChild(el('stop', { offset: '100%', 'stop-color': '#32ba9b', 'stop-opacity': '0.24' }));
defs.appendChild(gradWidest);
svg.appendChild(defs);

// Horizontal Y-axis gridlines & labels
const ticks = [0, 0.25, 0.5, 0.75, 1];
const gridGroup = el('g');
ticks.forEach((t) => {
  const y = yOf(t);
  gridGroup.appendChild(
    el('line', {
      x1: PLOT_LEFT,
      y1: y,
      x2: PLOT_RIGHT,
      y2: y,
      stroke: 'rgba(126, 242, 212, 0.11)',
      'stroke-dasharray': t === 0 ? 'none' : '3 5',
    })
  );
  const label = el('text', {
    x: PLOT_LEFT - 14,
    y: y + 4,
    'text-anchor': 'end',
    fill: '#7d93b0',
    'font-size': '11.5',
    'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
  });
  label.textContent = `${Math.round(t * 100)}ms`;
  gridGroup.appendChild(label);
});
svg.appendChild(gridGroup);

// Build 5 violin groups
const colStep = (PLOT_RIGHT - PLOT_LEFT) / COHORTS.length;
const nodes = COHORTS.map((cohort, index) => {
  const cx = PLOT_LEFT + colStep * (index + 0.5);
  const g = el('g');

  // Subtle column highlight halo behind the widest cohort
  const halo = cohort.widest
    ? el('rect', {
        x: cx - 76,
        y: PLOT_TOP - 8,
        width: 152,
        height: PLOT_HEIGHT + 16,
        rx: 14,
        fill: 'rgba(99, 230, 196, 0.055)',
        stroke: 'rgba(99, 230, 196, 0.22)',
        'stroke-dasharray': '4 4',
        opacity: 0,
      })
    : null;
  if (halo) g.appendChild(halo);

  // Centre spine line (always visible so plots bloom from it)
  const spine = el('line', {
    x1: cx,
    y1: yOf(cohort.max),
    x2: cx,
    y2: yOf(cohort.min),
    stroke: 'rgba(126, 242, 212, 0.42)',
    'stroke-width': 1.5,
    'stroke-linecap': 'round',
  });
  g.appendChild(spine);

  // Violin density body
  const violin = el('path', {
    fill: cohort.widest ? 'url(#mintWidest)' : 'url(#mintViolin)',
    stroke: cohort.widest ? '#9ff5de' : '#63e6c4',
    'stroke-width': cohort.widest ? 2.1 : 1.6,
    'stroke-linejoin': 'round',
  });
  g.appendChild(violin);

  // Inner whisker + thin IQR box
  const whisker = el('line', {
    x1: cx,
    y1: yOf(cohort.max - 0.05),
    x2: cx,
    y2: yOf(cohort.min + 0.05),
    stroke: '#d4e9f7',
    'stroke-width': 1.5,
    opacity: 0,
  });
  g.appendChild(whisker);

  const boxTop = yOf(cohort.q3);
  const boxBottom = yOf(cohort.q1);
  const iqrBox = el('rect', {
    x: cx - 5,
    y: boxTop,
    width: 10,
    height: Math.max(4, boxBottom - boxTop),
    rx: 3,
    fill: '#0b1628',
    stroke: '#d8eefc',
    'stroke-width': 1.6,
    opacity: 0,
  });
  g.appendChild(iqrBox);

  // Orange median dot + pulse ring + value label
  const medY = yOf(cohort.median);
  const medHalo = el('circle', {
    cx,
    cy: medY,
    r: 12,
    fill: 'rgba(255, 122, 41, 0.24)',
    opacity: 0,
  });
  const medDot = el('circle', {
    cx,
    cy: medY,
    r: 6.5,
    fill: '#ff7a29',
    stroke: '#0b1628',
    'stroke-width': 2.2,
    opacity: 0,
  });
  const medLabel = el('text', {
    x: cx + 14,
    y: medY + 4,
    fill: '#ffb485',
    'font-size': '11.5',
    'font-weight': '600',
    'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
    opacity: 0,
  });
  medLabel.textContent = cohort.unit;
  g.appendChild(medHalo);
  g.appendChild(medDot);
  g.appendChild(medLabel);

  // X-axis cohort name + widest tag
  const xLabel = el('text', {
    x: cx,
    y: PLOT_BOTTOM + 28,
    'text-anchor': 'middle',
    fill: cohort.widest ? '#9ff5de' : '#d5e2f2',
    'font-size': '13.5',
    'font-weight': cohort.widest ? '600' : '500',
    'font-family': 'var(--sans), sans-serif',
  });
  xLabel.textContent = cohort.name;
  g.appendChild(xLabel);

  const subLabel = el('text', {
    x: cx,
    y: PLOT_BOTTOM + 45,
    'text-anchor': 'middle',
    fill: '#7d93b0',
    'font-size': '11',
    'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
  });
  subLabel.textContent = cohort.spread;
  g.appendChild(subLabel);

  svg.appendChild(g);
  return { cx, cohort, profile: profiles[index], halo, violin, whisker, iqrBox, medHalo, medDot, medLabel };
});

function smoothstep(edge0, edge1, x) {
  const t = gsap.utils.clamp(0, 1, (x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Pure render function of scroll progress p in [0, 1]:
 * - p = 0.0: first two violins blooming (0.64 and 0.40), remaining three as crisp centre stems
 * - p = 0.5: all five violins at roughly half width (0.48–0.66) with thin IQR boxes emerging
 * - p = 1.0: all five at full density width with IQR boxes and orange median dots landed
 */
function render(progress) {
  const p = gsap.utils.clamp(0, 1, progress);

  // Per-cohort width curves tailored so p=0 shows first two blooming, p=0.5 shows all five mid-width, p=1 full
  const initialWidths = [0.64, 0.40, 0.06, 0.04, 0.03];
  const midWidths = [0.68, 0.58, 0.56, 0.50, 0.46];

  let widestSeen = COHORTS[0];
  let widestVal = -1;

  nodes.forEach((node, index) => {
    let width;
    if (p <= 0.5) {
      const t = smoothstep(0, 0.5, p);
      width = initialWidths[index] + (midWidths[index] - initialWidths[index]) * t;
    } else {
      const t = smoothstep(0.5, 1, p);
      width = midWidths[index] + (1 - midWidths[index]) * t;
    }

    const effectiveWidth = width * node.cohort.widthScale;
    if (effectiveWidth > widestVal) {
      widestVal = effectiveWidth;
      widestSeen = node.cohort;
    }

    node.violin.setAttribute('d', buildViolinPath(node.cx, node.profile, width));

    // Inner IQR box arrives across 0.25 -> 0.72
    const boxVis = smoothstep(0.22 + index * 0.04, 0.62 + index * 0.04, p);
    node.whisker.setAttribute('opacity', (boxVis * 0.85).toFixed(3));
    node.iqrBox.setAttribute('opacity', boxVis.toFixed(3));

    // Orange median dots land last: 0.74 -> 0.98
    const medVis = smoothstep(0.72 + index * 0.035, 0.90 + index * 0.02, p);
    node.medDot.setAttribute('opacity', medVis.toFixed(3));
    node.medDot.setAttribute('r', (2 + 4.8 * medVis).toFixed(2));
    node.medHalo.setAttribute('opacity', (medVis * 0.9).toFixed(3));
    node.medHalo.setAttribute('r', (6 + 6.5 * medVis).toFixed(2));
    node.medLabel.setAttribute('opacity', medVis.toFixed(3));

    if (node.halo) {
      const haloVis = smoothstep(0.55, 0.95, p);
      node.halo.setAttribute('opacity', haloVis.toFixed(3));
    }
  });

  // Update widest chip and phase readout
  widestText.innerHTML = `Widest · <strong>${widestSeen.name}</strong> · ${widestSeen.spread}`;
  stagePill.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;

  if (p < 0.25) {
    phaseLabel.textContent = 'First two blooming from centre stems';
  } else if (p < 0.72) {
    phaseLabel.textContent = 'All five at mid-density · IQR boxes forming';
  } else {
    phaseLabel.textContent = 'Full density bloom · Orange medians landed';
  }
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { progress: 0 };

if (reduced) {
  render(1);
} else {
  render(0);
  const tl = gsap.timeline({
    defaults: { duration: 1 },
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate() {
      render(state.progress);
    },
  });
  tl.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);
}
