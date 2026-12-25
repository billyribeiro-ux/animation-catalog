/**
 * Scroll-scrubbed box plot chart.
 *
 * Four test-score distributions draw themselves in sequence: ink IQR boxes rise first,
 * whiskers extend outward to the min and max extremes, vermilion median lines snap across
 * each box, and outlier dots drop into place. The live readout reads the drawn median
 * coordinate directly back from the SVG line geometry.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.45; // seconds the drawing lags behind scroll
const BOX_WIDTH = 92; // pixel width of each ink IQR box
const OUTLIER_DROP = 28; // vertical travel in SVG units for outlier dots
const COHORTS = [
  { name: 'North Ridge', n: 148, min: 56, q1: 68, median: 76.5, q3: 84, max: 93, outliers: [45, 49] },
  { name: 'Cedar Park', n: 162, min: 59, q1: 72, median: 81.2, q3: 88, max: 96, outliers: [48, 99] },
  { name: 'East Valley', n: 134, min: 52, q1: 64, median: 72.8, q3: 81, max: 90, outliers: [43, 96] },
  { name: 'Westbrook', n: 156, min: 63, q1: 76, median: 85.4, q3: 92, max: 98, outliers: [51, 55] },
];
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const svg = document.querySelector('[data-chart]');
const medianValueEl = document.querySelector('[data-median-value]');
const medianCohortEl = document.querySelector('[data-median-cohort]');
const medianDetailEl = document.querySelector('[data-median-detail]');
const phaseEl = document.querySelector('[data-phase]');

const MARGIN = { top: 26, right: 32, bottom: 64, left: 68 };
const WIDTH = 960;
const HEIGHT = 440;
const PLOT_W = WIDTH - MARGIN.left - MARGIN.right;
const PLOT_H = HEIGHT - MARGIN.top - MARGIN.bottom;
const SCORE_MIN = 40;
const SCORE_MAX = 100;

const scoreToY = (score) =>
  MARGIN.top + ((SCORE_MAX - score) / (SCORE_MAX - SCORE_MIN)) * PLOT_H;
const yToScore = (y) =>
  SCORE_MAX - ((y - MARGIN.top) / PLOT_H) * (SCORE_MAX - SCORE_MIN);

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

function el(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return node;
}

// Active cohort focus column behind gridlines and plots
const colStep = PLOT_W / COHORTS.length;
const focusBand = el('rect', {
  x: MARGIN.left,
  y: MARGIN.top,
  width: colStep,
  height: PLOT_H,
  fill: '#eeebe4',
  opacity: 0,
});
const focusRule = el('line', {
  x1: MARGIN.left,
  x2: MARGIN.left + colStep,
  y1: MARGIN.top,
  y2: MARGIN.top,
  stroke: '#df3a1e',
  'stroke-width': 2.5,
  opacity: 0,
});
svg.appendChild(focusBand);
svg.appendChild(focusRule);

// Gridlines and Y-axis ticks
const gridGroup = el('g');
for (let score = SCORE_MIN; score <= SCORE_MAX; score += 10) {
  const y = scoreToY(score);
  gridGroup.appendChild(
    el('line', {
      x1: MARGIN.left,
      x2: WIDTH - MARGIN.right,
      y1: y,
      y2: y,
      stroke: score === SCORE_MIN ? '#14161a' : 'rgba(20, 22, 26, 0.11)',
      'stroke-width': score === SCORE_MIN ? 1.5 : 1,
      fill: 'none',
    })
  );
  const label = el('text', {
    x: MARGIN.left - 14,
    y: y + 4,
    'text-anchor': 'end',
    fill: '#5a606b',
    'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
    'font-size': '12',
    'font-weight': '500',
  });
  label.textContent = String(score);
  gridGroup.appendChild(label);
}
svg.appendChild(gridGroup);

// Active median reference hairline spanning across to the Y-axis
const guideLine = el('line', {
  x1: MARGIN.left,
  x2: MARGIN.left,
  y1: scoreToY(75),
  y2: scoreToY(75),
  stroke: '#df3a1e',
  'stroke-width': 1.25,
  'stroke-dasharray': '4 4',
  opacity: 0,
  fill: 'none',
});
svg.appendChild(guideLine);

const guidePill = el('g', { opacity: 0 });
const guidePillBg = el('rect', {
  x: 10,
  y: -11,
  width: 48,
  height: 22,
  rx: 3,
  fill: '#df3a1e',
});
const guidePillText = el('text', {
  x: 34,
  y: 4,
  'text-anchor': 'middle',
  fill: '#ffffff',
  'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
  'font-size': '11',
  'font-weight': '700',
});
guidePill.appendChild(guidePillBg);
guidePill.appendChild(guidePillText);
svg.appendChild(guidePill);

// Build the four box plots
const plots = COHORTS.map((c, idx) => {
  const cx = MARGIN.left + colStep * (idx + 0.5);
  const yQ1 = scoreToY(c.q1);
  const yQ3 = scoreToY(c.q3);
  const yMed = scoreToY(c.median);
  const yMin = scoreToY(c.min);
  const yMax = scoreToY(c.max);
  const boxH = yQ1 - yQ3;

  const g = el('g');

  // Subtle vertical axis guide per plot
  g.appendChild(
    el('line', {
      x1: cx,
      x2: cx,
      y1: MARGIN.top,
      y2: HEIGHT - MARGIN.bottom,
      stroke: 'rgba(20, 22, 26, 0.05)',
      'stroke-width': 1,
      fill: 'none',
    })
  );

  // Subtle whisker min-max envelope ribbon behind the stems
  const rangeBand = el('rect', {
    x: cx - BOX_WIDTH / 2,
    y: yQ3,
    width: BOX_WIDTH,
    height: boxH,
    fill: 'rgba(20, 22, 26, 0.085)',
    opacity: 0,
  });

  // Whiskers (upper & lower stems + end caps)
  const upperStem = el('line', {
    x1: cx,
    x2: cx,
    y1: yQ3,
    y2: yQ3,
    stroke: '#14161a',
    'stroke-width': 2.8,
    fill: 'none',
  });
  const lowerStem = el('line', {
    x1: cx,
    x2: cx,
    y1: yQ1,
    y2: yQ1,
    stroke: '#14161a',
    'stroke-width': 2.8,
    fill: 'none',
  });
  const upperCap = el('line', {
    x1: cx,
    x2: cx,
    y1: yMax,
    y2: yMax,
    stroke: '#14161a',
    'stroke-width': 3,
    opacity: 0,
    fill: 'none',
  });
  const lowerCap = el('line', {
    x1: cx,
    x2: cx,
    y1: yMin,
    y2: yMin,
    stroke: '#14161a',
    'stroke-width': 3,
    opacity: 0,
    fill: 'none',
  });

  // Ink IQR Box
  const box = el('rect', {
    x: cx - BOX_WIDTH / 2,
    y: yQ1,
    width: BOX_WIDTH,
    height: 0,
    fill: '#16181d',
    stroke: '#16181d',
    'stroke-width': 2,
  });

  // Vermilion Median Line + crisp end ticks
  const medianLine = el('line', {
    x1: cx,
    x2: cx,
    y1: yMed,
    y2: yMed,
    stroke: '#ef3e23',
    'stroke-width': 5,
    'stroke-linecap': 'butt',
    opacity: 0,
    fill: 'none',
  });

  // Median score tag right of the box
  const medianTag = el('text', {
    x: cx + BOX_WIDTH / 2 + 10,
    y: yMed + 4,
    fill: '#df3a1e',
    'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
    'font-size': '13',
    'font-weight': '700',
    opacity: 0,
  });
  medianTag.textContent = c.median.toFixed(1);

  // Outliers
  const outlierNodes = c.outliers.map((val) => {
    const oy = scoreToY(val);
    const dot = el('circle', {
      cx,
      cy: oy - OUTLIER_DROP,
      r: 6.5,
      fill: 'rgba(223, 58, 30, 0.16)',
      stroke: '#df3a1e',
      'stroke-width': 2.8,
      opacity: 0,
    });
    const tag = el('text', {
      x: cx + 12,
      y: oy - OUTLIER_DROP + 3.5,
      fill: '#b92d17',
      'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
      'font-size': '10.5',
      'font-weight': '600',
      opacity: 0,
    });
    tag.textContent = String(val);
    return { dot, tag, targetY: oy, val };
  });

  // X-axis cohort label
  const nameLabel = el('text', {
    x: cx,
    y: HEIGHT - MARGIN.bottom + 28,
    'text-anchor': 'middle',
    fill: '#14161a',
    'font-family': 'Inter Var, sans-serif',
    'font-size': '14',
    'font-weight': '600',
  });
  nameLabel.textContent = c.name;

  const subLabel = el('text', {
    x: cx,
    y: HEIGHT - MARGIN.bottom + 46,
    'text-anchor': 'middle',
    fill: '#6b707a',
    'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
    'font-size': '11',
  });
  subLabel.textContent = `n=${c.n} · Q1 ${c.q1} / Q3 ${c.q3}`;

  g.append(rangeBand, upperStem, lowerStem, upperCap, lowerCap, box, medianLine, medianTag, nameLabel, subLabel);
  outlierNodes.forEach(({ dot, tag }) => g.append(dot, tag));
  svg.appendChild(g);

  return {
    cohort: c,
    cx,
    yQ1,
    yQ3,
    yMed,
    yMin,
    yMax,
    boxH,
    rangeBand,
    upperStem,
    lowerStem,
    upperCap,
    lowerCap,
    box,
    medianLine,
    medianTag,
    outlierNodes,
  };
});

/**
 * Render the entire chart from normalized scroll progress p in [0, 1].
 *
 * Choreography targets:
 *   p = 0.0  -> All four ink boxes half risen (~48–56%), no whiskers/medians/outliers yet.
 *   p = 0.5  -> All four boxes full height; plots 0 & 1 have extended whiskers + vermilion medians;
 *               plots 2 & 3 still have boxes only.
 *   p = 1.0  -> All four plots complete with whiskers, vermilion medians, and dropped outlier dots.
 */
