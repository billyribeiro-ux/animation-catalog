import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent = null) => {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (parent) parent.appendChild(node);
  return node;
};

const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (edge0, edge1, x) => {
  const t = clamp((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

function mixHex(hexA, hexB, t) {
  const k = clamp(t);
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, k));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, k));
  const bl = Math.round(lerp(a & 255, b & 255, k));
  return `#${((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1)}`;
}

// Build static firebrick courses & recessed heating coils
const brickWall = document.getElementById('brickWall');
const coilGroup = document.getElementById('coilsGroup');
const brickRows = 8;
const rowH = 366 / brickRows;
const brickCols = 7;
const colW = 612 / brickCols;
const brickRects = [];
const mortarLines = [];

for (let r = 0; r < brickRows; r++) {
  const y = 42 + r * rowH;
  const offset = r % 2 === 0 ? 0 : colW * 0.5;
  for (let c = -1; c <= brickCols; c++) {
    const x = 64 + c * colW + offset;
    const tone = ((r * 7 + c * 13) & 3) * 0.04;
    const rect = el('rect', {
      x: (x + 2).toFixed(1),
      y: (y + 2).toFixed(1),
      width: (colW - 4).toFixed(1),
      height: (rowH - 4).toFixed(1),
      rx: '2',
      fill: `rgba(255,240,220,${(0.05 + tone).toFixed(3)})`,
      stroke: 'rgba(0,0,0,0.38)',
      'stroke-width': '1',
    }, brickWall);
    brickRects.push(rect);
  }
  const line = el('line', {
    x1: '64',
    y1: y.toFixed(1),
    x2: '676',
    y2: y.toFixed(1),
    stroke: '#ff8a34',
    'stroke-width': '1.2',
    opacity: '0',
  }, brickWall);
  mortarLines.push(line);
}

// Spiral Kanthal coils inside recessed wall channels
const coilPaths = [];
const coilGlows = [];
[106, 178, 250].forEach((cy) => {
  // Channel groove
  el('rect', {
    x: '64',
    y: String(cy - 10),
    width: '612',
    height: '20',
    fill: 'rgba(0,0,0,0.42)',
  }, coilGroup);

  let d = `M 64 ${cy}`;
  const turns = 26;
  const step = 612 / turns;
  for (let i = 0; i < turns; i++) {
    const x0 = 64 + i * step;
    const xm = x0 + step * 0.5;
    const x1 = x0 + step;
    d += ` Q ${xm.toFixed(1)} ${cy - 8} ${x1.toFixed(1)} ${cy + 5}`;
  }
  const glow = el('path', {
    d,
    fill: 'none',
    stroke: '#ff6e1a',
    'stroke-width': '8',
    'stroke-linecap': 'round',
    opacity: '0.08',
  }, coilGroup);
  const wire = el('path', {
    d,
    fill: 'none',
    stroke: '#5e554e',
    'stroke-width': '3.2',
    'stroke-linecap': 'round',
  }, coilGroup);
  coilGlows.push(glow);
  coilPaths.push(wire);
});

// Build Pyrometer dial ticks
const pyroTicks = document.getElementById('pyroTicks');
const cxP = 190;
const cyP = 182;
for (let deg = 0; deg <= 1300; deg += 50) {
  const frac = deg / 1300;
  const angleDeg = lerp(-82, 82, frac);
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const major = deg % 200 === 0;
  const rOut = 120;
  const rIn = major ? 105 : 112;
  el('line', {
    x1: (cxP + Math.cos(rad) * rIn).toFixed(1),
    y1: (cyP + Math.sin(rad) * rIn).toFixed(1),
    x2: (cxP + Math.cos(rad) * rOut).toFixed(1),
    y2: (cyP + Math.sin(rad) * rOut).toFixed(1),
    stroke: major ? '#f4ecde' : 'rgba(244,236,222,0.4)',
    'stroke-width': major ? '2' : '1',
  }, pyroTicks);
  if (major) {
    const rTxt = 95;
    const t = el('text', {
      x: (cxP + Math.cos(rad) * rTxt).toFixed(1),
      y: (cyP + Math.sin(rad) * rTxt + 3.5).toFixed(1),
      'text-anchor': 'middle',
      fill: 'rgba(244,236,222,0.72)',
      'font-family': 'Inter Var, sans-serif',
      'font-size': '9',
      'font-weight': '600',
    }, pyroTicks);
    t.textContent = deg === 0 ? '0' : `${deg}`;
  }
}

