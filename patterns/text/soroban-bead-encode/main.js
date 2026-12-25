import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';
const WORD = 'CIPHER';
const SCRUB = 0.6;
const FLICK_WINDOW = 0.14;
const ROW_WEIGHTS = [16, 8, 4, 2, 1];
const COL_XS = [242, 384, 526, 668, 810, 952];
const PARK_X = 62;
const FRAME_OFFSET = -66;

const HEAVEN_LANE = { offY: 74, onY: 110 };
const EARTH_LANES = [
  { offY: 196, onY: 170 },
  { offY: 258, onY: 232 },
  { offY: 320, onY: 294 },
  { offY: 382, onY: 356 },
];

const LANES = [HEAVEN_LANE, ...EARTH_LANES];

const glyphs = [...WORD].map((char) => {
  const code = char.charCodeAt(0) - 64;
  const bits = ROW_WEIGHTS.map((w) => ((code & w) !== 0 ? 1 : 0));
  return { char, code, bits };
});

function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(node);
  return node;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutBack(t) {
  const c1 = 1.45;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function smoothstep(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function biconicalPath(hw, hh) {
  const neck = hw * 0.56;
  return `M ${-neck} ${-hh} L ${neck} ${-hh} L ${hw} 0 L ${neck} ${hh} L ${-neck} ${hh} L ${-hw} 0 Z`;
}

// Build DOM headline slots
const headlineSlots = document.getElementById('headlineSlots');
const slotNodes = glyphs.map((g, i) => {
  const box = document.createElement('span');
  box.className = 'glyph-slot';
  box.dataset.index = String(i);
  const charEl = document.createElement('span');
  charEl.className = 'slot-char';
  charEl.textContent = g.char;
  charEl.style.opacity = '0';
  charEl.style.transform = 'translateY(10px)';
  const dash = document.createElement('span');
  dash.className = 'slot-dash';
  box.append(charEl, dash);
  headlineSlots.appendChild(box);
  return { box, charEl, dash };
});

const readCountEl = document.getElementById('readCount');
const readStateEl = document.getElementById('readState');
const readFillEl = document.getElementById('readFill');
const scrollPctEl = document.getElementById('scrollPct');

// Build SVG layers
const laneGuides = document.getElementById('laneGuides');
const weightLegend = document.getElementById('weightLegend');
const rodLayer = document.getElementById('rodLayer');
const motionLayer = document.getElementById('motionLayer');
const beadLayer = document.getElementById('beadLayer');
const plateLayer = document.getElementById('plateLayer');
const readingFrame = document.getElementById('readingFrame');
const readerTabText = document.getElementById('readerTabText');
const commitLine = document.getElementById('commitLine');

// Subtle lane separators & brass detent rails
[214, 276, 338].forEach((y) => {
  el('line', { x1: 60, y1: y, x2: 1060, y2: y, stroke: 'rgba(241,230,210,0.065)', 'stroke-width': 1, 'stroke-dasharray': '4 8' }, laneGuides);
});

// Left weight legend
ROW_WEIGHTS.forEach((w, r) => {
  const lane = LANES[r];
  const midY = (lane.offY + lane.onY) / 2;
  const label = w === 16 ? 'H · 16' : `0${w}`;
  el('text', {
    x: 136,
    y: midY + 4,
    fill: w === 16 ? '#e3c694' : '#9c8a70',
    'font-size': w === 16 ? 12 : 12.5,
    'letter-spacing': '1.2',
  }, weightLegend).textContent = label;
  el('line', {
    x1: 146,
    y1: lane.onY,
    x2: 158,
    y2: lane.onY,
    stroke: 'rgba(217,79,43,0.48)',
    'stroke-width': 1.2,
  }, weightLegend);
  el('line', {
    x1: 146,
    y1: lane.offY,
    x2: 158,
    y2: lane.offY,
    stroke: 'rgba(241,230,210,0.18)',
    'stroke-width': 1,
  }, weightLegend);
});

const columnRefs = glyphs.map((g, colIdx) => {
  const cx = COL_XS[colIdx];

  // Top column index badge
  const topLabel = el('text', {
    x: cx,
    y: 44,
    'text-anchor': 'middle',
    'font-family': 'var(--sans)',
    'font-size': 10.5,
    'font-weight': 600,
    'letter-spacing': '1.8',
    fill: '#b99b6a',
  }, plateLayer);
  topLabel.textContent = `0${colIdx + 1}`;

  // Steel/brass vertical rod
  el('rect', { x: cx - 4.5, y: 54, width: 9, height: 346, fill: 'url(#rodGrad)' }, rodLayer);

  // Brass detent pins on rod showing on/off seats
  LANES.forEach((lane) => {
    el('circle', { cx, cy: lane.onY, r: 2.2, fill: 'rgba(235,210,157,0.28)' }, rodLayer);
    el('circle', { cx, cy: lane.offY, r: 1.8, fill: 'rgba(10,7,4,0.45)' }, rodLayer);
  });

  // Beam status jewel dot
  const beamDot = el('circle', {
    cx,
    cy: 140,
    r: 4.5,
    fill: '#2b2016',
    stroke: 'rgba(235,210,157,0.42)',
    'stroke-width': 1,
  }, plateLayer);

  // Bottom engraved letter + decimal index plate
  const plateBg = el('rect', {
    x: cx - 42,
    y: 405,
    width: 84,
    height: 19,
    rx: 2,
    fill: '#24180f',
    stroke: 'rgba(201,166,107,0.26)',
    'stroke-width': 0.9,
  }, plateLayer);

  const plateText = el('text', {
    x: cx,
    y: 418,
    'text-anchor': 'middle',
    'font-family': 'var(--wide)',
    'font-size': 10.5,
    'font-weight': 700,
    'letter-spacing': '1.6',
    fill: 'rgba(241,230,210,0.34)',
  }, plateLayer);
  plateText.textContent = `-- · ${String(g.code).padStart(2, '0')}`;

  // 5 beads (1 heaven + 4 earth)
  const beads = LANES.map((lane, rowIdx) => {
    const bit = g.bits[rowIdx];
    const hw = rowIdx === 0 ? 48 : 44;
    const hh = rowIdx === 0 ? 15.5 : 13.5;

    const trail = el('line', {
      x1: cx,
      y1: lane.offY,
      x2: cx,
      y2: lane.offY,
      stroke: '#e2613b',
      'stroke-width': 4,
      'stroke-linecap': 'round',
      opacity: 0,
    }, motionLayer);

    const group = el('g', { transform: `translate(${cx}, ${lane.offY})` }, beadLayer);

    // Shadow skirt
    el('path', {
      d: biconicalPath(hw, hh),
      fill: 'rgba(0,0,0,0.48)',
      transform: 'translate(0, 4)',
    }, group);

    // Main turned body
    const body = el('path', {
      d: biconicalPath(hw, hh),
      fill: 'url(#beadIdle)',
      stroke: '#2d1c0d',
      'stroke-width': 1.2,
    }, group);

    // Center turned ridge highlight
    el('line', {
      x1: -(hw - 3),
      y1: 0,
      x2: hw - 3,
      y2: 0,
      stroke: 'rgba(255,244,218,0.42)',
      'stroke-width': 1.2,
    }, group);

    // Subtle engraved shoulder groove
    el('line', {
      x1: -(hw * 0.62),
      y1: -(hh * 0.52),
      x2: hw * 0.62,
      y2: -(hh * 0.52),
      stroke: 'rgba(255,244,218,0.18)',
      'stroke-width': 0.9,
    }, group);

    // Bore hole rim
    el('ellipse', { cx: 0, cy: -hh + 1.5, rx: 6, ry: 2, fill: 'rgba(18,12,7,0.7)' }, group);

    return { group, body, trail, lane, bit };
  });

  return { cx, beamDot, plateBg, plateText, topLabel, beads, char: g.char, code: g.code };
});

// Column timing windows across [0, 1]
const COL_STARTS = [0.08, 0.21, 0.34, 0.45, 0.58, 0.72];

function render(p) {
  const progress = clamp01(p);
  let committedCount = 0;
  let activeIndex = -1;

  columnRefs.forEach((col, i) => {
    const start = COL_STARTS[i];
    const colT = clamp01((progress - start) / FLICK_WINDOW);
    const isFlicking = progress >= start && progress < start + FLICK_WINDOW;
    const isDone = progress >= start + FLICK_WINDOW;

    if (isDone) committedCount += 1;
    if (isFlicking) activeIndex = i;

    col.beads.forEach((bead, r) => {
      const stagger = r * 0.08;
      const localT = clamp01((colT - stagger) / (1 - 0.08 * 4));
      const eased = localT <= 0 ? 0 : localT >= 1 ? 1 : easeOutBack(localT);
      const targetY = bead.bit === 1 ? bead.lane.onY : bead.lane.offY;
      const curY = bead.lane.offY + (targetY - bead.lane.offY) * eased;
      bead.group.setAttribute('transform', `translate(${col.cx}, ${curY.toFixed(2)})`);

      if (bead.bit === 1 && localT > 0.04 && localT < 0.96) {
        bead.body.setAttribute('fill', 'url(#beadFlick)');
        bead.trail.setAttribute('y1', bead.lane.offY.toFixed(1));
        bead.trail.setAttribute('y2', curY.toFixed(1));
        bead.trail.setAttribute('opacity', (Math.sin(localT * Math.PI) * 0.75).toFixed(2));
      } else if (bead.bit === 1 && localT >= 0.96) {
        bead.body.setAttribute('fill', 'url(#beadActive)');
        bead.trail.setAttribute('opacity', '0');
      } else {
        bead.body.setAttribute('fill', 'url(#beadIdle)');
        bead.trail.setAttribute('opacity', '0');
      }
    });

    // Beam status jewel + bottom letter plate
    if (isDone) {
      col.beamDot.setAttribute('fill', '#d94f2b');
      col.plateBg.setAttribute('fill', '#3a2216');
      col.plateBg.setAttribute('stroke', 'rgba(217,79,43,0.72)');
      col.plateText.setAttribute('fill', '#f7e9cb');
      col.plateText.textContent = `${col.char} · ${String(col.code).padStart(2, '0')}`;
      col.topLabel.setAttribute('fill', '#f1e6d2');
    } else if (isFlicking) {
      col.beamDot.setAttribute('fill', '#f5a673');
      col.plateBg.setAttribute('fill', '#2f1f14');
      col.plateBg.setAttribute('stroke', 'rgba(235,190,115,0.68)');
      col.plateText.setAttribute('fill', '#ffaa83');
      col.plateText.textContent = `${col.char}? · ${String(col.code).padStart(2, '0')}`;
      col.topLabel.setAttribute('fill', '#d94f2b');
    } else {
      col.beamDot.setAttribute('fill', '#2b2016');
      col.plateBg.setAttribute('fill', '#24180f');
      col.plateBg.setAttribute('stroke', 'rgba(201,166,107,0.22)');
      col.plateText.setAttribute('fill', 'rgba(241,230,210,0.34)');
      col.plateText.textContent = `-- · ${String(col.code).padStart(2, '0')}`;
      col.topLabel.setAttribute('fill', '#8a7658');
    }

    // Header headline slots
    const slot = slotNodes[i];
    const revealT = smoothstep(start + FLICK_WINDOW * 0.55, start + FLICK_WINDOW + 0.02, progress);
    slot.charEl.style.opacity = revealT.toFixed(3);
    slot.charEl.style.transform = `translateY(${((1 - revealT) * 12).toFixed(2)}px)`;
    slot.dash.style.opacity = (1 - revealT).toFixed(3);
    slot.box.classList.toggle('active', isFlicking);
    slot.box.classList.toggle('committed', isDone);
  });

  // Slide reading frame from parked legend edge across columns 0..5
  let frameX = PARK_X;
  if (progress <= 0.04) {
    frameX = PARK_X;
  } else if (progress >= 0.88) {
    frameX = COL_XS[5] + FRAME_OFFSET;
  } else {
    const glide = smoothstep(0.04, 0.86, progress);
    const startX = COL_XS[0] + FRAME_OFFSET;
    const endX = COL_XS[5] + FRAME_OFFSET;
    const entry = smoothstep(0.04, 0.11, progress);
    frameX = PARK_X + (startX - PARK_X) * entry + (endX - startX) * smoothstep(0.11, 0.84, progress);
  }
  readingFrame.setAttribute('transform', `translate(${frameX.toFixed(2)}, 0)`);

  if (progress < 0.06) {
    readerTabText.textContent = 'WAIT';
    readStateEl.textContent = 'Cleared';
  } else if (committedCount >= WORD.length) {
    readerTabText.textContent = 'READ';
    readStateEl.textContent = 'Committed';
  } else if (activeIndex >= 0) {
    readerTabText.textContent = `COL 0${activeIndex + 1}`;
    readStateEl.textContent = `Flicking ${WORD[activeIndex]}`;
  } else {
    readerTabText.textContent = 'SCAN';
    readStateEl.textContent = 'Advancing';
  }

  // Horizontal commit bar along bottom wood rail
  const commitEnd = 184 + (1006 - 184) * smoothstep(0.12, 0.92, progress);
  commitLine.setAttribute('x2', commitEnd.toFixed(1));

  // Readout
  readCountEl.textContent = `${String(committedCount).padStart(2, '0')} / 0${WORD.length}`;
  readFillEl.style.width = `${(progress * 100).toFixed(1)}%`;
  scrollPctEl.textContent = `SCROLL ${String(Math.round(progress * 100)).padStart(3, '0')}%`;
}

render(0);

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reducedMotion) {
  render(1);
} else {
  const proxy = { p: 0 };
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.p),
  });
}
