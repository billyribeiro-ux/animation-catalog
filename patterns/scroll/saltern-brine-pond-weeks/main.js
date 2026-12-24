import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';
const SCRUB = 0.6;
const WEEKS_TOTAL = 12;

function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(node);
  return node;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpHex(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const rr = Math.round(lerp(ar, br, t));
  const rg = Math.round(lerp(ag, bg, t));
  const rb = Math.round(lerp(ab, bb, t));
  return `#${((1 << 24) + (rr << 16) + (rg << 8) + rb).toString(16).slice(1)}`;
}

function sampleStops(colors, t) {
  const c = Math.max(0, Math.min(1, t));
  const seg = c * (colors.length - 1);
  const i = Math.min(colors.length - 2, Math.floor(seg));
  return lerpHex(colors[i], colors[i + 1], seg - i);
}

// 9 geometric evaporation pans filling 952x720 aerial frame with crisp angled causeway dykes
const PONDS = [
  // Top row — Intake & shallow warming pans
  {
    id: 'A1',
    kind: 'intake',
    pts: [[18, 18], [292, 18], [268, 224], [18, 240]],
    colors: ['#16666d', '#24878b', '#7b8c78', '#b76771', '#8e3b58'],
    crustScale: 0.65,
    ripples: true,
  },
  {
    id: 'A2',
    kind: 'concentrator',
    pts: [[312, 18], [608, 18], [588, 206], [288, 222]],
    colors: ['#1e7c82', '#3a9b99', '#c17d72', '#a84b67', '#7b2f4e'],
    crustScale: 0.9,
    ripples: true,
  },
  {
    id: 'B2',
    kind: 'concentrator',
    pts: [[628, 18], [934, 18], [934, 214], [608, 206]],
    colors: ['#268e91', '#5ca9a4', '#b96973', '#963b5a', '#6d2543'],
    crustScale: 1.0,
    ripples: true,
  },
  // Middle row — Deepening rose evaporators across the wide central causeway
  {
    id: 'B1',
    kind: 'concentrator',
    pts: [[18, 264], [264, 248], [248, 434], [18, 456]],
    colors: ['#208286', '#4c9c98', '#be6d72', '#a44a66', '#8a3855'],
    crustScale: 1.05,
    ripples: true,
  },
  {
    id: 'M1',
    kind: 'concentrator',
    pts: [[286, 246], [582, 232], [566, 422], [268, 434]],
    colors: ['#2e9998', '#68aba4', '#b65a6e', '#9c3c5b', '#d9c6cd'],
    crustScale: 1.15,
    ripples: true,
    raked: true,
  },
  {
    id: 'M2',
    kind: 'concentrator',
    pts: [[604, 232], [934, 238], [934, 432], [588, 422]],
    colors: ['#34a09e', '#8aa38c', '#c36b78', '#983d5b', '#812e4b'],
    crustScale: 1.05,
    ripples: true,
  },
  // Bottom row — Primary Crystallizer harvest pans (white gypsum beds & tall raked cones!)
  {
    id: 'C1',
    kind: 'crystallizer',
    pts: [[18, 488], [322, 464], [306, 702], [18, 702]],
    colors: ['#299294', '#63aaa5', '#bd6c77', '#d8c3cc', '#dfd3d8'],
    crustScale: 1.3,
    ripples: false,
    raked: true,
  },
  {
    id: 'C2',
    kind: 'crystallizer',
    pts: [[346, 462], [672, 456], [656, 702], [328, 702]],
    colors: ['#359ea0', '#7caaa0', '#b45c70', '#d2bcc6', '#dbd1d7'],
    crustScale: 1.38,
    ripples: false,
    raked: true,
  },
  {
    id: 'C3',
    kind: 'crystallizer',
    pts: [[696, 456], [934, 462], [934, 702], [678, 702]],
    colors: ['#2c9699', '#67a9a4', '#ac5368', '#a14864', '#b86c82'],
    crustScale: 1.25,
    ripples: false,
    raked: true,
  },
];

