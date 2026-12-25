import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const TYPE_END = 0.24;
const STREAM_START = 0.16;
const STREAM_SPAN = 0.78;

const ROWS = [
  { id: 'V-101', name: 'ALDER CROSS', tons: '8,900', status: 'ACTIVE', pass: false, reason: '≤12k' },
  { id: 'V-104', name: 'NORTHERN ARC', tons: '18,400', status: 'ACTIVE', pass: true },
  { id: 'V-102', name: 'BERGEN MIST', tons: '16,100', status: 'DOCKED', pass: false, reason: 'DOCKED' },
  { id: 'V-107', name: 'KESTREL BAY', tons: '14,250', status: 'ACTIVE', pass: true },
  { id: 'V-105', name: 'CINDER PEAK', tons: '6,400', status: 'ACTIVE', pass: false, reason: '≤12k' },
  { id: 'V-108', name: 'MARE LIBRUM', tons: '19,300', status: 'REPAIR', pass: false, reason: 'REPAIR' },
  { id: 'V-109', name: 'SOLSTICE IV', tons: '22,800', status: 'ACTIVE', pass: true },
  { id: 'V-112', name: 'VERDANT SUN', tons: '11,200', status: 'ACTIVE', pass: false, reason: '≤12k' },
];

const SQL_TOKENS = [
  { t: 'SELECT', cls: 'sql-kw' },
  { t: ' vessel, port, tons ', cls: 'sql-id' },
  { t: 'FROM', cls: 'sql-kw' },
  { t: ' fleet ', cls: 'sql-id' },
  { t: 'WHERE', cls: 'sql-kw' },
  { t: ' tons ', cls: 'sql-id' },
  { t: '>', cls: 'sql-op' },
  { t: ' 12000 ', cls: 'sql-lit' },
  { t: 'AND', cls: 'sql-kw' },
  { t: ' status ', cls: 'sql-id' },
  { t: '=', cls: 'sql-op' },
  { t: " 'ACTIVE'", cls: 'sql-lit' },
];
const FULL_LEN = SQL_TOKENS.reduce((s, tok) => s + tok.t.length, 0);

const board = document.getElementById('board');
const rowsLayer = document.getElementById('rowsLayer');
const sourceHints = document.getElementById('sourceHints');
const sqlLine = document.getElementById('sqlLine');
const queryMeta = document.getElementById('queryMeta');
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const sourceCount = document.getElementById('sourceCount');
const resultTitle = document.getElementById('resultTitle');
const resultCount = document.getElementById('resultCount');
const divertCount = document.getElementById('divertCount');
const resultEmpty = document.getElementById('resultEmpty');
const divertEmpty = document.getElementById('divertEmpty');
const resultTotal = document.getElementById('resultTotal');
const resultPane = document.getElementById('resultPane');
const gateAura = document.getElementById('gateAura');
const gateOuter = document.getElementById('gateOuter');
const gateSlit = document.getElementById('gateSlit');
const gateScan = document.getElementById('gateScan');
const gateTitle = document.getElementById('gateTitle');
const gateRule = document.getElementById('gateRule');
const ribbonIn = document.getElementById('ribbonIn');
const ribbonPass = document.getElementById('ribbonPass');
const ribbonFail = document.getElementById('ribbonFail');
const pulsePass = document.getElementById('pulsePass');
const pulseFail = document.getElementById('pulseFail');
const mScanned = document.getElementById('mScanned');
const mPassed = document.getElementById('mPassed');
const mDiverted = document.getElementById('mDiverted');
const phaseLabel = document.getElementById('phaseLabel');
const progressFill = document.getElementById('progressFill');

const rowEls = [];
let passRank = 0;
let failRank = 0;

