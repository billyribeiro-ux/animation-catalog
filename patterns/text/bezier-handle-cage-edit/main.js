import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const NS = 'http://www.w3.org/2000/svg';

function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (parent) parent.appendChild(node);
  return node;
}

function clamp(v, a = 0, b = 1) {
  return Math.max(a, Math.min(b, v));
}

function smooth(a, b, v) {
  const x = clamp((v - a) / (b - a));
  return x * x * (3 - 2 * x);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Each contour: { closed: true, segs: [ { x, y, type:'smooth'|'corner', c1:[x,y], c2:[x,y] } ] }
// Segment i connects previous anchor to anchor i using previous point's out-handle (c1) and anchor i's in-handle (c2).
// If c1 is null, it's a straight line segment.

function ovalLoop(cx, cy, rx, ry, ccw = false) {
  const kx = rx * 0.55228;
  const ky = ry * 0.55228;
  if (!ccw) {
    return {
      start: [cx, cy - ry, 'smooth'],
      segs: [
        { to: [cx + rx, cy], type: 'smooth', c1: [cx + kx, cy - ry], c2: [cx + rx, cy - ky] },
        { to: [cx, cy + ry], type: 'smooth', c1: [cx + rx, cy + ky], c2: [cx + kx, cy + ry] },
        { to: [cx - rx, cy], type: 'smooth', c1: [cx - kx, cy + ry], c2: [cx - rx, cy + ky] },
        { to: [cx, cy - ry], type: 'smooth', c1: [cx - rx, cy - ky], c2: [cx - kx, cy - ry] },
      ],
    };
  }
  return {
    start: [cx, cy - ry, 'smooth'],
    segs: [
      { to: [cx - rx, cy], type: 'smooth', c1: [cx - kx, cy - ry], c2: [cx - rx, cy - ky] },
      { to: [cx, cy + ry], type: 'smooth', c1: [cx - rx, cy + ky], c2: [cx - kx, cy + ry] },
      { to: [cx + rx, cy], type: 'smooth', c1: [cx + kx, cy + ry], c2: [cx + rx, cy + ky] },
      { to: [cx, cy - ry], type: 'smooth', c1: [cx + rx, cy - ky], c2: [cx + kx, cy - ry] },
    ],
  };
}

function buildGlyphSet(swell) {
  // swell in [0, 1] — drives outer curve breath, counter opening, and exaggerated handle tension
  const s = swell;

  // O: outer expands subtly, counter opens wide & luminous
  const oOuter = ovalLoop(170, 200, 118 + s * 10, 142 + s * 8, false);
  const oInner = ovalLoop(170, 200, 48 + s * 28, 86 + s * 22, true);
  // Subtle organic tension pull on O right-upper handle during edit
  oOuter.segs[0].c2[0] += s * 14;
  oOuter.segs[0].c2[1] -= s * 10;
  oOuter.segs[1].c1[0] += s * 10;
  oOuter.segs[3].c2[0] -= s * 10;

  // P: crisp stem + breathing high-contrast bowl
  const pBowlR = 590 + s * 24;
  const pInnerR = 524 + s * 32;
  const pBowlTop = 114 - s * 18;
  const pBowlBot = 180 + s * 18;
  const pOuter = {
    start: [358, 66, 'corner'],
    segs: [
      { to: [484 + s * 6, 66], type: 'corner', c1: null, c2: null },
      { to: [pBowlR, 147], type: 'smooth', c1: [548 + s * 18, 66], c2: [pBowlR, 98 - s * 10] },
      { to: [484 + s * 6, 228 + s * 8], type: 'smooth', c1: [pBowlR, 196 + s * 12], c2: [548 + s * 18, 228 + s * 8] },
      { to: [426 - s * 6, 228 + s * 8], type: 'corner', c1: null, c2: null },
      { to: [426 - s * 6, 334], type: 'corner', c1: null, c2: null },
      { to: [358, 334], type: 'corner', c1: null, c2: null },
      { to: [358, 66], type: 'corner', c1: null, c2: null },
    ],
  };
  const pInner = {
    start: [426 - s * 6, pBowlTop, 'corner'],
    segs: [
      { to: [426 - s * 6, pBowlBot], type: 'corner', c1: null, c2: null },
      { to: [478 + s * 8, pBowlBot], type: 'corner', c1: null, c2: null },
      { to: [pInnerR, 147], type: 'smooth', c1: [506 + s * 22, pBowlBot], c2: [pInnerR, 166 + s * 8] },
      { to: [478 + s * 8, pBowlTop], type: 'smooth', c1: [pInnerR, 128 - s * 8], c2: [506 + s * 22, pBowlTop] },
      { to: [426 - s * 6, pBowlTop], type: 'corner', c1: null, c2: null },
    ],
  };

  // U: deep breathing trough
  const uLeft = 648 - s * 8;
  const uRight = 874 + s * 8;
  const uInL = 712 - s * 20;
  const uInR = 810 + s * 20;
  const uMid = (uLeft + uRight) * 0.5;
  const uContour = {
    start: [uLeft, 66, 'corner'],
    segs: [
      { to: [uInL, 66], type: 'corner', c1: null, c2: null },
      { to: [uInL, 224 + s * 8], type: 'smooth', c1: null, c2: null },
      { to: [uMid, 284 + s * 16], type: 'smooth', c1: [uInL, 266 + s * 16], c2: [uMid - 28 - s * 12, 284 + s * 16] },
      { to: [uInR, 224 + s * 8], type: 'smooth', c1: [uMid + 28 + s * 12, 284 + s * 16], c2: [uInR, 266 + s * 16] },
      { to: [uInR, 66], type: 'corner', c1: null, c2: null },
      { to: [uRight, 66], type: 'corner', c1: null, c2: null },
      { to: [uRight, 224 + s * 4], type: 'smooth', c1: null, c2: null },
      { to: [uMid, 342 + s * 8], type: 'smooth', c1: [uRight, 304 + s * 14], c2: [uMid + 64 + s * 16, 342 + s * 8] },
      { to: [uLeft, 224 + s * 4], type: 'smooth', c1: [uMid - 64 - s * 16, 342 + s * 8], c2: [uLeft, 304 + s * 14] },
      { to: [uLeft, 66], type: 'corner', c1: null, c2: null },
    ],
  };

  // S: classic high-contrast cubic spine that swells & relaxes with exaggerated tangents
  const sContour = {
    start: [1106 + s * 4, 114 - s * 2, 'corner'],
    segs: [
      { to: [1024, 58 - s * 5], type: 'smooth', c1: [1092 + s * 10, 72 - s * 5], c2: [1064 + s * 10, 58 - s * 5] },
      { to: [942 - s * 8, 128 - s * 2], type: 'smooth', c1: [976 - s * 8, 58 - s * 5], c2: [942 - s * 12, 82 - s * 6] },
      { to: [994, 198], type: 'smooth', c1: [942 - s * 12, 168 + s * 6], c2: [964 - s * 8, 184 + s * 4] },
      { to: [1054 + s * 10, 258 + s * 4], type: 'smooth', c1: [1024 + s * 10, 212 - s * 4], c2: [1054 + s * 12, 228 - s * 4] },
      { to: [1022, 290 + s * 8], type: 'smooth', c1: [1054 + s * 10, 278 + s * 8], c2: [1042 + s * 8, 290 + s * 8] },
      { to: [988 - s * 4, 264 + s * 4], type: 'corner', c1: [1002 - s * 6, 290 + s * 8], c2: [990 - s * 6, 280 + s * 6] },
      { to: [936 - s * 5, 280 + s * 4], type: 'corner', c1: null, c2: null },
      { to: [1022, 342 + s * 5], type: 'smooth', c1: [950 - s * 12, 324 + s * 8], c2: [978 - s * 10, 342 + s * 5] },
      { to: [1114 + s * 10, 260 + s * 2], type: 'smooth', c1: [1078 + s * 12, 342 + s * 5], c2: [1114 + s * 14, 308 + s * 8] },
      { to: [1054, 186], type: 'smooth', c1: [1114 + s * 14, 218 - s * 6], c2: [1086 + s * 10, 202 - s * 4] },
      { to: [998 - s * 8, 132 - s * 2], type: 'smooth', c1: [1024 - s * 8, 170 + s * 4], c2: [998 - s * 10, 156 + s * 4] },
      { to: [1026, 108 - s * 8], type: 'smooth', c1: [998 - s * 10, 118 - s * 8], c2: [1010 - s * 8, 108 - s * 8] },
      { to: [1054 + s * 4, 132 - s * 3], type: 'corner', c1: [1042 + s * 6, 108 - s * 8], c2: [1052 + s * 6, 118 - s * 5] },
      { to: [1106 + s * 4, 114 - s * 2], type: 'corner', c1: null, c2: null },
    ],
  };

  return [
    { name: 'O', contours: [oOuter, oInner] },
    { name: 'P', contours: [pOuter, pInner] },
    { name: 'U', contours: [uContour] },
    { name: 'S', contours: [sContour] },
  ];
}

function contourToD(c) {
  let d = `M ${c.start[0].toFixed(1)} ${c.start[1].toFixed(1)}`;
  for (const seg of c.segs) {
    if (seg.c1 && seg.c2) {
      d += ` C ${seg.c1[0].toFixed(1)} ${seg.c1[1].toFixed(1)}, ${seg.c2[0].toFixed(1)} ${seg.c2[1].toFixed(1)}, ${seg.to[0].toFixed(1)} ${seg.to[1].toFixed(1)}`;
    } else {
      d += ` L ${seg.to[0].toFixed(1)} ${seg.to[1].toFixed(1)}`;
    }
  }
  return d + ' Z';
}

function glyphToD(g) {
  return g.contours.map(contourToD).join(' ');
}

// Build static structural layers once
const layerGuides = document.getElementById('layer-guides');
const layerGhost = document.getElementById('layer-ghost');
const layerFill = document.getElementById('layer-fill');
const layerStroke = document.getElementById('layer-stroke');
const layerCallouts = document.getElementById('layer-callouts');
const layerCage = document.getElementById('layer-cage');
const layerNodes = document.getElementById('layer-nodes');
const layerCursor = document.getElementById('layer-cursor');

const draftGrid = document.getElementById('draft-grid');
const progressFill = document.getElementById('progress-fill');
const valState = document.getElementById('val-state');
const valNodes = document.getElementById('val-nodes');
const valTension = document.getElementById('val-tension');
const captionNote = document.getElementById('caption-note');
const legendEl = document.getElementById('legend');

// Architectural metric guide lines (labels live cleanly in left margin outside O)
const metricLines = [
  { y: 58, label: 'OVERSHOOT +8', dash: '3 5', dy: -5 },
  { y: 66, label: 'CAP 276u', dash: '', dy: 11 },
  { y: 200, label: 'MID 142u', dash: '6 6', dy: 3 },
  { y: 334, label: 'BASE 0', dash: '', dy: -4 },
  { y: 342, label: 'OVERSHOOT −8', dash: '3 5', dy: 13 },
];
const guideRefs = metricLines.map((m) => {
  const g = el('g', {}, layerGuides);
  const line = el('line', {
    x1: 22,
    y1: m.y,
    x2: 1146,
    y2: m.y,
    stroke: m.dash ? 'rgba(25,84,242,0.28)' : 'rgba(23,22,20,0.24)',
    'stroke-width': 1,
    'stroke-dasharray': m.dash || 'none',
  }, g);
  const txt = el('text', {
    x: 12,
    y: m.y + m.dy,
    fill: m.dash ? '#1954f2' : '#5f5b53',
    'font-family': 'Inter Var, system-ui, sans-serif',
    'font-size': 9.5,
    'font-weight': 650,
    'letter-spacing': '0.1em',
    'text-anchor': 'end',
  }, g);
  txt.textContent = m.label;
  return { g, line, txt, isDash: Boolean(m.dash) };
});

// Subtle vertical glyph bounding ticks
const boundXs = [52, 288, 358, 590, 648, 874, 936, 1114];
const tickRefs = boundXs.map((x) =>
  el('line', {
    x1: x,
    y1: 42,
    x2: x,
    y2: 362,
    stroke: 'rgba(23,22,20,0.09)',
    'stroke-width': 1,
    'stroke-dasharray': '2 5',
  }, layerGuides)
);

// Build base ghost outlines (swell = 0)
const baseGlyphs = buildGlyphSet(0);
const ghostPaths = baseGlyphs.map((g) =>
  el('path', {
    d: glyphToD(g),
    fill: 'none',
    stroke: 'rgba(23,22,20,0.28)',
    'stroke-width': 1.5,
    'stroke-dasharray': '5 5',
    'fill-rule': 'evenodd',
  }, layerGhost)
);

const fillPaths = baseGlyphs.map((g) =>
  el('path', {
    d: glyphToD(g),
    fill: '#171614',
    'fill-rule': 'evenodd',
  }, layerFill)
);

const strokePaths = baseGlyphs.map((g) =>
  el('path', {
    d: glyphToD(g),
    fill: 'none',
    stroke: '#171614',
    'stroke-width': 2.1,
    'stroke-linejoin': 'round',
    'fill-rule': 'evenodd',
  }, layerStroke)
);

// Dynamic callout lines (diameter caliper inside O & tension readouts)
const caliperGroup = el('g', {}, layerCallouts);
const oCaliperLine = el('line', { stroke: '#d94326', 'stroke-width': 1.25, 'stroke-dasharray': '3 3' }, caliperGroup);
const oCaliperCapL = el('line', { stroke: '#d94326', 'stroke-width': 1.5 }, caliperGroup);
const oCaliperCapR = el('line', { stroke: '#d94326', 'stroke-width': 1.5 }, caliperGroup);
const oCaliperPill = el('rect', { rx: 3, fill: '#f8f5ee', stroke: '#d94326', 'stroke-width': 1 }, caliperGroup);
const oCaliperTxt = el('text', {
  fill: '#d94326',
  'font-family': 'Inter Var, system-ui, sans-serif',
  'font-size': 10,
  'font-weight': 700,
  'letter-spacing': '0.08em',
  'text-anchor': 'middle',
}, caliperGroup);

// P bowl caliper
const pCaliperLine = el('line', { stroke: '#1954f2', 'stroke-width': 1.2, 'stroke-dasharray': '3 3' }, caliperGroup);
const pCaliperTxt = el('text', {
  fill: '#1954f2',
  'font-family': 'Inter Var, system-ui, sans-serif',
  'font-size': 9.5,
  'font-weight': 700,
  'letter-spacing': '0.08em',
  'text-anchor': 'middle',
}, caliperGroup);

// S handle arc drag trajectory
const dragTrail = el('path', {
  fill: 'none',
  stroke: '#d94326',
  'stroke-width': 1.6,
  'stroke-dasharray': '4 3',
}, layerCallouts);

// Pool cage elements (handle lines, off-curve circles, on-curve nodes, glint halos)
const handleLines = [];
const handleDots = [];
const anchorGlints = [];
const anchorShapes = [];

let totalHandles = 0;
let totalAnchors = 0;
baseGlyphs.forEach((g) => {
  g.contours.forEach((c) => {
    totalAnchors += c.segs.length;
    c.segs.forEach((seg) => {
      if (seg.c1 && seg.c2) totalHandles += 2;
    });
  });
});

for (let i = 0; i < totalHandles; i++) {
  handleLines.push(el('line', { stroke: '#1954f2', 'stroke-width': 1.25 }, layerCage));
  handleDots.push(el('circle', { r: 4.1, fill: '#f8f5ee', stroke: '#1954f2', 'stroke-width': 1.8 }, layerNodes));
}
for (let i = 0; i < totalAnchors; i++) {
  anchorGlints.push(el('circle', { r: 15, fill: 'url(#glint-grad)' }, layerCage));
  anchorShapes.push(el('rect', { width: 7.5, height: 7.5, fill: '#f2bd3a', stroke: '#171614', 'stroke-width': 1.4 }, layerNodes));
}

// Precision drafting hand / pen-tool cursor pulling active handle on O & secondary indicator on S
const activeGlow = el('circle', { r: 24, fill: 'url(#active-glow)' }, layerCursor);
const activeHandleDot = el('circle', { r: 6.2, fill: '#d94326', stroke: '#f8f5ee', 'stroke-width': 2 }, layerCursor);
const cursorIcon = el('g', { filter: 'url(#cursor-shadow)' }, layerCursor);
// Stylized architectural pointer + pen nib hand
el('path', {
  d: 'M 0 0 L 16 14 L 8.5 16 L 12 24 L 8.2 25.6 L 4.8 17.5 L -1 22 Z',
  fill: '#171614',
  stroke: '#f8f5ee',
  'stroke-width': 1.6,
  'stroke-linejoin': 'round',
}, cursorIcon);

const cursorTagBg = el('rect', { rx: 3, fill: '#d94326', width: 72, height: 18, x: 16, y: 18 }, cursorIcon);
const cursorTagTxt = el('text', {
  x: 52,
  y: 30.5,
  fill: '#f8f5ee',
  'font-family': 'Inter Var, system-ui, sans-serif',
  'font-size': 9.2,
  'font-weight': 700,
  'letter-spacing': '0.09em',
  'text-anchor': 'middle',
}, cursorIcon);
cursorTagTxt.textContent = 'H·02 DRAG';

// Second subtle live handle pill on U/S spine
const secGlow = el('circle', { r: 17, fill: 'url(#active-glow)' }, layerCursor);
const secDot = el('circle', { r: 5, fill: '#d94326', stroke: '#f8f5ee', 'stroke-width': 1.6 }, layerCursor);

valNodes.textContent = `${totalAnchors} pts`;

function render(t) {
  progressFill.style.transform = `scaleY(${t.toFixed(4)})`;

  // Stage mapping:
  // 0.0 -> 0.45: clean letterforms open into exposed cubic cages (swell gently begins at 0.35)
  // 0.45 -> 1.0: hand grabs & pulls handles so curves & counters swell wide open
  const cageIn = smooth(0.08, 0.46, t);
  const ghostIn = smooth(0.42, 0.72, t);
  const swell = smooth(0.38, 0.96, t);
  const glintPulse = 0.72 + 0.28 * Math.sin(t * Math.PI * 5.2);
  const cursorIn = smooth(0.28, 0.52, t);

  draftGrid.style.opacity = lerp(0.25, 0.95, cageIn).toFixed(3);

  // Guides fade crisply in
  guideRefs.forEach((r) => {
    const a = r.isDash ? lerp(0.08, 0.92, cageIn) : lerp(0.22, 0.95, cageIn);
    r.g.setAttribute('opacity', a.toFixed(3));
  });
  tickRefs.forEach((tk) => tk.setAttribute('opacity', lerp(0, 0.9, cageIn).toFixed(3)));

  const glyphs = buildGlyphSet(swell);

  // Update glyph fill & outline transition
  glyphs.forEach((g, idx) => {
    const d = glyphToD(g);
    fillPaths[idx].setAttribute('d', d);
    strokePaths[idx].setAttribute('d', d);

    // State 0: rich solid black ink
    // State 1: crisp blueprint ink wash (10%) + dark vector stroke
    // State 2: warm tinted breathing fill (16%) contrasting dashed ghost original
    const fillOpacity = lerp(1, 0.09, cageIn) + swell * 0.08;
    const fillCol = swell > 0.25 ? '#1c2b5a' : '#171614';
    fillPaths[idx].setAttribute('fill', fillCol);
    fillPaths[idx].setAttribute('fill-opacity', fillOpacity.toFixed(3));
    strokePaths[idx].setAttribute('stroke-opacity', lerp(0, 1, smooth(0.05, 0.36, t)).toFixed(3));
    strokePaths[idx].setAttribute('stroke', swell > 0.45 ? '#101830' : '#171614');
    strokePaths[idx].setAttribute('stroke-width', lerp(1.2, 2.35, cageIn).toFixed(2));
    ghostPaths[idx].setAttribute('opacity', (ghostIn * 0.92).toFixed(3));
  });

  // Update cubic cage handles & nodes
  let hIdx = 0;
  let aIdx = 0;
  let activeHandle = [288, 129];
  let baseHandle = [288, 129];
  let secHandle = [1082, 218];

  glyphs.forEach((g, gIndex) => {
    const baseG = baseGlyphs[gIndex];
    g.contours.forEach((c, cIndex) => {
      const baseC = baseG.contours[cIndex];
      let prev = c.start;
      c.segs.forEach((seg, sIndex) => {
        // Handle pair
        if (seg.c1 && seg.c2) {
          const isHero = gIndex === 0 && cIndex === 0 && sIndex === 0;
          const isSec = gIndex === 3 && cIndex === 0 && sIndex === 9;

          const l1 = handleLines[hIdx];
          const d1 = handleDots[hIdx];
          l1.setAttribute('x1', prev[0].toFixed(1));
          l1.setAttribute('y1', prev[1].toFixed(1));
          l1.setAttribute('x2', seg.c1[0].toFixed(1));
          l1.setAttribute('y2', seg.c1[1].toFixed(1));
          l1.setAttribute('stroke', '#1954f2');
          l1.setAttribute('opacity', cageIn.toFixed(3));
          d1.setAttribute('cx', seg.c1[0].toFixed(1));
          d1.setAttribute('cy', seg.c1[1].toFixed(1));
          d1.setAttribute('opacity', cageIn.toFixed(3));
          hIdx++;

          const l2 = handleLines[hIdx];
          const d2 = handleDots[hIdx];
          l2.setAttribute('x1', seg.to[0].toFixed(1));
          l2.setAttribute('y1', seg.to[1].toFixed(1));
          l2.setAttribute('x2', seg.c2[0].toFixed(1));
          l2.setAttribute('y2', seg.c2[1].toFixed(1));
          l2.setAttribute('stroke', isHero || isSec ? '#d94326' : '#1954f2');
          l2.setAttribute('stroke-width', isHero || isSec ? '1.8' : '1.25');
          l2.setAttribute('opacity', cageIn.toFixed(3));
          d2.setAttribute('cx', seg.c2[0].toFixed(1));
          d2.setAttribute('cy', seg.c2[1].toFixed(1));
          d2.setAttribute('stroke', isHero || isSec ? '#d94326' : '#1954f2');
          d2.setAttribute('opacity', cageIn.toFixed(3));
          hIdx++;

          if (isHero) {
            activeHandle = seg.c2;
            baseHandle = baseC.segs[sIndex].c2;
          }
          if (isSec) {
            secHandle = seg.c2;
          }
        }

        // On-curve anchor node
        const ax = seg.to[0];
        const ay = seg.to[1];
        const isSmooth = seg.type === 'smooth';
        const glint = anchorGlints[aIdx];
        const shape = anchorShapes[aIdx];

        const gR = isSmooth ? 13 + 7 * glintPulse * cageIn : 8 + 3 * glintPulse * cageIn;
        glint.setAttribute('cx', ax.toFixed(1));
        glint.setAttribute('cy', ay.toFixed(1));
        glint.setAttribute('r', gR.toFixed(1));
        glint.setAttribute('opacity', (cageIn * (isSmooth ? 0.92 : 0.42)).toFixed(3));

        const sz = isSmooth ? 7.6 : 6.6;
        shape.setAttribute('x', (ax - sz / 2).toFixed(1));
        shape.setAttribute('y', (ay - sz / 2).toFixed(1));
        shape.setAttribute('width', sz.toFixed(1));
        shape.setAttribute('height', sz.toFixed(1));
        shape.setAttribute('fill', isSmooth ? '#f2bd3a' : '#f8f5ee');
        shape.setAttribute('stroke', isSmooth ? '#171614' : '#1954f2');
        shape.setAttribute('transform', isSmooth ? `rotate(45 ${ax.toFixed(1)} ${ay.toFixed(1)})` : '');
        shape.setAttribute('opacity', cageIn.toFixed(3));
        aIdx++;

        prev = seg.to;
      });
    });
  });

  // Caliper measurement inside O counter
  const oLeft = 170 - (48 + swell * 28);
  const oRight = 170 + (48 + swell * 28);
  const oCounterPx = Math.round(oRight - oLeft);
  const calOp = smooth(0.32, 0.56, t);
  caliperGroup.setAttribute('opacity', calOp.toFixed(3));

  oCaliperLine.setAttribute('x1', oLeft.toFixed(1));
  oCaliperLine.setAttribute('y1', '200');
  oCaliperLine.setAttribute('x2', oRight.toFixed(1));
  oCaliperLine.setAttribute('y2', '200');
  oCaliperCapL.setAttribute('x1', oLeft.toFixed(1));
  oCaliperCapL.setAttribute('y1', '192');
  oCaliperCapL.setAttribute('x2', oLeft.toFixed(1));
  oCaliperCapL.setAttribute('y2', '208');
  oCaliperCapR.setAttribute('x1', oRight.toFixed(1));
  oCaliperCapR.setAttribute('y1', '192');
  oCaliperCapR.setAttribute('x2', oRight.toFixed(1));
  oCaliperCapR.setAttribute('y2', '208');
  oCaliperPill.setAttribute('x', '141');
  oCaliperPill.setAttribute('y', '213');
  oCaliperPill.setAttribute('width', '58');
  oCaliperPill.setAttribute('height', '19');
  oCaliperTxt.setAttribute('x', '170');
  oCaliperTxt.setAttribute('y', '226.5');
  oCaliperTxt.textContent = `Ø ${oCounterPx}u`;

  // P bowl inner caliper
  const pTop = 114 - swell * 18;
  const pBot = 180 + swell * 18;
  const pX = 468;
  pCaliperLine.setAttribute('x1', pX);
  pCaliperLine.setAttribute('y1', pTop.toFixed(1));
  pCaliperLine.setAttribute('x2', pX);
  pCaliperLine.setAttribute('y2', pBot.toFixed(1));
  pCaliperTxt.setAttribute('x', pX);
  pCaliperTxt.setAttribute('y', (pTop - 10).toFixed(1));
  pCaliperTxt.textContent = `${Math.round(pBot - pTop)}u`;

  // Drag trajectory arc from base handle to pulled handle
  const trailOp = smooth(0.45, 0.72, t);
  dragTrail.setAttribute('opacity', trailOp.toFixed(3));
  dragTrail.setAttribute(
    'd',
    `M ${baseHandle[0].toFixed(1)} ${baseHandle[1].toFixed(1)} Q ${(baseHandle[0] + 12).toFixed(1)} ${(activeHandle[1] - 10).toFixed(1)} ${activeHandle[0].toFixed(1)} ${activeHandle[1].toFixed(1)}`
  );

  // Active handle & drafting cursor
  layerCursor.setAttribute('opacity', cursorIn.toFixed(3));
  activeGlow.setAttribute('cx', activeHandle[0].toFixed(1));
  activeGlow.setAttribute('cy', activeHandle[1].toFixed(1));
  activeHandleDot.setAttribute('cx', activeHandle[0].toFixed(1));
  activeHandleDot.setAttribute('cy', activeHandle[1].toFixed(1));
  cursorIcon.setAttribute('transform', `translate(${(activeHandle[0] + 2).toFixed(1)} ${(activeHandle[1] + 2).toFixed(1)})`);
  cursorTagBg.setAttribute('opacity', smooth(0.38, 0.56, t).toFixed(3));
  cursorTagTxt.setAttribute('opacity', smooth(0.38, 0.56, t).toFixed(3));
  cursorTagTxt.textContent = swell > 0.2 ? `Δ +${Math.round(swell * 42)}%` : 'H·02 DRAG';

  secGlow.setAttribute('cx', secHandle[0].toFixed(1));
  secGlow.setAttribute('cy', secHandle[1].toFixed(1));
  secDot.setAttribute('cx', secHandle[0].toFixed(1));
  secDot.setAttribute('cy', secHandle[1].toFixed(1));

  // Telemetry & editorial captions
  const pct = (swell * 58.3).toFixed(1);
  valTension.textContent = `+${pct}%`;
  legendEl.style.opacity = lerp(0.28, 1, cageIn).toFixed(3);

  if (t < 0.26) {
    valState.textContent = 'Clean';
    captionNote.innerHTML = '<strong>01 / Specimen Proof</strong> — Solid cubic letterforms locked to cap height 276u and +8u optical overshoot.';
  } else if (t < 0.72) {
    valState.textContent = 'Cage Open';
    captionNote.innerHTML = '<strong>02 / Control Cage</strong> — Outlines unwrap into blueprint tangents while smooth on-curve anchors glint in brass.';
  } else {
    valState.textContent = 'Breathing';
    captionNote.innerHTML = '<strong>03 / Counters Swell</strong> — Dragged handles open O/P bowls and relax the S spine against the dashed master proof.';
  }
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { t: 0 };

if (reduced) {
  render(0.5);
} else {
  render(0);
  gsap.to(proxy, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => render(proxy.t),
  });
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
