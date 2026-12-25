import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';

// Knobs
const SCRUB = 0.6;
const MAIN_TRACE_W = 16;

function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (parent) parent.appendChild(node);
  return node;
}

const maskSweepRect = document.getElementById('mask-sweep-rect');
const maskSheen = document.getElementById('mask-sheen');
const maskReliefEl = document.getElementById('mask-relief');
const ratsnestEl = document.getElementById('ratsnest');
const footprintsEl = document.getElementById('footprints');
const busTracesEl = document.getElementById('bus-traces');
const letterClearancesEl = document.getElementById('letter-clearances');
const letterShadowEl = document.getElementById('letter-traces-shadow');
const letterMainEl = document.getElementById('letter-traces-main');
const letterCoreEl = document.getElementById('letter-traces-core');
const viasBgEl = document.getElementById('vias-bg');
const viasMainEl = document.getElementById('vias-main');
const cursorsEl = document.getElementById('router-cursors');
const silkscreenEl = document.getElementById('silkscreen');
const silkStatus = document.getElementById('silk-status');
const mountHolesEl = document.getElementById('mount-holes');

const eyebrow = document.getElementById('eyebrow');
const hudPass = document.getElementById('hud-pass');
const hudVias = document.getElementById('hud-vias');
const hudDrc = document.getElementById('hud-drc');
const hudStage = document.getElementById('hud-stage');
const phaseCaption = document.getElementById('phase-caption');
const progressFill = document.getElementById('progress-fill');

// Four corner mounting holes
[
  [44, 44],
  [1076, 44],
  [44, 436],
  [1076, 436],
].forEach(([cx, cy]) => {
  el('circle', { cx, cy, r: 14, fill: '#b88c3b', stroke: '#4c3512', 'stroke-width': 1.2 }, mountHolesEl);
  el('circle', { cx, cy, r: 7.5, fill: '#0b0d0c' }, mountHolesEl);
  el('circle', { cx, cy, r: 18, fill: 'none', stroke: 'rgba(214,173,90,0.28)', 'stroke-width': 0.8 }, mountHolesEl);
});

// Gold edge connector fingers along bottom edge
for (let i = 0; i < 28; i++) {
  const x = 180 + i * 27.5;
  el('rect', {
    x: x.toFixed(1),
    y: 434,
    width: 15,
    height: 34,
    rx: 2,
    fill: 'url(#goldFinger)',
  }, footprintsEl);
}

// Left QFP IC footprint U1 + pads
el('rect', {
  x: 52, y: 188, width: 62, height: 104, rx: 4,
  fill: 'rgba(12,12,12,0.55)', stroke: 'rgba(235,235,230,0.28)', 'stroke-width': 1.2,
}, footprintsEl);
for (let i = 0; i < 7; i++) {
  const py = 200 + i * 13;
  el('rect', { x: 42, y: py, width: 10, height: 5, rx: 1, fill: '#c9a154' }, footprintsEl);
  el('rect', { x: 114, y: py, width: 10, height: 5, rx: 1, fill: '#c9a154' }, footprintsEl);
}
el('circle', { cx: 63, cy: 199, r: 2.5, fill: 'rgba(235,235,230,0.45)' }, footprintsEl);

// Right termination header J2 + SMD pads
el('rect', {
  x: 1004, y: 170, width: 52, height: 140, rx: 3,
  fill: 'rgba(12,12,12,0.48)', stroke: 'rgba(235,235,230,0.28)', 'stroke-width': 1.2,
}, footprintsEl);
for (let i = 0; i < 6; i++) {
  const py = 190 + i * 20;
  el('circle', { cx: 1018, cy: py, r: 5.5, fill: '#c9a154' }, footprintsEl);
  el('circle', { cx: 1018, cy: py, r: 2.4, fill: '#0c0e0d' }, footprintsEl);
  el('circle', { cx: 1042, cy: py, r: 5.5, fill: '#c9a154' }, footprintsEl);
  el('circle', { cx: 1042, cy: py, r: 2.4, fill: '#0c0e0d' }, footprintsEl);
}