function polygonBounds(pts) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  return { minX, minY, maxX, maxY, cx, cy };
}

function ptsAttr(pts) {
  return pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
}

function insetPoly(pts, amount) {
  const { cx, cy } = polygonBounds(pts);
  return pts.map(([x, y]) => {
    const dx = x - cx;
    const dy = y - cy;
    const len = Math.hypot(dx, dy) || 1;
    const factor = Math.max(0.15, (len - amount) / len);
    return [cx + dx * factor, cy + dy * factor];
  });
}

// Slightly jittered crystalline salt crust polygon inside each pond edge
function crustPath(pts, seed, widthPx) {
  const inner = insetPoly(pts, widthPx);
  const segs = [];
  for (let i = 0; i < pts.length; i++) {
    const a = inner[i];
    const b = inner[(i + 1) % pts.length];
    const steps = 6;
    for (let s = 0; s < steps; s++) {
      const f = s / steps;
      const nx = lerp(a[0], b[0], f);
      const ny = lerp(a[1], b[1], f);
      const jitter = Math.sin(seed * 7.3 + i * 3.1 + s * 2.4) * (widthPx * 0.28);
      const dx = -(b[1] - a[1]);
      const dy = b[0] - a[0];
      const len = Math.hypot(dx, dy) || 1;
      segs.push([nx + (dx / len) * jitter, ny + (dy / len) * jitter]);
    }
  }
  const outer = ptsAttr(pts);
  const innerStr = segs.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  return `M ${outer.replace(/ /g, ' L ')} Z M ${innerStr.replace(/ /g, ' L ')} Z`;
}

// Build dyke berm contours & central causeway ridge highlight
const dykeG = document.getElementById('dyke-details');
el('line', { x1: 0, y1: 452, x2: 952, y2: 444, stroke: 'rgba(255,250,240,0.45)', 'stroke-width': 4 }, dykeG);
el('line', { x1: 0, y1: 460, x2: 952, y2: 452, stroke: 'rgba(116,102,82,0.28)', 'stroke-width': 2 }, dykeG);
el('line', { x1: 0, y1: 236, x2: 952, y2: 226, stroke: 'rgba(255,250,240,0.38)', 'stroke-width': 3 }, dykeG);

