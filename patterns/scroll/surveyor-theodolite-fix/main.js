import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent = null) => {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (parent) parent.appendChild(node);
  return node;
};

// Known benchmarks & target peaks on the vellum sheet
const PIVOT = { x: 216, y: 386 };
const LENS_DIST = 80;
const BM_A = { x: 600, y: 478 };
const BM_B = { x: 996, y: 466 };

const PEAKS = [
  { id: 'p0', name: 'WEST SPUR', elev: '1,488 m', x: 648, y: 266, epId: 'ep-0', facetId: 'facet-0', labelDx: 0, labelDy: -34, anchor: 'middle' },
  { id: 'p1', name: 'MT. ALDER', elev: '1,842 m', x: 842, y: 208, epId: 'ep-1', facetId: 'facet-1', labelDx: 0, labelDy: -32, anchor: 'middle' },
  { id: 'p2', name: 'EAST CRAG', elev: '1,695 m', x: 1068, y: 252, epId: 'ep-2', facetId: 'facet-2', labelDx: 0, labelDy: -32, anchor: 'middle' },
];

// Locked triangulation chords added progressively as peaks are fixed
const CHORDS = [
  { a: BM_A, b: PEAKS[0], label: '2.41 km', start: 0.24, end: 0.34 },
  { a: BM_B, b: PEAKS[0], label: '3.68 km', start: 0.26, end: 0.36 },
  { a: BM_A, b: PEAKS[1], label: '3.22 km', start: 0.50, end: 0.62 },
  { a: BM_B, b: PEAKS[1], label: '2.76 km', start: 0.52, end: 0.64 },
  { a: PEAKS[0], b: PEAKS[1], label: '1.94 km', start: 0.56, end: 0.66 },
  { a: BM_B, b: PEAKS[2], label: '2.18 km', start: 0.78, end: 0.90 },
  { a: PEAKS[1], b: PEAKS[2], label: '2.28 km', start: 0.80, end: 0.92 },
];

// Build subtle map graticule ticks
const mapGrid = document.getElementById('map-grid');
for (let x = 490; x <= 1190; x += 70) {
  el('line', { x1: x, y1: 158, x2: x, y2: 634 }, mapGrid);
}
for (let y = 200; y <= 610; y += 68) {
  el('line', { x1: 448, y1: y, x2: 1216, y2: y }, mapGrid);
}

// Build hand-drawn ridge contour ellipses around the three summits
const contours = document.getElementById('contours');
function contourBlob(cx, cy, rx, ry, rot, wobble, seed, opacity, width) {
  const pts = [];
  const steps = 32;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const mod = 1 + Math.sin(a * 3 + seed) * wobble + Math.cos(a * 5 - seed * 1.4) * (wobble * 0.55);
    const lx = Math.cos(a) * rx * mod;
    const ly = Math.sin(a) * ry * mod;
    const cr = Math.cos(rot);
    const sr = Math.sin(rot);
    pts.push([cx + lx * cr - ly * sr, cy + lx * sr + ly * cr]);
  }
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i <= steps; i++) {
    const p0 = pts[(i - 1) % steps];
    const p1 = pts[i % steps];
    const mx = ((p0[0] + p1[0]) * 0.5).toFixed(1);
    const my = ((p0[1] + p1[1]) * 0.5).toFixed(1);
    d += ` Q ${p0[0].toFixed(1)} ${p0[1].toFixed(1)} ${mx} ${my}`;
  }
  d += ' Z';
  el('path', { d, 'stroke-opacity': opacity, 'stroke-width': width }, contours);
}

// Sweeping master ridge contours
for (let i = 0; i < 4; i++) {
  contourBlob(846, 282, 330 - i * 48, 134 - i * 21, -0.05, 0.08, 0.7 + i * 0.4, 0.16 + i * 0.05, i === 0 ? 1.2 : 0.85);
}
// Peak 0 (West Spur)
for (let i = 0; i < 4; i++) {
  contourBlob(648, 266, 98 - i * 22, 62 - i * 13, -0.25, 0.12, 1.3 + i, 0.24 + i * 0.08, i === 3 ? 1.2 : 0.85);
}
// Peak 1 (Mt. Alder)
for (let i = 0; i < 5; i++) {
  contourBlob(842, 208, 114 - i * 21, 68 - i * 12, 0.08, 0.1, 2.4 + i, 0.25 + i * 0.08, i === 4 ? 1.25 : 0.85);
}
// Peak 2 (East Crag)
for (let i = 0; i < 4; i++) {
  contourBlob(1068, 252, 92 - i * 20, 60 - i * 13, 0.26, 0.11, 3.8 + i, 0.24 + i * 0.08, i === 3 ? 1.2 : 0.85);
}