// Build Drum Firing Chart grid & curve points
const chartGrid = document.getElementById('chartGrid');
const chartLeft = 50;
const chartRight = 362;
const chartTop = 24;
const chartBottom = 172;
const chartW = chartRight - chartLeft;
const chartH = chartBottom - chartTop;

for (let i = 0; i <= 8; i++) {
  const x = chartLeft + (i / 8) * chartW;
  el('line', {
    x1: x.toFixed(1),
    y1: String(chartTop),
    x2: x.toFixed(1),
    y2: String(chartBottom),
    stroke: i % 2 === 0 ? 'rgba(60,44,32,0.22)' : 'rgba(60,44,32,0.1)',
    'stroke-width': '1',
  }, chartGrid);
}
for (let j = 0; j <= 6; j++) {
  const y = chartTop + (j / 6) * chartH;
  el('line', {
    x1: String(chartLeft),
    y1: y.toFixed(1),
    x2: String(chartRight),
    y2: y.toFixed(1),
    stroke: j % 2 === 0 ? 'rgba(60,44,32,0.22)' : 'rgba(60,44,32,0.1)',
    'stroke-width': '1',
  }, chartGrid);
}

// Smooth firing schedule temp(t) in Celsius for t in [0, 1]
function firingTemp(t) {
  // Candling ramp -> brisk climb -> glaze cone soak plateau
  if (t < 0.25) return lerp(185, 480, t / 0.25);
  if (t < 0.65) return lerp(480, 1085, (t - 0.25) / 0.4);
  const s = smooth(0.65, 1.0, t);
  return lerp(1085, 1222, s);
}

function chartPoint(t) {
  const temp = firingTemp(t);
  const x = chartLeft + t * chartW;
  const y = chartBottom - (clamp(temp, 0, 1250) / 1250) * chartH;
  return { x, y, temp };
}

// Precompute target dashed curve
let targetD = '';
for (let i = 0; i <= 60; i++) {
  const pt = chartPoint(i / 60);
  targetD += `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)} `;
}
document.getElementById('chartTarget').setAttribute('d', targetD);

// Cone drop marker stamps on the drum chart
const chartMarks = document.getElementById('chartMarks');
const coneConfigs = [
  { id: '06', label: '06', baseX: 236, baseY: 318, startBend: 0.14, fullBend: 0.46, maxDrop: 1.02, leanSign: 1 },
  { id: '05', label: '05', baseX: 370, baseY: 318, startBend: 0.40, fullBend: 0.78, maxDrop: 0.94, leanSign: 1 },
  { id: '04', label: '04', baseX: 504, baseY: 318, startBend: 0.62, fullBend: 0.96, maxDrop: 0.80, leanSign: 1 },
];

const markEls = coneConfigs.map((c) => {
  const pt = chartPoint(c.fullBend - 0.04);
  const placeBelow = pt.y < 68;
  const lineEndY = placeBelow ? pt.y + 22 : pt.y - 22;
  const rectY = placeBelow ? pt.y + 22 : pt.y - 36;
  const textY = placeBelow ? pt.y + 32 : pt.y - 26;
  const clampedX = Math.min(pt.x, chartRight - 16);

  const g = el('g', { opacity: '0' }, chartMarks);
  el('line', {
    x1: pt.x.toFixed(1),
    y1: pt.y.toFixed(1),
    x2: pt.x.toFixed(1),
    y2: lineEndY.toFixed(1),
    stroke: '#8f2408',
    'stroke-width': '1',
    'stroke-dasharray': '2 2',
  }, g);
  el('circle', {
    cx: pt.x.toFixed(1),
    cy: pt.y.toFixed(1),
    r: '3.5',
    fill: '#ff6e24',
    stroke: '#5b1404',
    'stroke-width': '1.2',
  }, g);
  el('rect', {
    x: (clampedX - 13).toFixed(1),
    y: rectY.toFixed(1),
    width: '26',
    height: '14',
    rx: '3',
    fill: '#231c18',
  }, g);
  const txt = el('text', {
    x: clampedX.toFixed(1),
    y: textY.toFixed(1),
    'text-anchor': 'middle',
    fill: '#ffe4a6',
    'font-family': 'Inter Var, sans-serif',
    'font-size': '8.5',
    'font-weight': '700',
  }, g);
  txt.textContent = `${c.label}↓`;
  return g;
});

