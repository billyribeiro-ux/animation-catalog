import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';
const SCRUB = 0.65;
const BENCH_COUNT = 5;

function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(node);
  return node;
}

// Curved stepped amphitheatre benches descending from upper ridge down to pit floor
const BENCH_DEFS = [
  {
    idx: 1,
    topY: 288,
    riserH: 48,
    leftX: 10,
    rightX: 1120,
    curveDepth: 48,
    treadDepth: 34,
    elev: '+42m',
  },
  {
    idx: 2,
    topY: 356,
    riserH: 52,
    leftX: 46,
    rightX: 1042,
    curveDepth: 56,
    treadDepth: 38,
    elev: '+33m',
  },
  {
    idx: 3,
    topY: 428,
    riserH: 54,
    leftX: 90,
    rightX: 964,
    curveDepth: 62,
    treadDepth: 42,
    elev: '+24m',
  },
  {
    idx: 4,
    topY: 500,
    riserH: 54,
    leftX: 138,
    rightX: 892,
    curveDepth: 66,
    treadDepth: 44,
    elev: '+15m',
  },
  {
    idx: 5,
    topY: 572,
    riserH: 52,
    leftX: 188,
    rightX: 822,
    curveDepth: 62,
    treadDepth: 46,
    elev: '+6m',
  },
];

function arcPoint(b, t, yOffset = 0) {
  // Smooth concave amphitheatre bow sweeping around the pit center
  const x = b.leftX + (b.rightX - b.leftX) * t;
  const bow = Math.sin(Math.PI * t) * b.curveDepth;
  const slopeTilt = (t - 0.5) * -14; // right rim slightly higher for isometric feel
  return { x, y: b.topY + bow + slopeTilt + yOffset };
}