// Top bus pin header
for (let i = 0; i < 16; i++) {
  const x = 180 + i * 50.6;
  el('circle', { cx: x.toFixed(1), cy: 70, r: 4.5, fill: '#c9a154' }, footprintsEl);
  el('circle', { cx: x.toFixed(1), cy: 70, r: 2, fill: '#0c0e0d' }, footprintsEl);
}

// Headline 45-degree chamfered PCB net spelling TRACE
// Every segment uses horizontal, vertical, or exact 45-degree diagonals.
const LETTER_NETS = [
  // T
  { id: 'T1', letter: 0, start: 0.05, end: 0.23, d: 'M 156 148 L 272 148', vias: [[156, 148], [272, 148]] },
  { id: 'T2', letter: 0, start: 0.14, end: 0.30, d: 'M 214 148 L 214 332', vias: [[214, 332]] },
  // R
  { id: 'R1', letter: 1, start: 0.16, end: 0.36, d: 'M 326 332 L 326 148 L 418 148 L 442 172 L 442 216 L 418 240 L 326 240', vias: [[326, 332], [326, 148]] },
  { id: 'R2', letter: 1, start: 0.30, end: 0.44, d: 'M 374 240 L 442 308 L 442 332', vias: [[374, 240], [442, 332]] },
  // A (exact 45-degree mitered peak!)
  { id: 'A1', letter: 2, start: 0.30, end: 0.52, d: 'M 494 332 L 494 208 L 554 148 L 614 208 L 614 332', vias: [[494, 332], [614, 332]] },
  { id: 'A2', letter: 2, start: 0.44, end: 0.56, d: 'M 494 260 L 614 260', vias: [[494, 260], [614, 260]] },
  // C (exact 45-degree chamfers!)
  { id: 'C1', letter: 3, start: 0.46, end: 0.68, d: 'M 782 174 L 756 148 L 692 148 L 666 174 L 666 306 L 692 332 L 756 332 L 782 306', vias: [[782, 174], [782, 306]] },
  // E (exact 45-degree outer elbows!)
  { id: 'E1', letter: 4, start: 0.56, end: 0.72, d: 'M 950 148 L 858 148 L 834 172 L 834 308 L 858 332 L 950 332', vias: [[950, 148], [950, 332]] },
  { id: 'E2', letter: 4, start: 0.64, end: 0.74, d: 'M 834 240 L 928 240', vias: [[928, 240]] },
];

// Supporting 45-degree PCB bus fanouts connecting IC, headers, edge connector, and letters
const BUS_NETS = [
  { start: 0.04, end: 0.24, d: 'M 124 200 L 146 200 L 156 190 L 156 148' },
  { start: 0.06, end: 0.26, d: 'M 124 226 L 148 226 L 178 256 L 178 364 L 214 400 L 214 434' },
  { start: 0.08, end: 0.28, d: 'M 124 252 L 154 252 L 166 264 L 166 382 L 194 410 L 194 434' },
  { start: 0.10, end: 0.30, d: 'M 124 278 L 140 278 L 140 398 L 164 422 L 164 434' },
  { start: 0.12, end: 0.32, d: 'M 214 70 L 214 106 L 192 128 L 156 128' },
  { start: 0.18, end: 0.38, d: 'M 272 148 L 272 114 L 300 86 L 300 70' },
  { start: 0.22, end: 0.42, d: 'M 326 332 L 326 384 L 296 414 L 296 434' },
  { start: 0.28, end: 0.48, d: 'M 442 332 L 442 374 L 404 412 L 404 434' },
  { start: 0.34, end: 0.54, d: 'M 494 332 L 494 378 L 516 400 L 516 434' },
  { start: 0.38, end: 0.58, d: 'M 554 148 L 554 106 L 534 86 L 534 70' },
  { start: 0.42, end: 0.62, d: 'M 614 332 L 614 376 L 636 398 L 636 434' },
  { start: 0.48, end: 0.66, d: 'M 718 148 L 718 112 L 738 92 L 738 70' },
  { start: 0.52, end: 0.70, d: 'M 782 306 L 800 324 L 800 384 L 774 410 L 774 434' },
  { start: 0.56, end: 0.72, d: 'M 950 148 L 976 148 L 1000 172 L 1000 190 L 1018 190' },
  { start: 0.60, end: 0.74, d: 'M 928 240 L 978 240 L 990 250 L 1018 250' },
  { start: 0.62, end: 0.76, d: 'M 950 332 L 974 332 L 1000 306 L 1000 290 L 1018 290' },
  { start: 0.50, end: 0.68, d: 'M 834 308 L 834 388 L 856 410 L 856 434' },
  { start: 0.44, end: 0.64, d: 'M 858 148 L 858 106 L 890 74 L 890 70' },
];

