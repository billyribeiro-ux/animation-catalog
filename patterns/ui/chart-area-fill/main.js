/**
 * Area chart filling upward from the baseline. Scroll progress drives a smooth wave rise
 * across every data vertex so the filled gradient polygon and top spline lift vertically from
 * zero into their full curve, accompanied by peak callouts and live totals.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the area fill lags behind scroll
const WAVE_SPREAD = 0.36; // fraction of progress staggered left-to-right across vertices
const BASE_FLOOR = 0.04; // subtle resting fill visible at progress 0
const PROFILES = {
  annual: {
    primary: [24, 34, 48, 63, 78, 89, 94, 86, 72, 58, 42, 36],
    secondary: [18, 22, 29, 36, 44, 51, 56, 52, 43, 35, 27, 23],
  },
  summer: {
    primary: [38, 52, 66, 79, 91, 97, 95, 88, 76, 62, 49, 44],
    secondary: [24, 30, 38, 46, 55, 62, 64, 58, 49, 41, 33, 29],
  },
  winter: {
    primary: [16, 20, 28, 39, 48, 55, 61, 58, 47, 36, 26, 22],
    secondary: [14, 18, 24, 31, 38, 44, 49, 45, 37, 29, 22, 19],
  },
};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const PAD = { left: 48, right: 24, top: 24, bottom: 38 };
const W = 1000;
const H = 350;
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;
const BASE_Y = PAD.top + PLOT_H;

const gridGroup = document.querySelector('[data-grid]');
const areaPrimary = document.querySelector('[data-area-primary]');
const linePrimary = document.querySelector('[data-line-primary]');
const areaSecondary = document.querySelector('[data-area-secondary]');
const lineSecondary = document.querySelector('[data-line-secondary]');
const dotsGroup = document.querySelector('[data-dots]');
const peakTag = document.querySelector('[data-peak-tag]');
const peakText = document.querySelector('[data-peak-text]');
const kpiPrimary = document.querySelector('[data-kpi-primary]');
const kpiSecondary = document.querySelector('[data-kpi-secondary]');
const kpiPeak = document.querySelector('[data-kpi-peak]');
const stageLabel = document.querySelector('[data-stage-label]');
const cueFill = document.querySelector('[data-cue-fill]');
const pillBtns = [...document.querySelectorAll('[data-series]')];

const easeRise = gsap.parseEase('power2.out');
let activeKey = 'annual';
let currentProgress = 0;

// Draw Y-axis gridlines and X-axis month ticks once.
for (let step = 0; step <= 4; step++) {
  const val = step * 25;
  const y = BASE_Y - (val / 100) * PLOT_H;
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', String(PAD.left));
  line.setAttribute('x2', String(W - PAD.right));
  line.setAttribute('y1', y.toFixed(1));
  line.setAttribute('y2', y.toFixed(1));
  line.setAttribute('stroke', step === 0 ? 'rgba(23,26,25,0.2)' : 'rgba(23,26,25,0.08)');
  line.setAttribute('stroke-width', '1');
  gridGroup.appendChild(line);

  const label = document.createElementNS(SVG_NS, 'text');
  label.setAttribute('x', String(PAD.left - 10));
  label.setAttribute('y', (y + 4).toFixed(1));
  label.setAttribute('text-anchor', 'end');
  label.setAttribute('class', 'axis-text');
  label.textContent = `${val}`;
  gridGroup.appendChild(label);
}

const dotEls = MONTHS.map((month, i) => {
  const x = PAD.left + (i / (MONTHS.length - 1)) * PLOT_W;
  const label = document.createElementNS(SVG_NS, 'text');
  label.setAttribute('x', x.toFixed(1));
  label.setAttribute('y', String(H - 10));
  label.setAttribute('text-anchor', 'middle');
  label.setAttribute('class', 'axis-text');
  label.textContent = month;
  gridGroup.appendChild(label);

  const dot = document.createElementNS(SVG_NS, 'circle');
  dot.setAttribute('cx', x.toFixed(1));
  dot.setAttribute('cy', BASE_Y.toFixed(1));
  dot.setAttribute('r', '4.2');
  dot.setAttribute('fill', '#ffffff');
  dot.setAttribute('stroke', '#0f766e');
  dot.setAttribute('stroke-width', '2.5');
  dotsGroup.appendChild(dot);
  return dot;
});

// Smooth Catmull-Rom to cubic Bezier path helper.
function smoothPath(points) {
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = Math.min(BASE_Y, p1.y + (p2.y - p0.y) / 6);
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = Math.min(BASE_Y, p2.y - (p3.y - p1.y) / 6);
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function buildPoints(values, progress, lag = 0) {
  const span = 1 - WAVE_SPREAD;
  return values.map((val, i) => {
    const x = PAD.left + (i / (values.length - 1)) * PLOT_W;
    const delay = (i / (values.length - 1)) * WAVE_SPREAD + lag;
    const raw = gsap.utils.clamp(0, 1, (progress - delay) / Math.max(0.12, span - lag));
    const lift = BASE_FLOOR + (1 - BASE_FLOOR) * easeRise(raw);
    const y = BASE_Y - ((val * lift) / 100) * PLOT_H;
    return { x, y, raw, scaledVal: val * lift };
  });
}

function drawChart(progress) {
  currentProgress = progress;
  const profile = PROFILES[activeKey];
  const primaryPts = buildPoints(profile.primary, progress, 0);
  const secondaryPts = buildPoints(profile.secondary, progress, 0.08);

  const pLine = smoothPath(primaryPts);
  const sLine = smoothPath(secondaryPts);
  const tail = ` L ${(PAD.left + PLOT_W).toFixed(1)} ${BASE_Y} L ${PAD.left} ${BASE_Y} Z`;

  linePrimary.setAttribute('d', pLine);
  areaPrimary.setAttribute('d', pLine + tail);
  lineSecondary.setAttribute('d', sLine);
  areaSecondary.setAttribute('d', sLine + tail);

  let peakIdx = 0;
  let sumPrimary = 0;
  let sumSecondary = 0;
  primaryPts.forEach((pt, i) => {
    sumPrimary += pt.scaledVal;
    sumSecondary += secondaryPts[i].scaledVal;
    if (pt.scaledVal > primaryPts[peakIdx].scaledVal) peakIdx = i;
    dotEls[i].setAttribute('cy', pt.y.toFixed(1));
    dotEls[i].setAttribute('opacity', String(gsap.utils.clamp(0, 1, pt.raw * 1.4).toFixed(2)));
  });

  const peakPt = primaryPts[peakIdx];
  const tagX = gsap.utils.clamp(PAD.left, W - PAD.right - 132, peakPt.x - 66);
  const tagY = Math.max(4, peakPt.y - 40);
  peakTag.setAttribute('transform', `translate(${tagX.toFixed(1)} ${tagY.toFixed(1)})`);
  peakTag.style.opacity = progress > 0.72 ? String(gsap.utils.clamp(0, 1, (progress - 0.72) / 0.22).toFixed(2)) : '0';
  peakText.textContent = `Peak · ${peakPt.scaledVal.toFixed(1)} MW`;

  kpiPrimary.textContent = `${sumPrimary.toFixed(1)} MWh`;
  kpiSecondary.textContent = `${sumSecondary.toFixed(1)} MWh`;
  kpiPeak.textContent = `${peakPt.scaledVal.toFixed(1)} MW`;
  stageLabel.textContent = `Fill Progress · ${Math.round(progress * 100)}%`;
  cueFill.style.transform = `scaleX(${progress.toFixed(4)})`;
}

// Render initial baseline state cleanly before attaching ScrollTrigger.
drawChart(0);

const state = { progress: 0 };
gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => drawChart(state.progress),
});

pillBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    activeKey = btn.dataset.series;
    pillBtns.forEach((b) => b.classList.toggle('active', b === btn));
    const anim = { t: 0 };
    gsap.to(anim, {
      t: Math.max(0.85, currentProgress),
      duration: 1.1,
      ease: 'power2.out',
      onUpdate: () => drawChart(anim.t),
    });
  });
});
