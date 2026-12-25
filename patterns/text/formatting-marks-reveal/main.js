import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SWEEP_IN_START = 0.06;
const SWEEP_IN_END = 0.56;
const HOLD_END = 0.72;
const SWEEP_OUT_END = 0.96;
const SCRUB = 0.55;

const spread = document.getElementById('spread');
const baselineGrid = document.getElementById('baselineGrid');
const dimRail = document.getElementById('dimRail');
const sweepBeam = document.getElementById('sweepBeam');
const sweepPill = document.getElementById('sweepPill');
const viewMode = document.getElementById('viewMode');
const statusDot = document.getElementById('statusDot');
const markCountEl = document.getElementById('markCount');
const legendLeft = document.getElementById('legendLeft');
const legendRight = document.getElementById('legendRight');
const phaseLabel = document.getElementById('phaseLabel');
const progressReadout = document.getElementById('progressReadout');
const deskBarFill = document.getElementById('deskBarFill');

const markEntries = [];
const boxEntries = [];

function createMarkSpan(cls, symbol) {
  const wrap = document.createElement('span');
  wrap.className = `mk ${cls}`;
  const glyph = document.createElement('span');
  glyph.className = 'mk-glyph';
  glyph.textContent = symbol;
  glyph.setAttribute('aria-hidden', 'true');
  wrap.appendChild(glyph);
  markEntries.push({ el: glyph, xNorm: 0, yNorm: 0 });
  return wrap;
}

function buildProseContent(el) {
  const raw = el.dataset.source || '';
  const hasIndent = el.dataset.indent === 'tab';
  const hasEnd = el.dataset.end === 'pilcrow';

  el.textContent = '';

  if (hasIndent) {
    el.appendChild(createMarkSpan('mk-tab', '→'));
  }

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === ' ') {
      el.appendChild(document.createTextNode(' '));
      el.appendChild(createMarkSpan('mk-sp', '·'));
    } else if (ch === '\n') {
      el.appendChild(createMarkSpan('mk-ret', '↵'));
      el.appendChild(document.createElement('br'));
    } else {
      el.appendChild(document.createTextNode(ch));
    }
  }

  if (hasEnd) {
    el.appendChild(createMarkSpan('mk-pilcrow', '¶'));
  }
}

function buildSpecTable() {
  const rows = [
    ['Measure', '68 ch', '442 px'],
    ['Baseline', '24 px grid', '1.68 ×'],
    ['Margins', '48 / 46 px', '2-col'],
    ['Face', 'Lora / Inter', 'var'],
  ];
  const container = document.getElementById('specTable');
  container.textContent = '';
  rows.forEach(([k, v, n], idx) => {
    const line = document.createElement('p');
    line.className = 'doc-tabline';

    const kSpan = document.createElement('span');
    kSpan.className = 'tab-key';
    kSpan.textContent = k;
    line.appendChild(kSpan);

    line.appendChild(createMarkSpan('mk-tab-inline', '→'));

    const vSpan = document.createElement('span');
    vSpan.className = 'tab-val';
    vSpan.textContent = v;
    line.appendChild(vSpan);

    line.appendChild(createMarkSpan('mk-tab-inline', '→'));

    const nSpan = document.createElement('span');
    nSpan.className = 'tab-num';
    nSpan.textContent = n;
    line.appendChild(nSpan);

    line.appendChild(
      createMarkSpan(idx < rows.length - 1 ? 'mk-ret' : 'mk-pilcrow', idx < rows.length - 1 ? '↵' : '¶')
    );

    container.appendChild(line);
  });
}

function buildDOM() {
  document.querySelectorAll('.doc-content[data-source]').forEach(buildProseContent);
  buildSpecTable();
  document.querySelectorAll('.doc-block').forEach((block) => {
    const frame = block.querySelector('.box-frame');
    if (frame) {
      boxEntries.push({ el: frame, block, xStart: 0, xEnd: 0, yNorm: 0 });
    }
  });
}

let spreadRect = { left: 0, top: 0, width: 1, height: 1 };

function measureLayout() {
  spreadRect = spread.getBoundingClientRect();
  const w = Math.max(1, spreadRect.width);
  const h = Math.max(1, spreadRect.height);

  for (let i = 0; i < markEntries.length; i++) {
    const m = markEntries[i];
    const r = m.el.getBoundingClientRect();
    m.xNorm = gsap.utils.clamp(0, 1, (r.left + r.width * 0.5 - spreadRect.left) / w);
    m.yNorm = gsap.utils.clamp(0, 1, (r.top + r.height * 0.5 - spreadRect.top) / h);
  }

  for (let i = 0; i < boxEntries.length; i++) {
    const b = boxEntries[i];
    const r = b.block.getBoundingClientRect();
    b.xStart = gsap.utils.clamp(0, 1, (r.left - spreadRect.left) / w);
    b.xEnd = gsap.utils.clamp(0, 1, (r.right - spreadRect.left) / w);
    b.yNorm = gsap.utils.clamp(0, 1, (r.top - spreadRect.top) / h);
  }
}