// Build SVG elements for bus nets
const busItems = BUS_NETS.map((net) => {
  const path = el('path', {
    d: net.d,
    stroke: '#b56c35',
    'stroke-width': 3.2,
    opacity: 0.85,
  }, busTracesEl);
  const len = path.getTotalLength();
  path.setAttribute('stroke-dasharray', `${len}`);
  path.setAttribute('stroke-dashoffset', `${len}`);
  return { ...net, path, len };
});

// Build subtle ratsnest guide lines matching the headline skeleton
LETTER_NETS.forEach((net) => {
  el('path', { d: net.d }, ratsnestEl);
});

// Build main routed headline tracks (clearance, shadow bevel, copper/tin face, specular highlight)
const letterItems = LETTER_NETS.map((net) => {
  const relief = el('path', {
    d: net.d,
    'stroke-width': MAIN_TRACE_W + 10,
  }, maskReliefEl);

  const clearance = el('path', {
    d: net.d,
    stroke: '#072f1b',
    'stroke-width': MAIN_TRACE_W + 11,
  }, letterClearancesEl);

  const shadow = el('path', {
    d: net.d,
    stroke: '#4e270c',
    'stroke-width': MAIN_TRACE_W + 3,
  }, letterShadowEl);

  const main = el('path', {
    d: net.d,
    stroke: '#df8339',
    'stroke-width': MAIN_TRACE_W,
  }, letterMainEl);

  const core = el('path', {
    d: net.d,
    stroke: '#ffbe82',
    'stroke-width': 4.5,
    opacity: 0.68,
  }, letterCoreEl);

  const len = main.getTotalLength();
  [relief, clearance, shadow, main, core].forEach((p) => {
    p.setAttribute('stroke-dasharray', `${len}`);
    p.setAttribute('stroke-dashoffset', `${len}`);
  });

  // Plated cursor crosshair following the active trace head
  const cursor = el('g', { opacity: 0 }, cursorsEl);
  el('circle', { r: 15, fill: 'none', stroke: '#ffd394', 'stroke-width': 1.6 }, cursor);
  el('line', { x1: -22, y1: 0, x2: -8, y2: 0, stroke: '#ffd394', 'stroke-width': 1.2 }, cursor);
  el('line', { x1: 8, y1: 0, x2: 22, y2: 0, stroke: '#ffd394', 'stroke-width': 1.2 }, cursor);
  el('line', { x1: 0, y1: -22, x2: 0, y2: -8, stroke: '#ffd394', 'stroke-width': 1.2 }, cursor);
  el('line', { x1: 0, y1: 8, x2: 0, y2: 22, stroke: '#ffd394', 'stroke-width': 1.2 }, cursor);

  return { ...net, relief, clearance, shadow, main, core, cursor, len };
});

