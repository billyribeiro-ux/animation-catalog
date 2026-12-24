import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';
const CX = 430;
const BASE_Y = 646;

const SCRUB = 0.6;
const TIER_COUNT = 5;

const TIER_SPECS = [
  { level: 1, label: 'I',   height: 98, wallW: 250, bracketBandH: 20, eaveSpan: 416, roofH: 30, dip: 10, lift: 22, elev: '+6.2m',  joints: 44,  cantilever: 1.4, spanLabel: '12.4 m' },
  { level: 2, label: 'II',  height: 82, wallW: 212, bracketBandH: 18, eaveSpan: 360, roofH: 26, dip: 9,  lift: 20, elev: '+12.0m', joints: 84,  cantilever: 1.9, spanLabel: '10.8 m' },
  { level: 3, label: 'III', height: 74, wallW: 178, bracketBandH: 16, eaveSpan: 310, roofH: 24, dip: 8,  lift: 18, elev: '+17.4m', joints: 128, cantilever: 2.4, spanLabel: '9.3 m' },
  { level: 4, label: 'IV',  height: 66, wallW: 146, bracketBandH: 15, eaveSpan: 264, roofH: 22, dip: 7,  lift: 16, elev: '+22.2m', joints: 170, cantilever: 2.9, spanLabel: '7.9 m' },
  { level: 5, label: 'V',   height: 58, wallW: 118, bracketBandH: 14, eaveSpan: 226, roofH: 34, dip: 10, lift: 18, elev: '+26.8m', joints: 216, cantilever: 3.4, spanLabel: '6.8 m' },
];

function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(node);
  return node;
}

// Compute vertical stacking coordinates bottom-up
const PLINTH_H = 38;
let cursorY = BASE_Y - PLINTH_H;
for (const t of TIER_SPECS) {
  t.bottomY = cursorY;
  t.wallH = t.height - t.bracketBandH - 12;
  t.wallTopY = cursorY - t.wallH;
  t.bracketBottomY = t.wallTopY;
  t.bracketTopY = t.bracketBottomY - t.bracketBandH;
  t.eaveBaseY = t.bracketTopY + 3;
  cursorY = t.eaveBaseY - Math.round(t.roofH * 0.56);
  t.roofCapY = t.eaveBaseY - t.roofH;
}
const SPIRE_BASE_Y = TIER_SPECS[4].roofCapY + 6;

function buildPlinth() {
  const g = document.getElementById('plinth-layer');
  // Broad stepped stone terrace (sumeru base)
  el('rect', { x: CX - 198, y: BASE_Y - 12, width: 396, height: 12, fill: '#9f9585', stroke: '#181412', 'stroke-width': 1 }, g);
  el('rect', { x: CX - 178, y: BASE_Y - 25, width: 356, height: 13, fill: 'url(#stone-plinth)', stroke: '#181412', 'stroke-width': 1 }, g);
  el('rect', { x: CX - 158, y: BASE_Y - 38, width: 316, height: 13, fill: '#d6cec0', stroke: '#181412', 'stroke-width': 1 }, g);

  // Carved panel dividers along plinth
  for (let i = -4; i <= 4; i++) {
    const px = CX + i * 34;
    el('line', { x1: px, y1: BASE_Y - 25, x2: px, y2: BASE_Y - 12, stroke: 'rgba(24,20,18,0.28)', 'stroke-width': 0.9 }, g);
  }
  // Balustrade posts
  for (let i = -6; i <= 6; i++) {
    const bx = CX + i * 25;
    if (Math.abs(i) < 2) continue;
    el('rect', { x: bx - 2.5, y: BASE_Y - 45, width: 5, height: 7, fill: '#e0d8ca', stroke: '#181412', 'stroke-width': 0.7 }, g);
  }
  // Center entrance stairs
  el('polygon', { points: `${CX - 32},${BASE_Y - 38} ${CX + 32},${BASE_Y - 38} ${CX + 46},${BASE_Y} ${CX - 46},${BASE_Y}`, fill: '#c8bfb0', stroke: '#181412', 'stroke-width': 1 }, g);
  for (let s = 1; s <= 5; s++) {
    const sy = BASE_Y - 38 + s * 6.5;
    const hw = 32 + s * 2.2;
    el('line', { x1: CX - hw, y1: sy, x2: CX + hw, y2: sy, stroke: 'rgba(24,20,18,0.34)', 'stroke-width': 0.8 }, g);
  }
  // Side stone cheek walls
  el('line', { x1: CX - 32, y1: BASE_Y - 38, x2: CX - 46, y2: BASE_Y, stroke: '#181412', 'stroke-width': 1.4 }, g);
  el('line', { x1: CX + 32, y1: BASE_Y - 38, x2: CX + 46, y2: BASE_Y, stroke: '#181412', 'stroke-width': 1.4 }, g);
}