// Create dynamic witness cone SVG layers (two-facet triangular pyramid bending like viscous wax)
const coneShadows = document.getElementById('coneShadows');
const conesLayer = document.getElementById('conesLayer');
const coneNodes = coneConfigs.map(() => {
  const shadow = el('ellipse', { fill: 'rgba(18,12,8,0.42)' }, coneShadows);
  const g = el('g', {}, conesLayer);
  const shadeFacet = el('path', { fill: 'url(#coneShadeGrad)', stroke: 'rgba(20,14,10,0.45)', 'stroke-width': '0.9', 'stroke-linejoin': 'round' }, g);
  const litFacet = el('path', { fill: 'url(#coneLitGrad)', stroke: 'rgba(255,244,220,0.35)', 'stroke-width': '0.7', 'stroke-linejoin': 'round' }, g);
  const ribLine = el('path', { fill: 'none', stroke: 'rgba(255,246,232,0.55)', 'stroke-width': '1.1', 'stroke-linecap': 'round' }, g);
  const hotRim = el('path', { fill: 'none', stroke: '#ffd985', 'stroke-width': '1.8', opacity: '0', 'stroke-linecap': 'round' }, g);
  const basePlug = el('ellipse', { fill: '#4c3f34', opacity: '0.7' }, g);
  return { shadow, g, shadeFacet, litFacet, ribLine, hotRim, basePlug };
});

// Sample a drooping centerline curve for a witness cone (fixed arc length L = 178)
function drawCone(node, cfg, bendAmt, heatGlow) {
  const L = 172;
  const steps = 18;
  const baseW = 24; // half-width at plaque base
  const lean0 = 0.14; // authentic ~8° standard tilt

  const leftPts = [];
  const ridgePts = [];
  const rightPts = [];

  let x = cfg.baseX;
  let y = cfg.baseY;
  const ds = L / steps;

  for (let i = 0; i <= steps; i++) {
    const s = i / steps; // 0 = base, 1 = tip
    // Progressive viscous curvature: stiff near foot, heavy droop through middle and tip
    const bendAngle = lean0 + bendAmt * cfg.maxDrop * 1.92 * Math.pow(s, 1.38);
    const theta = Math.min(bendAngle, 2.02); // clamp just below touching plaque surface

    const tx = Math.sin(theta) * cfg.leanSign;
    const ty = -Math.cos(theta);
    // Normal perpendicular to centerline
    const nx = -ty;
    const ny = tx;

    // Prevent cone body sinking below clay plaque surface
    const clampedY = Math.min(y, cfg.baseY + 2);
    const halfW = lerp(baseW, 1.6, Math.pow(s, 0.92));

    leftPts.push([x - nx * halfW * 0.92, clampedY - ny * halfW * 0.92]);
    ridgePts.push([x + nx * halfW * 0.08, clampedY + ny * halfW * 0.08]);
    rightPts.push([x + nx * halfW * 0.88, clampedY + ny * halfW * 0.88]);

    x += tx * ds;
    y += ty * ds;
  }

  const ptsToPath = (a, b) => {
    let d = `M ${a[0][0].toFixed(1)} ${a[0][1].toFixed(1)}`;
    for (let i = 1; i < a.length; i++) d += ` L ${a[i][0].toFixed(1)} ${a[i][1].toFixed(1)}`;
    for (let i = b.length - 1; i >= 0; i--) d += ` L ${b[i][0].toFixed(1)} ${b[i][1].toFixed(1)}`;
    return `${d} Z`;
  };

  let ridgeD = `M ${ridgePts[0][0].toFixed(1)} ${ridgePts[0][1].toFixed(1)}`;
  for (let i = 1; i < ridgePts.length; i++) {
    ridgeD += ` L ${ridgePts[i][0].toFixed(1)} ${ridgePts[i][1].toFixed(1)}`;
  }

  node.litFacet.setAttribute('d', ptsToPath(leftPts, ridgePts));
  node.shadeFacet.setAttribute('d', ptsToPath(ridgePts, rightPts));
  node.ribLine.setAttribute('d', ridgeD);
  node.hotRim.setAttribute('d', ridgeD);
  node.hotRim.setAttribute('opacity', (heatGlow * 0.85).toFixed(2));

  node.basePlug.setAttribute('cx', String(cfg.baseX));
  node.basePlug.setAttribute('cy', String(cfg.baseY + 2));
  node.basePlug.setAttribute('rx', String(baseW * 0.95));
  node.basePlug.setAttribute('ry', '5.5');

  const tipX = ridgePts[ridgePts.length - 1][0];
  const shadowCx = lerp(cfg.baseX + 8, (cfg.baseX + tipX) * 0.52, bendAmt);
  const shadowRx = lerp(24, Math.max(24, Math.abs(tipX - cfg.baseX) * 0.58 + 14), bendAmt);
  node.shadow.setAttribute('cx', shadowCx.toFixed(1));
  node.shadow.setAttribute('cy', String(cfg.baseY + 4));
  node.shadow.setAttribute('rx', shadowRx.toFixed(1));
  node.shadow.setAttribute('ry', '7');
}