// Build all unique endpoint vias (empty dark bronze pads on bare board -> bright copper/tinned on arrival)
const viaCoords = [];
LETTER_NETS.forEach((n) => n.vias.forEach((pt) => viaCoords.push({ pt, start: n.start, end: n.end })));

const viaNodes = viaCoords.map(({ pt: [cx, cy], end }) => {
  // Unrouted target pad ring always visible on bare FR-4
  el('circle', { cx, cy, r: 13.5, fill: '#3f2e1e', stroke: '#6c4d2e', 'stroke-width': 1.2 }, viasBgEl);
  el('circle', { cx, cy, r: 6.2, fill: '#0b0d0c' }, viasBgEl);

  const g = el('g', { opacity: 0 }, viasMainEl);
  const ring = el('circle', { cx, cy, r: 14.5, fill: '#e0843c', stroke: '#522a0f', 'stroke-width': 1.5 }, g);
  const bevel = el('circle', { cx, cy, r: 10.2, fill: 'none', stroke: '#ffc68e', 'stroke-width': 1.4, opacity: 0.7 }, g);
  el('circle', { cx, cy, r: 6, fill: '#090c0b' }, g);

  return { g, ring, bevel, triggerAt: end };
});

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
function smooth(t) {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}
function lerp(a, b, t) {
  return a + (b - a) * t;
}
function lerpHex(hexA, hexB, t) {
  const c = clamp01(t);
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * c);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * c);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * c);
  return `rgb(${r},${g},${bl})`;
}