function buildDatumLines() {
  const datumG = document.getElementById('datum-lines');
  const ghostG = document.getElementById('ghost-guides');

  // Ground datum
  el('line', { x1: 690, y1: BASE_Y, x2: 760, y2: BASE_Y, stroke: 'rgba(24,20,18,0.2)', 'stroke-width': 0.8 }, datumG);
  const gText = el('text', { x: 766, y: BASE_Y + 3, class: 'datum-val' }, datumG);
  gText.textContent = '+0.0m';

  for (const t of TIER_SPECS) {
    const y = t.eaveBaseY;
    el('line', { x1: CX + t.eaveSpan / 2 + 18, y1: y, x2: 758, y2: y, stroke: 'rgba(24,20,18,0.14)', 'stroke-width': 0.8, 'stroke-dasharray': '2 4' }, datumG);
    const tx = el('text', { x: 766, y: y + 3, class: 'datum-val' }, datumG);
    tx.textContent = t.elev;

    // Subtle elevation ghost for unstacked stories
    if (t.level > 1) {
      el('rect', {
        x: CX - t.wallW / 2,
        y: t.wallTopY,
        width: t.wallW,
        height: t.wallH,
        fill: 'none',
        stroke: 'rgba(24,20,18,0.22)',
        'stroke-width': 0.8,
        'stroke-dasharray': '3 4',
      }, ghostG);
      el('line', {
        x1: CX - t.eaveSpan / 2,
        y1: t.eaveBaseY,
        x2: CX + t.eaveSpan / 2,
        y2: t.eaveBaseY,
        stroke: 'rgba(24,20,18,0.22)',
        'stroke-width': 0.8,
        'stroke-dasharray': '3 4',
      }, ghostG);
    }
  }
}