// Build pond layers
const pondsG = document.getElementById('ponds-layer');
const pondRefs = PONDS.map((p, idx) => {
  const g = el('g', { id: `pond-${p.id}` }, pondsG);
  const b = polygonBounds(p.pts);

  // Subtle recessed earthen berm shadow inside dyke perimeter
  const baseFill = el('polygon', {
    points: ptsAttr(p.pts),
    fill: p.colors[0],
    stroke: '#8a7a63',
    'stroke-width': 1.5,
  }, g);

  // Clip path for interior ripples, rakes, and inner crystalline crust
  const clipId = `clip-${p.id}`;
  const clip = el('clipPath', { id: clipId }, g);
  el('polygon', { points: ptsAttr(p.pts) }, clip);

  const innerG = el('g', { 'clip-path': `url(#${clipId})` }, g);

  // Smooth diagonal sheen gradient across brine (no vertical seam!)
  el('polygon', {
    points: ptsAttr(p.pts),
    fill: 'url(#pond-sheen)',
  }, innerG);

  // Aerial wind ripples (fade out as brine thickens into saturated rose & salt)
  const rippleG = el('g', { class: 'ripples', opacity: p.ripples ? 0.45 : 0.25 }, innerG);
  const rowCount = 7;
  for (let r = 1; r <= rowCount; r++) {
    const y = lerp(b.minY + 18, b.maxY - 18, r / (rowCount + 1));
    const waveOffset = (r % 2) * 28;
    el('path', {
      d: `M ${b.minX + waveOffset} ${y} Q ${b.cx} ${y - 7} ${b.maxX - waveOffset * 0.4} ${y + 3}`,
      fill: 'none',
      stroke: 'rgba(255,255,255,0.48)',
      'stroke-width': 1.2,
      'stroke-dasharray': r % 2 === 0 ? '26 18' : '38 22',
    }, rippleG);
  }

  // Parallel agricultural rake furrows inside crystallizers (emerge in final weeks!)
  const rakeG = el('g', { class: 'rake-furrows', opacity: 0 }, innerG);
  if (p.raked) {
    const count = 14;
    for (let i = 0; i < count; i++) {
      const y = lerp(b.minY + 12, b.maxY - 12, i / (count - 1));
      el('line', {
        x1: b.minX - 10,
        y1: y,
        x2: b.maxX + 10,
        y2: y - 10,
        stroke: i % 2 === 0 ? 'rgba(138,120,136,0.22)' : 'rgba(255,255,255,0.65)',
        'stroke-width': i % 2 === 0 ? 2.2 : 1.8,
      }, rakeG);
    }
  }

  // Salt crust edge collar growing inward from every dyke border
  const crustEl = el('path', {
    d: crustPath(p.pts, idx + 1, 14),
    fill: '#f7f4ef',
    'fill-rule': 'evenodd',
    opacity: 0,
  }, innerG);

  // Subtle crystalline specular flecks inside encrusted pans
  const crystalG = el('g', { class: 'crystals', opacity: 0 }, innerG);
  for (let c = 0; c < 14; c++) {
    const px = lerp(b.minX + 26, b.maxX - 26, ((c * 37 + idx * 19) % 100) / 100);
    const py = lerp(b.minY + 26, b.maxY - 26, ((c * 53 + idx * 29) % 100) / 100);
    const r = 1.6 + (c % 3) * 0.9;
    el('circle', { cx: px, cy: py, r, fill: '#ffffff', opacity: 0.72 }, crystalG);
  }

  return { p, idx, baseFill, rippleG, rakeG, crustEl, crystalG };
});

// Timber sluice gates & intake flow ticks (flow early, close for harvest)
const sluiceG = document.getElementById('sluice-layer');
const sluiceDefs = [
  { x: 292, y: 120, dir: 'right' },
  { x: 608, y: 112, dir: 'right' },
  { x: 146, y: 244, dir: 'down' },
  { x: 446, y: 230, dir: 'down' },
  { x: 762, y: 224, dir: 'down' },
  { x: 170, y: 468, dir: 'down' },
  { x: 492, y: 448, dir: 'down' },
];
const flowArrows = sluiceDefs.map((s) => {
  const g = el('g', { transform: `translate(${s.x}, ${s.y})` }, sluiceG);
  if (s.dir === 'right') {
    el('rect', { x: -12, y: -9, width: 24, height: 18, fill: '#6d5c49', stroke: '#2c251f', 'stroke-width': 0.9 }, g);
    el('line', { x1: 0, y1: -11, x2: 0, y2: 11, stroke: '#1b1817', 'stroke-width': 2.2 }, g);
    const arr = el('path', { d: 'M-18,0 L16,0 M10,-4 L17,0 L10,4', fill: 'none', stroke: '#d8f4f2', 'stroke-width': 1.8 }, g);
    return arr;
  } else {
    el('rect', { x: -9, y: -12, width: 18, height: 24, fill: '#6d5c49', stroke: '#2c251f', 'stroke-width': 0.9 }, g);
    el('line', { x1: -11, y1: 0, x2: 11, y2: 0, stroke: '#1b1817', 'stroke-width': 2.2 }, g);
    const arr = el('path', { d: 'M0,-18 L0,16 M-4,10 L0,17 L4,10', fill: 'none', stroke: '#d8f4f2', 'stroke-width': 1.8 }, g);
    return arr;
  }
});

// Parallel loader wheel tracks laid across central dyke causeway & crystallizers
const tracksG = document.getElementById('tracks-layer');
const trackCentral = el('g', { opacity: 0 }, tracksG);
el('path', { d: 'M -10 462 L 620 444', fill: 'none', stroke: 'rgba(255,255,255,0.52)', 'stroke-width': 3.5, 'stroke-dasharray': '10 6' }, trackCentral);
el('path', { d: 'M -10 474 L 620 456', fill: 'none', stroke: 'rgba(255,255,255,0.52)', 'stroke-width': 3.5, 'stroke-dasharray': '10 6' }, trackCentral);

