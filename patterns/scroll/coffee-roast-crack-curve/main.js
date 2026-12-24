import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const FIRST_CRACK_AT = 0.56;
const DROP_START = 0.77;
const TOTAL_SECONDS = 695; // 11:35

// Deterministic PRNG for bean, chaff, and steam placement
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

function lerpRGB(c1, c2, t) {
  return [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t)),
  ];
}

function rgbStr(c, a = 1) {
  return a < 1 ? `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})` : `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

// Color ramp: green -> yellow-hay -> cinnamon -> medium-brown -> glossy chestnut
const COLOR_STOPS = [
  { p: 0.0, c: [116, 140, 94], hi: [164, 186, 134], name: 'Green' },
  { p: 0.24, c: [179, 154, 92], hi: [220, 198, 132], name: 'Yellowing' },
  { p: 0.44, c: [164, 102, 54], hi: [212, 146, 86], name: 'Cinnamon' },
  { p: 0.62, c: [128, 70, 34], hi: [186, 114, 62], name: 'City' },
  { p: 0.82, c: [88, 46, 24], hi: [158, 92, 50], name: 'Chestnut' },
  { p: 1.0, c: [66, 33, 18], hi: [152, 88, 48], name: 'Chestnut' },
];

function sampleBeanColor(p) {
  const clamped = clamp(p, 0, 1);
  for (let i = 0; i < COLOR_STOPS.length - 1; i++) {
    const a = COLOR_STOPS[i];
    const b = COLOR_STOPS[i + 1];
    if (clamped >= a.p && clamped <= b.p) {
      const t = (clamped - a.p) / (b.p - a.p);
      return {
        body: lerpRGB(a.c, b.c, t),
        hi: lerpRGB(a.hi, b.hi, t),
        name: t < 0.5 ? a.name : b.name,
      };
    }
  }
  const last = COLOR_STOPS[COLOR_STOPS.length - 1];
  return { body: last.c, hi: last.hi, name: last.name };
}

// Physical roast curve data (normalized time t in [0,1])
function sampleBeanTemp(t) {
  // Starts at charge drop (196 -> turning point 92 at t=0.13), climbs smoothly through 151 (0.42), FC 198.4 (0.76), Drop 211.2 (0.97)
  if (t <= 0.135) {
    const k = t / 0.135;
    return 196 - 104 * Math.sin(k * Math.PI * 0.5);
  }
  const u = (t - 0.135) / (1 - 0.135);
  // Concave rising roast curve tuned so FC (t=0.76) lands at 198.4°C
  const base = 92 + 121 * (1 - Math.pow(1 - u, 1.54));
  const fcBump = 2.0 * Math.exp(-Math.pow((t - 0.76) / 0.06, 2));
  return Math.min(212.5, base + fcBump);
}

const FC_TEMP = sampleBeanTemp(0.76);

function sampleEnvTemp(t) {
  if (t <= 0.08) return lerp(206, 178, t / 0.08);
  const u = (t - 0.08) / 0.92;
  return 178 + 56 * (1 - Math.pow(1 - u, 1.45));
}

function sampleRoR(t) {
  // Smooth crossover through turning point without a discontinuous step
  const dropCurve = lerp(-18, 0, smoothstep(0.0, 0.15, t));
  const climbCurve = 17.5 * Math.pow(1 - clamp((t - 0.14) / 0.86) * 0.62, 1.15) + 1.1 * Math.exp(-Math.pow((t - 0.75) / 0.07, 2));
  return lerp(dropCurve, climbCurve, smoothstep(0.11, 0.23, t));
}

// Map scroll progress p [0..1] onto chart timeline t [0..1]
// So at p=0.56 (First Crack preview), the curve sits clearly on the FC marker (t=0.76)
function progressToChartT(p) {
  if (p <= FIRST_CRACK_AT) {
    return (p / FIRST_CRACK_AT) * 0.76;
  }
  return 0.76 + ((p - FIRST_CRACK_AT) / (1 - FIRST_CRACK_AT)) * 0.24;
}

// Precompute bean, chaff, crack spark, and steam pools
const rand = mulberry32(42019);
const BEANS = Array.from({ length: 148 }, (_, i) => ({
  angle: rand() * Math.PI * 2,
  radius: 0.22 + rand() * 0.72,
  speed: 0.85 + rand() * 0.45,
  size: 0.85 + rand() * 0.34,
  rot: rand() * Math.PI * 2,
  rotSpeed: (rand() - 0.5) * 4,
  trayX: (i / 147) * 0.92 + 0.04 + (rand() - 0.5) * 0.03,
  trayY: rand(),
  trayRot: (rand() - 0.5) * Math.PI,
  dropDelay: rand() * 0.14,
  hueShift: (rand() - 0.5) * 14,
  crackPhase: rand() * Math.PI * 2,
}));

const CHAFF = Array.from({ length: 68 }, () => ({
  phase: rand(),
  speed: 0.7 + rand() * 0.6,
  spread: (rand() - 0.5) * 1.0,
  size: 2.2 + rand() * 3.4,
  rot: rand() * Math.PI * 2,
}));

const CRACK_POPS = Array.from({ length: 18 }, (_, i) => ({
  angle: rand() * Math.PI * 1.35 + Math.PI * 0.82,
  dist: 0.18 + rand() * 0.62,
  start: 0.48 + (i / 18) * 0.24,
  len: 0.09,
  rayCount: 5 + Math.floor(rand() * 3),
}));

const STEAM = Array.from({ length: 24 }, (_, i) => ({
  x: 0.12 + (i / 23) * 0.76 + (rand() - 0.5) * 0.04,
  phase: rand(),
  speed: 0.7 + rand() * 0.5,
  width: 8 + rand() * 14,
}));

// DOM refs
const canvas = document.getElementById('roaster');
const ctx = canvas.getContext('2d');
const chartSvg = document.getElementById('chart');
const headlineEl = document.getElementById('headline');
const valBt = document.getElementById('val-bt');
const valRor = document.getElementById('val-ror');
const valTime = document.getElementById('val-time');
const valPhase = document.getElementById('val-phase');
const chartSub = document.getElementById('chart-sub');
const beanSwatch = document.getElementById('bean-swatch');
const valColor = document.getElementById('val-color');
const valDtr = document.getElementById('val-dtr');
const valLoss = document.getElementById('val-loss');
const railSteps = Array.from(document.querySelectorAll('.rail-step'));

// SVG Chart constants
const NS = 'http://www.w3.org/2000/svg';
const CW = 430;
const CH = 370;
const PAD = { l: 46, r: 40, t: 24, b: 42 };
const PW = CW - PAD.l - PAD.r;
const PH = CH - PAD.t - PAD.b;

const xOf = (t) => PAD.l + t * PW;
const yOfTemp = (temp) => PAD.t + (1 - (temp - 80) / (240 - 80)) * PH;
const yOfRoR = (ror) => PAD.t + (1 - (ror + 4) / (26 + 4)) * PH;

function el(tag, attrs = {}, parent = chartSvg) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  parent.appendChild(node);
  return node;
}

// Build static SVG chart grid & precomputed paths
let btActivePath, etActivePath, rorActivePath, btAreaPath;
let devZoneRect, playheadLine, playheadDot, playheadRorDot, fcRing, fcPulse, fcBadge, dropBadge;
let btFullPoints = [];
let etFullPoints = [];
let rorFullPoints = [];

function buildChart() {
  chartSvg.innerHTML = '';

  const defs = el('defs');
  const grad = el('linearGradient', { id: 'btFill', x1: '0', y1: '0', x2: '0', y2: '1' }, defs);
  el('stop', { offset: '0%', 'stop-color': '#c84b24', 'stop-opacity': '0.26' }, grad);
  el('stop', { offset: '100%', 'stop-color': '#c84b24', 'stop-opacity': '0.02' }, grad);

  // Subtle graph paper background
  el('rect', { x: PAD.l, y: PAD.t, width: PW, height: PH, fill: '#fbf4e6', stroke: '#c7b597', 'stroke-width': 1 });

  // Development Time Ratio shaded zone (FC at t=0.76 to Drop at t=0.97)
  devZoneRect = el('rect', {
    x: xOf(0.76),
    y: PAD.t,
    width: 0,
    height: PH,
    fill: 'rgba(200, 75, 36, 0.10)',
  });

  // Grid lines: temperature Y
  for (let temp = 80; temp <= 240; temp += 20) {
    const y = yOfTemp(temp);
    const major = temp % 40 === 0;
    el('line', {
      x1: PAD.l,
      y1: y,
      x2: PAD.l + PW,
      y2: y,
      stroke: major ? 'rgba(42, 30, 18, 0.18)' : 'rgba(42, 30, 18, 0.08)',
      'stroke-width': major ? 1 : 0.75,
    });
    if (major) {
      const lbl = el('text', {
        x: PAD.l - 8,
        y: y + 3.5,
        'text-anchor': 'end',
        fill: '#4e3c2c',
        'font-size': 10,
        'font-weight': 600,
        'font-family': 'Inter Var, sans-serif',
      });
      lbl.textContent = `${temp}°`;
    }
  }

  // Right RoR Y axis labels
  [0, 5, 10, 15, 20].forEach((r) => {
    const y = yOfRoR(r);
    const lbl = el('text', {
      x: PAD.l + PW + 7,
      y: y + 3.5,
      'text-anchor': 'start',
      fill: '#1b5c5f',
      'font-size': 9.5,
      'font-weight': 600,
      'font-family': 'Inter Var, sans-serif',
    });
    lbl.textContent = `${r}`;
  });

  // Time X axis grid
  for (let min = 0; min <= 12; min += 2) {
    const t = (min * 60) / TOTAL_SECONDS;
    if (t > 1.02) continue;
    const x = xOf(clamp(t, 0, 1));
    el('line', {
      x1: x,
      y1: PAD.t,
      x2: x,
      y2: PAD.t + PH,
      stroke: 'rgba(42, 30, 18, 0.13)',
      'stroke-width': 0.85,
    });
    const lbl = el('text', {
      x,
      y: PAD.t + PH + 16,
      'text-anchor': 'middle',
      fill: '#4e3c2c',
      'font-size': 10,
      'font-weight': 600,
      'font-family': 'Inter Var, sans-serif',
    });
    lbl.textContent = `${min}:00`;
  }

  // Axis captions
  const xCap = el('text', {
    x: PAD.l + PW / 2,
    y: CH - 6,
    'text-anchor': 'middle',
    fill: '#6f5a46',
    'font-size': 9,
    'font-weight': 700,
    'letter-spacing': '0.14em',
    'font-family': 'Inter Var, sans-serif',
  });
  xCap.textContent = 'ELAPSED ROAST TIME (MIN)';

  const yCap = el('text', {
    x: 12,
    y: PAD.t + PH / 2,
    'text-anchor': 'middle',
    fill: '#6f5a46',
    'font-size': 9,
    'font-weight': 700,
    'letter-spacing': '0.14em',
    'font-family': 'Inter Var, sans-serif',
    transform: `rotate(-90 12 ${PAD.t + PH / 2})`,
  });
  yCap.textContent = 'BEAN TEMP °C';

  // Legend top inside chart
  const legendItems = [
    { x: PAD.l + 8, color: '#b83a14', label: 'BT', dash: '' },
    { x: PAD.l + 48, color: '#5b6c66', label: 'ET', dash: '3 2' },
    { x: PAD.l + 88, color: '#1b5c5f', label: 'RoR', dash: '' },
  ];
  legendItems.forEach((item) => {
    el('line', {
      x1: item.x,
      y1: PAD.t - 10,
      x2: item.x + 14,
      y2: PAD.t - 10,
      stroke: item.color,
      'stroke-width': item.label === 'BT' ? 2.6 : 1.8,
      'stroke-dasharray': item.dash,
    });
    const t = el('text', {
      x: item.x + 18,
      y: PAD.t - 7,
      fill: '#3c2d20',
      'font-size': 9.5,
      'font-weight': 700,
      'font-family': 'Inter Var, sans-serif',
    });
    t.textContent = item.label;
  });

  // Precompute faint target guide lines
  const samples = 120;
  btFullPoints = [];
  etFullPoints = [];
  rorFullPoints = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    btFullPoints.push([xOf(t), yOfTemp(sampleBeanTemp(t))]);
    etFullPoints.push([xOf(t), yOfTemp(sampleEnvTemp(t))]);
    rorFullPoints.push([xOf(t), yOfRoR(clamp(sampleRoR(t), -3, 25))]);
  }

  const toPath = (pts) => pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

  // Ghost blueprint curves
  el('path', { d: toPath(btFullPoints), fill: 'none', stroke: 'rgba(184, 58, 20, 0.14)', 'stroke-width': 2, 'stroke-dasharray': '4 4' });

  // Vertical reference guide for First Crack (t=0.76)
  const fcX = xOf(0.76);
  const fcY = yOfTemp(sampleBeanTemp(0.76));
  el('line', {
    x1: fcX,
    y1: PAD.t,
    x2: fcX,
    y2: PAD.t + PH,
    stroke: 'rgba(184, 58, 20, 0.25)',
    'stroke-width': 1,
    'stroke-dasharray': '3 3',
  });

  // Turning point tiny pin
  const tpX = xOf(0.135);
  const tpY = yOfTemp(sampleBeanTemp(0.135));
  el('circle', { cx: tpX, cy: tpY, r: 3, fill: '#fbf4e6', stroke: '#5b6c66', 'stroke-width': 1.5 });
  const tpTxt = el('text', {
    x: tpX + 6,
    y: tpY + 14,
    fill: '#5b6c66',
    'font-size': 8.5,
    'font-weight': 700,
    'font-family': 'Inter Var, sans-serif',
  });
  tpTxt.textContent = 'TP 92°';

  // Dry end tick (t=0.42)
  const dryX = xOf(0.42);
  const dryY = yOfTemp(sampleBeanTemp(0.42));
  el('circle', { cx: dryX, cy: dryY, r: 2.8, fill: '#fbf4e6', stroke: '#b5842f', 'stroke-width': 1.5 });
  const dryTxt = el('text', {
    x: dryX - 24,
    y: dryY - 12,
    'text-anchor': 'end',
    fill: '#8e621c',
    'font-size': 8.5,
    'font-weight': 700,
    'font-family': 'Inter Var, sans-serif',
  });
  dryTxt.textContent = `DRY ${Math.round(sampleBeanTemp(0.42))}°`;

  // Active fill and inked curves
  btAreaPath = el('path', { d: '', fill: 'url(#btFill)' });
  etActivePath = el('path', { d: '', fill: 'none', stroke: '#5b6c66', 'stroke-width': 1.8, 'stroke-dasharray': '4 3', 'stroke-linecap': 'round' });
  rorActivePath = el('path', { d: '', fill: 'none', stroke: '#1b5c5f', 'stroke-width': 1.8, 'stroke-linecap': 'round' });
  btActivePath = el('path', { d: '', fill: 'none', stroke: '#b83a14', 'stroke-width': 3.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });

  // First Crack marker & pulsing tick badge
  fcPulse = el('circle', { cx: fcX, cy: fcY, r: 10, fill: 'none', stroke: '#ff5a1f', 'stroke-width': 2, opacity: 0 });
  fcRing = el('circle', { cx: fcX, cy: fcY, r: 5.5, fill: '#fbf4e6', stroke: '#b83a14', 'stroke-width': 2.2 });

  fcBadge = el('g', { opacity: 0 });
  el('rect', { x: fcX - 66, y: fcY - 34, width: 78, height: 22, rx: 4, fill: '#b83a14' }, fcBadge);
  const fcLbl = el('text', {
    x: fcX - 27,
    y: fcY - 19.5,
    'text-anchor': 'middle',
    fill: '#fbf4e6',
    'font-size': 9.5,
    'font-weight': 800,
    'letter-spacing': '0.06em',
    'font-family': 'Inter Var, sans-serif',
  }, fcBadge);
  fcLbl.textContent = `FC · ${FC_TEMP.toFixed(1)}°`;

  // Drop marker
  const drX = xOf(0.97);
  const drY = yOfTemp(sampleBeanTemp(0.97));
  dropBadge = el('g', { opacity: 0 });
  el('circle', { cx: drX, cy: drY, r: 5, fill: '#2a1a12', stroke: '#f4ead7', 'stroke-width': 1.6 }, dropBadge);
  el('rect', { x: drX - 52, y: drY + 12, width: 58, height: 20, rx: 4, fill: '#2a1a12' }, dropBadge);
  const drLbl = el('text', {
    x: drX - 23,
    y: drY + 25.5,
    'text-anchor': 'middle',
    fill: '#f4ead7',
    'font-size': 9,
    'font-weight': 800,
    'letter-spacing': '0.06em',
    'font-family': 'Inter Var, sans-serif',
  }, dropBadge);
  drLbl.textContent = 'DROP 211°';

  // Vertical inked playhead needle
  playheadLine = el('line', {
    x1: PAD.l,
    y1: PAD.t,
    x2: PAD.l,
    y2: PAD.t + PH,
    stroke: 'rgba(184, 58, 20, 0.55)',
    'stroke-width': 1.25,
  });
  playheadRorDot = el('circle', { cx: PAD.l, cy: PAD.t + PH / 2, r: 3.4, fill: '#1b5c5f', stroke: '#fbf4e6', 'stroke-width': 1.4 });
  playheadDot = el('circle', { cx: PAD.l, cy: PAD.t + PH / 2, r: 5.5, fill: '#ff5a1f', stroke: '#231912', 'stroke-width': 1.8 });
}

function slicePath(pts, t) {
  const maxIdx = t * (pts.length - 1);
  const whole = Math.floor(maxIdx);
  const frac = maxIdx - whole;
  if (whole <= 0) {
    const p0 = pts[0];
    return `M${p0[0].toFixed(1)},${p0[1].toFixed(1)}`;
  }
  const out = [];
  for (let i = 0; i <= Math.min(whole, pts.length - 1); i++) {
    out.push(`${i === 0 ? 'M' : 'L'}${pts[i][0].toFixed(1)},${pts[i][1].toFixed(1)}`);
  }
  if (whole < pts.length - 1) {
    const a = pts[whole];
    const b = pts[whole + 1];
    out.push(`L${lerp(a[0], b[0], frac).toFixed(1)},${lerp(a[1], b[1], frac).toFixed(1)}`);
  }
  return out.join(' ');
}

function updateChart(p, chartT) {
  const dBt = slicePath(btFullPoints, chartT);
  btActivePath.setAttribute('d', dBt);
  etActivePath.setAttribute('d', slicePath(etFullPoints, chartT));
  rorActivePath.setAttribute('d', slicePath(rorFullPoints, chartT));

  const headX = xOf(chartT);
  const btTemp = sampleBeanTemp(chartT);
  const rorVal = sampleRoR(chartT);
  const headY = yOfTemp(btTemp);
  const rorY = yOfRoR(clamp(rorVal, -3, 25));

  btAreaPath.setAttribute('d', `${dBt} L${headX.toFixed(1)},${(PAD.t + PH).toFixed(1)} L${PAD.l},${(PAD.t + PH).toFixed(1)} Z`);

  playheadLine.setAttribute('x1', headX.toFixed(1));
  playheadLine.setAttribute('x2', headX.toFixed(1));
  playheadDot.setAttribute('cx', headX.toFixed(1));
  playheadDot.setAttribute('cy', headY.toFixed(1));
  playheadRorDot.setAttribute('cx', headX.toFixed(1));
  playheadRorDot.setAttribute('cy', rorY.toFixed(1));

  // Development Time shaded zone grows after First Crack
  const devW = chartT > 0.76 ? Math.max(0, xOf(Math.min(chartT, 0.97)) - xOf(0.76)) : 0;
  devZoneRect.setAttribute('width', devW.toFixed(1));

  // First Crack marker ticks strongly around FIRST_CRACK_AT
  const fcReach = smoothstep(0.68, 0.76, chartT);
  const fcActive = Math.exp(-Math.pow((p - FIRST_CRACK_AT) / 0.14, 2));
  fcBadge.setAttribute('opacity', String(clamp(fcReach, 0, 1)));
  fcRing.setAttribute('r', (5.5 + fcActive * 2.5).toFixed(1));
  fcRing.setAttribute('fill', fcReach > 0.5 ? '#ff5a1f' : '#fbf4e6');
  fcPulse.setAttribute('r', (9 + fcActive * 13).toFixed(1));
  fcPulse.setAttribute('opacity', (fcActive * 0.85).toFixed(2));

  // Drop marker appears at final phase
  dropBadge.setAttribute('opacity', String(smoothstep(0.91, 0.97, chartT)));
}

// Draw one coffee bean with realistic center crease & gloss highlight
function drawBean(x, y, size, rot, color, gloss) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  const rx = size * 1.32;
  const ry = size * 0.92;

  // Body
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = rgbStr(color.body);
  ctx.fill();

  // Subtle dark rim for separation
  ctx.lineWidth = Math.max(0.6, size * 0.1);
  ctx.strokeStyle = 'rgba(18, 10, 6, 0.45)';
  ctx.stroke();

  // Center crease (gentle S-curve)
  ctx.beginPath();
  ctx.moveTo(-rx * 0.72, -ry * 0.08);
  ctx.bezierCurveTo(-rx * 0.2, ry * 0.22, rx * 0.2, -ry * 0.22, rx * 0.72, ry * 0.08);
  ctx.strokeStyle = 'rgba(20, 10, 4, 0.58)';
  ctx.lineWidth = Math.max(0.7, size * 0.14);
  ctx.stroke();

  // Specular bean gloss (grows as oils migrate during chestnut roast)
  if (gloss > 0.05) {
    ctx.beginPath();
    ctx.ellipse(-rx * 0.22, -ry * 0.36, rx * 0.42, ry * 0.2, -0.25, 0, Math.PI * 2);
    ctx.fillStyle = rgbStr(color.hi, gloss * 0.62);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-rx * 0.16, -ry * 0.38, rx * 0.2, ry * 0.09, -0.25, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 244, 224, ${(gloss * 0.55).toFixed(2)})`;
    ctx.fill();
  }

  ctx.restore();
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(rect.width * dpr));
  canvas.height = Math.max(1, Math.round(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function renderScene(p) {
  const w = canvas.getBoundingClientRect().width;
  const h = canvas.getBoundingClientRect().height;
  if (w < 10 || h < 10) return;

  ctx.clearRect(0, 0, w, h);

  // Normalized geometry so the entire roaster, cyclone, and cooling tray frame cleanly
  const drumX = w * 0.34;
  const drumY = h * 0.43;
  const drumR = Math.min(w * 0.20, h * 0.24);

  const cycX = w * 0.785;
  const cycTopY = h * 0.25;
  const cycW = drumR * 0.68;

  const trayX = w * 0.11;
  const trayW = w * 0.50;
  const trayY = h * 0.76;
  const trayH = Math.max(44, h * 0.105);

  const beanColor = sampleBeanColor(p);
  const gloss = smoothstep(0.32, 0.96, p);
  const emberIntensity = clamp(
    smoothstep(0.0, 0.24, p) * 0.55 +
      smoothstep(0.24, 0.58, p) * 0.45 -
      smoothstep(0.75, 0.92, p) * 0.95,
    0,
    1
  );
  const dropProgress = smoothstep(DROP_START, 0.94, p);
  const chaffActivity = smoothstep(0.26, 0.50, p) * (1 - smoothstep(0.76, 0.92, p));
  const chaffSettled = smoothstep(0.38, 0.92, p);
  const drumAngle = p * Math.PI * 10.5;

  // --- Soft ambient ember glow behind drum ---
  if (emberIntensity > 0.02) {
    const glow = ctx.createRadialGradient(drumX, drumY + drumR * 0.95, 8, drumX, drumY + drumR * 0.65, drumR * 2.05);
    glow.addColorStop(0, `rgba(255, 118, 36, ${(0.34 * emberIntensity).toFixed(3)})`);
    glow.addColorStop(0.5, `rgba(205, 62, 18, ${(0.14 * emberIntensity).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(205, 62, 18, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  }

  // --- Exhaust elbow duct linking drum top-right to cyclone intake ---
  const ductStartX = drumX + drumR * 0.76;
  const ductStartY = drumY - drumR * 0.68;
  const ductEndX = cycX - cycW * 0.5;
  const ductEndY = cycTopY + cycW * 0.22;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Outer iron pipe
  ctx.strokeStyle = '#2d241f';
  ctx.lineWidth = Math.max(22, drumR * 0.22);
  ctx.beginPath();
  ctx.moveTo(ductStartX, ductStartY);
  ctx.bezierCurveTo(ductStartX + drumR * 0.36, ductStartY - drumR * 0.42, ductEndX - drumR * 0.28, ductEndY, ductEndX + 8, ductEndY);
  ctx.stroke();
  // Highlight edge on pipe
  ctx.strokeStyle = 'rgba(201, 143, 77, 0.22)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Inner dark channel
  ctx.strokeStyle = '#15100d';
  ctx.lineWidth = Math.max(15, drumR * 0.15);
  ctx.stroke();
  ctx.restore();

  // --- Cast-iron chassis pedestals ---
  ctx.fillStyle = '#231b17';
  ctx.strokeStyle = '#47362b';
  ctx.lineWidth = 1.5;
  // Base plate under cooling tray
  ctx.fillRect(trayX - 10, trayY + trayH - 4, trayW + 20, 12);
  ctx.strokeRect(trayX - 10, trayY + trayH - 4, trayW + 20, 12);
  // Cyclone pedestal stand
  ctx.fillRect(cycX - 4, cycTopY + drumR * 1.48, 8, h * 0.89 - (cycTopY + drumR * 1.48));
  ctx.fillRect(cycX - cycW * 0.65, h * 0.88, cycW * 1.3, 8);

  // --- Brass Hopper on top-left of drum ---
  const hopX = drumX - drumR * 0.54;
  const hopTopY = drumY - drumR * 1.58;
  const hopW = drumR * 0.72;
  const hopBotY = drumY - drumR * 0.86;
  ctx.save();
  const brassGrad = ctx.createLinearGradient(hopX - hopW / 2, hopTopY, hopX + hopW / 2, hopTopY);
  brassGrad.addColorStop(0, '#855526');
  brassGrad.addColorStop(0.45, '#d69c56');
  brassGrad.addColorStop(1, '#7a4b1f');
  ctx.fillStyle = brassGrad;
  ctx.beginPath();
  ctx.moveTo(hopX - hopW * 0.64, hopTopY);
  ctx.lineTo(hopX + hopW * 0.64, hopTopY);
  ctx.lineTo(hopX + hopW * 0.24, hopBotY);
  ctx.lineTo(hopX - hopW * 0.24, hopBotY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3b2412';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Hopper rim
  ctx.fillStyle = '#e0ad69';
  ctx.fillRect(hopX - hopW * 0.68, hopTopY - 4, hopW * 1.36, 7);

  // Green bean mound remaining in hopper at start
  const hopFill = 1 - smoothstep(0.0, 0.14, p);
  if (hopFill > 0.04) {
    ctx.beginPath();
    ctx.ellipse(hopX, hopTopY - 4, hopW * 0.56 * Math.sqrt(hopFill), 11 * hopFill, 0, Math.PI, 0);
    ctx.fillStyle = '#738b5d';
    ctx.fill();
  }
  ctx.restore();

  // --- Gas Burner Manifold & Ember Glow under Drum ---
  const burnerY = drumY + drumR * 1.12;
  const burnerW = drumR * 1.15;
  ctx.fillStyle = '#2d241f';
  ctx.fillRect(drumX - burnerW / 2, burnerY, burnerW, 10);
  ctx.strokeStyle = '#5a4639';
  ctx.strokeRect(drumX - burnerW / 2, burnerY, burnerW, 10);

  const flameCount = 9;
  for (let i = 0; i < flameCount; i++) {
    const fx = drumX - burnerW * 0.44 + (i / (flameCount - 1)) * burnerW * 0.88;
    const flick = 0.88 + 0.18 * Math.sin(p * 34 + i * 1.7);
    const fH = (4 + emberIntensity * 22) * flick;

    if (emberIntensity > 0.04) {
      const fGrad = ctx.createLinearGradient(fx, burnerY, fx, burnerY - fH);
      fGrad.addColorStop(0, `rgba(255, 196, 82, ${(0.9 * emberIntensity).toFixed(2)})`);
      fGrad.addColorStop(0.55, `rgba(255, 92, 24, ${(0.82 * emberIntensity).toFixed(2)})`);
      fGrad.addColorStop(1, 'rgba(255, 62, 16, 0)');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.moveTo(fx - 7, burnerY);
      ctx.quadraticCurveTo(fx, burnerY - fH * 1.45, fx + 7, burnerY);
      ctx.closePath();
      ctx.fill();

      // Hot blue-white gas jet core
      ctx.fillStyle = `rgba(120, 195, 255, ${(0.55 * emberIntensity).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(fx - 3.5, burnerY);
      ctx.quadraticCurveTo(fx, burnerY - fH * 0.62, fx + 3.5, burnerY);
      ctx.closePath();
      ctx.fill();
    } else {
      // Dormant pilot bead
      ctx.fillStyle = 'rgba(130, 145, 160, 0.35)';
      ctx.beginPath();
      ctx.arc(fx, burnerY - 2, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // --- Drum Outer Shell & Cutaway Interior ---
  ctx.save();
  // Outer brass bezel ring
  const ringGrad = ctx.createLinearGradient(drumX - drumR, drumY - drumR, drumX + drumR, drumY + drumR);
  ringGrad.addColorStop(0, '#c88e4d');
  ringGrad.addColorStop(0.35, '#4c382c');
  ringGrad.addColorStop(0.7, '#b57b3c');
  ringGrad.addColorStop(1, '#2f221b');
  ctx.beginPath();
  ctx.arc(drumX, drumY, drumR + 11, 0, Math.PI * 2);
  ctx.fillStyle = ringGrad;
  ctx.fill();

  // Rivets on brass bezel
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(drumX + Math.cos(a) * (drumR + 5.5), drumY + Math.sin(a) * (drumR + 5.5), 2.1, 0, Math.PI * 2);
    ctx.fillStyle = '#e8c187';
    ctx.fill();
  }

  // Clip interior drum cylinder
  ctx.beginPath();
  ctx.arc(drumX, drumY, drumR - 1, 0, Math.PI * 2);
  ctx.clip();

  // Deep interior cast-iron background tinted by ember heat
  const innerGrad = ctx.createRadialGradient(drumX, drumY + drumR * 0.48, 6, drumX, drumY, drumR);
  innerGrad.addColorStop(0, `rgba(${Math.round(lerp(36, 118, emberIntensity))}, ${Math.round(lerp(26, 42, emberIntensity))}, ${Math.round(lerp(22, 18, emberIntensity))}, 1)`);
  innerGrad.addColorStop(1, '#120d0a');
  ctx.fillStyle = innerGrad;
  ctx.fillRect(drumX - drumR, drumY - drumR, drumR * 2, drumR * 2);

  // Subtle back-wall concentric scoring lines
  ctx.strokeStyle = 'rgba(244, 236, 224, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(drumX, drumY, drumR * 0.62, 0, Math.PI * 2);
  ctx.stroke();

  // Rotating curved agitator vanes behind beans
  for (let v = 0; v < 4; v++) {
    const a = drumAngle + (v * Math.PI) / 2;
    ctx.save();
    ctx.translate(drumX, drumY);
    ctx.rotate(a);
    ctx.strokeStyle = 'rgba(182, 134, 82, 0.48)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(drumR * 0.18, 0);
    ctx.quadraticCurveTo(drumR * 0.58, drumR * 0.22, drumR * 0.94, 0);
    ctx.stroke();
    ctx.restore();
  }

  // Beans tumbling inside drum (fade out as they drop to the cooling tray)
  BEANS.forEach((b, idx) => {
    const beanDropT = clamp((dropProgress - b.dropDelay) / 0.22, 0, 1);
    if (beanDropT >= 0.98) return;

    // Tumbling vortex path biased lower-left as drum lifts beans up the wall
    const spin = drumAngle * b.speed + b.angle;
    const rawX = Math.cos(spin) * b.radius * drumR * 0.84;
    const rawY = Math.sin(spin) * b.radius * drumR * 0.82;
    // Gravity bias pulls beans toward bottom of drum
    const bx = drumX + rawX * 0.96 - (rawY < 0 ? Math.abs(rawY) * 0.25 : 0);
    const by = drumY + Math.max(rawY * 0.72 + drumR * 0.28, -drumR * 0.52) + beanDropT * drumR * 0.9;

    const shadeShift = b.hueShift;
    const c = {
      body: [
        clamp(beanColor.body[0] + shadeShift, 0, 255),
        clamp(beanColor.body[1] + shadeShift * 0.7, 0, 255),
        clamp(beanColor.body[2] + shadeShift * 0.45, 0, 255),
      ],
      hi: beanColor.hi,
    };
    const size = Math.max(5.5, drumR * 0.056) * b.size * lerp(1, 1.14, p);
    drawBean(bx, by, size, b.rot + drumAngle * 0.7 + idx * 0.1, c, gloss * (1 - beanDropT));
  });

  // First-crack burst ticks inside the drum around p = 0.48..0.72
  if (p > 0.44 && p < 0.78) {
    CRACK_POPS.forEach((cp) => {
      const u = (p - cp.start) / cp.len;
      if (u <= 0 || u >= 1) return;
      const cx = drumX + Math.cos(cp.angle) * drumR * cp.dist * 0.72;
      const cy = drumY + Math.abs(Math.sin(cp.angle)) * drumR * cp.dist * 0.65 + drumR * 0.04;
      const alpha = Math.sin(u * Math.PI);
      const rIn = 4 + u * 8;
      const rOut = 9 + u * 19;
      ctx.strokeStyle = `rgba(255, 214, 128, ${(alpha * 0.92).toFixed(2)})`;
      ctx.lineWidth = 2;
      for (let k = 0; k < cp.rayCount; k++) {
        const a = (k / cp.rayCount) * Math.PI * 2 + u * 0.5;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
        ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
        ctx.stroke();
      }
    });
  }

  // Subtle curved sight-glass specular highlight
  const glassGrad = ctx.createLinearGradient(drumX - drumR, drumY - drumR, drumX + drumR * 0.4, drumY + drumR * 0.4);
  glassGrad.addColorStop(0, 'rgba(255, 248, 232, 0.14)');
  glassGrad.addColorStop(0.28, 'rgba(255, 248, 232, 0.02)');
  glassGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glassGrad;
  ctx.beginPath();
  ctx.arc(drumX, drumY, drumR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Drum hub cap
  ctx.beginPath();
  ctx.arc(drumX, drumY, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#c98f4d';
  ctx.fill();
  ctx.strokeStyle = '#2d1c10';
  ctx.lineWidth = 2;
  ctx.stroke();

  // --- Drop Chute Gate & Falling Bean Cascade ---
  const gateOpen = smoothstep(DROP_START - 0.02, DROP_START + 0.08, p);
  const chuteX = drumX;
  const chuteTop = drumY + drumR + 2;
  // Door arm
  ctx.save();
  ctx.translate(chuteX - 24, chuteTop + 2);
  ctx.rotate(-gateOpen * 0.9);
  ctx.fillStyle = '#b57b3c';
  ctx.fillRect(0, 0, 48, 7);
  ctx.restore();

  // Falling stream of beans when gate is open and beans are mid-drop
  if (dropProgress > 0.01 && dropProgress < 0.96) {
    const streamAlpha = Math.sin(clamp(dropProgress, 0, 1) * Math.PI);
    BEANS.slice(0, 42).forEach((b, i) => {
      const f = ((dropProgress * 2.2 + i / 42) % 1);
      const bx = chuteX + (b.trayX - 0.5) * 44 * (0.4 + f * 0.9);
      const by = lerp(chuteTop + 6, trayY + 6, f);
      drawBean(bx, by, 5.2, b.rot + f * 3, beanColor, gloss * streamAlpha);
    });
  }

  // --- Cyclone Chaff Collector (Right Side) ---
  ctx.save();
  const cycMidY = cycTopY + cycW * 0.95;
  const cycConeBotY = cycMidY + cycW * 0.98;
  const jarTopY = cycConeBotY + 2;
  const jarH = drumR * 0.54;

  // Upper stainless cylinder
  const cycGrad = ctx.createLinearGradient(cycX - cycW / 2, cycTopY, cycX + cycW / 2, cycTopY);
  cycGrad.addColorStop(0, '#2a2420');
  cycGrad.addColorStop(0.35, '#594b41');
  cycGrad.addColorStop(0.75, '#3b302a');
  cycGrad.addColorStop(1, '#1d1815');
  ctx.fillStyle = cycGrad;
  ctx.fillRect(cycX - cycW / 2, cycTopY, cycW, cycMidY - cycTopY);
  ctx.strokeStyle = '#756050';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(cycX - cycW / 2, cycTopY, cycW, cycMidY - cycTopY);

  // Tapered cone
  ctx.beginPath();
  ctx.moveTo(cycX - cycW / 2, cycMidY);
  ctx.lineTo(cycX + cycW / 2, cycMidY);
  ctx.lineTo(cycX + cycW * 0.22, cycConeBotY);
  ctx.lineTo(cycX - cycW * 0.22, cycConeBotY);
  ctx.closePath();
  ctx.fillStyle = cycGrad;
  ctx.fill();
  ctx.stroke();

  // Top exhaust vent stack
  ctx.fillStyle = '#312822';
  ctx.fillRect(cycX - cycW * 0.22, cycTopY - 26, cycW * 0.44, 26);
  ctx.fillStyle = '#c98f4d';
  ctx.fillRect(cycX - cycW * 0.26, cycTopY - 28, cycW * 0.52, 5);

  // Glass collector jar at bottom of cyclone
  const jarW = cycW * 0.72;
  ctx.fillStyle = 'rgba(244, 236, 224, 0.08)';
  ctx.strokeStyle = 'rgba(244, 236, 224, 0.36)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(cycX - jarW / 2, jarTopY, jarW, jarH, [0, 0, 8, 8]);
  ctx.fill();
  ctx.stroke();

  // Settled golden chaff mound inside glass jar
  if (chaffSettled > 0.02) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(cycX - jarW / 2 + 2, jarTopY + 2, jarW - 4, jarH - 4, [0, 0, 7, 7]);
    ctx.clip();
    const fillH = chaffSettled * jarH * 0.62;
    const moundY = jarTopY + jarH - fillH;
    const chaffGrad = ctx.createLinearGradient(0, moundY, 0, jarTopY + jarH);
    chaffGrad.addColorStop(0, '#dfc18e');
    chaffGrad.addColorStop(1, '#9d7646');
    ctx.fillStyle = chaffGrad;
    ctx.beginPath();
    ctx.moveTo(cycX - jarW / 2, jarTopY + jarH);
    ctx.lineTo(cycX - jarW / 2, moundY + 6);
    ctx.quadraticCurveTo(cycX, moundY - 12, cycX + jarW / 2, moundY + 6);
    ctx.lineTo(cycX + jarW / 2, jarTopY + jarH);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Swirling chaff flakes whipping through duct and inside cyclone glass
  if (chaffActivity > 0.03) {
    // Airflow swirl ribbon inside cyclone
    ctx.strokeStyle = `rgba(232, 198, 138, ${(0.28 * chaffActivity).toFixed(2)})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let s = 0; s < 26; s++) {
      const k = s / 25;
      const sx = cycX + Math.sin(k * Math.PI * 5 + p * 22) * (cycW * 0.32 * (1 - k * 0.45));
      const sy = lerp(cycTopY + 12, jarTopY + jarH * 0.55, k);
      if (s === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    CHAFF.forEach((cf) => {
      const u = (cf.phase + p * 2.8 * cf.speed) % 1;
      let cx, cy;
      if (u < 0.52) {
        // Along exhaust duct Bezier approximation
        const t = u / 0.52;
        const p0 = [ductStartX, ductStartY];
        const p1 = [ductStartX + drumR * 0.36, ductStartY - drumR * 0.42];
        const p2 = [ductEndX - drumR * 0.28, ductEndY];
        const p3 = [ductEndX + 10, ductEndY];
        const mt = 1 - t;
        cx = mt * mt * mt * p0[0] + 3 * mt * mt * t * p1[0] + 3 * mt * t * t * p2[0] + t * t * t * p3[0];
        cy = mt * mt * mt * p0[1] + 3 * mt * mt * t * p1[1] + 3 * mt * t * t * p2[1] + t * t * t * p3[1] + cf.spread * 7;
      } else {
        // Spiral down cyclone into jar
        const t = (u - 0.52) / 0.48;
        cx = cycX + Math.sin(t * Math.PI * 5 + cf.phase * 12) * (cycW * 0.3 * (1 - t * 0.35));
        cy = lerp(ductEndY, jarTopY + jarH * 0.72, t);
      }
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(cf.rot + p * 18);
      ctx.fillStyle = `rgba(232, 200, 146, ${(0.85 * chaffActivity).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, cf.size, cf.size * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }
  ctx.restore();

  // --- Cooling Tray (Bottom Left/Center) ---
  ctx.save();
  // Perforated brushed brass/steel tray body
  const trayGrad = ctx.createLinearGradient(trayX, trayY, trayX, trayY + trayH);
  trayGrad.addColorStop(0, '#5a493c');
  trayGrad.addColorStop(0.5, '#3b2e26');
  trayGrad.addColorStop(1, '#261d18');
  ctx.fillStyle = trayGrad;
  ctx.beginPath();
  ctx.roundRect(trayX, trayY, trayW, trayH, 6);
  ctx.fill();
  ctx.strokeStyle = '#c98f4d';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Perforated cooling holes across tray wall
  ctx.fillStyle = 'rgba(12, 9, 7, 0.55)';
  const cols = 18;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.beginPath();
      ctx.arc(trayX + 18 + (c / (cols - 1)) * (trayW - 36), trayY + trayH * (0.42 + r * 0.3), 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Settled glossy chestnut beans piled across cooling tray
  if (dropProgress > 0.08) {
    const settleAlpha = smoothstep(0.12, 0.58, dropProgress);
    // Warm mound shadow bed
    ctx.fillStyle = `rgba(42, 20, 10, ${(0.9 * settleAlpha).toFixed(2)})`;
    ctx.beginPath();
    ctx.roundRect(trayX + 6, trayY - 8 * settleAlpha, trayW - 12, 16 * settleAlpha + 6, 8);
    ctx.fill();

    BEANS.forEach((b, i) => {
      const spreadT = clamp((dropProgress - b.dropDelay) / 0.4, 0, 1);
      if (spreadT <= 0.1) return;
      const center = trayX + trayW * 0.5;
      const targetX = trayX + 16 + b.trayX * (trayW - 32);
      const bx = lerp(center, targetX, smoothstep(0, 1, spreadT));
      const pileH = 22 * (0.55 + 0.45 * Math.sin(b.trayX * Math.PI));
      const by = trayY - 3 - b.trayY * pileH * spreadT;
      const size = Math.max(5.2, drumR * 0.05) * b.size * 1.1;
      drawBean(bx, by, size, b.trayRot, beanColor, Math.max(gloss, 0.72));
    });

    // Sweep agitator arm leveling beans across tray
    const sweepPos = Math.sin((p - DROP_START) * 14) * 0.36;
    const armX = trayX + trayW * (0.5 + sweepPos);
    ctx.fillStyle = '#c98f4d';
    ctx.fillRect(trayX + trayW * 0.5 - 5, trayY - 34, 10, 36);
    ctx.fillRect(Math.min(armX, trayX + trayW * 0.5), trayY - 22, Math.abs(armX - (trayX + trayW * 0.5)), 5);
    ctx.fillStyle = '#e4b878';
    ctx.fillRect(armX - 4, trayY - 22, 8, 22);

    // Rising gentle steam plumes off cooling bed
    STEAM.forEach((st) => {
      const u = (st.phase + p * 1.9 * st.speed) % 1;
      const sx = trayX + st.x * trayW + Math.sin(u * 6 + st.phase * 10) * 10;
      const sy = trayY - 14 - u * 66;
      const alpha = Math.sin(u * Math.PI) * 0.24 * settleAlpha;
      ctx.fillStyle = `rgba(244, 236, 224, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(sx, sy, st.width * (0.7 + u * 0.65), st.width * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Subtle brass nameplate on cooling tray
  ctx.fillStyle = 'rgba(244, 236, 224, 0.68)';
  ctx.font = '700 9.5px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(dropProgress > 0.2 ? 'COOLING TRAY · AIRFLOW ON' : 'COOLING TRAY · STANDBY', trayX + trayW / 2, trayY + trayH + 22);
  ctx.restore();
}

function formatClock(sec) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function updateUI(p) {
  const chartT = progressToChartT(p);
  const bt = sampleBeanTemp(chartT);
  const ror = sampleRoR(chartT);
  const sec = chartT * TOTAL_SECONDS;
  const color = sampleBeanColor(p);

  valBt.textContent = `${bt.toFixed(1)}°`;
  valRor.textContent = `${ror >= 0 ? '+' : ''}${ror.toFixed(1)}°`;
  valTime.textContent = formatClock(sec);
  beanSwatch.style.background = `linear-gradient(135deg, ${rgbStr(color.hi)} 0%, ${rgbStr(color.body)} 68%)`;
  valColor.textContent = color.name;

  const dtr = chartT > 0.76 ? ((Math.min(chartT, 0.97) - 0.76) / Math.min(chartT, 0.97)) * 100 : 0;
  valDtr.textContent = `${dtr.toFixed(1)}%`;
  valLoss.textContent = `${(lerp(0.8, 15.2, smoothstep(0.08, 0.95, p))).toFixed(1)}%`;

  if (p < 0.28) {
    valPhase.textContent = 'DRYING';
    chartSub.textContent = 'Moisture driving off';
    headlineEl.innerHTML = `Green charge settling at <span class="accent-num">${bt.toFixed(1)}&deg;C</span>`;
  } else if (p < 0.48) {
    valPhase.textContent = 'MAILLARD';
    chartSub.textContent = 'Sugars browning, chaff loosening';
    headlineEl.innerHTML = `Cinnamon turn at <span class="accent-num">${bt.toFixed(1)}&deg;C</span>`;
  } else if (p < 0.74) {
    valPhase.textContent = 'FIRST CRACK';
    chartSub.textContent = 'Exothermic pop · cyclone active';
    headlineEl.innerHTML = `First crack at <span class="accent-num">${FC_TEMP.toFixed(1)}&deg;C</span>`;
  } else {
    valPhase.textContent = 'COOLING';
    chartSub.textContent = 'Batch dropped · tray settling';
    headlineEl.innerHTML = `Chestnut drop at <span class="accent-num">${sampleBeanTemp(0.97).toFixed(1)}&deg;C</span>`;
  }

  // Bottom progress rail steps
  const thresholds = [0, 0.25, 0.5, 0.75, 1];
  railSteps.forEach((step, idx) => {
    const a = thresholds[idx];
    const b = thresholds[idx + 1];
    const fill = clamp((p - a) / (b - a));
    step.querySelector('.rail-fill').style.width = `${(fill * 100).toFixed(1)}%`;
    step.classList.toggle('active', p >= a && (p < b || (idx === 3 && p >= 0.99)));
    step.classList.toggle('done', p >= b);
  });

  updateChart(p, chartT);
}

function render(p) {
  updateUI(p);
  renderScene(p);
}

buildChart();
resizeCanvas();
render(0);

window.addEventListener('resize', () => {
  resizeCanvas();
  render(proxy.p);
});

const proxy = { p: 0 };
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduceMotion) {
  render(0.56);
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => render(proxy.p),
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
}