// Azimuth protractor ticks around the theodolite
const azTicks = document.getElementById('az-ticks');
for (let deg = -32; deg <= 32; deg += 4) {
  const rad = (deg * Math.PI) / 180;
  const r0 = deg % 12 === 0 ? 105 : 111;
  const r1 = 116;
  el('line', {
    x1: (Math.cos(rad) * r0).toFixed(1),
    y1: (Math.sin(rad) * r0).toFixed(1),
    x2: (Math.cos(rad) * r1).toFixed(1),
    y2: (Math.sin(rad) * r1).toFixed(1),
    stroke: '#6b5c47',
    'stroke-width': deg % 12 === 0 ? '1.3' : '0.8',
    'stroke-opacity': '0.55',
  }, azTicks);
}

// Build locked network chords & distance labels
const netChords = document.getElementById('net-chords');
const chordLabels = document.getElementById('chord-labels');
const chordNodes = CHORDS.map((c) => {
  const len = Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y);
  const line = el('line', {
    x1: c.a.x,
    y1: c.a.y,
    x2: c.b.x,
    y2: c.b.y,
    stroke: '#b83226',
    'stroke-width': '1.6',
    'stroke-dasharray': len.toFixed(1),
    'stroke-dashoffset': len.toFixed(1),
  }, netChords);
  const mx = (c.a.x + c.b.x) * 0.5;
  const my = (c.a.y + c.b.y) * 0.5;
  const pill = el('g', { transform: `translate(${mx.toFixed(1)}, ${my.toFixed(1)})`, opacity: '0' }, chordLabels);
  el('rect', { x: -24, y: -8, width: 48, height: 15, rx: 2, fill: '#f7f1e3', 'fill-opacity': '0.92' }, pill);
  const txt = el('text', { y: 3, 'text-anchor': 'middle', 'font-size': '8.5', 'font-weight': '700', fill: '#942920' }, pill);
  txt.textContent = c.label;
  return { ...c, line, pill, len };
});

// Build peak markers
const peaksLayer = document.getElementById('peaks-layer');
const peakNodes = PEAKS.map((pk) => {
  const g = el('g', { transform: `translate(${pk.x}, ${pk.y})` }, peaksLayer);
  // Ghost unfixed circle
  const ghost = el('circle', {
    r: 10,
    fill: '#f7f1e3',
    stroke: '#6b5c47',
    'stroke-width': '1.3',
    'stroke-dasharray': '3 2.5',
  }, g);
  // Stamp ripple ring
  const pulse = el('circle', {
    r: 14,
    fill: 'none',
    stroke: '#b83226',
    'stroke-width': '1.8',
    opacity: '0',
  }, g);
  // Solid stamped survey triangle
  const tri = el('polygon', {
    points: '0,-13 12,9 -12,9',
    fill: '#b83226',
    stroke: '#f7f1e3',
    'stroke-width': '2',
    opacity: '0',
    transform: 'scale(1.6)',
  }, g);
  const centerDot = el('circle', { r: 2.3, fill: '#f7f1e3', opacity: '0' }, g);

  // Label banner strictly above summit dot (no overlap)
  const labelG = el('g', { transform: `translate(${pk.labelDx}, ${pk.labelDy})` }, g);
  const bg = el('rect', {
    x: -54,
    y: -15,
    width: 108,
    height: 24,
    rx: 2,
    fill: '#f7f1e3',
    'fill-opacity': '0.92',
    stroke: '#6b5c47',
    'stroke-width': '0.8',
  }, labelG);
  const nameTxt = el('text', {
    y: -4,
    'text-anchor': pk.anchor,
    'font-size': '8.8',
    'font-weight': '700',
    'letter-spacing': '0.09em',
    fill: '#4f4435',
  }, labelG);
  nameTxt.textContent = pk.name;
  const elevTxt = el('text', {
    y: 5.5,
    'text-anchor': pk.anchor,
    'font-size': '8',
    'font-weight': '600',
    fill: '#7e6e58',
  }, labelG);
  elevTxt.textContent = 'UNFIXED · ' + pk.elev;

  return {
    ...pk,
    g,
    ghost,
    pulse,
    tri,
    centerDot,
    bg,
    nameTxt,
    elevTxt,
    ep: document.getElementById(pk.epId),
    facet: document.getElementById(pk.facetId),
  };
});