const trackCryst = el('g', { opacity: 0 }, tracksG);
el('path', { d: 'M 402 464 C 406 530, 392 560, 412 612', fill: 'none', stroke: 'rgba(130,118,128,0.34)', 'stroke-width': 3, 'stroke-dasharray': '7 5' }, trackCryst);
el('path', { d: 'M 416 464 C 420 530, 406 560, 426 612', fill: 'none', stroke: 'rgba(130,118,128,0.34)', 'stroke-width': 3, 'stroke-dasharray': '7 5' }, trackCryst);

// Sculpted faceted gypsum-white salt cones (top-down aerial pyramids/cones with southeast shadows!)
const conesG = document.getElementById('cones-layer');
const CONE_DEFS = [
  { x: 162, y: 586, r: 52, delay: 0.62 },
  { x: 244, y: 634, r: 38, delay: 0.68 },
  { x: 468, y: 572, r: 62, delay: 0.58 },
  { x: 576, y: 618, r: 46, delay: 0.64 },
  { x: 398, y: 650, r: 36, delay: 0.72 },
  { x: 786, y: 572, r: 42, delay: 0.70 },
  { x: 432, y: 332, r: 38, delay: 0.74 },
];

const coneNodes = CONE_DEFS.map((c) => {
  const g = el('g', { transform: `translate(${c.x}, ${c.y})`, opacity: 0 }, conesG);
  const inner = el('g', { class: 'cone-body' }, g);

  // Elongated directional aerial shadow stretching southeast across the bruised pink / white floor
  el('ellipse', {
    cx: c.r * 0.42,
    cy: c.r * 0.34,
    rx: c.r * 1.15,
    ry: c.r * 0.88,
    fill: 'rgba(72,34,54,0.28)',
    transform: 'rotate(18)',
  }, inner);

  // Faceted octagonal gypsum cone base so overhead shading reads crisp & sculptural!
  const apexX = -c.r * 0.14;
  const apexY = -c.r * 0.16;
  const ring = [];
  const sides = 8;
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 - Math.PI * 0.75;
    ring.push([Math.cos(a) * c.r, Math.sin(a) * c.r]);
  }
  const facetFills = [
    '#ffffff', // NW sunlit crest
    '#f6f3ed',
    '#eae5dd',
    '#d6cfd9',
    '#bab1c4', // SE cool violet shadow
    '#c6becd',
    '#dcd7e0',
    '#f2efe9',
  ];
  for (let i = 0; i < sides; i++) {
    const p1 = ring[i];
    const p2 = ring[(i + 1) % sides];
    el('polygon', {
      points: `${apexX.toFixed(1)},${apexY.toFixed(1)} ${p1[0].toFixed(1)},${p1[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`,
      fill: facetFills[i],
      stroke: 'rgba(130,120,136,0.25)',
      'stroke-width': 0.55,
    }, inner);
  }
  // Tiny sunlit crest highlight dot
  el('circle', { cx: apexX, cy: apexY, r: Math.max(2.5, c.r * 0.09), fill: '#ffffff' }, inner);
  return { c, g, inner };
});

