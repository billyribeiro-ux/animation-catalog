/**
 * Float image line rewrap: a framed specimen plate drops into a running editorial column.
 * On every scroll tick a real word-level line breaker computes horizontal segments around the
 * plate's live bounding box so lines part smoothly on both sides mid-drop, lock into a left-float
 * wrap, and then close back into a full column as the plate lifts away.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6;
const GUTTER_X = 24;
const GUTTER_Y = 14;
const LINE_HEIGHT = 33;
const MIN_SEG_WIDTH = 128;
const SETTLED_T = 0.64; // normalized progress for the classic settled wrap still
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const stageEl = document.getElementById('articleStage');
const wordsLayer = document.getElementById('wordsLayer');
const guidesSvg = document.getElementById('guidesSvg');
const plateEl = document.getElementById('plate');
const clearanceEl = document.getElementById('plateClearance');
const progressFill = document.getElementById('progressFill');
const statusDot = document.getElementById('statusDot');
const statusLabel = document.getElementById('statusLabel');
const railMeasure = document.getElementById('railMeasure');
const railLines = document.getElementById('railLines');
const railPlateY = document.getElementById('railPlateY');
const railTilt = document.getElementById('railTilt');
const railState = document.getElementById('railState');
const stepEls = [
  document.getElementById('step0'),
  document.getElementById('step1'),
  document.getElementById('step2'),
];

const RAW_TEXT = document.getElementById('sourceText').textContent.trim().replace(/\s+/g, ' ');
const TOKENS = RAW_TEXT.split(' ');

const wordNodes = TOKENS.map((text, idx) => {
  const span = document.createElement('span');
  span.className = idx === 0 ? 'word lead-cap' : 'word';
  span.textContent = text;
  wordsLayer.appendChild(span);
  return { el: span, text, width: 0, x: 0, y: 0 };
});

// Pre-allocated SVG guide elements for the live reflow rag markers
const SVG_NS = 'http://www.w3.org/2000/svg';
const svgLinePool = [];
for (let i = 0; i < 16; i += 1) {
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('stroke', 'rgba(196, 65, 35, 0.28)');
  line.setAttribute('stroke-width', '1');
  line.setAttribute('stroke-dasharray', '3 3');
  line.style.opacity = '0';
  guidesSvg.appendChild(line);
  svgLinePool.push(line);
}

let colW = 840;
let plateW = 274;
let plateH = 228;
let spaceW = 5.2;
let lineStep = LINE_HEIGHT;
let dropReady = false;

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function measureMetrics() {
  const rect = stageEl.getBoundingClientRect();
  colW = Math.max(280, Math.round(rect.width));
  const compact = window.innerWidth <= 720;
  lineStep = compact ? 26 : LINE_HEIGHT;

  const pRect = plateEl.getBoundingClientRect();
  // Use layout offsetWidth/offsetHeight so rotation does not inflate the box
  plateW = plateEl.offsetWidth || (compact ? 170 : 274);
  plateH = plateEl.offsetHeight || (compact ? 160 : 228);

  const probe = document.createElement('span');
  probe.className = 'word';
  probe.style.visibility = 'hidden';
  probe.textContent = 'M M';
  wordsLayer.appendChild(probe);
  const twoMWithSpace = probe.getBoundingClientRect().width;
  probe.textContent = 'MM';
  const twoM = probe.getBoundingClientRect().width;
  probe.remove();
  spaceW = Math.max(3.5, twoMWithSpace - twoM);

  for (let i = 0; i < wordNodes.length; i += 1) {
    wordNodes[i].width = wordNodes[i].el.getBoundingClientRect().width;
  }
  railMeasure.textContent = `${colW} px`;
  dropReady = pRect.width >= 0;
}

/**
 * Given scroll progress t in [0, 1], return plate geometry and visual flags.
 * t = 0.00 : Solid unbroken article (plate parked above stage)
 * t = 0.34 : Plate mid-drop in the center of the column, slightly tilted (lines parted both sides!)
 * t = 0.64 : Plate settled flush-left in classic magazine wrap
 * t = 1.00 : Plate lifted away above stage, column closed whole again
 */