// Element references
const telescope = document.getElementById('telescope');
const transitRay = document.getElementById('transit-ray');
const transitRayGlow = document.getElementById('transit-ray-glow');
const rayBma = document.getElementById('ray-bma');
const rayBmb = document.getElementById('ray-bmb');
const reticle = document.getElementById('reticle');
const sheetStamp = document.getElementById('sheet-stamp');
const vernierMarker = document.getElementById('vernier-marker');
const levelBubble = document.getElementById('level-bubble');
const elevActive = document.getElementById('elev-active');
const facetRidge0 = document.getElementById('facet-ridge-0');
const roAz = document.getElementById('ro-az');
const roFixed = document.getElementById('ro-fixed');
const roStatus = document.getElementById('ro-status');
const phaseCaption = document.getElementById('phase-caption');
const progressFill = document.getElementById('progress-fill');

const elevLen = elevActive.getTotalLength();
elevActive.style.strokeDasharray = elevLen.toFixed(1);
elevActive.style.strokeDashoffset = elevLen.toFixed(1);

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

// Waypoint interpolation for the optical sight target
const WAYPOINTS = [
  { p: 0.0, x: BM_A.x, y: BM_A.y, az: 42.6 },
  { p: 0.14, x: BM_A.x, y: BM_A.y, az: 42.6 },
  { p: 0.25, x: PEAKS[0].x, y: PEAKS[0].y, az: 58.2 },
  { p: 0.36, x: PEAKS[0].x, y: PEAKS[0].y, az: 58.2 },
  { p: 0.50, x: PEAKS[1].x, y: PEAKS[1].y, az: 67.4 },
  { p: 0.63, x: PEAKS[1].x, y: PEAKS[1].y, az: 67.4 },
  { p: 0.78, x: PEAKS[2].x, y: PEAKS[2].y, az: 94.2 },
  { p: 1.0, x: PEAKS[2].x, y: PEAKS[2].y, az: 94.2 },
];

function sampleTarget(p) {
  for (let i = 0; i < WAYPOINTS.length - 1; i++) {
    const w0 = WAYPOINTS[i];
    const w1 = WAYPOINTS[i + 1];
    if (p <= w1.p) {
      const t = smooth(w0.p, w1.p, p);
      return {
        x: lerp(w0.x, w1.x, t),
        y: lerp(w0.y, w1.y, t),
        az: lerp(w0.az, w1.az, t),
      };
    }
  }
  return WAYPOINTS[WAYPOINTS.length - 1];
}

