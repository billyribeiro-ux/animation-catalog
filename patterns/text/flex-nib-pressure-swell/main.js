/**
 * Flex Nib Pressure Swell.
 *
 * A single continuous copperplate calligraphic path ("Swell") is sampled into a dense ribbon
 * whose width and iron-gall ink density respond to the downward stroke direction. On every
 * downstroke the pointed steel nib's two tines spread apart with a dark ink meniscus between
 * them; on every rise the tines close to a hairline, while older segments drink into the paper.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the nib lags behind the scroll
const HAIRLINE_PX = 1.9; // minimum stroke width on upward hairline moves
const MAX_SHADE_PX = 21.5; // maximum swelled stroke width on heavy downstrokes
const MAX_TINE_SPREAD = 9.5; // maximum pixel gap between spread nib tines
const ABSORB_SPAN = 0.14; // progress span over which fresh wet ink absorbs into the paper
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const tineEl = document.querySelector('[data-tine]');
const passEl = document.querySelector('[data-pass]');
const pressureEl = document.querySelector('[data-pressure]');
const pressureBar = document.querySelector('[data-pressure-bar]');
const passBar = document.querySelector('[data-pass-bar]');
const passBarVal = document.querySelector('[data-pass-bar-val]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Normalized copperplate single-pass cubic Bezier segments for "Swell"
// Coordinate space: x in [0, 1000], y in [0, 360] (ascender=60, x-height=155, baseline=260, descender=325)
const SEGMENTS = [
  // Opening entry flourish into capital S
  [[62, 245], [96, 224], [148, 170], [186, 98]],
  [[186, 98], [202, 68], [224, 54], [244, 62]],
  [[244, 62], [262, 70], [258, 96], [234, 114]],
  // S heavy downstroke spine + lower bowl
  [[234, 114], [198, 142], [178, 178], [186, 224]],
  [[186, 224], [194, 268], [148, 286], [108, 266]],
  [[108, 266], [84, 254], [84, 226], [108, 214]],
  // Hairline connector from S out to w
  [[108, 214], [146, 200], [218, 244], [278, 186]],
  [[278, 186], [296, 168], [312, 152], [322, 154]],
  // w first downstroke (heavy shade)
  [[322, 154], [310, 184], [292, 226], [294, 252]],
  [[294, 252], [296, 268], [318, 266], [344, 232]],
  // w hairline rise to second peak
  [[344, 232], [364, 204], [380, 170], [394, 154]],
  // w second downstroke (heavy shade — lands right around 50% progress!)
  [[394, 154], [382, 188], [364, 228], [368, 254]],
  [[368, 254], [372, 270], [398, 264], [426, 226]],
  // w exit rise + loop into e
  [[426, 226], [446, 198], [462, 168], [472, 156]],
  [[472, 156], [466, 178], [474, 196], [502, 196]],
  // e hairline upstroke + top loop
  [[502, 196], [536, 196], [574, 178], [584, 158]],
  [[584, 158], [590, 146], [572, 144], [552, 156]],
  // e shaded crescent downstroke
  [[552, 156], [526, 172], [508, 218], [514, 250]],
  [[514, 250], [520, 270], [556, 266], [592, 232]],
  // Hairline rise into first tall l ascender loop
  [[592, 232], [634, 192], [688, 120], [724, 70]],
  [[724, 70], [740, 48], [758, 52], [754, 74]],
  // First l heavy downstroke
  [[754, 74], [746, 118], [696, 202], [682, 246]],
  [[682, 246], [676, 266], [700, 268], [732, 234]],
  // Hairline rise into second tall l ascender loop
  [[732, 234], [774, 190], [826, 118], [860, 70]],
  [[860, 70], [876, 48], [894, 52], [890, 74]],
  // Second l heavy downstroke
  [[890, 74], [882, 118], [834, 202], [820, 246]],
  [[820, 246], [814, 266], [842, 268], [886, 234]],
  // Graceful terminal exit flourish
  [[886, 234], [918, 208], [946, 188], [966, 186]],
];

const SAMPLES_PER_SEG = 34;
const points = [];

function evalCubic(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return [
    mt2 * mt * p0[0] + 3 * mt2 * t * p1[0] + 3 * mt * t2 * p2[0] + t2 * t * p3[0],
    mt2 * mt * p0[1] + 3 * mt2 * t * p1[1] + 3 * mt * t2 * p2[1] + t2 * t * p3[1],
  ];
}

function evalCubicDeriv(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  return [
    3 * mt * mt * (p1[0] - p0[0]) + 6 * mt * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]),
    3 * mt * mt * (p1[1] - p0[1]) + 6 * mt * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]),
  ];
}

// Build arc-length-parameterized samples with smooth pressure curve
let totalLen = 0;
const raw = [];
for (let s = 0; s < SEGMENTS.length; s++) {
  const [p0, p1, p2, p3] = SEGMENTS[s];
  const startStep = s === 0 ? 0 : 1;
  for (let i = startStep; i <= SAMPLES_PER_SEG; i++) {
    const t = i / SAMPLES_PER_SEG;
    const [x, y] = evalCubic(p0, p1, p2, p3, t);
    const [dx, dy] = evalCubicDeriv(p0, p1, p2, p3, t);
    const mag = Math.hypot(dx, dy) || 1;
    const tx = dx / mag;
    const ty = dy / mag;
    if (raw.length > 0) {
      const prev = raw[raw.length - 1];
      totalLen += Math.hypot(x - prev.x, y - prev.y);
    }
    // Downstroke pressure: smooth ramp when moving downward (ty > 0.12)
    const down = Math.max(0, (ty - 0.1) / 0.9);
    const rawPressure = Math.pow(down, 1.35);
    raw.push({ x, y, tx, ty, dist: totalLen, rawPressure });
  }
}

// Smooth pressure across neighboring samples so swell ramps organically like a real steel nib
const smoothWindow = 7;
for (let i = 0; i < raw.length; i++) {
  let sum = 0;
  let wSum = 0;
  for (let k = -smoothWindow; k <= smoothWindow; k++) {
    const idx = Math.max(0, Math.min(raw.length - 1, i + k));
    const w = 1 - Math.abs(k) / (smoothWindow + 1);
    sum += raw[idx].rawPressure * w;
    wSum += w;
  }
  const u = raw[i].dist / totalLen;
  // Taper pressure cleanly at the very start and terminal flourish
  const endFade = Math.min(1, u * 18) * Math.min(1, (1 - u) * 14);
  const pressure = (sum / wSum) * endFade;
  points.push({
    x: raw[i].x,
    y: raw[i].y,
    tx: raw[i].tx,
    ty: raw[i].ty,
    nx: -raw[i].ty,
    ny: raw[i].tx,
    u,
    pressure,
  });
}

// Offscreen paper grain texture (generated once)
let paperCanvas = null;
function buildPaperTexture(w, h) {
  const off = document.createElement('canvas');
  off.width = Math.max(1, Math.round(w));
  off.height = Math.max(1, Math.round(h));
  const octx = off.getContext('2d');

  // Warm cotton rag base gradient
  const grad = octx.createRadialGradient(w * 0.48, h * 0.46, w * 0.08, w * 0.5, h * 0.5, w * 0.78);
  grad.addColorStop(0, '#f8f3e8');
  grad.addColorStop(0.65, '#f2ebdc');
  grad.addColorStop(1, '#e6dcc8');
  octx.fillStyle = grad;
  octx.fillRect(0, 0, w, h);

  // Subtle laid-paper horizontal wire lines & cotton fibers
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  octx.strokeStyle = 'rgba(128, 108, 82, 0.035)';
  octx.lineWidth = 1;
  for (let y = 0; y < h; y += 7) {
    octx.beginPath();
    octx.moveTo(0, y);
    octx.lineTo(w, y);
    octx.stroke();
  }
  for (let i = 0; i < 1600; i++) {
    const fx = rand() * w;
    const fy = rand() * h;
    const len = 3 + rand() * 14;
    const ang = rand() * Math.PI * 2;
    octx.strokeStyle = rand() > 0.5 ? 'rgba(92, 74, 52, 0.045)' : 'rgba(255, 252, 245, 0.25)';
    octx.beginPath();
    octx.moveTo(fx, fy);
    octx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
    octx.stroke();
  }
  return off;
}

let width = 1280;
let height = 720;
let dpr = 1;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  paperCanvas = buildPaperTexture(width, height);
  draw(state.progress);
}

function getLayout() {
  const padX = Math.max(84, width * 0.1);
  const availW = width - padX * 2 - 64;
  const availH = height - 230;
  const scale = Math.min(availW / 1000, availH / 360);
  const ox = (width - 1000 * scale) * 0.5 - 32;
  const oy = height * 0.5 - 180 * scale - 8;
  return { scale, ox, oy };
}

function drawGuidelines(layout) {
  const { scale, ox, oy } = layout;
  const left = Math.max(56, ox - 36);
  const right = Math.min(width - 56, ox + 1000 * scale + 36);

  const lines = [
    { y: 60, label: 'ASC', dash: [4, 6], alpha: 0.18 },
    { y: 155, label: 'X-H', dash: [], alpha: 0.22 },
    { y: 260, label: 'BASE', dash: [], alpha: 0.3 },
    { y: 325, label: 'DESC', dash: [4, 6], alpha: 0.16 },
  ];

  ctx.save();
  // 55-degree copperplate slant guide lines
  const topY = oy + 36 * scale;
  const botY = oy + 332 * scale;
  const slantDx = (botY - topY) / Math.tan((55 * Math.PI) / 180);
  ctx.strokeStyle = 'rgba(138, 92, 60, 0.085)';
  ctx.lineWidth = 1;
  for (let x = left - 40; x < right + slantDx; x += 58 * scale) {
    ctx.beginPath();
    ctx.moveTo(x, topY);
    ctx.lineTo(x - slantDx, botY);
    ctx.stroke();
  }

  // Horizontal typographic rulings
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textBaseline = 'middle';
  for (const line of lines) {
    const py = oy + line.y * scale;
    ctx.setLineDash(line.dash);
    ctx.strokeStyle = `rgba(116, 86, 58, ${line.alpha})`;
    ctx.lineWidth = line.label === 'BASE' ? 1.15 : 0.85;
    ctx.beginPath();
    ctx.moveTo(left, py);
    ctx.lineTo(right, py);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(116, 86, 58, 0.55)';
    ctx.fillText(line.label, left, py - 9);
  }

  // 55° angle annotation on top-right of guide grid
  ctx.fillStyle = 'rgba(116, 86, 58, 0.55)';
  ctx.textAlign = 'right';
  ctx.fillText('55° COPPERPLATE SLANT', right, oy + 46 * scale);
  ctx.restore();
}

function drawInkRibbon(progress, layout) {
  const { scale, ox, oy } = layout;
  if (progress <= 0.002) return;

  // Find active sample index
  let lastIdx = 0;
  for (let i = 0; i < points.length; i++) {
    if (points[i].u <= progress) lastIdx = i;
    else break;
  }
  if (lastIdx < 1) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Pass 1: Subtle paper-drinking capillary halo on absorbed downstrokes
  for (let i = 1; i <= lastIdx; i++) {
    const a = points[i - 1];
    const b = points[i];
    const age = Math.max(0, progress - b.u);
    const absorb = Math.min(1, age / ABSORB_SPAN);
    const p = (a.pressure + b.pressure) * 0.5;
    const baseW = (HAIRLINE_PX + p * (MAX_SHADE_PX - HAIRLINE_PX)) * scale;
    const bleedW = baseW + absorb * (0.9 + p * 2.4) * scale;

    ctx.strokeStyle = `rgba(58, 40, 26, ${(0.12 + p * 0.16) * absorb})`;
    ctx.lineWidth = bleedW;
    ctx.beginPath();
    ctx.moveTo(ox + a.x * scale, oy + a.y * scale);
    ctx.lineTo(ox + b.x * scale, oy + b.y * scale);
    ctx.stroke();
  }

  // Pass 2: Main iron-gall ink body (darker pooled shade on heavy downstrokes)
  for (let i = 1; i <= lastIdx; i++) {
    const a = points[i - 1];
    const b = points[i];
    const age = Math.max(0, progress - b.u);
    const absorb = Math.min(1, age / ABSORB_SPAN);
    const p = (a.pressure + b.pressure) * 0.5;
    const w = (HAIRLINE_PX + p * (MAX_SHADE_PX - HAIRLINE_PX)) * scale;

    // Wet ink is deep glossy blue-black; absorbed ink dries to warm iron-gall walnut
    const r = Math.round(24 + absorb * 20 - p * 12);
    const g = Math.round(20 + absorb * 12 - p * 10);
    const bl = Math.round(30 - absorb * 4 - p * 10);
    const alpha = 0.84 + p * 0.16;

    ctx.strokeStyle = `rgba(${r}, ${g}, ${bl}, ${alpha})`;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(ox + a.x * scale, oy + a.y * scale);
    ctx.lineTo(ox + b.x * scale, oy + b.y * scale);
    ctx.stroke();

    // Pass 3: Wet sheen highlight right behind the moving nib
    if (age < ABSORB_SPAN * 0.7 && p > 0.18) {
      const wetness = 1 - age / (ABSORB_SPAN * 0.7);
      ctx.strokeStyle = `rgba(218, 210, 232, ${wetness * 0.26 * p})`;
      ctx.lineWidth = Math.max(1, w * 0.28);
      ctx.beginPath();
      ctx.moveTo(ox + a.x * scale - w * 0.16, oy + a.y * scale - w * 0.12);
      ctx.lineTo(ox + b.x * scale - w * 0.16, oy + b.y * scale - w * 0.12);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCopperplateNib(tipX, tipY, pressure, lift, scale) {
  ctx.save();
  // Lift off the page at rest (progress = 0 or 1)
  const liftOffset = lift * 16 * scale;
  ctx.translate(tipX + liftOffset * 0.7, tipY - liftOffset * 0.9);
  // Oblique nib angle (~ -46 deg so holder extends cleanly up-right inside viewport)
  ctx.rotate((-46 * Math.PI) / 180);

  const s = Math.max(0.75, scale * 1.05);
  const spread = pressure * MAX_TINE_SPREAD * s * 0.5;

  // Soft cast shadow on the paper (larger and softer when lifted)
  ctx.save();
  ctx.translate(6 + lift * 14, 10 + lift * 18);
  ctx.fillStyle = `rgba(42, 30, 18, ${0.22 - lift * 0.08})`;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(44 * s, -12 * s);
  ctx.lineTo(176 * s, -13 * s);
  ctx.lineTo(176 * s, 10 * s);
  ctx.lineTo(44 * s, 12 * s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Pooled ink meniscus bridging the spread tines
  if (spread > 0.4) {
    const meniscus = ctx.createLinearGradient(0, 0, 44 * s, 0);
    meniscus.addColorStop(0, 'rgba(22, 18, 32, 0.94)');
    meniscus.addColorStop(0.7, 'rgba(34, 26, 44, 0.85)');
    meniscus.addColorStop(1, 'rgba(42, 32, 48, 0.35)');
    ctx.fillStyle = meniscus;
    ctx.beginPath();
    ctx.moveTo(0, -spread);
    ctx.quadraticCurveTo(22 * s, -spread * 0.55, 42 * s, -1.5 * s);
    ctx.lineTo(42 * s, 1.5 * s);
    ctx.quadraticCurveTo(22 * s, spread * 0.55, 0, spread);
    ctx.closePath();
    ctx.fill();
  }

  // Steel metallic gradient for the pointed flex nib
  const steelTop = ctx.createLinearGradient(0, -14 * s, 0, 2 * s);
  steelTop.addColorStop(0, '#c8c2b6');
  steelTop.addColorStop(0.45, '#f2ede3');
  steelTop.addColorStop(1, '#787166');

  const steelBot = ctx.createLinearGradient(0, -2 * s, 0, 14 * s);
  steelBot.addColorStop(0, '#625b52');
  steelBot.addColorStop(0.55, '#b8b1a4');
  steelBot.addColorStop(1, '#4c463e');

  // Upper tine (flexes upward by -spread)
  ctx.fillStyle = steelTop;
  ctx.strokeStyle = '#3d362e';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(0, -spread);
  ctx.quadraticCurveTo(26 * s, -3.5 * s - spread * 0.6, 46 * s, -11.5 * s);
  ctx.lineTo(84 * s, -9.5 * s);
  ctx.lineTo(84 * s, -0.4 * s);
  ctx.lineTo(42 * s, -0.5 * s);
  ctx.quadraticCurveTo(20 * s, -0.6 * s - spread * 0.5, 0, -spread);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lower tine (flexes downward by +spread)
  ctx.fillStyle = steelBot;
  ctx.beginPath();
  ctx.moveTo(0, spread);
  ctx.quadraticCurveTo(26 * s, 3.5 * s + spread * 0.6, 46 * s, 11.5 * s);
  ctx.lineTo(84 * s, 9.5 * s);
  ctx.lineTo(84 * s, 0.4 * s);
  ctx.lineTo(42 * s, 0.5 * s);
  ctx.quadraticCurveTo(20 * s, 0.6 * s + spread * 0.5, 0, spread);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Heart-shaped breather hole with glistening ink reservoir
  ctx.fillStyle = '#1b1624';
  ctx.beginPath();
  ctx.arc(44 * s, 0, 3.4 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(244, 240, 255, 0.45)';
  ctx.beginPath();
  ctx.arc(43 * s, -1.1 * s, 1.1 * s, 0, Math.PI * 2);
  ctx.fill();

  // Brass oblique flange gripping the nib heel
  const brass = ctx.createLinearGradient(0, -13 * s, 0, 13 * s);
  brass.addColorStop(0, '#d8b46a');
  brass.addColorStop(0.35, '#f2da9c');
  brass.addColorStop(0.75, '#9d7634');
  brass.addColorStop(1, '#5e4419');
  ctx.fillStyle = brass;
  ctx.beginPath();
  ctx.roundRect(78 * s, -11.5 * s, 26 * s, 23 * s, 3 * s);
  ctx.fill();
  ctx.strokeStyle = '#4c3614';
  ctx.stroke();

  // Turned walnut/rosewood penholder barrel
  const wood = ctx.createLinearGradient(0, -14 * s, 0, 14 * s);
  wood.addColorStop(0, '#5a3220');
  wood.addColorStop(0.3, '#8b4f32');
  wood.addColorStop(0.68, '#3f2014');
  wood.addColorStop(1, '#23110a');
  ctx.fillStyle = wood;
  ctx.beginPath();
  ctx.moveTo(102 * s, -10.5 * s);
  ctx.quadraticCurveTo(142 * s, -13 * s, 182 * s, -9.2 * s);
  ctx.lineTo(182 * s, 9.2 * s);
  ctx.quadraticCurveTo(142 * s, 13 * s, 102 * s, 10.5 * s);
  ctx.closePath();
  ctx.fill();

  // Subtle brass collar ring on the holder
  ctx.fillStyle = brass;
  ctx.fillRect(102 * s, -10.8 * s, 5 * s, 21.6 * s);

  ctx.restore();
}

function sampleAt(u) {
  const clamped = Math.max(0, Math.min(1, u));
  for (let i = 1; i < points.length; i++) {
    if (points[i].u >= clamped) {
      const a = points[i - 1];
      const b = points[i];
      const span = b.u - a.u || 1;
      const t = (clamped - a.u) / span;
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        pressure: a.pressure + (b.pressure - a.pressure) * t,
      };
    }
  }
  const last = points[points.length - 1];
  return { x: last.x, y: last.y, pressure: 0 };
}

function draw(progress) {
  const p = Math.max(0, Math.min(1, progress));
  ctx.save();
  ctx.scale(dpr, dpr);

  if (paperCanvas) {
    ctx.drawImage(paperCanvas, 0, 0, width, height);
  } else {
    ctx.fillStyle = '#f3ede0';
    ctx.fillRect(0, 0, width, height);
  }

  const layout = getLayout();
  drawGuidelines(layout);
  drawInkRibbon(p, layout);

  const pt = sampleAt(p);
  const tipX = layout.ox + pt.x * layout.scale;
  const tipY = layout.oy + pt.y * layout.scale;

  // Bare nib poised slightly lifted at 0%, pressed into paper mid-word, lifted off at 100%
  const startLift = Math.max(0, 1 - p * 18);
  const endLift = Math.max(0, (p - 0.95) / 0.05);
  const lift = Math.max(startLift, endLift);
  const activePressure = p <= 0.01 || p >= 0.98 ? 0 : pt.pressure;

  drawCopperplateNib(tipX, tipY, activePressure, lift, layout.scale);
  ctx.restore();

  // Update telemetry readouts consistently with the frame
  const pct = String(Math.round(p * 100)).padStart(2, '0') + '%';
  passEl.textContent = pct;
  passBarVal.textContent = pct;
  gsap.set(passBar, { scaleX: p });

  const newtons = (activePressure * 1.45).toFixed(2);
  const splitMm = (activePressure * 1.85).toFixed(2);
  pressureEl.textContent = `${newtons} N`;
  tineEl.textContent = `${splitMm} mm`;
  gsap.set(pressureBar, { scaleX: activePressure });

  if (p < 0.03) stateEl.textContent = 'Bare Nib';
  else if (p > 0.96) stateEl.textContent = 'Inked';
  else stateEl.textContent = activePressure > 0.35 ? 'Shading' : 'Hairline';
}

const state = { progress: reduced ? 1 : 0 };

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  onUpdate() {
    draw(state.progress);
  },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? false : SCRUB,
  },
});

if (!reduced) {
  timeline.to(state, { progress: 1, ease: 'none' }, 0);
}

window.addEventListener('resize', resize);
resize();