function addDougongCluster(parent, cx, bottomY, bandH, direction = 0, scale = 1) {
  // direction: -1 left cantilever, 0 inner bay, +1 right cantilever
  const g = el('g', { class: 'dougong-cluster' }, parent);
  const w1 = 10 * scale;
  const h1 = bandH * 0.34;
  const w2 = (direction === 0 ? 18 : 26) * scale;
  const h2 = bandH * 0.28;
  const w3 = (direction === 0 ? 28 : 42) * scale;
  const h3 = bandH * 0.32;
  const shift2 = direction * 6 * scale;
  const shift3 = direction * 14 * scale;

  // Base cap block (ludou)
  el('polygon', {
    points: `${cx - w1 * 0.5},${bottomY} ${cx + w1 * 0.5},${bottomY} ${cx + w1 * 0.65},${bottomY - h1} ${cx - w1 * 0.65},${bottomY - h1}`,
    fill: '#d54430',
    stroke: '#181412',
    'stroke-width': 0.9,
  }, g);

  // First horizontal arm (huagong)
  el('rect', {
    x: cx - w2 * 0.5 + shift2,
    y: bottomY - h1 - h2,
    width: w2,
    height: h2,
    fill: '#3e2e24',
    stroke: '#181412',
    'stroke-width': 0.85,
  }, g);

  // Intermediate bearing blocks (sandou)
  for (const off of [-0.36, 0, 0.36]) {
    el('rect', {
      x: cx + shift2 + off * w2 - 2.2 * scale,
      y: bottomY - h1 - h2 - h1 * 0.52,
      width: 4.4 * scale,
      height: h1 * 0.52,
      fill: '#b78a35',
      stroke: '#181412',
      'stroke-width': 0.65,
    }, g);
  }

  // Outer cantilevered arm + angled ang lever protruding visibly past wall line
  const topY = bottomY - bandH;
  el('rect', {
    x: cx - w3 * 0.5 + shift3,
    y: topY,
    width: w3,
    height: h3,
    fill: '#c33624',
    stroke: '#181412',
    'stroke-width': 0.9,
  }, g);

  if (direction !== 0) {
    // Diagonal ang lever tail protruding far under the flying eave
    const tipX = cx + direction * (w3 * 0.72 + 16 * scale);
    const rootX = cx - direction * 4 * scale;
    el('polygon', {
      points: `${rootX},${bottomY - h1 * 0.5} ${tipX},${topY - 3} ${tipX},${topY + 4.5} ${rootX},${bottomY - h1 * 0.5 + 5}`,
      fill: '#e3d5bf',
      stroke: '#181412',
      'stroke-width': 0.85,
    }, g);
  }
  return g;
}

