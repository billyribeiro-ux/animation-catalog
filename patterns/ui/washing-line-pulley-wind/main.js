import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';
function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (parent) parent.appendChild(node);
  return node;
}

// Build stamped galvanized zinc pulley wheel with spokes and recessed rope groove
function buildPulleyWheel(group, r) {
  el('circle', { r: r + 3, fill: '#4f585f', stroke: '#2c3237', 'stroke-width': 1.2 }, group);
  el('circle', { r: r - 1, fill: 'url(#zinc-grad)', stroke: '#dce3e8', 'stroke-width': 1 }, group);
  el('circle', { r: r - 7, fill: '#576067', stroke: '#3a4147', 'stroke-width': 1 }, group);

  // 5 oval spoke cutouts
  const spokes = 5;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const cx = Math.cos(a) * (r * 0.52);
    const cy = Math.sin(a) * (r * 0.52);
    el(
      'circle',
      {
        cx: cx.toFixed(1),
        cy: cy.toFixed(1),
        r: (r * 0.19).toFixed(1),
        fill: '#d9e3ea',
        stroke: '#3a4147',
        'stroke-width': 1,
      },
      group,
    );
  }
  // Small dark oil dot on rim so rotation angle is unmistakably legible
  el('circle', { cx: r - 4.5, cy: 0, r: 2.5, fill: '#2c3338' }, group);
}

buildPulleyWheel(document.getElementById('pulley-near-spin'), 29);
buildPulleyWheel(document.getElementById('pulley-far-spin'), 34);

// Build excess figure-8 rope coils wrapped on galvanized wall cleat
const cleatCoils = document.getElementById('cleat-coils');
const coilEls = [];
for (let i = 0; i < 5; i++) {
  const spread = 18 + i * 2.2;
  const path = el(
    'path',
    {
      d: `M12,${(-spread).toFixed(1)} C28,${(-spread).toFixed(1)} 28,${(spread * 0.4).toFixed(1)} 10,0 C-4,${(-spread * 0.4).toFixed(1)} -4,${spread.toFixed(1)} 12,${spread.toFixed(1)}`,
      'stroke-width': 4.4,
      opacity: 0,
    },
    cleatCoils,
  );
  coilEls.push(path);
}

// Build 4 distinct washed linen garments pinned with warm beechwood clothes pegs
const garmentsLayer = document.getElementById('garments-layer');
const garmentSpecs = [
  { u0: 0.20, kind: 'shirt', fill: '#f3ede0', shade: '#d4cab8', stroke: '#9f9686' },
  { u0: 0.42, kind: 'shirt', fill: '#8ca6b8', shade: '#678194', stroke: '#4d6577' },
  { u0: 0.64, kind: 'towel', fill: '#c9917c', shade: '#a26e5a', stroke: '#7d5040' },
  { u0: 0.84, kind: 'tunic', fill: '#e7dec9', shade: '#c4b89f', stroke: '#8f846e' },
];

function createPeg(parent, x) {
  el('rect', { x: x - 3.5, y: -11, width: 7, height: 22, rx: 1.8, fill: '#c49664', stroke: '#6c4e2e', 'stroke-width': 0.9 }, parent);
  el('line', { x1: x - 3, x2: x + 3, y1: 0, y2: 0, stroke: '#5c4125', 'stroke-width': 1.2 }, parent);
}