function render(progress) {
  const p = clamp01(progress);
  let activePlotIndex = 0;
  let completedPlots = 0;

  plots.forEach((plot, i) => {
    // 1. Box rise: starts already ~46–56% risen at p=0 so frame 0 reads clearly as "boxes half risen"
    const baseRise = 0.46 + (3 - i) * 0.035;
    const boxWindowStart = i * 0.04;
    const boxWindowEnd = 0.24 + i * 0.04;
    const boxLocal = clamp01((p - boxWindowStart) / (boxWindowEnd - boxWindowStart));
    const rise = baseRise + (1 - baseRise) * easeOutCubic(boxLocal);
    const curH = plot.boxH * rise;
    const curTop = plot.yQ1 - curH;
    plot.box.setAttribute('y', curTop.toFixed(2));
    plot.box.setAttribute('height', curH.toFixed(2));

    // 2. Whiskers extend:
    //    Plots 0 & 1 extend across p in [0.22..0.46] -> fully extended at p = 0.50
    //    Plots 2 & 3 extend across p in [0.54..0.78] -> untouched at p = 0.50, complete by 1.0
    const wStart = i < 2 ? 0.22 + i * 0.08 : 0.55 + (i - 2) * 0.08;
    const wEnd = wStart + 0.16;
    const wT = easeOutCubic(clamp01((p - wStart) / (wEnd - wStart)));

    const curUpperY = plot.yQ3 + (plot.yMax - plot.yQ3) * wT;
    const curLowerY = plot.yQ1 + (plot.yMin - plot.yQ1) * wT;
    plot.rangeBand.setAttribute('y', curUpperY.toFixed(2));
    plot.rangeBand.setAttribute('height', Math.max(0, curLowerY - curUpperY).toFixed(2));
    plot.rangeBand.setAttribute('opacity', Math.min(1, wT * 1.4).toFixed(3));
    plot.upperStem.setAttribute('y1', plot.yQ3.toFixed(2));
    plot.upperStem.setAttribute('y2', curUpperY.toFixed(2));
    plot.lowerStem.setAttribute('y1', plot.yQ1.toFixed(2));
    plot.lowerStem.setAttribute('y2', curLowerY.toFixed(2));

    const capT = clamp01((wT - 0.72) / 0.28);
    const capHalf = 26 * easeOutCubic(capT);
    plot.upperCap.setAttribute('x1', (plot.cx - capHalf).toFixed(2));
    plot.upperCap.setAttribute('x2', (plot.cx + capHalf).toFixed(2));
    plot.upperCap.setAttribute('opacity', capT.toFixed(3));
    plot.lowerCap.setAttribute('x1', (plot.cx - capHalf).toFixed(2));
    plot.lowerCap.setAttribute('x2', (plot.cx + capHalf).toFixed(2));
    plot.lowerCap.setAttribute('opacity', capT.toFixed(3));

    // 3. Median line snaps in right after whiskers settle
    const mStart = wEnd - 0.02;
    const mEnd = mStart + 0.08;
    const mT = clamp01((p - mStart) / (mEnd - mStart));
    const mEase = easeOutBack(mT);
    const medHalf = (BOX_WIDTH / 2 + 5) * Math.min(1.04, Math.max(0, mEase));
    plot.medianLine.setAttribute('x1', (plot.cx - medHalf).toFixed(2));
    plot.medianLine.setAttribute('x2', (plot.cx + medHalf).toFixed(2));
    plot.medianLine.setAttribute('opacity', mT > 0.01 ? '1' : '0');
    plot.medianTag.setAttribute('opacity', clamp01((mT - 0.4) / 0.6).toFixed(3));

    if (mT > 0.35) {
      activePlotIndex = i;
    }

    // 4. Outliers drop as dots near the final stage (p in [0.76..0.96])
    const oBaseStart = 0.76 + i * 0.035;
    let allOutliersSettled = true;
    plot.outlierNodes.forEach((o, oi) => {
      const oStart = oBaseStart + oi * 0.025;
      const oEnd = oStart + 0.09;
      const oT = clamp01((p - oStart) / (oEnd - oStart));
      if (oT < 0.99) allOutliersSettled = false;
      const eased = easeOutBack(oT);
      const cy = o.targetY - OUTLIER_DROP * (1 - eased);
      o.dot.setAttribute('cy', cy.toFixed(2));
      o.dot.setAttribute('opacity', clamp01(oT * 2.2).toFixed(3));
      o.tag.setAttribute('y', (cy + 3.5).toFixed(2));
      o.tag.setAttribute('opacity', clamp01((oT - 0.35) / 0.65).toFixed(3));
    });

    if (wT >= 0.99 && mT >= 0.99 && allOutliersSettled) {
      completedPlots += 1;
    }
  });

  // Read the live median value directly from the drawn SVG element
  const active = plots[activePlotIndex];
  const medianVisible = parseFloat(active.medianLine.getAttribute('opacity')) > 0.5;

  if (medianVisible) {
    const drawnY = parseFloat(active.medianLine.getAttribute('y1'));
    const derivedScore = yToScore(drawnY);
    medianValueEl.textContent = derivedScore.toFixed(1);
    medianCohortEl.textContent = active.cohort.name;
    medianDetailEl.textContent =
      completedPlots === 4
        ? `IQR ${active.cohort.q1}–${active.cohort.q3} · 4 / 4 complete`
        : `IQR ${active.cohort.q1}–${active.cohort.q3} · ${activePlotIndex + 1} / 4 drawn`;

    const bandX = MARGIN.left + colStep * activePlotIndex;
    focusBand.setAttribute('x', bandX.toFixed(2));
    focusBand.setAttribute('opacity', '1');
    focusRule.setAttribute('x1', bandX.toFixed(2));
    focusRule.setAttribute('x2', (bandX + colStep).toFixed(2));
    focusRule.setAttribute('opacity', '1');

    guideLine.setAttribute('x1', String(MARGIN.left));
    guideLine.setAttribute('x2', String(active.cx - BOX_WIDTH / 2 - 6));
    guideLine.setAttribute('y1', drawnY.toFixed(2));
    guideLine.setAttribute('y2', drawnY.toFixed(2));
    guideLine.setAttribute('opacity', '0.85');

    guidePill.setAttribute('transform', `translate(0, ${drawnY.toFixed(2)})`);
    guidePill.setAttribute('opacity', '1');
    guidePillText.textContent = derivedScore.toFixed(1);
  } else {
    // While boxes are still rising, read the rising top edge of the first box
    const boxY = parseFloat(plots[0].box.getAttribute('y'));
    const boxH = parseFloat(plots[0].box.getAttribute('height'));
    const risingMidY = boxY + boxH * 0.5;
    const liveScore = yToScore(risingMidY);
    medianValueEl.textContent = liveScore.toFixed(1);
    medianCohortEl.textContent = plots[0].cohort.name;
    medianDetailEl.textContent = 'Boxes rising · reading midpoint';
    focusBand.setAttribute('opacity', '0');
    focusRule.setAttribute('opacity', '0');
    guideLine.setAttribute('opacity', '0');
    guidePill.setAttribute('opacity', '0');
  }

  if (p < 0.25) {
    phaseEl.textContent = 'STAGE 01 · BOXES RISING';
  } else if (p < 0.72) {
    phaseEl.textContent = 'STAGE 02 · WHISKERS & MEDIANS';
  } else {
    phaseEl.textContent = 'STAGE 03 · ALL FOUR COMPLETE + OUTLIERS';
  }
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  render(1);
} else {
  render(0);

  const state = { progress: 0 };
  const tl = gsap.timeline({
    defaults: { duration: 1 },
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate() {
      render(state.progress);
    },
  });

  tl.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);
}