function buildTier(spec) {
  const tierG = el('g', { id: `tier-${spec.level}`, class: 'pagoda-tier' }, document.getElementById('tiers-layer'));

  const halfW = spec.wallW / 2;
  const halfEave = spec.eaveSpan / 2;

  // 1. Core wall & timber columns
  const wallG = el('g', { class: 'tier-wall' }, tierG);

  // Subtle shadow strip from upper eaves overhang
  el('rect', {
    x: CX - halfW,
    y: spec.wallTopY,
    width: spec.wallW,
    height: spec.wallH,
    fill: 'url(#cinnabar-wall)',
    stroke: '#181412',
    'stroke-width': 1.2,
  }, wallG);

  // Recessed shadow directly under bracket band
  el('rect', {
    x: CX - halfW,
    y: spec.wallTopY,
    width: spec.wallW,
    height: 11,
    fill: 'rgba(24,20,18,0.32)',
  }, wallG);

  // Timber bays (3 bays per face)
  const bayCount = 3;
  const bayW = spec.wallW / bayCount;
  for (let i = 0; i < bayCount; i++) {
    const bx = CX - halfW + i * bayW;
    // Recessed lattice door / window panels
    const insetX = bx + bayW * 0.16;
    const insetW = bayW * 0.68;
    const insetY = spec.wallTopY + 14;
    const insetH = spec.wallH - (i === 1 ? 14 : 20);
    el('rect', {
      x: insetX,
      y: insetY,
      width: insetW,
      height: insetH,
      fill: i === 1 ? '#201815' : '#531a13',
      stroke: '#181412',
      'stroke-width': 0.9,
    }, wallG);

    // Fine gold-ink lattice mullion bars
    const midX = insetX + insetW / 2;
    el('line', { x1: midX, y1: insetY, x2: midX, y2: insetY + insetH, stroke: i === 1 ? '#c9a054' : 'rgba(242,236,224,0.38)', 'stroke-width': 0.75 }, wallG);
    for (let r = 1; r <= 3; r++) {
      const ry = insetY + (insetH / 4) * r;
      el('line', { x1: insetX, y1: ry, x2: insetX + insetW, y2: ry, stroke: i === 1 ? 'rgba(201,160,84,0.6)' : 'rgba(242,236,224,0.28)', 'stroke-width': 0.65 }, wallG);
    }

    // Center arched lintel plaque on top tier & bottom tier
    if (i === 1 && (spec.level === 1 || spec.level === 3 || spec.level === 5)) {
      el('rect', {
        x: CX - 16,
        y: spec.wallTopY + 3,
        width: 32,
        height: 9,
        fill: '#181412',
        stroke: '#b78a35',
        'stroke-width': 0.9,
      }, wallG);
    }
  }

  // Round vertical columns (zhu) slightly projecting
  for (let i = 0; i <= bayCount; i++) {
    const colX = CX - halfW + i * bayW;
    el('rect', {
      x: colX - 4.5,
      y: spec.wallTopY,
      width: 9,
      height: spec.wallH,
      fill: '#9f2518',
      stroke: '#181412',
      'stroke-width': 1,
    }, wallG);
    // Column highlight
    el('line', { x1: colX - 1.5, y1: spec.wallTopY + 1, x2: colX - 1.5, y2: spec.bottomY - 1, stroke: 'rgba(255,214,180,0.26)', 'stroke-width': 1.2 }, wallG);
  }

  // Horizontal architrave lintel beam (lan'e) extending slightly past corner columns
  el('rect', {
    x: CX - halfW - 10,
    y: spec.wallTopY - 3.5,
    width: spec.wallW + 20,
    height: 7,
    fill: '#3e2e24',
    stroke: '#181412',
    'stroke-width': 1,
  }, wallG);

  // Subtle gold collar trim on lower edge of wall
  el('rect', {
    x: CX - halfW - 4,
    y: spec.bottomY - 4,
    width: spec.wallW + 8,
    height: 4,
    fill: '#b78a35',
    stroke: '#181412',
    'stroke-width': 0.8,
  }, wallG);

  // 2. Dougong interlocking bracket band (left & right groups animated outward!)
  const bracketG = el('g', { class: 'tier-brackets' }, tierG);
  const bracketLeftG = el('g', { class: 'bracket-left' }, bracketG);
  const bracketRightG = el('g', { class: 'bracket-right' }, bracketG);
  const bracketMidG = el('g', { class: 'bracket-mid' }, bracketG);

  const scale = 1 - (spec.level - 1) * 0.08;
  // Dark structural backing beam inside wall width
  el('rect', {
    x: CX - halfW,
    y: spec.bracketTopY + 4,
    width: spec.wallW,
    height: spec.bracketBandH - 4,
    fill: '#2b1e19',
    stroke: '#181412',
    'stroke-width': 0.8,
  }, bracketMidG);

  // Inner column-top and inter-columnar clusters
  const innerCount = spec.level <= 2 ? 5 : 4;
  for (let i = 0; i < innerCount; i++) {
    const px = CX - halfW * 0.72 + (i / (innerCount - 1)) * (halfW * 1.44);
    addDougongCluster(bracketMidG, px, spec.bracketBottomY, spec.bracketBandH, 0, scale * 0.9);
  }

  // Dramatic cantilevered corner clusters projecting visibly past the wall line!
  addDougongCluster(bracketLeftG, CX - halfW - 2, spec.bracketBottomY, spec.bracketBandH, -1, scale);
  addDougongCluster(bracketRightG, CX + halfW + 2, spec.bracketBottomY, spec.bracketBandH, 1, scale);

  // 3. Swept flying eaves (scaleX + lift animation flips them outward!)
  const eaveG = el('g', { class: 'tier-eave', style: `transform-origin: ${CX}px ${spec.eaveBaseY}px` }, tierG);

  const tipY = spec.eaveBaseY - spec.lift;
  const topW = spec.level === 5 ? 24 : spec.wallW * 0.62;
  const topHalf = topW / 2;
  const ridgeY = spec.roofCapY;

  // Exposed white rafter tails (chuan) running underneath eave slope
  const rafterCount = Math.max(10, Math.round(spec.eaveSpan / 22));
  for (let i = 0; i <= rafterCount; i++) {
    const t = i / rafterCount;
    const rx = CX - halfEave * 0.92 + t * spec.eaveSpan * 0.92;
    const curve = Math.pow(Math.abs(t - 0.5) * 2, 2.2);
    const ry = spec.eaveBaseY + 2 - curve * spec.lift * 0.75;
    el('rect', {
      x: rx - 1.8,
      y: ry - 1,
      width: 3.6,
      height: 5.5,
      fill: '#ebe2d2',
      stroke: '#181412',
      'stroke-width': 0.55,
    }, eaveG);
  }

  // Sweeping ink tile roof silhouette with graceful upturned corners (feiyan)
  const roofPath = [
    `M ${CX - topHalf} ${ridgeY}`,
    `Q ${CX - halfEave * 0.58} ${spec.eaveBaseY - spec.roofH * 0.12} ${CX - halfEave} ${tipY}`,
    `Q ${CX - halfEave * 0.74} ${spec.eaveBaseY + spec.dip * 0.25} ${CX - halfW * 1.1} ${spec.eaveBaseY + 4}`,
    `L ${CX + halfW * 1.1} ${spec.eaveBaseY + 4}`,
    `Q ${CX + halfEave * 0.74} ${spec.eaveBaseY + spec.dip * 0.25} ${CX + halfEave} ${tipY}`,
    `Q ${CX + halfEave * 0.58} ${spec.eaveBaseY - spec.roofH * 0.12} ${CX + topHalf} ${ridgeY}`,
    'Z',
  ].join(' ');

  el('path', {
    d: roofPath,
    fill: 'url(#roof-ink)',
    stroke: '#0d0b0a',
    'stroke-width': 1.3,
    'stroke-linejoin': 'round',
  }, eaveG);

  // Specular ink sheen overlay across roof slope
  el('path', { d: roofPath, fill: 'url(#roof-sheen)' }, eaveG);

  // Tile rib lines curving outward toward flying corners
  const ribPairs = spec.level === 5 ? 7 : 9;
  for (let i = 1; i <= ribPairs; i++) {
    const f = i / (ribPairs + 1);
    for (const dir of [-1, 1]) {
      const sx = CX + dir * (topHalf * f);
      const ex = CX + dir * (halfEave * 0.92 * f);
      const ey = spec.eaveBaseY + 3 - Math.pow(f, 2.2) * spec.lift * 0.75;
      const ctrlX = CX + dir * ((topHalf + halfEave * 0.9) * 0.45 * f);
      const ctrlY = ridgeY + (ey - ridgeY) * 0.58;
      el('path', {
        d: `M ${sx} ${ridgeY + 2} Q ${ctrlX} ${ctrlY} ${ex} ${ey}`,
        fill: 'none',
        stroke: 'rgba(242,236,224,0.16)',
        'stroke-width': 0.8,
      }, eaveG);
    }
  }

  // Highlighted ridge beam across hip/gable roof
  el('line', {
    x1: CX - topHalf - 3,
    y1: ridgeY,
    x2: CX + topHalf + 3,
    y2: ridgeY,
    stroke: '#c9a054',
    'stroke-width': 1.4,
    'stroke-linecap': 'round',
  }, eaveG);

  // Cinnabar underside fascia accent right inside corner soffits
  el('path', {
    d: `M ${CX - halfEave * 0.96} ${tipY + 3} Q ${CX - halfEave * 0.76} ${spec.eaveBaseY + 1} ${CX - halfW * 1.05} ${spec.eaveBaseY + 5}`,
    fill: 'none',
    stroke: '#c33624',
    'stroke-width': 2.2,
    'stroke-linecap': 'round',
  }, eaveG);
  el('path', {
    d: `M ${CX + halfEave * 0.96} ${tipY + 3} Q ${CX + halfEave * 0.76} ${spec.eaveBaseY + 1} ${CX + halfW * 1.05} ${spec.eaveBaseY + 5}`,
    fill: 'none',
    stroke: '#c33624',
    'stroke-width': 2.2,
    'stroke-linecap': 'round',
  }, eaveG);

  // Hanging bronze wind-bells (fengling) under each upturned tip
  for (const dir of [-1, 1]) {
    const bx = CX + dir * (halfEave - 7);
    const by = tipY + 4;
    el('line', { x1: bx, y1: by, x2: bx, y2: by + 10, stroke: '#181412', 'stroke-width': 0.85 }, eaveG);
    el('polygon', { points: `${bx - 2.6},${by + 16} ${bx + 2.6},${by + 16} ${bx + 1.4},${by + 10} ${bx - 1.4},${by + 10}`, fill: '#b78a35', stroke: '#181412', 'stroke-width': 0.6 }, eaveG);
    el('polygon', { points: `${bx},${by + 16} ${bx - 1.8},${by + 23} ${bx + 1.8},${by + 23}`, fill: '#c33624', opacity: 0.85 }, eaveG);
  }

  // Tiny tier Roman numeral printed subtly near left plinth edge
  const tag = el('text', { x: CX - halfW - 30, y: spec.bottomY - 8, 'text-anchor': 'end', class: 'tier-seal', opacity: 0.56 }, tierG);
  tag.textContent = spec.label;

  return { tierG, wallG, bracketLeftG, bracketRightG, bracketMidG, eaveG };
}