// Articulated overhead loader silhouettes
const loadersG = document.getElementById('loaders-layer');
function createLoader(id, color = '#df9a2c') {
  const g = el('g', { id }, loadersG);
  // Shadow
  el('rect', { x: -21, y: -11, width: 46, height: 28, rx: 4, fill: 'rgba(30,22,26,0.28)' }, g);
  // Four wide chunky tires
  for (const [tx, ty] of [[-16, -14], [4, -14], [-16, 8], [4, 8]]) {
    el('rect', { x: tx, y: ty, width: 10, height: 6, rx: 1, fill: '#222021' }, g);
  }
  // Rear engine deck
  el('rect', { x: -20, y: -9, width: 22, height: 18, rx: 2, fill: color, stroke: '#1b1817', 'stroke-width': 1 }, g);
  // Dark cab roof
  el('rect', { x: -4, y: -7.5, width: 13, height: 15, rx: 1.5, fill: '#353132', stroke: '#1b1817', 'stroke-width': 0.9 }, g);
  // Loader lift arms
  el('line', { x1: 8, y1: -6, x2: 23, y2: -8, stroke: '#1b1817', 'stroke-width': 2.2 }, g);
  el('line', { x1: 8, y1: 6, x2: 23, y2: 8, stroke: '#1b1817', 'stroke-width': 2.2 }, g);
  // Wide front scoop bucket loaded with white salt!
  el('rect', { x: 20, y: -13, width: 9, height: 26, rx: 1, fill: '#5b5657', stroke: '#1b1817', 'stroke-width': 1 }, g);
  el('rect', { x: 23, y: -10, width: 5, height: 20, rx: 1, fill: '#f7f4ef' }, g);
  return g;
}

const loader1 = createLoader('loader-1', '#e09a2f');
const loader2 = createLoader('loader-2', '#c74c3c');

// HUD elements
const kicker = document.getElementById('kicker');
const stageTag = document.getElementById('stage-tag');
const stageTitle = document.getElementById('stage-title');
const spectrumMarker = document.getElementById('spectrum-marker');
const statWeek = document.getElementById('stat-week');
const statSalinity = document.getElementById('stat-salinity');
const statCrust = document.getElementById('stat-crust');
const timelineFill = document.getElementById('timeline-fill');