// Timeline across p in [0, 1]:
// 0.00 : bare dark FR-4 board, unrouted pads & faint ratsnest guides
// 0.04 -> 0.74 : 45-degree autorouter passes draw bus + TRACE copper traces & pop vias
// 0.70 -> 0.98 : emerald green solder mask sweeps across board, traces tin bright silver
function render(rawP) {
  const p = clamp01(rawP);
  const maskT = smooth((p - 0.70) / 0.25);
  const tinT = smooth((p - 0.76) / 0.22);

  progressFill.style.transform = `scaleX(${p.toFixed(4)})`;
  progressFill.style.background = lerpHex('#e0843c', '#58c98a', maskT);

  // Fade ratsnest as routing progresses
  ratsnestEl.setAttribute('opacity', (1 - smooth((p - 0.06) / 0.52)).toFixed(3));

  // Green solder mask sweeps cleanly across PCB from left to right
  const maskW = lerp(0, 1120, maskT);
  maskSweepRect.setAttribute('width', maskW.toFixed(1));
  if (maskT > 0.01 && maskT < 0.99) {
    maskSheen.setAttribute('x', lerp(-110, 1140, maskT).toFixed(1));
    maskSheen.setAttribute('opacity', (Math.sin(maskT * Math.PI) * 0.85).toFixed(3));
  } else {
    maskSheen.setAttribute('opacity', '0');
  }

  // Clearance trench fades in smoothly with green mask so tinned headline pops
  letterClearancesEl.setAttribute('opacity', (maskT * 0.92).toFixed(3));

  // Trace colors transition from bare etched copper -> bright HASL silver-tin
  const mainCol = lerpHex('#df8339', '#e8eef3', tinT);
  const shadowCol = lerpHex('#5a2d0d', '#7c909d', tinT);
  const coreCol = lerpHex('#ffcb96', '#ffffff', tinT);
  const busCol = lerpHex('#b86d35', '#2a8f5a', maskT);
  const viaRingCol = lerpHex('#df8339', '#e5ecf1', tinT);
  const viaBevelCol = lerpHex('#ffc890', '#ffffff', tinT);

  // Draw supporting bus fanouts
  busItems.forEach((b) => {
    const t = smooth((p - b.start) / (b.end - b.start));
    b.path.setAttribute('stroke-dashoffset', (b.len * (1 - t)).toFixed(1));
    b.path.setAttribute('stroke', busCol);
    b.path.setAttribute('opacity', t <= 0.005 ? '0' : lerp(0.88, 0.72, maskT).toFixed(2));
  });

  // Draw headline copper/tinned tracks and move active cursor reticles
  letterItems.forEach((item) => {
    const t = smooth((p - item.start) / (item.end - item.start));
    const offset = item.len * (1 - t);
    const vis = t <= 0.005 ? '0' : '1';
    const coreVis = t <= 0.005 ? '0' : '0.68';
    item.relief.setAttribute('stroke-dashoffset', offset.toFixed(1));
    item.clearance.setAttribute('stroke-dashoffset', offset.toFixed(1));
    item.shadow.setAttribute('stroke-dashoffset', offset.toFixed(1));
    item.main.setAttribute('stroke-dashoffset', offset.toFixed(1));
    item.core.setAttribute('stroke-dashoffset', offset.toFixed(1));
    item.relief.setAttribute('opacity', vis);
    item.clearance.setAttribute('opacity', vis);
    item.shadow.setAttribute('opacity', vis);
    item.main.setAttribute('opacity', vis);
    item.core.setAttribute('opacity', coreVis);

    item.shadow.setAttribute('stroke', shadowCol);
    item.main.setAttribute('stroke', mainCol);
    item.core.setAttribute('stroke', coreCol);

    if (t > 0.02 && t < 0.98) {
      const pt = item.main.getPointAtLength(item.len * t);
      item.cursor.setAttribute('transform', `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`);
      item.cursor.setAttribute('opacity', '1');
    } else {
      item.cursor.setAttribute('opacity', '0');
    }
  });

  // Pop plated vias on arrival
  let litVias = 0;
  viaNodes.forEach((v) => {
    const vt = smooth((p - (v.triggerAt - 0.06)) / 0.08);
    if (vt > 0.5) litVias++;
    v.g.setAttribute('opacity', vt.toFixed(3));
    v.ring.setAttribute('fill', viaRingCol);
    v.bevel.setAttribute('stroke', viaBevelCol);
  });

  // Silkscreen brightens once green solder mask settles
  silkscreenEl.setAttribute('fill', lerpHex('#9c8974', '#eef5f0', maskT));

  const pct = Math.min(100, Math.round(clamp01(p / 0.74) * 100));
  eyebrow.style.color = lerpHex('#e0843c', '#74dfa2', maskT);

  if (p < 0.05) {
    silkStatus.textContent = 'UNROUTED NETLIST · 0% COMPLETE';
    hudPass.textContent = '0 / 3';
    hudDrc.textContent = '—';
    hudStage.textContent = 'Bare FR-4';
    hudStage.style.color = '#e0843c';
    phaseCaption.textContent = 'Scroll to autoroute copper traces';
  } else if (p < 0.72) {
    const pass = p < 0.28 ? 1 : p < 0.52 ? 2 : 3;
    silkStatus.textContent = `AUTOROUTING PASS ${pass} · ${pct}% COMPLETE`;
    hudPass.textContent = `${pass} / 3`;
    hudDrc.textContent = 'Active';
    hudStage.textContent = 'Routing';
    hudStage.style.color = '#f0b16a';
    phaseCaption.textContent = `Laying 45° copper tracks · ${litVias} / ${viaNodes.length} vias plated`;
  } else {
    silkStatus.textContent = 'PASS · 0 DRC ERRORS · 100% ROUTED & TINNED';
    hudPass.textContent = '3 / 3';
    hudDrc.textContent = '0 ERR';
    hudStage.textContent = tinT > 0.6 ? 'Tinned' : 'Masking';
    hudStage.style.color = '#74dfa2';
    phaseCaption.textContent = 'Green solder mask swept · Copper traces tinned silver';
  }
  hudVias.textContent = `${litVias} / ${viaNodes.length}`;
}

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

if (reduceMotion) {
  render(1);
} else {
  render(0);
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
