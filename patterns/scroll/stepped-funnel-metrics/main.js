/**
 * Stepped Funnel Metrics.
 *
 * Four tapered SVG trapezoids extrude downward sequentially as scroll advances. Dynamic
 * vertex interpolation keeps the diagonal walls razor-sharp at every scrub position while
 * live drop-off badges and numeric volume counters update beside each stage.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the funnel lags behind scroll
const STAGES = [
  { id: '01', name: 'Qualified Sessions', value: 128400, wTop: 420, wBot: 326, color: '#1e293b' },
  { id: '02', name: 'Product Engaged', value: 74200, wTop: 326, wBot: 234, color: '#1d4ed8' },
  { id: '03', name: 'Checkout Started', value: 29680, wTop: 234, wBot: 162, color: '#0284c7' },
  { id: '04', name: 'Completed Orders', value: 14840, wTop: 162, wBot: 118, color: '#0d9488' },
];
const STAGE_HEIGHT = 86; // vertical height of each trapezoid band in SVG units
const STAGE_GAP = 22; // gap between consecutive bands for drop-off badges
const CENTER_X = 232; // horizontal center of the funnel geometry
const TOP_Y = 18; // top offset of stage 1
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const svg = document.querySelector('[data-funnel]');
const stageIndicator = document.querySelector('[data-stage-indicator]');
const netRateEl = document.querySelector('[data-net-rate]');
const netNoteEl = document.querySelector('[data-net-note]');

const el = (tag, attrs = {}, parent = svg) => {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  parent.appendChild(node);
  return node;
};

const fmtNum = (n) => Math.round(n).toLocaleString('en-US');
const clamp01 = (v) => Math.max(0, Math.min(1, v));

const stageNodes = STAGES.map((stage, i) => {
  const y0 = TOP_Y + i * (STAGE_HEIGHT + STAGE_GAP);
  const y1 = y0 + STAGE_HEIGHT;
  const xTL = CENTER_X - stage.wTop / 2;
  const xTR = CENTER_X + stage.wTop / 2;
  const xBR = CENTER_X + stage.wBot / 2;
  const xBL = CENTER_X - stage.wBot / 2;

  // Architectural dashed ghost silhouette so lower bands remain legible before drawing.
  el('polygon', {
    points: `${xTL},${y0} ${xTR},${y0} ${xBR},${y1} ${xBL},${y1}`,
    fill: '#f8fafc',
    stroke: '#cbd5e1',
    'stroke-width': 1.2,
    'stroke-dasharray': '4 4',
  });

  // Live extruded trapezoid polygon.
  const poly = el('polygon', {
    points: `${xTL},${y0} ${xTR},${y0} ${xTR},${y0} ${xTL},${y0}`,
    fill: stage.color,
  });

  // Center volume label inside the trapezoid.
  const innerLabel = el('text', {
    x: CENTER_X,
    y: y0 + STAGE_HEIGHT * 0.56,
    'text-anchor': 'middle',
    fill: '#ffffff',
    'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
    'font-size': 16,
    'font-weight': 700,
    opacity: 0,
  });

  // Horizontal leader line + right-hand stage metadata block.
  const midY = y0 + STAGE_HEIGHT * 0.5;
  const rightEdge = CENTER_X + (stage.wTop + stage.wBot) / 4;
  const leader = el('line', {
    x1: rightEdge + 12,
    y1: midY,
    x2: 478,
    y2: midY,
    stroke: '#94a3b8',
    'stroke-width': 1,
    opacity: 0.25,
  });

  const infoGroup = el('g', { opacity: 0.28 });
  const titleEl = el(
    'text',
    {
      x: 492,
      y: midY - 7,
      fill: '#0f172a',
      'font-family': 'Inter Var, sans-serif',
      'font-size': 13.5,
      'font-weight': 600,
    },
    infoGroup,
  );
  titleEl.textContent = `${stage.id}  ${stage.name}`;

  const subEl = el(
    'text',
    {
      x: 492,
      y: midY + 14,
      fill: '#475569',
      'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
      'font-size': 12,
    },
    infoGroup,
  );

  // Drop-off pill in the gap above stages 2..4.
  let dropGroup = null;
  let dropText = null;
  if (i > 0) {
    const gapY = y0 - STAGE_GAP * 0.5;
    dropGroup = el('g', { opacity: 0 });
    el(
      'rect',
      {
        x: CENTER_X - 48,
        y: gapY - 9,
        width: 96,
        height: 18,
        rx: 9,
        fill: '#fef2f2',
        stroke: '#fecaca',
        'stroke-width': 1,
      },
      dropGroup,
    );
    dropText = el(
      'text',
      {
        x: CENTER_X,
        y: gapY + 4,
        'text-anchor': 'middle',
        fill: '#b91c1c',
        'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
        'font-size': 10.5,
        'font-weight': 700,
      },
      dropGroup,
    );
  }

  return { stage, y0, poly, innerLabel, leader, infoGroup, subEl, dropGroup, dropText };
});

function render(progress) {
  // Stage 1 begins already drawn so scroll 0% opens on a strong visual anchor;
  // stages 2, 3, 4 extrude sequentially across scroll progress 0 -> 1.
  const totalBase = STAGES[0].value;
  let activeIndex = 0;

  stageNodes.forEach((node, i) => {
    const p = i === 0 ? 1 : clamp01((progress - (i - 1) / 3) * 3);
    if (p > 0.1) activeIndex = i;

    const { stage, y0, poly, innerLabel, leader, infoGroup, subEl, dropGroup, dropText } = node;
    const h = STAGE_HEIGHT * p;
    const wCur = stage.wTop + (stage.wBot - stage.wTop) * p;
    const xTL = CENTER_X - stage.wTop / 2;
    const xTR = CENTER_X + stage.wTop / 2;
    const xBR = CENTER_X + wCur / 2;
    const xBL = CENTER_X - wCur / 2;

    poly.setAttribute(
      'points',
      `${xTL.toFixed(1)},${y0} ${xTR.toFixed(1)},${y0} ${xBR.toFixed(1)},${(y0 + h).toFixed(1)} ${xBL.toFixed(1)},${(y0 + h).toFixed(1)}`,
    );

    const share = (stage.value / totalBase) * 100;
    const curVal = stage.value * p;
    innerLabel.textContent = p > 0.35 ? `${(share * p).toFixed(1)}%` : '';
    innerLabel.setAttribute('opacity', String(clamp01((p - 0.3) / 0.45)));

    leader.setAttribute('opacity', String(0.22 + 0.78 * p));
    infoGroup.setAttribute('opacity', String(0.28 + 0.72 * p));
    subEl.textContent = p > 0.05 ? `${fmtNum(curVal)} users · ${share.toFixed(1)}% of top` : 'Awaiting stage';

    if (dropGroup && dropText) {
      const prev = STAGES[i - 1].value;
      const dropPct = ((stage.value - prev) / prev) * 100;
      const shownDrop = dropPct * p;
      dropText.textContent = `↓ ${shownDrop.toFixed(1)}% drop`;
      dropGroup.setAttribute('opacity', String(clamp01(p * 1.6)));
    }
  });

  // Interpolate cumulative retention readout smoothly down the active funnel depth.
  const exactPos = progress * (STAGES.length - 1);
  const lo = Math.floor(exactPos);
  const hi = Math.min(STAGES.length - 1, lo + 1);
  const frac = exactPos - lo;
  const currentUsers = STAGES[lo].value + (STAGES[hi].value - STAGES[lo].value) * frac;
  const currentRate = (currentUsers / totalBase) * 100;

  stageIndicator.textContent = `STAGE ${activeIndex + 1} / ${STAGES.length}`;
  netRateEl.textContent = `${currentRate.toFixed(1)}%`;
  netNoteEl.textContent = `${fmtNum(currentUsers)} active users at ${STAGES[activeIndex].name.toLowerCase()}`;
}

render(0);

const state = { progress: 0 };

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  state,
  {
    progress: 1,
    ease: 'none',
    onUpdate() {
      render(state.progress);
    },
  },
  0,
);