function renderWeek(progress) {
  const week = Math.max(1, Math.min(WEEKS_TOTAL, Math.round(1 + progress * (WEEKS_TOTAL - 1))));
  const salinity = Math.round(35 + progress * 275);
  const crustPct = Math.round(Math.pow(progress, 0.9) * 94);

  statWeek.textContent = String(week).padStart(2, '0');
  statSalinity.textContent = String(salinity);
  statCrust.textContent = String(crustPct);
  spectrumMarker.style.left = `${(progress * 100).toFixed(1)}%`;
  timelineFill.style.transform = `scaleX(${progress.toFixed(4)})`;

  if (progress < 0.28) {
    kicker.style.color = '#1d7e83';
    stageTag.style.color = '#1d7e83';
    stageTag.textContent = `Week ${String(week).padStart(2, '0')} · Intake`;
    stageTitle.textContent = 'Mineral teal shallows settle across the grid';
  } else if (progress < 0.72) {
    kicker.style.color = '#9b3d57';
    stageTag.style.color = '#9b3d57';
    stageTag.textContent = `Week ${String(week).padStart(2, '0')} · Bloom`;
    stageTitle.textContent = 'Rose brine thickens as crust rims each dyke';
  } else {
    kicker.style.color = '#7b2e4d';
    stageTag.style.color = '#7b2e4d';
    stageTag.textContent = `Week ${String(week).padStart(2, '0')} · Harvest`;
    stageTitle.textContent = 'White gypsum cones stand raked high for lift';
  }

  // Update every geometric pond color field, ripple fade, salt crust border, & rake furrows
  pondRefs.forEach(({ p, idx, baseFill, rippleG, rakeG, crustEl, crystalG }) => {
    baseFill.setAttribute('fill', sampleStops(p.colors, progress));

    // Ripples fade gently as water concentrates to dense slurry & solid crust
    const rippleOpacity = Math.max(0, (p.ripples ? 0.5 : 0.3) * (1 - progress * 1.15));
    rippleG.setAttribute('opacity', rippleOpacity.toFixed(3));

    // Crystalline gypsum crust collar expands dramatically from 0px -> wide crust!
    const crustStart = p.kind === 'crystallizer' ? 0.14 : 0.22;
    const crustProgress = Math.max(0, Math.min(1, (progress - crustStart) / 0.72));
    const borderPx = (4 + crustProgress * 26) * p.crustScale;
    if (crustProgress > 0.01) {
      crustEl.setAttribute('d', crustPath(p.pts, idx + 1, borderPx));
      crustEl.setAttribute('opacity', Math.min(0.98, 0.42 + crustProgress * 0.72).toFixed(3));
    } else {
      crustEl.setAttribute('opacity', '0');
    }

    // Specular salt sparkle flecks appear mid-to-late
    const crystOpacity = Math.max(0, (progress - 0.35) / 0.55) * (p.kind === 'crystallizer' ? 0.9 : 0.45);
    crystalG.setAttribute('opacity', Math.min(1, crystOpacity).toFixed(3));

    // Rake furrows emerge across crystallizers in last third
    if (p.raked) {
      const rakeOp = Math.max(0, (progress - 0.58) / 0.32);
      rakeG.setAttribute('opacity', Math.min(0.95, rakeOp).toFixed(3));
    }
  });

  // Sluice flow arrows disappear once pans close off to concentrate
  const flowOp = Math.max(0, 1 - progress * 1.8);
  flowArrows.forEach((arr) => arr.setAttribute('opacity', flowOp.toFixed(3)));

  // Wheel tracks appear as loaders cross the dyke causeway
  trackCentral.setAttribute('opacity', Math.max(0, Math.min(0.9, (progress - 0.22) * 2.4)).toFixed(3));
  trackCryst.setAttribute('opacity', Math.max(0, Math.min(0.85, (progress - 0.58) * 2.8)).toFixed(3));

  // Salt cones grow boldly from flat raked beds into crisp high white pyramids
  coneNodes.forEach(({ c, g, inner }) => {
    const local = Math.max(0, Math.min(1, (progress - c.delay) / (0.98 - c.delay)));
    const eased = local * local * (3 - 2 * local);
    g.setAttribute('opacity', Math.min(1, local * 2.1).toFixed(3));
    const scale = 0.28 + eased * 0.72;
    inner.setAttribute('transform', `scale(${scale.toFixed(3)})`);
  });

  // Articulated loaders cross the central dyke at mid-scroll, then position beside the white cones!
  const l1x = lerp(62, 646, Math.min(1, progress * 1.38));
  const l1y = lerp(474, 444, Math.min(1, progress * 1.25));
  const l1Rot = progress < 0.72 ? -3 : 62;
  const l1EndX = progress > 0.72 ? lerp(l1x, 512, (progress - 0.72) / 0.28) : l1x;
  const l1EndY = progress > 0.72 ? lerp(l1y, 502, (progress - 0.72) / 0.28) : l1y;
  loader1.setAttribute('transform', `translate(${l1EndX.toFixed(1)}, ${l1EndY.toFixed(1)}) rotate(${l1Rot.toFixed(1)})`);
  loader1.setAttribute('opacity', Math.max(0, Math.min(1, (progress - 0.14) * 5)).toFixed(3));

  const l2x = lerp(-40, 392, Math.min(1, progress * 1.28));
  const l2y = lerp(468, 456, Math.min(1, progress * 1.15));
  const l2Rot = progress < 0.64 ? -2 : 84;
  const l2EndX = progress > 0.64 ? lerp(l2x, 382, (progress - 0.64) / 0.36) : l2x;
  const l2EndY = progress > 0.64 ? lerp(l2y, 588, (progress - 0.64) / 0.36) : l2y;
  loader2.setAttribute('transform', `translate(${l2EndX.toFixed(1)}, ${l2EndY.toFixed(1)}) rotate(${l2Rot.toFixed(1)})`);
  loader2.setAttribute('opacity', Math.max(0, Math.min(1, (progress - 0.26) * 4.5)).toFixed(3));
}

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (prefersReduced) {
  renderWeek(1);
} else {
  const state = { p: 0 };
  renderWeek(0);

  gsap.to(state, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => renderWeek(state.p),
  });

  window.addEventListener('resize', () => ScrollTrigger.refresh());
}