const garmentNodes = garmentSpecs.map((spec) => {
  const g = el('g', {}, garmentsLayer);
  if (spec.kind === 'shirt') {
    // Classic button-down washed linen shirt
    el(
      'path',
      {
        d: 'M-36,4 L-62,24 L-50,52 L-36,42 L-36,122 Q0,130 36,122 L36,42 L50,52 L62,24 L36,4 L16,4 Q0,16 -16,4 Z',
        fill: spec.fill,
        stroke: spec.stroke,
        'stroke-width': 1.2,
      },
      g,
    );
    // Collar + button placket + subtle fold lines
    el('path', { d: 'M-16,4 L0,20 L16,4', fill: 'none', stroke: spec.stroke, 'stroke-width': 1.2 }, g);
    el('line', { x1: 0, y1: 20, x2: 0, y2: 124, stroke: spec.shade, 'stroke-width': 1.6 }, g);
    el('path', { d: 'M-16,52 Q-12,86 -18,118', fill: 'none', stroke: spec.shade, 'stroke-width': 1.2, opacity: 0.65 }, g);
    el('path', { d: 'M18,48 Q22,82 14,116', fill: 'none', stroke: spec.shade, 'stroke-width': 1.2, opacity: 0.55 }, g);
    el('rect', { x: 10, y: 40, width: 14, height: 15, rx: 1, fill: 'none', stroke: spec.shade, 'stroke-width': 1 }, g);
    createPeg(g, -24);
    createPeg(g, 24);
  } else if (spec.kind === 'towel') {
    // Washed terracotta striped linen tea towel
    el(
      'path',
      {
        d: 'M-34,4 L34,4 L38,118 Q0,126 -38,118 Z',
        fill: spec.fill,
        stroke: spec.stroke,
        'stroke-width': 1.2,
      },
      g,
    );
    // Cream woven stripes near hem
    el('line', { x1: -36, y1: 92, x2: 36, y2: 92, stroke: '#f4eee2', 'stroke-width': 3.2, opacity: 0.75 }, g);
    el('line', { x1: -37, y1: 102, x2: 37, y2: 102, stroke: '#f4eee2', 'stroke-width': 1.8, opacity: 0.65 }, g);
    el('path', { d: 'M-12,18 Q-6,68 -14,114', fill: 'none', stroke: spec.shade, 'stroke-width': 1.3, opacity: 0.55 }, g);
    el('path', { d: 'M14,22 Q8,72 16,112', fill: 'none', stroke: spec.shade, 'stroke-width': 1.3, opacity: 0.45 }, g);
    createPeg(g, -22);
    createPeg(g, 22);
  } else {
    // Soft ecru draped linen tunic
    el(
      'path',
      {
        d: 'M-34,4 L-54,28 L-42,48 L-32,38 L-38,132 Q0,140 38,132 L32,38 L42,48 L54,28 L34,4 L14,4 Q0,14 -14,4 Z',
        fill: spec.fill,
        stroke: spec.stroke,
        'stroke-width': 1.2,
      },
      g,
    );
    el('path', { d: 'M-16,4 Q0,24 16,4', fill: 'none', stroke: spec.stroke, 'stroke-width': 1.2 }, g);
    el('path', { d: 'M-18,46 Q-22,90 -16,128', fill: 'none', stroke: spec.shade, 'stroke-width': 1.3, opacity: 0.6 }, g);
    el('path', { d: 'M16,44 Q12,88 18,128', fill: 'none', stroke: spec.shade, 'stroke-width': 1.3, opacity: 0.55 }, g);
    createPeg(g, -22);
    createPeg(g, 22);
  }
  return g;
});

// DOM handles
const ropeUpperBase = document.getElementById('rope-upper-base');
const ropeUpperBraid = document.getElementById('rope-upper-braid');
const ropeLowerBase = document.getElementById('rope-lower-base');
const ropeLowerBraid = document.getElementById('rope-lower-braid');
const pulleyNearSpin = document.getElementById('pulley-near-spin');
const pulleyFarSpin = document.getElementById('pulley-far-spin');
const farWheelArcs = document.getElementById('far-wheel-arcs');
const pullGuide = document.getElementById('pull-guide');
const foldEls = [
  document.getElementById('fold-0'),
  document.getElementById('fold-1'),
  document.getElementById('fold-2'),
  document.getElementById('fold-3'),
];

const mSag = document.getElementById('m-sag');
const mRpm = document.getElementById('m-rpm');
const mCoils = document.getElementById('m-coils');
const mBasket = document.getElementById('m-basket');
const phaseName = document.getElementById('phase-name');
const phasePct = document.getElementById('phase-pct');
const railFill = document.getElementById('rail-fill');
const stepEls = [
  document.getElementById('step-0'),
  document.getElementById('step-1'),
  document.getElementById('step-2'),
];

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Rope endpoint tangents touching zinc pulley rims
const X0 = 128;
const X1 = 1142;
const Y_UP0 = 287;
const Y_UP1 = 264;
const Y_LO0 = 345;
const Y_LO1 = 332;

function quadPoint(x0, y0, cx, cy, x1, y1, t) {
  const m = 1 - t;
  return {
    x: m * m * x0 + 2 * m * t * cx + t * t * x1,
    y: m * m * y0 + 2 * m * t * cy + t * t * y1,
  };
}