function arcPath(b, yOffset = 0, steps = 28) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const p = arcPoint(b, i / steps, yOffset);
    pts.push(`${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
  }
  return pts.join(' ');
}

function bandPolygon(b, yTop, yBottom, steps = 24) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const p = arcPoint(b, i / steps, yTop);
    pts.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
  }
  for (let i = steps; i >= 0; i--) {
    const p = arcPoint(b, i / steps, yBottom);
    pts.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
  }
  return pts.join(' ');
}

// Build stepped amphitheatre benches
const amphG = document.getElementById('amphitheatre-layer');
const scoresG = document.getElementById('drill-scores-layer');
const planG = document.getElementById('plan-lines-layer');
const blocksG = document.getElementById('blocks-layer');

const benchGroups = [];
const scoreGroups = [];
const blockSets = [];

function drawStoneBlock(parent, x, y, w, h, d, tint = '#ece5d6') {
  const g = el('g', { class: 'stone-block' }, parent);
  // Subtle contact shadow
  el('polygon', {
    points: `${x - 4},${y + h + 2} ${x + w + 8},${y + h + 4} ${x + w + d + 6},${y + h - d * 0.35 + 4} ${x + d - 2},${y + h - d * 0.35 + 2}`,
    fill: 'rgba(28,32,36,0.2)',
  }, g);
  // Top face
  el('polygon', {
    points: `${x},${y} ${x + d},${y - d * 0.42} ${x + w + d},${y - d * 0.42} ${x + w},${y}`,
    fill: 'url(#block-top)',
    stroke: '#22292e',
    'stroke-width': 0.9,
  }, g);
  // Front face
  el('rect', {
    x,
    y,
    width: w,
    height: h,
    fill: tint,
    stroke: '#22292e',
    'stroke-width': 0.9,
  }, g);
  // Side shadow face
  el('polygon', {
    points: `${x + w},${y} ${x + w + d},${y - d * 0.42} ${x + w + d},${y + h - d * 0.42} ${x + w},${y + h}`,
    fill: '#aba08c',
    stroke: '#22292e',
    'stroke-width': 0.9,
  }, g);
  // Subtle bedding seam
  el('line', { x1: x, y1: y + h * 0.48, x2: x + w, y2: y + h * 0.48, stroke: 'rgba(92,84,70,0.38)', 'stroke-width': 0.7 }, g);
  return g;
}

BENCH_DEFS.forEach((b) => {
  const g = el('g', { id: `bench-${b.idx}` }, amphG);

  // Horizontal pale stone terrace tread
  el('polygon', {
    points: bandPolygon(b, -b.treadDepth, 0),
    fill: 'url(#bench-tread)',
    stroke: 'rgba(34,41,46,0.28)',
    'stroke-width': 1,
  }, g);

  // Curved vertical limestone riser wall
  el('polygon', {
    points: bandPolygon(b, 0, b.riserH),
    fill: b.idx % 2 === 0 ? 'url(#bench-riser-dark)' : 'url(#bench-riser)',
    stroke: '#353a3e',
    'stroke-width': 1,
  }, g);

  // Geological bedding strata across riser
  for (const frac of [0.32, 0.64, 0.84]) {
    el('path', {
      d: arcPath(b, b.riserH * frac),
      fill: 'none',
      stroke: frac === 0.64 ? 'rgba(98,86,68,0.42)' : 'rgba(255,250,238,0.35)',
      'stroke-width': frac === 0.64 ? 1.2 : 0.9,
    }, g);
  }

  // Vertical quarried drill-flute grooves etched into the cut stone face
  const flutes = 26 - b.idx * 2;
  for (let i = 1; i < flutes; i++) {
    const t = i / flutes;
    const pTop = arcPoint(b, t, 2);
    const pBot = arcPoint(b, t, b.riserH - 2);
    el('line', {
      x1: pTop.x,
      y1: pTop.y,
      x2: pBot.x,
      y2: pBot.y,
      stroke: i % 3 === 0 ? 'rgba(34,41,46,0.26)' : 'rgba(34,41,46,0.12)',
      'stroke-width': i % 3 === 0 ? 1.1 : 0.75,
    }, g);
  }

  // Subtle rim highlight line catching daylight
  el('path', {
    d: arcPath(b, 0),
    fill: 'none',
    stroke: 'rgba(255,252,244,0.68)',
    'stroke-width': 1.4,
  }, g);

  // Elevation tick label on far left curve
  const pLab = arcPoint(b, 0.04, -9);
  const label = el('text', { x: pLab.x + 4, y: pLab.y, class: 'svg-note', opacity: 0.72 }, g);
  label.textContent = `${b.elev}`;

  benchGroups.push(g);

  // Dotted engineering cut-plan indicator (visible early, fades as bench finishes)
  el('path', {
    d: arcPath(b, 0),
    fill: 'none',
    stroke: 'rgba(34,41,46,0.26)',
    'stroke-width': 1,
    'stroke-dasharray': '5 6',
  }, planG);

  // Vermilion active drill-score lines for each bench
  const sg = el('g', { id: `score-${b.idx}` }, scoresG);
  el('path', {
    d: arcPath(b, 0),
    fill: 'none',
    stroke: '#ce4528',
    'stroke-width': 2.2,
    'stroke-dasharray': '8 5',
  }, sg);
  const boreCount = 14 - b.idx;
  for (let i = 1; i < boreCount; i++) {
    const t = i / boreCount;
    const pTop = arcPoint(b, t, 0);
    const pBot = arcPoint(b, t, b.riserH);
    el('line', {
      x1: pTop.x,
      y1: pTop.y,
      x2: pBot.x,
      y2: pBot.y,
      stroke: '#ce4528',
      'stroke-width': 1.4,
      'stroke-dasharray': '4 3',
      opacity: 0.85,
    }, sg);
    el('circle', { cx: pTop.x, cy: pTop.y, r: 2.5, fill: '#ce4528' }, sg);
  }
  scoreGroups.push(sg);

  // Dressed limestone blocks resting or sliding free along each terrace floor
  const bg = el('g', { id: `blocks-${b.idx}` }, blocksG);
  const positions =
    b.idx === 1 ? [0.22, 0.34, 0.72] :
    b.idx === 2 ? [0.26, 0.42, 0.62, 0.78] :
    b.idx === 3 ? [0.20, 0.36, 0.56, 0.74] :
    b.idx === 4 ? [0.24, 0.44, 0.64] :
                  [0.28, 0.48, 0.68];

  const items = positions.map((t, k) => {
    const p = arcPoint(b, t, b.idx === 5 ? b.riserH - 28 : b.riserH - 18);
    const bw = 38 + ((k + b.idx) % 2) * 10;
    const bh = 18 + ((k * 3) % 2) * 4;
    const bd = 12;
    return drawStoneBlock(bg, p.x - bw / 2, p.y - bh, bw, bh, bd);
  });
  blockSets.push({ bg, items });
});

// Build intact hillside overburden layers that peel away from top to bottom across scroll!
// Each slice covers benches below it so at scroll=0 the hillside reads as a mostly uncut limestone mountain.
const overburdenG = document.getElementById('overburden-group');
const coverLayers = BENCH_DEFS.slice(1).map((b, i) => {
  // Covers from bench b's upper edge all the way down to bottom floor
  const g = el('g', { id: `cover-${b.idx}` }, overburdenG);
  const topY = b.topY - 38;
  const poly = [
    `-20,${topY + 32}`,
    `160,${topY - 12}`,
    `420,${topY + 18}`,
    `690,${topY + 14}`,
    `980,${topY - 10}`,
    `1300,${topY + 26}`,
    `1300,660`,
    `-20,660`,
  ].join(' ');
  el('polygon', {
    points: poly,
    fill: i % 2 === 0 ? 'url(#overburden-face)' : '#c7beac',
    stroke: 'rgba(60,54,46,0.22)',
    'stroke-width': 1,
  }, g);
  // Subtle undisturbed grassy scree contour stripes across intact slope
  el('path', {
    d: `M-20 ${topY + 38} Q260 ${topY - 4} 580 ${topY + 22} T1300 ${topY + 32}`,
    fill: 'none',
    stroke: '#6c7c57',
    'stroke-width': 8,
    opacity: 0.65,
  }, g);
  // Natural geological rock strata lines across intact face
  for (let s = 1; s <= 2; s++) {
    el('path', {
      d: `M-20 ${topY + 42 + s * 36} Q380 ${topY + 16 + s * 32} 760 ${topY + 48 + s * 34} T1300 ${topY + 36 + s * 36}`,
      fill: 'none',
      stroke: 'rgba(104,92,74,0.24)',
      'stroke-width': 1.2,
    }, g);
  }
  return g;
});

// Build steel lattice bracing inside crane mast
const mastG = document.getElementById('crane-mast');
for (let y = 294; y < 480; y += 24) {
  el('line', { x1: 938, y1: y, x2: 960, y2: y + 24, stroke: '#22292e', 'stroke-width': 1.4 }, mastG);
  el('line', { x1: 960, y1: y, x2: 938, y2: y + 24, stroke: '#22292e', 'stroke-width': 1.4 }, mastG);
  el('line', { x1: 938, y1: y + 24, x2: 960, y2: y + 24, stroke: '#22292e', 'stroke-width': 1.2 }, mastG);
}

// Build lattice boom jib along local negative X (points left out over quarry pit)
const BOOM_LEN = 390;
const PIVOT = { x: 949, y: 286 };
const boomG = document.getElementById('crane-boom');
const boomInner = el('g', { id: 'boom-inner' }, boomG);
// Upper & lower boom chords
el('line', { x1: 0, y1: -6, x2: -BOOM_LEN, y2: -3, stroke: '#cf841f', 'stroke-width': 3.5 }, boomInner);
el('line', { x1: 0, y1: 10, x2: -BOOM_LEN, y2: 3, stroke: '#cf841f', 'stroke-width': 3.5 }, boomInner);
// Lattice diagonals
const bays = 12;
for (let i = 0; i < bays; i++) {
  const x0 = -(i / bays) * BOOM_LEN;
  const x1 = -((i + 1) / bays) * BOOM_LEN;
  el('line', { x1: x0, y1: -5, x2: x1, y2: 6, stroke: '#22292e', 'stroke-width': 1.2 }, boomInner);
  el('line', { x1: x0, y1: 9, x2: x1, y2: -4, stroke: '#22292e', 'stroke-width': 1.2 }, boomInner);
}
// Stay cable from gantry peak to jib tip
el('line', { x1: 0, y1: -38, x2: -BOOM_LEN + 8, y2: -3, stroke: '#22292e', 'stroke-width': 1.3 }, boomInner);
// Tip sheave pulley
el('circle', { cx: -BOOM_LEN, cy: 0, r: 5.5, fill: '#22292e' }, boomInner);
el('circle', { cx: -BOOM_LEN, cy: 0, r: 2, fill: '#cf841f' }, boomInner);

// Dynamic gravity-correct crane positioning
const hoistG = document.getElementById('crane-hoist');
const hoistCable = document.getElementById('hoist-cable');
const hoistHook = document.getElementById('hoist-hook');
const suspendedBlock = document.getElementById('suspended-block');

const craneState = {
  angleDeg: 26,      // positive rotates left jib UP toward upper rim; negative swings DOWN toward pit road
  cableLen: 58,
  boomScaleX: 0.62,  // perspective foreshortening as crane slews horizontally across amphitheatre
  blockOpacity: 0,
};

function renderCrane() {
  const rad = (craneState.angleDeg * Math.PI) / 180;
  // Local tip is (-BOOM_LEN, 0); after horizontal slew scaleX + pitch angle:
  const localX = -BOOM_LEN * craneState.boomScaleX;
  const tipX = PIVOT.x + localX * Math.cos(rad);
  const tipY = PIVOT.y + localX * Math.sin(rad);

  boomG.setAttribute(
    'transform',
    `translate(${PIVOT.x}, ${PIVOT.y}) rotate(${craneState.angleDeg.toFixed(2)}) scale(${craneState.boomScaleX.toFixed(3)}, 1)`
  );

  // Hoist hangs straight down vertically from exact jib tip coordinates!
  hoistG.setAttribute('transform', `translate(${tipX.toFixed(1)}, ${tipY.toFixed(1)})`);
  hoistCable.setAttribute('y2', craneState.cableLen.toFixed(1));
  hoistHook.setAttribute('transform', `translate(0, ${craneState.cableLen.toFixed(1)})`);
  suspendedBlock.setAttribute('opacity', craneState.blockOpacity.toFixed(3));
}

// Readout elements
const statExcavated = document.getElementById('stat-excavated');
const statBenches = document.getElementById('stat-benches');
const statElev = document.getElementById('stat-elev');
const statLoad = document.getElementById('stat-load');
const phaseNum = document.getElementById('phase-num');
const phaseText = document.getElementById('phase-text');
const progressFill = document.getElementById('progress-fill');
const progressPct = document.getElementById('progress-pct');

function updateHUD(progress) {
  const pct = Math.round(progress * 100);
  progressFill.style.transform = `scaleX(${progress.toFixed(4)})`;
  progressPct.textContent = `${String(pct).padStart(2, '0')}%`;

  const excavated = Math.round(12 + progress * 88);
  const benchActive = Math.min(5, Math.max(1, Math.floor(1 + progress * 4.4)));
  const elev = Math.round(42 - progress * 36);
  const load = progress < 0.22 ? 0 : Math.round(gsap.utils.clamp(0, 32, (progress - 0.2) * 44));

  statExcavated.textContent = `${excavated}%`;
  statBenches.textContent = `${benchActive}/5`;
  statElev.textContent = `+${elev}m`;
  statLoad.textContent = `${load} t`;

  if (progress < 0.22) {
    phaseNum.textContent = 'Cut 01';
    phaseText.textContent = 'Upper rim scored for extraction';
  } else if (progress < 0.62) {
    phaseNum.textContent = 'Cut 03';
    phaseText.textContent = 'Terraces receding as blocks split free';
  } else {
    phaseNum.textContent = 'Cut 05';
    phaseText.textContent = 'Amphitheatre open, block swinging to road';
  }
}

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function setFinalPose() {
  coverLayers.forEach((g) => gsap.set(g, { opacity: 0, y: 120 }));
  scoreGroups.forEach((g) => gsap.set(g, { opacity: 0.12 }));
  gsap.set(planG, { opacity: 0 });
  blockSets.forEach(({ items }) => {
    items.forEach((item) => gsap.set(item, { opacity: 1, x: 0, y: 0 }));
  });
  craneState.angleDeg = -6;
  craneState.boomScaleX = 1.02;
  craneState.cableLen = 148;
  craneState.blockOpacity = 1;
  renderCrane();
  updateHUD(1);
}

if (prefersReduced) {
  setFinalPose();
} else {
  // Starting pose (Stop 0): mostly intact hillside, only Bench 1 cut & scored
  coverLayers.forEach((g) => gsap.set(g, { opacity: 1, y: 0 }));
  scoreGroups.forEach((g, idx) => gsap.set(g, { opacity: idx === 0 ? 1 : 0 }));
  gsap.set(planG, { opacity: 0.85 });
  blockSets.forEach(({ items }, idx) => {
    items.forEach((item) => gsap.set(item, { opacity: idx === 0 ? 1 : 0, y: idx === 0 ? 0 : -14 }));
  });
  craneState.angleDeg = 28;
  craneState.boomScaleX = 0.56;
  craneState.cableLen = 48;
  craneState.blockOpacity = 0;
  renderCrane();
  updateHUD(0);

  const tl = gsap.timeline({
    defaults: { ease: 'power2.inOut' },
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate: (self) => updateHUD(self.progress),
    },
  });

  // Fade dotted engineering plan as excavation becomes reality
  tl.to(planG, { opacity: 0, duration: 0.72, ease: 'none' }, 0.05);

  // Peel intact hillside overburden back step by step (exposes Benches 2, 3 before 0.5; Benches 4, 5 by 0.90)
  const peelWindows = [
    { start: 0.06, dur: 0.22 }, // reveals bench 2
    { start: 0.26, dur: 0.22 }, // reveals bench 3 (completed right at mid-stop!)
    { start: 0.52, dur: 0.20 }, // reveals bench 4
    { start: 0.70, dur: 0.20 }, // reveals bench 5 (full amphitheatre!)
  ];

  coverLayers.forEach((layer, i) => {
    const { start, dur } = peelWindows[i];
    tl.to(layer, { y: 120, opacity: 0, duration: dur, ease: 'power2.in' }, start);
  });

  // Score drill lines sharply on each bench right as it opens, then fade them slightly as stone is cut
  const scoreWindows = [
    { inAt: 0.0,  peak: 0.08, outAt: 0.26 },
    { inAt: 0.04, peak: 0.14, outAt: 0.36 },
    { inAt: 0.22, peak: 0.34, outAt: 0.58 },
    { inAt: 0.44, peak: 0.54, outAt: 0.78 },
    { inAt: 0.64, peak: 0.76, outAt: 0.94 },
  ];
  scoreGroups.forEach((sg, idx) => {
    const { inAt, peak, outAt } = scoreWindows[idx];
    if (idx > 0) {
      tl.to(sg, { opacity: 1, duration: 0.08 }, inAt);
    }
    tl.to(sg, { opacity: 0.14, duration: 0.14 }, outAt);
    // Keep bench 4 brightly scored near stop 0.5 for dynamic storytelling
    if (idx === 3) {
      tl.to(sg, { opacity: 0.95, duration: 0.05 }, peak - 0.05);
    }
  });

  // Split blocks separate smoothly onto each bench terrace after cut
  blockSets.forEach(({ items }, idx) => {
    if (idx === 0) return;
    const tStart = peelWindows[idx - 1].start + 0.08;
    tl.to(
      items,
      { opacity: 1, y: 0, duration: 0.14, stagger: 0.03, ease: 'power2.out' },
      tStart
    );
  });

  // Crane swings out dramatically across the amphitheatre, lowering a dressed block mid-air toward pit road
  tl.to(
    craneState,
    {
      angleDeg: 8,
      boomScaleX: 0.78,
      cableLen: 122,
      blockOpacity: 1,
      duration: 0.46,
      ease: 'power2.inOut',
      onUpdate: renderCrane,
    },
    0.08
  );

  tl.to(
    craneState,
    {
      angleDeg: -6,
      boomScaleX: 1.02,
      cableLen: 148,
      blockOpacity: 1,
      duration: 0.44,
      ease: 'power2.out',
      onUpdate: renderCrane,
    },
    0.54
  );

  window.addEventListener('resize', () => ScrollTrigger.refresh());
}