function samplePlateState(t) {
  const compact = colW < 520;
  const centerX = Math.max(0, (colW - plateW) * 0.5);
  const minSeg = compact ? 76 : MIN_SEG_WIDTH;

  if (t <= 0.04) {
    return {
      active: false,
      x: centerX,
      y: -plateH - 120,
      rot: -3.2,
      opacity: 0,
      guideOpacity: 0,
      shadowAlpha: 0.24,
      phase: 'solid',
    };
  }

  if (t <= 0.42) {
    // Drop smoothly from above into the heart of the article (at t=0.34, y is dead center!)
    const u = clamp((t - 0.04) / 0.38, 0, 1);
    const e = easeOutCubic(u);
    const y = lerp(-plateH - 60, 88, e);
    const rot = lerp(-4.5, -2.1, e);
    const guideOpacity = clamp((u - 0.15) / 0.35, 0, 1);
    return {
      active: true,
      x: centerX,
      y,
      rot,
      opacity: clamp(u / 0.18, 0, 1),
      guideOpacity,
      shadowAlpha: 0.26,
      phase: 'parting',
      minSeg,
    };
  }

  if (t <= SETTLED_T) {
    // Drift across to flush-left resting anchor and flatten onto the page
    const u = clamp((t - 0.42) / (SETTLED_T - 0.42), 0, 1);
    const e = easeInOutCubic(u);
    return {
      active: true,
      x: lerp(centerX, 0, e),
      y: lerp(88, 6, e),
      rot: lerp(-2.1, 0, e),
      opacity: 1,
      guideOpacity: 1 - e,
      shadowAlpha: lerp(0.26, 0.12, e),
      phase: u > 0.72 ? 'wrapped' : 'parting',
      minSeg,
    };
  }

  if (t <= 0.76) {
    // Brief poised hold at the settled magazine wrap before lifting
    return {
      active: true,
      x: 0,
      y: 6,
      rot: 0,
      opacity: 1,
      guideOpacity: 0,
      shadowAlpha: 0.12,
      phase: 'wrapped',
      minSeg,
    };
  }

  // Lift out and close the column whole again
  const u = clamp((t - 0.76) / 0.24, 0, 1);
  const e = easeInOutCubic(u);
  return {
    active: u < 0.96,
    x: lerp(0, 18, e),
    y: lerp(6, -plateH - 110, e),
    rot: lerp(0, 2.2, e),
    opacity: clamp(1 - (u - 0.65) / 0.35, 0, 1),
    guideOpacity: clamp(Math.sin(u * Math.PI) * 0.65, 0, 1),
    shadowAlpha: lerp(0.12, 0.22, e),
    phase: u > 0.8 ? 'closed' : 'lifting',
    minSeg,
  };
}

/**
 * Compute horizontal writable segments for a single line baseline [top, bottom].
 */
function lineSegments(rowTop, rowBottom, box, minSeg) {
  if (!box) return [{ x0: 0, x1: colW, isSplit: false }];
  if (rowBottom <= box.top || rowTop >= box.bottom) {
    return [{ x0: 0, x1: colW, isSplit: false }];
  }
  const segs = [];
  if (box.left >= minSeg) {
    segs.push({ x0: 0, x1: box.left, isSplit: true, edge: 'right' });
  }
  if (colW - box.right >= minSeg) {
    segs.push({ x0: box.right, x1: colW, isSplit: true, edge: 'left' });
  }
  return segs;
}

