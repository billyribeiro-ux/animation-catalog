import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const UNIQUE_MIN_OPACITY = 0.28;
const DOC_A_SHIFT = -8;
const DOC_B_SHIFT = 10;

const MATCHES = [
  { id: 0, label: '01', stroke: '#c2410c', fill: 'rgba(251, 146, 60, 0.28)' },
  { id: 1, label: '02', stroke: '#0f766e', fill: 'rgba(45, 212, 191, 0.28)' },
  { id: 2, label: '03', stroke: '#4338ca', fill: 'rgba(129, 140, 248, 0.26)' },
  { id: 3, label: '04', stroke: '#b45309', fill: 'rgba(251, 191, 36, 0.30)' },
  { id: 4, label: '05', stroke: '#9d174d', fill: 'rgba(244, 114, 182, 0.25)' },
  { id: 5, label: '06', stroke: '#1d4ed8', fill: 'rgba(96, 165, 250, 0.26)' },
];

const deskEl = document.getElementById('desk');
const docAEl = document.getElementById('docA');
const docBEl = document.getElementById('docB');
const innerAEl = document.getElementById('innerA');
const innerBEl = document.getElementById('innerB');
const svgEl = document.getElementById('bridgeSvg');
const scanBandEl = document.getElementById('scanBand');
const matchCountEl = document.getElementById('matchCount');
const overlapPctEl = document.getElementById('overlapPct');
const passStateEl = document.getElementById('passState');
const progressBarEl = document.getElementById('progressBar');
const legendEl = document.getElementById('legend');

const uniqueSpans = Array.from(document.querySelectorAll('.u'));
const matchEls = MATCHES.map((m) => ({
  ...m,
  left: document.querySelector(`.m[data-side="left"][data-match="${m.id}"]`),
  right: document.querySelector(`.m[data-side="right"][data-match="${m.id}"]`),
}));

// Apply color definitions to highlight spans and build legend
const SVG_NS = 'http://www.w3.org/2000/svg';
function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
  return el;
}

const bridges = matchEls.map((m) => {
  [m.left, m.right].forEach((span) => {
    span.style.backgroundImage = `linear-gradient(90deg, ${m.fill}, ${m.fill})`;
  });

  const leg = document.createElement('span');
  leg.className = 'legend-item';
  leg.innerHTML = `<i class="dot" style="background:${m.stroke}"></i>Pair ${m.label}`;
  legendEl.appendChild(leg);

  const g = createSvgEl('g');
  const path = createSvgEl('path', {
    fill: 'none',
    stroke: m.stroke,
    'stroke-width': '1.65',
    'stroke-linecap': 'round',
  });
  const leftDot = createSvgEl('circle', {
    r: '4',
    fill: '#fafbfd',
    stroke: m.stroke,
    'stroke-width': '2',
  });
  const rightDot = createSvgEl('circle', {
    r: '4',
    fill: '#fafbfd',
    stroke: m.stroke,
    'stroke-width': '2',
  });
  const pillRect = createSvgEl('rect', {
    width: '24',
    height: '16',
    rx: '8',
    fill: m.stroke,
  });
  const pillText = createSvgEl('text', {
    'text-anchor': 'middle',
    'dominant-baseline': 'central',
    fill: '#ffffff',
    'font-family': 'Inter Var, sans-serif',
    'font-size': '9',
    'font-weight': '700',
    'letter-spacing': '0.06em',
  });
  pillText.textContent = m.label;

  g.append(path, leftDot, rightDot, pillRect, pillText);
  svgEl.appendChild(g);

  return {
    ...m,
    group: g,
    path,
    leftDot,
    rightDot,
    pillRect,
    pillText,
  };
});

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function spanCenterY(span, deskRect) {
  const rects = span.getClientRects();
  const r = rects.length ? rects[0] : span.getBoundingClientRect();
  return r.top + r.height / 2 - deskRect.top;
}