function smoothstep(edge0, edge1, x) {
  const t = gsap.utils.clamp(0, 1, (x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function render(p) {
  const totalMarks = markEntries.length;
  const w = Math.max(1, spreadRect.width);

  let sweepInPos = -0.15;
  let sweepOutPos = -0.15;
  let isSweepingIn = false;
  let isSweepingOut = false;

  if (p < SWEEP_IN_START) {
    sweepInPos = -0.12;
  } else if (p <= SWEEP_IN_END) {
    const t = (p - SWEEP_IN_START) / (SWEEP_IN_END - SWEEP_IN_START);
    sweepInPos = -0.05 + t * 1.12;
    isSweepingIn = true;
  } else {
    sweepInPos = 1.18;
  }

  if (p > HOLD_END) {
    const t = (p - HOLD_END) / (SWEEP_OUT_END - HOLD_END);
    sweepOutPos = -0.05 + gsap.utils.clamp(0, 1, t) * 1.15;
    isSweepingOut = p < SWEEP_OUT_END;
  }

  let visibleCount = 0;
  const edgeWidth = 0.085;
  const rowLag = 0.055;

  for (let i = 0; i < totalMarks; i++) {
    const m = markEntries[i];
    const threshold = m.xNorm * 0.92 + m.yNorm * rowLag;
    const enterAlpha = smoothstep(threshold - edgeWidth * 0.55, threshold + edgeWidth * 0.45, sweepInPos);
    const exitAlpha = p > HOLD_END
      ? 1 - smoothstep(threshold - edgeWidth * 0.5, threshold + edgeWidth * 0.5, sweepOutPos)
      : 1;
    const alpha = enterAlpha * exitAlpha;
    if (alpha > 0.12) visibleCount++;
    m.el.style.opacity = alpha.toFixed(3);
  }

  for (let i = 0; i < boxEntries.length; i++) {
    const b = boxEntries[i];
    const mid = (b.xStart + b.xEnd) * 0.45;
    const enterAlpha = smoothstep(b.xStart - 0.02, mid + 0.12, sweepInPos);
    const exitAlpha = p > HOLD_END
      ? 1 - smoothstep(b.xStart - 0.02, b.xEnd + 0.06, sweepOutPos)
      : 1;
    b.el.style.opacity = (enterAlpha * exitAlpha).toFixed(3);
  }

  // Baseline drafting grid tracks exposed area smoothly
  const gridOpacity = p <= HOLD_END
    ? smoothstep(0.08, 0.52, p)
    : 1 - smoothstep(HOLD_END, SWEEP_OUT_END, p);

  baselineGrid.style.opacity = (gridOpacity * 0.92).toFixed(3);
  dimRail.style.opacity = gridOpacity.toFixed(3);
  legendLeft.style.opacity = gridOpacity.toFixed(3);
  legendRight.style.opacity = gridOpacity.toFixed(3);
  statusDot.style.opacity = gridOpacity > 0.08 ? '1' : '0';

  // Drafting sweep line
  if (isSweepingIn || isSweepingOut) {
    const pos = isSweepingIn ? sweepInPos : sweepOutPos;
    const clamped = gsap.utils.clamp(0, 1, pos);
    const edgeFade = smoothstep(0, 0.05, clamped) * (1 - smoothstep(0.95, 1, clamped));
    sweepBeam.style.opacity = edgeFade.toFixed(3);
    sweepBeam.style.transform = `translate3d(${(clamped * w).toFixed(1)}px, 0, 0)`;
    sweepPill.textContent = isSweepingIn
      ? `REVEAL ${Math.round(clamped * 100)}%`
      : `CLEAR ${Math.round(clamped * 100)}%`;
  } else {
    sweepBeam.style.opacity = '0';
  }

  // Readouts
  const pct = Math.round(p * 100);
  markCountEl.textContent = `${visibleCount} Marks`;
  progressReadout.textContent = `${String(pct).padStart(2, '0')}%`;
  deskBarFill.style.transform = `scaleX(${p.toFixed(3)})`;

  if (gridOpacity < 0.08) {
    viewMode.textContent = 'Clean Spread';
    phaseLabel.textContent = 'CLEAN SPREAD';
  } else if (gridOpacity < 0.88) {
    viewMode.textContent = isSweepingOut ? 'Clearing Marks' : 'Revealing Marks';
    phaseLabel.textContent = isSweepingOut ? 'SWEEPING OUT' : 'MID-SWEEP';
  } else {
    viewMode.textContent = 'Draft View';
    phaseLabel.textContent = 'DRAFT ANNOTATED';
  }
}

async function init() {
  buildDOM();
  await document.fonts.ready;
  measureLayout();

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    render(0.62);
    return;
  }

  render(0);

  const proxy = { progress: 0 };
  gsap.to(proxy, {
    progress: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.progress),
  });

  window.addEventListener('resize', () => {
    measureLayout();
    render(proxy.progress);
  });
}

init();