function buildSpire() {
  const g = document.getElementById('spire-layer');
  const y0 = SPIRE_BASE_Y;
  // Dew basin (lu'pan) lotus base
  el('rect', { x: CX - 20, y: y0 - 8, width: 40, height: 8, fill: '#2a2420', stroke: '#181412', 'stroke-width': 1 }, g);
  el('polygon', { points: `${CX - 15},${y0 - 8} ${CX + 15},${y0 - 8} ${CX + 10},${y0 - 16} ${CX - 10},${y0 - 16}`, fill: 'url(#gilt-grad)', stroke: '#181412', 'stroke-width': 0.9 }, g);

  // Central iron mast
  el('rect', { x: CX - 2.2, y: y0 - 108, width: 4.4, height: 92, fill: '#181412' }, g);

  // Nine stacked cast-bronze rings (xianglun)
  for (let i = 0; i < 9; i++) {
    const ry = y0 - 24 - i * 7.2;
    const rw = 22 - i * 1.15;
    el('rect', {
      x: CX - rw / 2,
      y: ry - 2.4,
      width: rw,
      height: 4.4,
      rx: 2,
      fill: 'url(#gilt-grad)',
      stroke: '#181412',
      'stroke-width': 0.65,
    }, g);
  }

  // Water flame & jewel finial at peak
  el('path', {
    d: `M ${CX} ${y0 - 122} C ${CX + 7} ${y0 - 106}, ${CX + 5} ${y0 - 94}, ${CX} ${y0 - 90} C ${CX - 5} ${y0 - 94}, ${CX - 7} ${y0 - 106}, ${CX} ${y0 - 122} Z`,
    fill: 'url(#gilt-grad)',
    stroke: '#181412',
    'stroke-width': 0.85,
  }, g);
  el('circle', { cx: CX, cy: y0 - 122, r: 2.6, fill: '#d54430', stroke: '#181412', 'stroke-width': 0.6 }, g);

  // Four slim guy chains descending to Tier 5 flying eaves
  const t5 = TIER_SPECS[4];
  const anchorY = y0 - 84;
  el('line', { x1: CX - 4, y1: anchorY, x2: CX - t5.eaveSpan * 0.44, y2: t5.eaveBaseY - t5.lift + 5, stroke: 'rgba(24,20,18,0.42)', 'stroke-width': 0.75, 'stroke-dasharray': '2 2' }, g);
  el('line', { x1: CX + 4, y1: anchorY, x2: CX + t5.eaveSpan * 0.44, y2: t5.eaveBaseY - t5.lift + 5, stroke: 'rgba(24,20,18,0.42)', 'stroke-width': 0.75, 'stroke-dasharray': '2 2' }, g);

  return g;
}

