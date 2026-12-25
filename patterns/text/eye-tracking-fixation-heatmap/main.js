import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const PASSAGE_WORDS = [
  'The', 'human', 'eye', 'does', 'not', 'glide', 'across', 'a', 'sentence.',
  'It', 'leaps', 'in', 'brief,', 'blind', 'saccades,', 'pausing', 'for', 'a',
  'quarter', 'of', 'a', 'second', 'on', 'words', 'that', 'carry', 'weight—',
  'skipping', 'small', 'connectors,', 'arcing', 'back', 'to', 'verify', 'a',
  'clause,', 'and', 'lingering', 'wherever', 'syntax', 'turns', 'unexpected.'
];

// Curated ocular scanpath: [wordIndex, dwellMs, isRegression, yJitterFraction, label?]
const FIXATIONS = [
  [1, 210, false, 0.0],     // 1 human
  [2, 160, false, -0.05],   // 2 eye
  [5, 290, false, 0.04],    // 3 glide
  [8, 340, false, -0.04],   // 4 sentence.
  [5, 410, true, -0.08],    // 5 <- regression: glide
  [10, 220, false, 0.05],   // 6 leaps
  [12, 260, false, -0.04],  // 7 brief,
  [13, 390, false, 0.03],   // 8 blind
  [14, 480, false, -0.02],  // 9 saccades,
  [13, 320, true, 0.05],    // 10 <- regression: blind
  [15, 240, false, 0.04],   // 11 pausing
  [18, 360, false, -0.04],  // 12 quarter
  [21, 250, false, 0.03],   // 13 second
  [23, 270, false, -0.05],  // 14 words
  [25, 220, false, 0.04],   // 15 carry
  [26, 460, false, -0.02],  // 16 weight—
  [27, 230, false, 0.04],   // 17 skipping
  [29, 310, false, -0.05],  // 18 connectors,
  [26, 330, true, 0.03],    // 19 <- regression: weight—
  [30, 240, false, -0.03],  // 20 arcing
  [33, 350, false, 0.04],   // 21 verify
  [35, 380, false, -0.03],  // 22 clause,
  [33, 290, true, 0.06],    // 23 <- regression: verify
  [37, 340, false, -0.03],  // 24 lingering
  [39, 430, false, 0.02],   // 25 syntax
  [41, 560, false, -0.02],  // 26 unexpected.
];

// Additional subtle re-read cluster for richer peak words
const PEAK_TRACKED = [
  { wordIdx: 14, label: 'saccades', maxMs: 480 },
  { wordIdx: 26, label: 'weight—', maxMs: 790 },
  { wordIdx: 13, label: 'blind', maxMs: 710 },
  { wordIdx: 33, label: 'verify', maxMs: 640 },
  { wordIdx: 41, label: 'unexpected', maxMs: 560 },
];

const REGRESSION_INDICES = new Set(
  FIXATIONS.map((f, i) => (f[2] ? i : -1)).filter((i) => i >= 0)
);
const TOTAL_REGRESSIONS = REGRESSION_INDICES.size;

const passageEl = document.getElementById('passage');
const pageWrapEl = document.getElementById('pageWrap');
const heatCanvas = document.getElementById('heatCanvas');
const scanSvg = document.getElementById('scanSvg');
const dwellListEl = document.getElementById('dwellList');
const statFix = document.getElementById('stat-fix');
const statReg = document.getElementById('stat-reg');
const statMs = document.getElementById('stat-ms');
const statPct = document.getElementById('stat-pct');
const phaseTitle = document.getElementById('phaseTitle');
const phaseNote = document.getElementById('phaseNote');
const progressFill = document.getElementById('progressFill');

const wordSpans = PASSAGE_WORDS.map((text, idx) => {
  const span = document.createElement('span');
  span.className = 'w';
  span.dataset.idx = String(idx);
  span.textContent = text;
  passageEl.appendChild(span);
  if (idx < PASSAGE_WORDS.length - 1) {
    passageEl.appendChild(document.createTextNode(' '));
  }
  return span;
});