function render(t) {
  if (!dropReady) return;
  const p = samplePlateState(t);

  // Position floating plate
  plateEl.style.opacity = p.opacity.toFixed(3);
  plateEl.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) rotate(${p.rot.toFixed(2)}deg)`;
  const blur = lerp(16, 48, (p.shadowAlpha - 0.1) / 0.18);
  const spreadY = lerp(6, 24, (p.shadowAlpha - 0.1) / 0.18);
  plateEl.style.boxShadow = `0 ${spreadY.toFixed(1)}px ${blur.toFixed(1)}px rgba(26, 20, 12, ${p.shadowAlpha.toFixed(3)})`;
  clearanceEl.style.opacity = p.guideOpacity.toFixed(3);

  // Active obstacle box in article coordinates
  const obstacle =
    p.active && p.y + plateH + GUTTER_Y > 0 && p.y - GUTTER_Y < 430
      ? {
          left: Math.max(0, p.x - GUTTER_X),
          right: Math.min(colW, p.x + plateW + GUTTER_X),
          top: p.y - GUTTER_Y,
          bottom: p.y + plateH + GUTTER_Y,
        }
      : null;

  // Greedy real-time line layout across segments
  let idx = 0;
  let row = 0;
  const maxRows = 16;
  const splitRows = [];

  while (idx < wordNodes.length && row < maxRows) {
    const rowTop = row * lineStep;
    const rowBottom = rowTop + 20;
    const segs = lineSegments(rowTop, rowBottom, obstacle, p.minSeg || MIN_SEG_WIDTH);
    if (segs.length === 0) {
      row += 1;
      continue;
    }

    for (let s = 0; s < segs.length && idx < wordNodes.length; s += 1) {
      const seg = segs[s];
      let cursorX = seg.x0;
      const segW = seg.x1 - seg.x0;
      let placed = 0;

      while (idx < wordNodes.length) {
        const w = wordNodes[idx];
        const needed = placed === 0 ? w.width : spaceW + w.width;
        if (placed > 0 && cursorX + needed > seg.x0 + segW) break;
        const wx = placed === 0 ? cursorX : cursorX + spaceW;
        w.x = wx;
        w.y = rowTop;
        cursorX = wx + w.width;
        idx += 1;
        placed += 1;
      }

      if (placed > 0 && seg.isSplit && p.guideOpacity > 0.02) {
        splitRows.push({
          x: seg.edge === 'right' ? seg.x1 + 2 : seg.x0 - 2,
          y: rowTop + 9,
          toX: seg.edge === 'right' ? obstacle.left + GUTTER_X * 0.65 : obstacle.right - GUTTER_X * 0.65,
        });
      }
    }
    row += 1;
  }

  for (let i = 0; i < wordNodes.length; i += 1) {
    const w = wordNodes[i];
    w.el.style.transform = `translate3d(${w.x.toFixed(1)}px, ${w.y.toFixed(1)}px, 0)`;
  }

  // Update subtle SVG reflow tick lines while parting
  for (let i = 0; i < svgLinePool.length; i += 1) {
    const el = svgLinePool[i];
    const sr = splitRows[i];
    if (sr && p.guideOpacity > 0.02) {
      el.setAttribute('x1', sr.x.toFixed(1));
      el.setAttribute('y1', sr.y.toFixed(1));
      el.setAttribute('x2', sr.toX.toFixed(1));
      el.setAttribute('y2', sr.y.toFixed(1));
      el.style.opacity = p.guideOpacity.toFixed(3);
    } else {
      el.style.opacity = '0';
    }
  }

  // Update margin rails & header status
  progressFill.style.transform = `scaleX(${t.toFixed(4)})`;
  railLines.textContent = String(row).padStart(2, '0');
  railPlateY.textContent = p.active ? `${Math.round(p.y)} px` : '—';
  railTilt.textContent = p.active ? `${p.rot.toFixed(1)}°` : '—';

  const labels = {
    solid: ['Full Column', 'Solid', 0, false],
    parting: ['Lines Parting', 'Parting', 1, true],
    wrapped: ['Settled Wrap', 'Wrapped', 2, true],
    lifting: ['Plate Lifting', 'Lifting', 2, true],
    closed: ['Column Closed', 'Whole', 0, false],
  };
  const [status, rail, stepIdx, active] = labels[p.phase];
  statusLabel.textContent = status;
  railState.textContent = rail;
  statusDot.classList.toggle('active', active);
  stepEls.forEach((el, i) => el.classList.toggle('is-on', i === stepIdx));
}

const proxy = { t: 0 };

document.fonts.ready.then(() => {
  measureMetrics();
  render(reduced ? SETTLED_T : 0);

  if (reduced) return;

  gsap.to(proxy, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.t),
  });

  window.addEventListener('resize', () => {
    measureMetrics();
    render(proxy.t);
  });
});