// Cache DOM handles for fast per-scroll update
const stageEl = document.getElementById('stage');
const statusDot = document.getElementById('statusDot');
const statusPhase = document.getElementById('statusPhase');
const statusTemp = document.getElementById('statusTemp');
const glowCore = document.getElementById('glowCore');
const glowMid = document.getElementById('glowMid');
const glowOuter = document.getElementById('glowOuter');
const spill0 = document.getElementById('spill0');
const spill1 = document.getElementById('spill1');
const hearthGlow = document.getElementById('hearthGlow');
const heatWaves = document.getElementById('heatWaves');
const plaqueTop0 = document.getElementById('plaqueTop0');
const plaqueTop1 = document.getElementById('plaqueTop1');
const plaqueFront0 = document.getElementById('plaqueFront0');
const plaqueFront1 = document.getElementById('plaqueFront1');
const shelfTop = document.getElementById('shelfTop');
const shelfFront = document.getElementById('shelfFront');
const shelfRim = document.getElementById('shelfRim');
const coneLit0 = document.getElementById('coneLit0');
const coneLit1 = document.getElementById('coneLit1');
const coneLit2 = document.getElementById('coneLit2');
const coneShade0 = document.getElementById('coneShade0');
const coneShade1 = document.getElementById('coneShade1');
const dialGlow0 = document.getElementById('dialGlow0');
const pyroNeedle = document.getElementById('pyroNeedle');
const pyroBigTemp = document.getElementById('pyroBigTemp');
const pyroRate = document.getElementById('pyroRate');
const chartCurve = document.getElementById('chartCurve');
const chartFill = document.getElementById('chartFill');
const chartTime = document.getElementById('chartTime');
const armStem = document.getElementById('armStem');
const nibOuter = document.getElementById('nibOuter');
const nibDot = document.getElementById('nibDot');
const railFill = document.getElementById('railFill');
const footerMeta = document.getElementById('footerMeta');
const coneStatusLine = document.getElementById('coneStatusLine');
const stopLabels = [
  document.getElementById('stop0'),
  document.getElementById('stop1'),
  document.getElementById('stop2'),
];

const tagRects = [
  document.querySelector('#tag0 rect'),
  document.querySelector('#tag1 rect'),
  document.querySelector('#tag2 rect'),
];