ROWS.forEach((row, i) => {
  const hint = document.createElement('div');
  hint.className = 'slot-hint';
  hint.style.top = `${12 + i * 47}px`;
  sourceHints.appendChild(hint);

  const el = document.createElement('div');
  el.className = `row-card ${row.status === 'ACTIVE' ? 'is-active' : 'is-warn'}`;
  el.innerHTML = `<span class="rid">${row.id}</span><span class="rname">${row.name}</span><span class="rtons">${row.tons}</span><span class="rstat">${row.status}</span>`;
  rowsLayer.appendChild(el);

  const targetIndex = row.pass ? passRank++ : failRank++;
  rowEls.push({ el, row, index: i, targetIndex });
});

function buildSqlMarkup(charCount) {
  let left = Math.max(6, Math.min(FULL_LEN, Math.round(charCount)));
  let html = '';
  for (const tok of SQL_TOKENS) {
    if (left <= 0) break;
    const slice = tok.t.slice(0, left);
    html += `<span class="${tok.cls}">${slice}</span>`;
    left -= tok.t.length;
  }
  return html + '<span class="caret"></span>';
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function quadBezier(p0, p1, p2, t) {
  const u = 1 - t;
  return u * u * p0 + 2 * u * t * p1 + t * t * p2;
}

let geom = null;

function measure() {
  const w = board.clientWidth || 1180;
  const h = board.clientHeight || 480;
  const srcX = w * 0.022 + 10;
  const srcW = w * 0.298 - 20;
  const srcTop = h * 0.095 + 11;
  const srcStep = (h * 0.85 - 22) / 8;
  const rowH = Math.max(26, Math.min(36, srcStep - 8));

  const resX = w * 0.672 + 12;
  const resW = w * 0.306 - 24;
  const resTop = h * 0.095 + 12;
  const resStep = Math.max(30, Math.min(41, (h * 0.362 - 48) / 3));

  const divX = resX;
  const divTop = h * 0.544 + 10;
  const divStep = Math.max(25, Math.min(34, (h * 0.401 - 18) / 5));

  const gateX = w * 0.5 - srcW * 0.5;
  const gateY = h * 0.4 - rowH * 0.5;

  // Keep source hints aligned with actual row positions
  Array.from(sourceHints.children).forEach((hint, idx) => {
    hint.style.top = `${11 + idx * srcStep}px`;
    hint.style.height = `${rowH}px`;
  });

  geom = { w, h, srcX, srcW, srcTop, srcStep, rowH, resX, resW, resTop, resStep, divX, divTop, divStep, gateX, gateY };
}

function render(p) {
  if (!geom) measure();
  const { w, srcX, srcW, srcTop, srcStep, rowH, resX, resW, resTop, resStep, divX, divTop, divStep, gateX, gateY } = geom;

  // 1. Typewriter SQL bar
  const typeT = clamp01(p / TYPE_END);
  const chars = 6 + (FULL_LEN - 6) * typeT;
  sqlLine.innerHTML = buildSqlMarkup(chars);
  queryMeta.textContent = typeT < 1 ? 'TYPING QUERY…' : p < 0.94 ? 'EXECUTING STREAM' : 'DONE · 12ms';
  queryMeta.style.color = p >= 0.94 ? '#2dd47a' : typeT >= 1 ? '#f3b54a' : '#465667';

  // 2. Gate glow and ribbons
  const gateActivity = p < 0.14 ? 0 : p < 0.88 ? easeInOut(clamp01((p - 0.14) / 0.18)) : 1 - (p - 0.88) * 3.2;
  const gateDone = clamp01((p - 0.88) / 0.12);
  gateAura.setAttribute('opacity', (gateActivity * 0.95 + gateDone * 0.35).toFixed(3));
  gateSlit.setAttribute('opacity', (0.15 + gateActivity * 0.85 + gateDone * 0.35).toFixed(3));
  gateOuter.setAttribute('stroke', gateActivity > 0.15 || gateDone > 0.2 ? '#2dd47a' : '#243242');
  gateOuter.setAttribute('stroke-width', (1.5 + gateActivity * 0.8).toFixed(2));
  const scanY = 110 + ((p * 6.5) % 1) * 190;
  gateScan.setAttribute('y1', scanY.toFixed(1));
  gateScan.setAttribute('y2', scanY.toFixed(1));
  gateScan.setAttribute('opacity', (gateActivity * 0.9).toFixed(3));

  ribbonIn.setAttribute('opacity', (gateActivity * 0.55).toFixed(3));
  ribbonPass.setAttribute('opacity', (Math.max(gateActivity, gateDone * 0.65)).toFixed(3));
  ribbonFail.setAttribute('opacity', (gateActivity * 0.85).toFixed(3));

  const pt = (p * 3.5) % 1;
  pulsePass.setAttribute('cx', quadBezier(590, 665, 792, pt).toFixed(1));
  pulsePass.setAttribute('cy', quadBezier(190, 190, 142, pt).toFixed(1));
  pulsePass.setAttribute('opacity', (gateActivity * 0.95).toFixed(3));
  const ft = ((p * 3.5) + 0.45) % 1;
  pulseFail.setAttribute('cx', quadBezier(590, 662, 792, ft).toFixed(1));
  pulseFail.setAttribute('cy', quadBezier(218, 218, 360, ft).toFixed(1));
  pulseFail.setAttribute('opacity', (gateActivity * 0.9).toFixed(3));

  gateTitle.textContent = gateDone > 0.5 ? 'FILTER DONE' : gateActivity > 0.15 ? 'EVALUATING' : 'WHERE GATE';
  gateTitle.style.color = gateDone > 0.5 || gateActivity > 0.15 ? '#2dd47a' : '#7d91a5';
  gateRule.style.borderColor = gateActivity > 0.15 || gateDone > 0.2 ? 'rgba(45, 212, 122, 0.42)' : '#212e3c';
  gateRule.style.color = gateActivity > 0.15 || gateDone > 0.2 ? '#d7f7e4' : '#7d91a5';

  // 3. Stream each row through the gate
  let scanned = 0;
  let passed = 0;
  let diverted = 0;
  let remaining = 0;
  const perRow = 0.28;
  const gap = (STREAM_SPAN - perRow) / (ROWS.length - 1);

  for (const item of rowEls) {
    const start = STREAM_START + item.index * gap;
    const local = clamp01((p - start) / perRow);
    const sy = srcTop + item.index * srcStep;
    const el = item.el;

    el.style.width = `${srcW}px`;
    el.style.height = `${rowH}px`;

    let x = srcX;
    let y = sy;
    let scale = 1;
    let opacity = 1;
    let rot = 0;
    let width = srcW;
    let border = '#243242';
    let bg = '#131b24';

    if (local <= 0) {
      remaining++;
      el.classList.remove('is-pass-settled', 'is-fail-settled');
    } else if (local < 0.48) {
      // Approach gate
      scanned++;
      const u = easeInOut(local / 0.48);
      x = quadBezier(srcX, (srcX + gateX) * 0.5, gateX, u);
      y = quadBezier(sy, sy, gateY, u);
      scale = 1 - u * 0.06;
      border = u > 0.65 ? '#f3b54a' : '#35506d';
      el.classList.remove('is-pass-settled', 'is-fail-settled');
    } else if (local < 1) {
      // Exit gate — pass goes cleanly up-right, fail dims & curves down-right
      scanned++;
      const u = easeInOut((local - 0.48) / 0.52);
      if (item.row.pass) {
        const ty = resTop + item.targetIndex * resStep;
        x = quadBezier(gateX, (gateX + resX) * 0.5, resX, u);
        y = quadBezier(gateY, gateY - 12, ty, u);
        width = srcW + (resW - srcW) * u;
        border = `rgba(45, 212, 122, ${(0.45 + u * 0.25).toFixed(2)})`;
        bg = '#11211b';
        el.classList.add('is-pass-settled');
        el.classList.remove('is-fail-settled');
      } else {
        const ty = divTop + item.targetIndex * divStep;
        x = quadBezier(gateX, gateX + w * 0.025, divX, u);
        y = quadBezier(gateY, divTop + divStep * 2.2, ty, u);
        width = srcW + (resW - srcW) * u;
        opacity = 1 - u * 0.42;
        scale = 0.94 - u * 0.05;
        rot = Math.sin(u * Math.PI) * 3.0;
        border = `rgba(232, 107, 94, ${(0.55 - u * 0.22).toFixed(2)})`;
        bg = '#191214';
        el.classList.add('is-fail-settled');
        el.classList.remove('is-pass-settled');
      }
    } else {
      // Settled
      scanned++;
      if (item.row.pass) {
        passed++;
        x = resX;
        y = resTop + item.targetIndex * resStep;
        width = resW;
        border = 'rgba(45, 212, 122, 0.62)';
        bg = '#0f221a';
        el.classList.add('is-pass-settled');
        el.classList.remove('is-fail-settled');
      } else {
        diverted++;
        x = divX;
        y = divTop + item.targetIndex * divStep;
        width = resW;
        opacity = 0.56;
        scale = 0.98;
        el.style.height = `${Math.max(22, divStep - 6)}px`;
        border = 'rgba(232, 107, 94, 0.26)';
        bg = '#151012';
        el.classList.add('is-fail-settled');
        el.classList.remove('is-pass-settled');
      }
    }

    el.style.width = `${width}px`;
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)}) rotate(${rot.toFixed(2)}deg)`;
    el.style.opacity = opacity.toFixed(3);
    el.style.borderColor = border;
    el.style.background = bg;
    el.style.zIndex = local > 0 && local < 1 ? '10' : '3';
  }

  // 4. Pane states & HUD counters
  sourceCount.textContent = `${remaining} LEFT`;
  resultCount.textContent = passed === 0 ? '0 ROWS' : `${passed} MATCHED`;
  resultCount.style.color = passed > 0 ? '#2dd47a' : '#7d91a5';
  resultTitle.style.color = passed > 0 ? '#2dd47a' : '#e8eef4';
  divertCount.textContent = `${diverted}`;

  resultEmpty.style.opacity = (passed > 0 || p > 0.34 ? 0 : 1).toFixed(2);
  divertEmpty.style.opacity = (diverted > 0 || p > 0.3 ? 0 : 1).toFixed(2);
  resultTotal.style.opacity = clamp01((p - 0.88) / 0.1).toFixed(2);
  resultPane.style.borderColor =
    passed === 3 ? 'rgba(45, 212, 122, 0.65)' : passed > 0 ? 'rgba(45, 212, 122, 0.38)' : 'rgba(45, 212, 122, 0.22)';
  resultPane.style.boxShadow = passed === 3 ? '0 0 38px rgba(45, 212, 122, 0.14)' : 'none';

  mScanned.textContent = `${scanned} / 8`;
  mPassed.textContent = `${passed}`;
  mDiverted.textContent = `${diverted}`;
  progressFill.style.width = `${(p * 100).toFixed(1)}%`;

  if (p < 0.08) {
    statusDot.style.background = '#465667';
    statusText.textContent = 'IDLE · 8 ROWS';
    statusText.style.color = '#7d91a5';
    phaseLabel.textContent = 'SCROLL TO EXECUTE';
  } else if (p < 0.92) {
    statusDot.style.background = '#f3b54a';
    statusText.textContent = `STREAMING · ${scanned} / 8`;
    statusText.style.color = '#f3b54a';
    phaseLabel.textContent = 'EVALUATING WHERE PREDICATE';
  } else {
    statusDot.style.background = '#2dd47a';
    statusText.textContent = '3 MATCHED · 5 DROPPED';
    statusText.style.color = '#2dd47a';
    phaseLabel.textContent = 'RESULT SET READY';
  }
}

measure();
render(0);

window.addEventListener('resize', () => {
  measure();
  render(proxy.p);
});

const proxy = { p: 0 };
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  proxy.p = 1;
  render(1);
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => render(proxy.p),
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
}