buildPlinth();
buildDatumLines();
const builtTiers = TIER_SPECS.map((spec) => ({ spec, ...buildTier(spec) }));
const spireG = buildSpire();

// UI elements
const metricStorey = document.getElementById('metric-storey');
const metricCantilever = document.getElementById('metric-cantilever');
const metricJoints = document.getElementById('metric-joints');
const phaseIndex = document.getElementById('phase-index');
const phaseLabel = document.getElementById('phase-label');
const progressFill = document.getElementById('progress-fill');
const progressLabel = document.getElementById('progress-label');
const calloutEave = document.getElementById('callout-eave');
const calloutEaveTitle = document.getElementById('callout-eave-title');
const calloutEaveSub = document.getElementById('callout-eave-sub');
const calloutSpire = document.getElementById('callout-spire');
const cinnabarSun = document.getElementById('cinnabar-sun');
const ghostGuides = document.getElementById('ghost-guides');

function updateReadout(progress) {
  const pct = Math.round(progress * 100);
  progressFill.style.transform = `scaleX(${progress.toFixed(4)})`;
  progressLabel.textContent = `${String(pct).padStart(2, '0')}%`;

  let activeCount = 1;
  if (progress >= 0.80) activeCount = 5;
  else if (progress >= 0.60) activeCount = 4;
  else if (progress >= 0.36) activeCount = 3;
  else if (progress >= 0.14) activeCount = 2;

  const spec = TIER_SPECS[activeCount - 1];
  metricStorey.textContent = String(activeCount).padStart(2, '0');
  metricCantilever.textContent = spec.cantilever.toFixed(1);
  metricJoints.textContent = String(spec.joints);

  if (activeCount === 1) {
    phaseIndex.textContent = 'Stage I · Base Tier';
    phaseLabel.textContent = 'Plinth, walls & first eave';
  } else if (activeCount === 2) {
    phaseIndex.textContent = 'Stage II · Rising Frame';
    phaseLabel.textContent = 'Second interlock & swept eave';
  } else if (activeCount === 3) {
    phaseIndex.textContent = 'Stage III · Mid-Stack';
    phaseLabel.textContent = 'Three tiers locked nail-free';
  } else if (activeCount === 4) {
    phaseIndex.textContent = 'Stage IV · Upper Cantilever';
    phaseLabel.textContent = 'Tapering bracket courses set';
  } else {
    phaseIndex.textContent = 'Stage V · Complete Silhouette';
    phaseLabel.textContent = 'Five storeys crowned in bronze';
  }

  // Move eave callout neatly beside the highest landed tier
  const deltaY = spec.eaveBaseY - TIER_SPECS[0].eaveBaseY;
  const shiftX = (spec.eaveSpan - TIER_SPECS[0].eaveSpan) / 2;
  calloutEave.setAttribute('transform', `translate(${shiftX.toFixed(1)}, ${deltaY.toFixed(1)})`);
  calloutEaveTitle.textContent = `Eave ${spec.label}`;
  calloutEaveSub.textContent = `${spec.spanLabel} swept span`;
}