function render(rawP) {
  const p = clamp01(rawP);

  // Pull progress smoothly glides garments from out across yard (p=0) into basket (p=0.84)
  const windT = smooth(0.0, 0.84, p);
  const speedBell = Math.sin(clamp01(p / 0.88) * Math.PI);

  // Line sag drops dramatically from 96px (heavy wet shirts) down to 6px (empty taut sage line)
  const sagPx = lerp(96, 6, smooth(0.0, 0.88, p));
  const midX = (X0 + X1) * 0.5;
  const upCY = (Y_UP0 + Y_UP1) * 0.5 + sagPx * 2;
  const loCY = (Y_LO0 + Y_LO1) * 0.5 + sagPx * 1.4;

  const upD = `M${X0},${Y_UP0} Q${midX},${upCY.toFixed(1)} ${X1},${Y_UP1}`;
  const loD = `M${X0},${Y_LO0} Q${midX},${loCY.toFixed(1)} ${X1},${Y_LO1}`;
  ropeUpperBase.setAttribute('d', upD);
  ropeUpperBraid.setAttribute('d', upD);
  ropeLowerBase.setAttribute('d', loD);
  ropeLowerBraid.setAttribute('d', loD);

  // Braided rope ticks visibly travel leftward along upper span & rightward along lower return span
  const travelPx = p * 860;
  ropeUpperBraid.setAttribute('stroke-dashoffset', travelPx.toFixed(1));
  ropeLowerBraid.setAttribute('stroke-dashoffset', (-travelPx).toFixed(1));

  // Zinc pulleys turn counter-clockwise as upper rope pulls leftward, then still cleanly
  const wheelDeg = -p * 780;
  pulleyNearSpin.setAttribute('transform', `rotate(${wheelDeg.toFixed(1)})`);
  pulleyFarSpin.setAttribute('transform', `rotate(${(wheelDeg * 0.85).toFixed(1)})`);

  // Rotation arcs & hand-over-hand cue peak at mid-scroll
  const activeCue = smooth(0.14, 0.34, p) * (1 - smooth(0.72, 0.88, p));
  farWheelArcs.setAttribute('opacity', (activeCue * 0.85).toFixed(3));
  pullGuide.setAttribute('opacity', (activeCue * 0.92).toFixed(3));

  // Move each linen garment leftward along the catenary curve and drop into the woven willow basket
  let inBasket = 0;
  garmentSpecs.forEach((spec, idx) => {
    const node = garmentNodes[idx];
    // Effective position along line: shifts left by windT * 0.96 so all 4 enter basket cleanly before 100%
    const u = spec.u0 - windT * 0.96;

    if (u > 0.04) {
      const pt = quadPoint(X0, Y_UP0, midX, upCY, X1, Y_UP1, u);
      // Natural breeze billow + inertial drag skew as garments accelerate leftward!
      const breeze = Math.sin(p * 11 + idx * 1.9) * 3.5;
      const swayDeg = -(speedBell * 12) + breeze;
      node.setAttribute(
        'transform',
        `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)}) rotate(${swayDeg.toFixed(1)})`,
      );
      node.setAttribute('opacity', '1');
      foldEls[idx].setAttribute('opacity', '0');
    } else {
      // Drop smoothly off line into the willow basket at near post!
      const dropT = clamp01((0.04 - u) / 0.10);
      const dropX = lerp(X0 + 48, 256, dropT);
      const dropY = lerp(Y_UP0 + 10, 560, dropT);
      node.setAttribute(
        'transform',
        `translate(${dropX.toFixed(1)}, ${dropY.toFixed(1)}) scale(${(1 - dropT * 0.45).toFixed(2)})`,
      );
      node.setAttribute('opacity', (1 - smooth(0.25, 0.85, dropT)).toFixed(3));
      foldEls[idx].setAttribute('opacity', smooth(0.15, 0.75, dropT).toFixed(3));
      if (dropT > 0.25) inBasket++;
    }
  });

  // Excess figure-8 sage rope coils build neatly on wall cleat as garments arrive
  const coilCount = Math.round(p * 5);
  coilEls.forEach((c, i) => {
    c.setAttribute('opacity', smooth(0.18 + i * 0.14, 0.32 + i * 0.14, p).toFixed(3));
  });

  // Telemetry readouts
  mSag.textContent = `${Math.round(sagPx)} cm`;
  mRpm.textContent = `${Math.round(speedBell * 54)} rpm`;
  mCoils.textContent = `${coilCount} / 5`;
  mBasket.textContent = `${inBasket} / 4`;
  phasePct.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
  railFill.style.width = `${(p * 100).toFixed(1)}%`;

  let phaseIdx = 0;
  let label = 'Loaded & Sagging';
  if (p >= 0.22 && p < 0.82) {
    phaseIdx = 1;
    label = 'Pulling Hand Over Hand';
  } else if (p >= 0.82) {
    phaseIdx = 2;
    label = 'Wound & Stilled';
  }
  phaseName.textContent = label;
  stepEls.forEach((s, i) => s.classList.toggle('active', i === phaseIdx));
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  render(0);
} else {
  render(0);
  const proxy = { p: 0 };
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