function render(progress) {
  const p = clamp(progress);
  const temp = firingTemp(p);
  const heat = smooth(0.08, 0.96, p);
  const peak = smooth(0.58, 1.0, p);

  // Ambient studio stage warmth
  stageEl.style.setProperty('--bg-glow', (0.03 + heat * 0.24).toFixed(3));

  // Chamber gradient incandescence (slate cool -> molten amber -> radiant peak)
  const cCore = p < 0.5
    ? mixHex('#4a433e', '#ff8b2c', p / 0.5)
    : mixHex('#ff8b2c', '#fff0b8', (p - 0.5) / 0.5);
  const cMid = p < 0.5
    ? mixHex('#292422', '#b93f0d', p / 0.5)
    : mixHex('#b93f0d', '#f16c18', (p - 0.5) / 0.5);
  const cOuter = p < 0.5
    ? mixHex('#181514', '#4d1909', p / 0.5)
    : mixHex('#4d1909', '#94280a', (p - 0.5) / 0.5);

  glowCore.setAttribute('stop-color', cCore);
  glowMid.setAttribute('stop-color', cMid);
  glowOuter.setAttribute('stop-color', cOuter);

  spill0.setAttribute('stop-opacity', (heat * 0.42 + peak * 0.26).toFixed(2));
  spill1.setAttribute('stop-opacity', (heat * 0.34).toFixed(2));
  hearthGlow.setAttribute('opacity', (heat * 0.24 + peak * 0.28).toFixed(2));
  heatWaves.setAttribute('opacity', (peak * 0.85).toFixed(2));

  // Brick mortar glow & glowing Kanthal heating elements
  const mortarOpacity = (heat * 0.46 + peak * 0.34).toFixed(2);
  for (let i = 0; i < mortarLines.length; i++) {
    mortarLines[i].setAttribute('opacity', mortarOpacity);
  }
  const coilWireColor = p < 0.45
    ? mixHex('#5d544d', '#d95715', p / 0.45)
    : mixHex('#d95715', '#fff4c2', (p - 0.45) / 0.55);
  const coilGlowAlpha = (0.06 + heat * 0.55 + peak * 0.32).toFixed(2);
  for (let i = 0; i < coilPaths.length; i++) {
    coilPaths[i].setAttribute('stroke', coilWireColor);
    coilGlows[i].setAttribute('opacity', coilGlowAlpha);
    coilGlows[i].setAttribute('stroke', peak > 0.5 ? '#ffbe4d' : '#ff6514');
  }

  // Kiln shelf & witness clay plaque heated reflection
  plaqueTop0.setAttribute('stop-color', mixHex('#8e8170', '#db8a4a', heat));
  plaqueTop1.setAttribute('stop-color', mixHex('#685c4e', '#a94f21', heat));
  plaqueFront0.setAttribute('stop-color', mixHex('#55483c', '#823819', heat));
  plaqueFront1.setAttribute('stop-color', mixHex('#382f26', '#4a1b0c', heat));
  shelfTop.setAttribute('fill', mixHex('#4f443c', '#8f431f', heat));
  shelfFront.setAttribute('fill', mixHex('#302822', '#4c1e0c', heat));
  shelfRim.setAttribute('stroke', mixHex('#7c6e60', '#ffd07d', heat));

  // Cone ceramic body lighting shift
  coneLit0.setAttribute('stop-color', mixHex('#dfd4c4', '#fff0ca', heat));
  coneLit1.setAttribute('stop-color', mixHex('#b7a893', '#f4a957', heat));
  coneLit2.setAttribute('stop-color', mixHex('#90806e', '#cf5c24', heat));
  coneShade0.setAttribute('stop-color', mixHex('#988976', '#ba5120', heat));
  coneShade1.setAttribute('stop-color', mixHex('#5e5144', '#6d210b', heat));

  // Bend each cone according to its heat-work threshold
  let bentCount = 0;
  const degLabels = [];
  coneConfigs.forEach((cfg, idx) => {
    const bend = smooth(cfg.startBend, cfg.fullBend, p);
    drawCone(coneNodes[idx], cfg, bend, peak * 0.9 + heat * 0.25);
    const angleDeg = Math.round(bend * 92);
    degLabels.push(`${cfg.label} · ${angleDeg}°`);
    if (bend > 0.65) bentCount++;

    // Highlight status pill above dropped cones
    tagRects[idx].setAttribute(
      'stroke',
      bend > 0.65 ? '#ff9d42' : 'rgba(244,236,222,0.22)'
    );
    tagRects[idx].setAttribute(
      'fill',
      bend > 0.65 ? 'rgba(130,42,10,0.78)' : 'rgba(16,13,11,0.72)'
    );
    markEls[idx].setAttribute('opacity', smooth(cfg.fullBend - 0.08, cfg.fullBend + 0.04, p).toFixed(2));
  });

  // Update Pyrometer dial
  const needleAngle = lerp(-82, 82, clamp(temp / 1300));
  pyroNeedle.setAttribute('transform', `rotate(${needleAngle.toFixed(1)} 190 182)`);
  pyroBigTemp.textContent = String(Math.round(temp));
  dialGlow0.setAttribute('stop-opacity', (heat * 0.36).toFixed(2));
  const rate = p < 0.25 ? 112 : p < 0.65 ? 151 : Math.round(lerp(98, 12, (p - 0.65) / 0.35));
  pyroRate.textContent = p > 0.92 ? 'Soak Hold' : `Ramp ${rate} °C/hr`;

  // Update Drum Firing Chart inked curve & live pen nib
  const segs = 56;
  const maxT = Math.max(0.02, p);
  let curveD = '';
  let lastPt = chartPoint(0);
  for (let i = 0; i <= segs; i++) {
    const t = (i / segs) * maxT;
    const pt = chartPoint(t);
    curveD += `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)} `;
    lastPt = pt;
  }
  chartCurve.setAttribute('d', curveD);
  chartFill.setAttribute('d', `${curveD} L ${lastPt.x.toFixed(1)} ${chartBottom} L ${chartLeft} ${chartBottom} Z`);
  armStem.setAttribute('x1', lastPt.x.toFixed(1));
  armStem.setAttribute('x2', lastPt.x.toFixed(1));
  armStem.setAttribute('y2', lastPt.y.toFixed(1));
  nibOuter.setAttribute('cx', lastPt.x.toFixed(1));
  nibOuter.setAttribute('cy', lastPt.y.toFixed(1));
  nibDot.setAttribute('cx', lastPt.x.toFixed(1));
  nibDot.setAttribute('cy', lastPt.y.toFixed(1));
  chartTime.textContent = `${(lerp(0.4, 10.0, p)).toFixed(1)} / 10.0 hr`;

  // Update header chips & bottom rail
  const phase = p < 0.28 ? 'Candling' : p < 0.72 ? 'First Cone Down' : 'Peak Soak';
  statusPhase.textContent = phase;
  statusTemp.textContent = `${Math.round(temp).toLocaleString()} °C`;
  const dotColor = p < 0.28 ? '#6d8ca3' : p < 0.72 ? '#ff842b' : '#ffe082';
  statusDot.style.background = dotColor;
  statusDot.style.boxShadow = `0 0 12px ${dotColor}`;

  const upright = 3 - bentCount;
  coneStatusLine.textContent =
    bentCount === 0
      ? '3 Upright · 0 Dropped'
      : bentCount === 3
        ? '0 Upright · All 3 Bowed'
        : `${upright} Upright · ${bentCount} Bowed`;
  footerMeta.innerHTML = degLabels.join(' &nbsp; ');
  railFill.style.width = `${(p * 100).toFixed(1)}%`;

  stopLabels[0].classList.toggle('is-active', p < 0.34);
  stopLabels[1].classList.toggle('is-active', p >= 0.34 && p < 0.78);
  stopLabels[2].classList.toggle('is-active', p >= 0.78);
}

// Initial upright state
render(0);

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reducedMotion) {
  const proxy = { p: 0 };
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => render(proxy.p),
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.65,
    },
  });
} else {
  // Respect reduced motion: jump directly without smoothing
  window.addEventListener(
    'scroll',
    () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      render(max > 0 ? window.scrollY / max : 0);
    },
    { passive: true }
  );
}