function render(p) {
  const tgt = sampleTarget(p);

  // Rotate telescope barrel to point straight at active target
  const angleRad = Math.atan2(tgt.y - PIVOT.y, tgt.x - PIVOT.x);
  const angleDeg = (angleRad * 180) / Math.PI;
  telescope.setAttribute('transform', `translate(${PIVOT.x}, ${PIVOT.y}) rotate(${angleDeg.toFixed(2)})`);

  // Vernier indicator & tiny level bubble response
  vernierMarker.setAttribute('x', (213 + (p - 0.5) * 34).toFixed(1));
  levelBubble.setAttribute('x', (210 + Math.sin(p * Math.PI * 3) * 3.5).toFixed(1));

  // Lens world coordinate
  const lensX = PIVOT.x + Math.cos(angleRad) * LENS_DIST;
  const lensY = PIVOT.y + Math.sin(angleRad) * LENS_DIST;

  transitRay.setAttribute('x1', lensX.toFixed(1));
  transitRay.setAttribute('y1', lensY.toFixed(1));
  transitRay.setAttribute('x2', tgt.x.toFixed(1));
  transitRay.setAttribute('y2', tgt.y.toFixed(1));
  transitRayGlow.setAttribute('x1', lensX.toFixed(1));
  transitRayGlow.setAttribute('y1', lensY.toFixed(1));
  transitRayGlow.setAttribute('x2', tgt.x.toFixed(1));
  transitRayGlow.setAttribute('y2', tgt.y.toFixed(1));

  reticle.setAttribute('transform', `translate(${tgt.x.toFixed(1)}, ${tgt.y.toFixed(1)})`);

  // Benchmark converging rays activate once past base datum check
  const raysOp = smooth(0.14, 0.24, p);
  rayBma.setAttribute('x2', tgt.x.toFixed(1));
  rayBma.setAttribute('y2', tgt.y.toFixed(1));
  rayBma.setAttribute('opacity', raysOp.toFixed(2));
  rayBmb.setAttribute('x2', tgt.x.toFixed(1));
  rayBmb.setAttribute('y2', tgt.y.toFixed(1));
  rayBmb.setAttribute('opacity', raysOp.toFixed(2));

  // Draw locked network chords & chord distance tags
  for (const c of chordNodes) {
    const t = smooth(c.start, c.end, p);
    c.line.setAttribute('stroke-dashoffset', (c.len * (1 - t)).toFixed(1));
    c.pill.setAttribute('opacity', smooth(c.start + 0.04, c.end + 0.04, p).toFixed(2));
  }

  // Stamp peaks one by one
  const fixWindows = [
    [0.28, 0.36],
    [0.50, 0.59],
    [0.78, 0.88],
  ];
  let fixedCount = 0;
  peakNodes.forEach((pk, idx) => {
    const [a, b] = fixWindows[idx];
    const t = smooth(a, b, p);
    if (t > 0.72) fixedCount += 1;

    pk.tri.setAttribute('opacity', t.toFixed(2));
    pk.tri.setAttribute('transform', `scale(${lerp(1.75, 1.0, t).toFixed(2)})`);
    pk.centerDot.setAttribute('opacity', t.toFixed(2));
    pk.ghost.setAttribute('opacity', (1 - t).toFixed(2));

    // Ripple ring peaks mid-stamp
    const pulseT = clamp01((p - a) / 0.14);
    const pulseOp = pulseT > 0 && pulseT < 1 ? Math.sin(pulseT * Math.PI) * 0.9 : 0;
    pk.pulse.setAttribute('r', lerp(12, 34, pulseT).toFixed(1));
    pk.pulse.setAttribute('opacity', pulseOp.toFixed(2));

    // Label color flips to vermilion-charcoal once stamped
    if (t > 0.5) {
      pk.bg.setAttribute('stroke', '#b83226');
      pk.bg.setAttribute('stroke-width', '1.2');
      pk.nameTxt.setAttribute('fill', '#231e18');
      pk.elevTxt.setAttribute('fill', '#b83226');
      pk.elevTxt.textContent = 'FIXED · ' + pk.elev;
      pk.ep.setAttribute('fill', '#b83226');
      pk.ep.setAttribute('stroke', '#f7f1e3');
    } else {
      pk.bg.setAttribute('stroke', '#6b5c47');
      pk.bg.setAttribute('stroke-width', '0.8');
      pk.nameTxt.setAttribute('fill', '#4f4435');
      pk.elevTxt.setAttribute('fill', '#7e6e58');
      pk.elevTxt.textContent = 'UNFIXED · ' + pk.elev;
      pk.ep.setAttribute('fill', '#f7f1e3');
      pk.ep.setAttribute('stroke', '#6b5c47');
    }

    pk.facet.setAttribute('opacity', (t * 0.95).toFixed(2));
  });

  facetRidge0.setAttribute('opacity', smooth(0.55, 0.72, p).toFixed(2));

  // Elevation profile progress line
  elevActive.style.strokeDashoffset = (elevLen * (1 - smooth(0.16, 0.92, p))).toFixed(1);

  // Official stamp seals the completed sheet
  const stampT = smooth(0.86, 0.96, p);
  sheetStamp.setAttribute('opacity', stampT.toFixed(2));
  sheetStamp.setAttribute(
    'transform',
    `translate(1118, 562) rotate(-7) scale(${lerp(1.24, 1, stampT).toFixed(3)})`
  );

  // Readouts & phase bar
  roAz.textContent = `${tgt.az.toFixed(1).padStart(5, '0')}°`;
  roFixed.textContent = `${fixedCount} / 3`;
  if (p < 0.22) {
    roStatus.textContent = 'BASE SIGHT';
    phaseCaption.textContent = 'Stage 01 — Sighting datum benchmark BM-A';
  } else if (p < 0.44) {
    roStatus.textContent = 'WEST FIX';
    phaseCaption.textContent = 'Stage 02 — Converging sight lines lock West Spur';
  } else if (p < 0.72) {
    roStatus.textContent = 'CENTER FIX';
    phaseCaption.textContent = 'Stage 03 — Stamping Mt. Alder into the triangulation net';
  } else if (p < 0.92) {
    roStatus.textContent = 'EAST FIX';
    phaseCaption.textContent = 'Stage 04 — Closing East Crag across the baseline';
  } else {
    roStatus.textContent = 'VERIFIED';
    phaseCaption.textContent = 'Stage 05 — All three ridge summits locked onto Sheet IV';
  }
  progressFill.style.transform = `scaleX(${clamp01(p).toFixed(4)})`;
}

// Initial painted state
render(0);

const proxy = { p: 0 };
const mm = gsap.matchMedia();

mm.add('(prefers-reduced-motion: no-preference)', () => {
  const tween = gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => render(proxy.p),
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
      invalidateOnRefresh: true,
    },
  });
  return () => {
    tween.scrollTrigger?.kill();
    tween.kill();
  };
});

mm.add('(prefers-reduced-motion: reduce)', () => {
  const st = ScrollTrigger.create({
    trigger: '#track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => render(self.progress),
  });
  render(0.5);
  return () => st.kill();
});