const dwellRows = PEAK_TRACKED.map((item) => {
  const row = document.createElement('div');
  row.className = 'dwell-row';
  row.innerHTML = `<span class="dwell-word">${item.label}</span><div class="dwell-track"><div class="dwell-fill"></div></div><span class="dwell-ms">0</span>`;
  dwellListEl.appendChild(row);
  return {
    ...item,
    fill: row.querySelector('.dwell-fill'),
    msEl: row.querySelector('.dwell-ms'),
  };
});

// Precompute thermal color LUT (256 RGBA entries)
const HEAT_LUT = new Uint8ClampedArray(256 * 4);
const STOPS = [
  [0.0, 28, 100, 242, 0],
  [0.18, 28, 100, 242, 115],
  [0.38, 34, 197, 94, 170],
  [0.62, 250, 204, 21, 215],
  [0.82, 255, 90, 31, 240],
  [1.0, 185, 28, 28, 255],
];
for (let i = 0; i < 256; i++) {
  const t = i / 255;
  let s0 = STOPS[0];
  let s1 = STOPS[STOPS.length - 1];
  for (let k = 0; k < STOPS.length - 1; k++) {
    if (t >= STOPS[k][0] && t <= STOPS[k + 1][0]) {
      s0 = STOPS[k];
      s1 = STOPS[k + 1];
      break;
    }
  }
  const f = s1[0] === s0[0] ? 0 : (t - s0[0]) / (s1[0] - s0[0]);
  HEAT_LUT[i * 4] = Math.round(s0[1] + (s1[1] - s0[1]) * f);
  HEAT_LUT[i * 4 + 1] = Math.round(s0[2] + (s1[2] - s0[2]) * f);
  HEAT_LUT[i * 4 + 2] = Math.round(s0[3] + (s1[3] - s0[3]) * f);
  HEAT_LUT[i * 4 + 3] = Math.round(s0[4] + (s1[4] - s0[4]) * f);
}

// Offscreen buffers for fast thermal accumulation (no per-frame gradient allocations)
const HEAT_SCALE = 0.5;
const accumCanvas = document.createElement('canvas');
const accumCtx = accumCanvas.getContext('2d', { willReadFrequently: true });
const outCanvas = document.createElement('canvas');
const outCtx = outCanvas.getContext('2d');
const heatCtx = heatCanvas.getContext('2d');

const STAMP_SIZE = 160;
const stampCanvas = document.createElement('canvas');
stampCanvas.width = STAMP_SIZE;
stampCanvas.height = STAMP_SIZE;
const stampCtx = stampCanvas.getContext('2d');
const sg = stampCtx.createRadialGradient(
  STAMP_SIZE / 2, STAMP_SIZE / 2, 0,
  STAMP_SIZE / 2, STAMP_SIZE / 2, STAMP_SIZE / 2
);
sg.addColorStop(0.0, 'rgba(0,0,0,1)');
sg.addColorStop(0.28, 'rgba(0,0,0,0.68)');
sg.addColorStop(0.62, 'rgba(0,0,0,0.22)');
sg.addColorStop(1.0, 'rgba(0,0,0,0)');
stampCtx.fillStyle = sg;
stampCtx.fillRect(0, 0, STAMP_SIZE, STAMP_SIZE);

let nodes = [];
let wrapW = 1;
let wrapH = 1;
let svgEls = null;
let imgData = null;