// Initial state: Tier 1 vividly seated & complete; Tiers 2–5 + spire waiting above
function applyReducedMotionFinal() {
  builtTiers.forEach(({ tierG, bracketLeftG, bracketRightG, eaveG }) => {
    gsap.set(tierG, { opacity: 1, y: 0 });
    gsap.set([bracketLeftG, bracketRightG], { x: 0, opacity: 1 });
    gsap.set(eaveG, { scaleX: 1, y: 0, opacity: 1 });
  });
  gsap.set(spireG, { opacity: 1, y: 0 });
  gsap.set(calloutSpire, { opacity: 1 });
  gsap.set(ghostGuides, { opacity: 0.04 });
  gsap.set(cinnabarSun, { scale: 1.04, svgOrigin: '430 250', opacity: 1 });
  updateReadout(1);
}

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (prefersReduced) {
  applyReducedMotionFinal();
} else {
  // Set starting pose: Tier 1 fully assembled and crisp; upper tiers + spire lifted away
  builtTiers.forEach(({ tierG, bracketLeftG, bracketRightG, eaveG }, idx) => {
    if (idx === 0) {
      gsap.set(tierG, { opacity: 1, y: 0 });
      gsap.set([bracketLeftG, bracketRightG], { x: 0, opacity: 1 });
      gsap.set(eaveG, { scaleX: 1, y: 0, opacity: 1 });
    } else {
      gsap.set(tierG, { opacity: 0, y: -90 });
      gsap.set(bracketLeftG, { x: 26, opacity: 0.25 });
      gsap.set(bracketRightG, { x: -26, opacity: 0.25 });
      gsap.set(eaveG, { scaleX: 0.12, y: -12, opacity: 0 });
    }
  });
  gsap.set(spireG, { opacity: 0, y: -64 });
  gsap.set(calloutSpire, { opacity: 0 });
  gsap.set(cinnabarSun, { scale: 0.58, svgOrigin: '430 250', opacity: 0.72 });
  updateReadout(0);

  // Single 0..1 scrubbed timeline driving exact 3-stop story:
  // 0.00 -> Tier 1 only
  // 0.50 -> Tiers 1, 2, 3 locked
  // 1.00 -> All 5 tiers + spire complete
  const tl = gsap.timeline({
    defaults: { ease: 'power2.out' },
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate: (self) => updateReadout(self.progress),
    },
  });

  // Gentle backdrop sun bloom & ghost fade across full scroll
  tl.to(cinnabarSun, { scale: 1.04, svgOrigin: '430 250', opacity: 1, duration: 1, ease: 'none' }, 0);
  tl.to(ghostGuides, { opacity: 0.04, duration: 0.85, ease: 'none' }, 0);

  // Tier timings: Tier 2 (0.06–0.26), Tier 3 (0.26–0.46), Tier 4 (0.54–0.72), Tier 5 (0.72–0.88), Spire (0.88–1.00)
  const windows = [
    null,
    { start: 0.06, dur: 0.20 }, // Tier 2
    { start: 0.26, dur: 0.20 }, // Tier 3 (done before 0.50!)
    { start: 0.54, dur: 0.18 }, // Tier 4 (starts cleanly after 0.50!)
    { start: 0.72, dur: 0.16 }, // Tier 5
  ];

  builtTiers.forEach(({ tierG, bracketLeftG, bracketRightG, eaveG }, idx) => {
    if (idx === 0) return;
    const { start, dur } = windows[idx];

    // Core tier drops down into seat
    tl.to(tierG, { opacity: 1, y: 0, duration: dur * 0.52, ease: 'power3.out' }, start);

    // Dougong brackets slide & interlock outward past the wall line
    tl.to(
      [bracketLeftG, bracketRightG],
      { x: 0, opacity: 1, duration: dur * 0.45, ease: 'back.out(1.4)' },
      start + dur * 0.30
    );

    // Swept eaves flip outward cleanly as tier lands
    tl.to(
      eaveG,
      { scaleX: 1, y: 0, opacity: 1, duration: dur * 0.54, ease: 'back.out(1.25)' },
      start + dur * 0.46
    );
  });

  // Bronze spire drops into finial collar at end
  tl.to(spireG, { opacity: 1, y: 0, duration: 0.11, ease: 'power3.out' }, 0.88);
  tl.to(calloutSpire, { opacity: 1, duration: 0.08, ease: 'power2.out' }, 0.92);

  // Subtle landing refresh for ScrollTrigger
  window.addEventListener('resize', () => ScrollTrigger.refresh());
}