function render(progress) {
  const p = clamp01(progress);
  progressBarEl.style.transform = `scaleX(${p.toFixed(4)})`;

  // Subtle counter-drift inside each twin document so bridges curve dynamically
  innerAEl.style.transform = `translateY(${(p * DOC_A_SHIFT).toFixed(2)}px)`;
  innerBEl.style.transform = `translateY(${(p * DOC_B_SHIFT - 4 * (1 - p)).toFixed(2)}px)`;

  const deskRect = deskEl.getBoundingClientRect();
  const docARect = docAEl.getBoundingClientRect();
  const docBRect = docBEl.getBoundingClientRect();

  svgEl.setAttribute('viewBox', `0 0 ${Math.max(1, deskRect.width)} ${Math.max(1, deskRect.height)}`);

  // Gutter anchors sit cleanly right on each sheet edge (never crossing text!)
  const x1 = docARect.right - deskRect.left;
  const x2 = docBRect.left - deskRect.left;
  const gutterW = Math.max(40, x2 - x1);

  // Scan band sweeps down the central gutter during active pass
  const scanActive = p > 0.02 && p < 0.96 ? Math.sin(clamp01((p - 0.02) / 0.94) * Math.PI) : 0;
  scanBandEl.style.opacity = (scanActive * 0.85).toFixed(3);
  scanBandEl.style.top = `${(48 + p * (deskRect.height - 76)).toFixed(1)}px`;

  // Dim unique text smoothly as the pass advances
  const dimFactor = 1 - easeOutCubic(clamp01((p - 0.05) / 0.85)) * (1 - UNIQUE_MIN_OPACITY);
  const dimStr = dimFactor.toFixed(3);
  uniqueSpans.forEach((el) => {
    el.style.opacity = dimStr;
  });

  // Staggered bridge passes across 0.06..0.92
  const startGlobal = 0.06;
  const endGlobal = 0.92;
  const step = (endGlobal - startGlobal) / bridges.length;
  const windowLen = step * 1.45;

  let linkedCount = 0;

  bridges.forEach((b, i) => {
    const local = clamp01((p - (startGlobal + i * step)) / windowLen);
    const hl = easeOutCubic(clamp01(local / 0.65));
    const draw = easeOutCubic(clamp01((local - 0.14) / 0.72));
    const dotIn = easeOutCubic(clamp01(local / 0.35));

    b.left.style.setProperty('--hl', hl.toFixed(4));
    b.right.style.setProperty('--hl', hl.toFixed(4));
    b.left.style.borderBottomColor = hl > 0.08 ? b.stroke : 'transparent';
    b.right.style.borderBottomColor = hl > 0.08 ? b.stroke : 'transparent';

    const y1 = spanCenterY(b.left, deskRect);
    const y2 = spanCenterY(b.right, deskRect);

    // Slight horizontal offset for the crossing pair (id 1 & 2) so labels never collide
    const tBias = i === 1 ? 0.38 : i === 2 ? 0.62 : 0.5;
    const c1x = x1 + gutterW * 0.44;
    const c2x = x2 - gutterW * 0.44;
    const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${c1x.toFixed(1)} ${y1.toFixed(1)}, ${c2x.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    b.path.setAttribute('d', d);

    const len = b.path.getTotalLength();
    b.path.setAttribute('stroke-dasharray', `${len.toFixed(1)}`);
    b.path.setAttribute('stroke-dashoffset', `${(len * (1 - draw)).toFixed(1)}`);
    b.path.setAttribute('opacity', draw > 0.01 ? '0.92' : '0');

    b.leftDot.setAttribute('cx', x1.toFixed(1));
    b.leftDot.setAttribute('cy', y1.toFixed(1));
    b.leftDot.setAttribute('opacity', dotIn.toFixed(3));

    b.rightDot.setAttribute('cx', x2.toFixed(1));
    b.rightDot.setAttribute('cy', y2.toFixed(1));
    b.rightDot.setAttribute('opacity', (draw > 0.85 ? easeOutCubic((draw - 0.85) / 0.15) : 0).toFixed(3));

    // Pill badge positioned along the Bezier curve near tBias
    const midPt = b.path.getPointAtLength(len * tBias);
    b.pillRect.setAttribute('x', (midPt.x - 12).toFixed(1));
    b.pillRect.setAttribute('y', (midPt.y - 8).toFixed(1));
    b.pillText.setAttribute('x', midPt.x.toFixed(1));
    b.pillText.setAttribute('y', midPt.y.toFixed(1));
    const pillOpacity = easeOutCubic(clamp01((draw - 0.45) / 0.35));
    b.pillRect.setAttribute('opacity', pillOpacity.toFixed(3));
    b.pillText.setAttribute('opacity', pillOpacity.toFixed(3));

    if (draw >= 0.7) linkedCount += 1;
  });

  matchCountEl.textContent = `${linkedCount} / ${bridges.length}`;
  overlapPctEl.textContent = `${Math.round(p * 42)}%`;

  if (p < 0.04) {
    passStateEl.textContent = 'Ready';
  } else if (p < 0.92) {
    passStateEl.textContent = 'Scanning';
  } else {
    passStateEl.textContent = 'Complete';
  }
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  render(1);
} else {
  render(0);
  const proxy = { p: 0 };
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

window.addEventListener('resize', () => {
  ScrollTrigger.refresh();
  render(ScrollTrigger.getAll()[0]?.progress ?? (reduced ? 1 : 0));
});