function buildSvgScaffold() {
  const NS = 'http://www.w3.org/2000/svg';
  scanSvg.innerHTML = '';
  scanSvg.setAttribute('viewBox', `0 0 ${wrapW} ${wrapH}`);

  const defs = document.createElementNS(NS, 'defs');
  const mFwd = document.createElementNS(NS, 'marker');
  mFwd.setAttribute('id', 'arrowFwd');
  mFwd.setAttribute('viewBox', '0 0 8 8');
  mFwd.setAttribute('refX', '6');
  mFwd.setAttribute('refY', '4');
  mFwd.setAttribute('markerWidth', '5');
  mFwd.setAttribute('markerHeight', '5');
  mFwd.setAttribute('orient', 'auto');
  const mp1 = document.createElementNS(NS, 'path');
  mp1.setAttribute('d', 'M1,1 L7,4 L1,7 Z');
  mp1.setAttribute('fill', '#1a4d8f');
  mFwd.appendChild(mp1);

  const mReg = document.createElementNS(NS, 'marker');
  mReg.setAttribute('id', 'arrowReg');
  mReg.setAttribute('viewBox', '0 0 8 8');
  mReg.setAttribute('refX', '6');
  mReg.setAttribute('refY', '4');
  mReg.setAttribute('markerWidth', '5.5');
  mReg.setAttribute('markerHeight', '5.5');
  mReg.setAttribute('orient', 'auto');
  const mp2 = document.createElementNS(NS, 'path');
  mp2.setAttribute('d', 'M1,1 L7,4 L1,7 Z');
  mp2.setAttribute('fill', '#cf3d1e');
  mReg.appendChild(mp2);

  defs.appendChild(mFwd);
  defs.appendChild(mReg);
  scanSvg.appendChild(defs);

  const pathsGroup = document.createElementNS(NS, 'g');
  const dotsGroup = document.createElementNS(NS, 'g');
  const activeRing = document.createElementNS(NS, 'circle');
  activeRing.setAttribute('fill', 'none');
  activeRing.setAttribute('stroke', '#cf3d1e');
  activeRing.setAttribute('stroke-width', '1.8');
  activeRing.setAttribute('opacity', '0');

  const pathEls = [];
  const pathLens = [];
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[i - 1];
    const b = nodes[i];
    const p = document.createElementNS(NS, 'path');
    let d;
    if (b.isRegression) {
      const dx = a.x - b.x;
      const dy = Math.abs(a.y - b.y);
      const lift = Math.max(38, Math.min(68, dx * 0.24 + dy * 0.12));
      const cx1 = a.x - dx * 0.28;
      const cx2 = b.x + dx * 0.28;
      const cy = Math.min(a.y, b.y) - lift;
      d = `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} C ${cx1.toFixed(1)} ${cy.toFixed(1)}, ${cx2.toFixed(1)} ${cy.toFixed(1)}, ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
      p.setAttribute('stroke', '#cf3d1e');
      p.setAttribute('stroke-width', '1.8');
      p.setAttribute('stroke-dasharray', '5 4');
      p.setAttribute('marker-end', 'url(#arrowReg)');
    } else {
      const sameLine = Math.abs(a.y - b.y) < 18;
      if (sameLine) {
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2 - 7;
        d = `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
      } else {
        // Return sweep to next line
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2 + 12;
        d = `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
      }
      p.setAttribute('stroke', '#1a4d8f');
      p.setAttribute('stroke-width', '1.35');
      p.setAttribute('stroke-opacity', '0.68');
    }
    p.setAttribute('d', d);
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke-linecap', 'round');
    pathsGroup.appendChild(p);
    pathEls.push(p);
    const len = p.getTotalLength();
    pathLens.push(len);
    if (!b.isRegression) {
      p.setAttribute('stroke-dasharray', `${len}`);
      p.setAttribute('stroke-dashoffset', `${len}`);
    } else {
      p.setAttribute('opacity', '0');
    }
  }

  const dotEls = nodes.map((n, i) => {
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('transform', `translate(${n.x.toFixed(1)}, ${n.y.toFixed(1)})`);
    g.setAttribute('opacity', '0');

    const circle = document.createElementNS(NS, 'circle');
    circle.setAttribute('r', n.r.toFixed(1));
    circle.setAttribute('fill', n.isRegression ? 'rgba(207, 61, 30, 0.16)' : 'rgba(26, 77, 143, 0.13)');
    circle.setAttribute('stroke', n.isRegression ? '#cf3d1e' : '#1a4d8f');
    circle.setAttribute('stroke-width', n.isRegression ? '1.8' : '1.4');

    const badgeOffsetY = n.isRegression ? -n.r - 8 : n.r + 10;
    const label = document.createElementNS(NS, 'text');
    label.setAttribute('x', '0');
    label.setAttribute('y', badgeOffsetY.toFixed(1));
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('font-family', 'Inter Var, sans-serif');
    label.setAttribute('font-size', '9.5');
    label.setAttribute('font-weight', '600');
    label.setAttribute('fill', n.isRegression ? '#b83216' : '#173e75');
    label.textContent = String(i + 1);

    g.appendChild(circle);
    g.appendChild(label);
    dotsGroup.appendChild(g);
    return { g, circle, label };
  });

  scanSvg.appendChild(pathsGroup);
  scanSvg.appendChild(dotsGroup);
  scanSvg.appendChild(activeRing);

  svgEls = { pathEls, pathLens, dotEls, activeRing };
}

function measure() {
  const wrapRect = pageWrapEl.getBoundingClientRect();
  wrapW = Math.max(200, Math.round(wrapRect.width));
  wrapH = Math.max(160, Math.round(wrapRect.height));

  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  heatCanvas.width = Math.round(wrapW * dpr);
  heatCanvas.height = Math.round(wrapH * dpr);
  heatCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const aw = Math.max(80, Math.round(wrapW * HEAT_SCALE));
  const ah = Math.max(60, Math.round(wrapH * HEAT_SCALE));
  accumCanvas.width = aw;
  accumCanvas.height = ah;
  outCanvas.width = aw;
  outCanvas.height = ah;
  imgData = outCtx.createImageData(aw, ah);

  nodes = FIXATIONS.map(([wordIdx, dwell, isRegression, yJitter]) => {
    const r = wordSpans[wordIdx].getBoundingClientRect();
    const x = r.left - wrapRect.left + r.width * 0.5;
    const y = r.top - wrapRect.top + r.height * (0.5 + yJitter);
    const radius = 8 + Math.sqrt(dwell / 100) * 5.2;
    return { wordIdx, dwell, isRegression, x, y, r: radius };
  });

  buildSvgScaffold();
}

function render(progress) {
  if (!svgEls || !nodes.length) return;
  const p = Math.max(0, Math.min(1, progress));
  const nTotal = nodes.length;

  // Map 0..1 slightly so p=0 is pure clean text, p=0.5 is mid-read (~13 fixations), p=1 is full bloom
  const head = p * nTotal;
  const count = Math.floor(head + 0.0001);
  const frac = Math.max(0, Math.min(1, head - Math.floor(head)));

  // Accumulate thermal heatmap on offscreen buffer
  const aw = accumCanvas.width;
  const ah = accumCanvas.height;
  accumCtx.clearRect(0, 0, aw, ah);

  // Heat builds organically across fixations + gently intensifies during final bloom
  const bloomBoost = 0.85 + Math.pow(p, 1.3) * 0.45;
  let totalMs = 0;
  let regCount = 0;
  const wordMs = new Map();

  for (let i = 0; i < nTotal; i++) {
    const n = nodes[i];
    const amt = i < count ? 1 : i === count && p > 0 ? frac : 0;
    const dot = svgEls.dotEls[i];

    if (amt <= 0.001) {
      dot.g.setAttribute('opacity', '0');
      dot.circle.setAttribute('r', (n.r * 0.4).toFixed(1));
    } else {
      const eased = 1 - Math.pow(1 - amt, 3);
      const scale = 0.45 + 0.55 * eased;
      dot.g.setAttribute('opacity', String(Math.min(1, amt * 1.15).toFixed(3)));
      dot.circle.setAttribute('r', (n.r * scale).toFixed(1));

      // Stamp gaussian onto accum canvas
      const heatAlpha = Math.min(0.85, (n.dwell / 580) * 0.62 * eased * bloomBoost);
      const stampRad = (48 + n.dwell * 0.095) * HEAT_SCALE * (0.65 + 0.35 * eased);
      accumCtx.globalAlpha = heatAlpha;
      accumCtx.drawImage(
        stampCanvas,
        n.x * HEAT_SCALE - stampRad,
        n.y * HEAT_SCALE - stampRad,
        stampRad * 2,
        stampRad * 2
      );

      totalMs += n.dwell * amt;
      if (n.isRegression && amt > 0.25) regCount++;
      wordMs.set(n.wordIdx, (wordMs.get(n.wordIdx) || 0) + n.dwell * amt);
    }

    // Saccade line leading into node i
    if (i > 0) {
      const pathEl = svgEls.pathEls[i - 1];
      const len = svgEls.pathLens[i - 1];
      if (amt <= 0.001) {
        if (n.isRegression) {
          pathEl.setAttribute('opacity', '0');
        } else {
          pathEl.setAttribute('stroke-dashoffset', `${len.toFixed(1)}`);
        }
      } else {
        const lineT = Math.min(1, amt * 1.6);
        if (n.isRegression) {
          pathEl.setAttribute('opacity', lineT.toFixed(3));
        } else {
          pathEl.setAttribute('stroke-dashoffset', `${(len * (1 - lineT)).toFixed(1)}`);
        }
      }
    }
  }
  accumCtx.globalAlpha = 1;

  // Colorize thermal accumulation buffer through LUT
  const src = accumCtx.getImageData(0, 0, aw, ah).data;
  const dst = imgData.data;
  const heatScaleOpacity = p < 0.02 ? 0 : Math.min(1, (p - 0.02) * 3.5);
  for (let i = 0; i < src.length; i += 4) {
    const a = src[i + 3];
    if (a < 6) {
      dst[i + 3] = 0;
    } else {
      const idx = Math.min(255, Math.round(a * 1.15)) * 4;
      dst[i] = HEAT_LUT[idx];
      dst[i + 1] = HEAT_LUT[idx + 1];
      dst[i + 2] = HEAT_LUT[idx + 2];
      dst[i + 3] = Math.round(HEAT_LUT[idx + 3] * heatScaleOpacity);
    }
  }
  outCtx.putImageData(imgData, 0, 0);
  heatCtx.clearRect(0, 0, wrapW, wrapH);
  heatCtx.drawImage(outCanvas, 0, 0, wrapW, wrapH);

  // Active gaze reticle on latest completed fixation
  const activeIdx = Math.min(nTotal - 1, Math.max(0, count - 1));
  if (p > 0.02 && p < 0.99 && count >= 1) {
    const active = nodes[activeIdx];
    svgEls.activeRing.setAttribute('cx', active.x.toFixed(1));
    svgEls.activeRing.setAttribute('cy', active.y.toFixed(1));
    svgEls.activeRing.setAttribute('r', (active.r + 7).toFixed(1));
    svgEls.activeRing.setAttribute('opacity', '0.9');
  } else {
    svgEls.activeRing.setAttribute('opacity', '0');
  }

  // Telemetry & margin dwell bars
  const shownCount = Math.min(nTotal, Math.round(p * nTotal));
  statFix.textContent = `${String(shownCount).padStart(2, '0')} / ${nTotal}`;
  statReg.textContent = `${regCount} / ${TOTAL_REGRESSIONS}`;
  statMs.textContent = `${(totalMs / 1000).toFixed(2)} s`;
  statPct.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
  progressFill.style.width = `${(p * 100).toFixed(2)}%`;

  if (p < 0.08) {
    phaseTitle.textContent = 'Clean Page';
    phaseNote.textContent = 'Text calibrated between corner fiducials. Scroll to trace the gaze path.';
  } else if (p < 0.85) {
    phaseTitle.textContent = 'Active Scanpath';
    phaseNote.textContent = 'Saccades stitch fixations forward while dashed arcs mark backward re-reads.';
  } else {
    phaseTitle.textContent = 'Full Heat Bloom';
    phaseNote.textContent = 'Cumulative dwell concentrates on “weight—”, “blind”, “verify”, and “unexpected.”';
  }

  for (const row of dwellRows) {
    const ms = Math.round(wordMs.get(row.wordIdx) || 0);
    const pct = Math.min(100, (ms / 800) * 100);
    row.fill.style.width = `${pct.toFixed(1)}%`;
    row.fill.style.background =
      ms > 600 ? '#b91c1c' : ms > 400 ? '#e85d1a' : ms > 220 ? '#d9a404' : '#1a4d8f';
    row.msEl.textContent = String(ms);
  }
}

async function init() {
  await document.fonts.ready;
  measure();

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const proxy = { p: 0 };

  if (reduced) {
    render(1);
    return;
  }

  render(0);

  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => render(proxy.p),
  });

  window.addEventListener('resize', () => {
    measure();
    render(proxy.p);
  });
}

init();
