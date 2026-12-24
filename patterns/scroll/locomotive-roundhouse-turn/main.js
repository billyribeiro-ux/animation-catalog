import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';
const CX = 820;
const CY = 368;
const R_PIT = 136;
const R_INNER = 178;
const R_OUTER = 310;
const STALL_ANGLES = [-60, -40, -20, 0, 20, 40, 60];
const HOME_ANGLE = -60; // Stall 01
const SCRUB = 0.65;

const leadTies = document.getElementById('leadTies');
const stallsLayer = document.getElementById('stallsLayer');
const pitTicks = document.getElementById('pitTicks');
const bridgeGroup = document.getElementById('bridgeGroup');
const locoGroup = document.getElementById('locoGroup');
const headlampBeam = document.getElementById('headlampBeam');
const cabinLamp = document.getElementById('cabinLamp');
const lockLampW = document.getElementById('lockLampW');
const lockLampE = document.getElementById('lockLampE');

const mAngle = document.getElementById('mAngle');
const mBridge = document.getElementById('mBridge');
const mActor = document.getElementById('mActor');
const phaseTitle = document.getElementById('phaseTitle');
const phaseDesc = document.getElementById('phaseDesc');
const barFill = document.getElementById('barFill');
const stopLabels = Array.from(document.querySelectorAll('#stops span'));

function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(node);
  return node;
}

// Lead-in track wooden sleepers
for (let x = 412; x <= 672; x += 18) {
  el('rect', { x, y: 350, width: 6, height: 36, fill: '#332820', rx: 0.8 }, leadTies);
}

// Radial degree ticks etched on concrete pit apron
for (let deg = 0; deg < 360; deg += 15) {
  const major = deg % 30 === 0;
  const rad = (deg * Math.PI) / 180;
  const r1 = major ? 138 : 141;
  const r2 = major ? 149 : 147;
  el(
    'line',
    {
      x1: (Math.cos(rad) * r1).toFixed(1),
      y1: (Math.sin(rad) * r1).toFixed(1),
      x2: (Math.cos(rad) * r2).toFixed(1),
      y2: (Math.sin(rad) * r2).toFixed(1),
      stroke: major ? '#c4d0db' : '#6f7e8d',
      'stroke-width': major ? 1.8 : 1,
    },
    pitTicks
  );
}

// 7 radial roundhouse stalls fanned behind the pit
let stall1Glow = null;
let stall1DoorL = null;
let stall1DoorR = null;

STALL_ANGLES.forEach((deg, idx) => {
  const isHome = idx === 0;
  const g = el('g', { transform: `translate(${CX}, ${CY}) rotate(${deg})` }, stallsLayer);

  // Spur track ties extending from pit edge into stall
  for (let r = 152; r <= 292; r += 16) {
    el('rect', { x: r, y: -16, width: 5, height: 32, fill: '#2c221b', rx: 0.6 }, g);
  }
  // Spur rails
  el('line', { x1: 146, y1: -10, x2: 300, y2: -10, stroke: '#9aa8b5', 'stroke-width': 2.4 }, g);
  el('line', { x1: 146, y1: 10, x2: 300, y2: 10, stroke: '#9aa8b5', 'stroke-width': 2.4 }, g);

  // Brick stall trapezoidal bay shell (cutaway roof view so Engine 4412 stays clearly visible)
  const innerHalf = 27;
  const outerHalf = 46;
  el(
    'polygon',
    {
      points: `${R_INNER},${-innerHalf} ${R_OUTER},${-outerHalf} ${R_OUTER},${outerHalf} ${R_INNER},${innerHalf}`,
      fill: isHome ? '#2c231a' : '#1b1d23',
      stroke: isHome ? '#b85a3a' : '#574137',
      'stroke-width': isHome ? 2.5 : 1.5,
    },
    g
  );

  // Heavy masonry radial dividing walls & outer brick arc cornice
  el(
    'line',
    {
      x1: R_INNER,
      y1: -innerHalf,
      x2: R_OUTER,
      y2: -outerHalf,
      stroke: 'url(#brickWall)',
      'stroke-width': 6,
    },
    g
  );
  el(
    'line',
    {
      x1: R_INNER,
      y1: innerHalf,
      x2: R_OUTER,
      y2: outerHalf,
      stroke: 'url(#brickWall)',
      'stroke-width': 6,
    },
    g
  );
  el(
    'line',
    {
      x1: R_OUTER,
      y1: -outerHalf - 2,
      x2: R_OUTER,
      y2: outerHalf + 2,
      stroke: isHome ? '#c76643' : '#733828',
      'stroke-width': 8,
    },
    g
  );

  // Warm interior pit-bay lighting
  const glow = el(
    'ellipse',
    {
      cx: 242,
      cy: 0,
      rx: 56,
      ry: 28,
      fill: 'url(#stallGlow)',
      opacity: isHome ? '0.68' : '0.18',
    },
    g
  );

  // Subtle inspection pit slot inside occupied/empty bays
  el('rect', { x: 196, y: -6, width: 88, height: 12, rx: 1, fill: '#0c0f13', opacity: 0.7 }, g);

  // Timber entry doors (wide open on target Stall 01, slightly ajar/closed on others)
  if (isHome) {
    stall1Glow = glow;
    stall1DoorL = el('line', { x1: R_INNER, y1: -innerHalf, x2: R_INNER - 22, y2: -innerHalf - 8, stroke: '#b58043', 'stroke-width': 4 }, g);
    stall1DoorR = el('line', { x1: R_INNER, y1: innerHalf, x2: R_INNER - 22, y2: innerHalf + 8, stroke: '#b58043', 'stroke-width': 4 }, g);
  } else {
    el('line', { x1: R_INNER + 2, y1: -innerHalf + 2, x2: R_INNER + 2, y2: -4, stroke: '#4d3a2c', 'stroke-width': 4 }, g);
    el('line', { x1: R_INNER + 2, y1: 4, x2: R_INNER + 2, y2: innerHalf - 2, stroke: '#4d3a2c', 'stroke-width': 4 }, g);
  }

  // Crisp upright stall number badge beyond outer brick wall
  const rad = (deg * Math.PI) / 180;
  const labelR = R_OUTER + 24;
  const lx = CX + Math.cos(rad) * labelR;
  const ly = CY + Math.sin(rad) * labelR;
  const badge = el('g', { transform: `translate(${lx.toFixed(1)}, ${ly.toFixed(1)})` }, stallsLayer);
  el(
    'circle',
    {
      r: 12,
      fill: isHome ? '#b85a3a' : '#1f2630',
      stroke: isHome ? '#f0aa4e' : '#566475',
      'stroke-width': isHome ? 1.8 : 1,
    },
    badge
  );
  const txt = el(
    'text',
    {
      x: 0,
      y: 3.5,
      'text-anchor': 'middle',
      'font-family': "'Inter Var', sans-serif",
      'font-size': 9,
      'font-weight': 760,
      fill: isHome ? '#fff7e8' : '#a8b5c4',
    },
    badge
  );
  txt.textContent = `0${idx + 1}`;
});

// Subtle drifting locomotive steam plume rendered deterministically on 2D canvas
const canvas = document.querySelector('.steam-canvas');
const ctx = canvas.getContext('2d');
let cw = 1280;
let ch = 720;

function seeded(n) {
  const x = Math.sin(n * 91.3 + 17.9) * 43758.5453123;
  return x - Math.floor(x);
}

const PUFFS = Array.from({ length: 28 }, (_, i) => ({
  lag: i / 28,
  spread: (seeded(i + 10) - 0.5) * 26,
  size: 10 + seeded(i + 20) * 26,
}));

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  cw = window.innerWidth;
  ch = window.innerHeight;
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  canvas.style.width = `${cw}px`;
  canvas.style.height = `${ch}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function toScreen(sx, sy) {
  const scale = Math.min(cw / 1280, ch / 720);
  const ox = (cw - 1280 * scale) / 2;
  const oy = (ch - 720 * scale) / 2;
  return { x: ox + sx * scale, y: oy + sy * scale, s: scale };
}

function drawSteam(stackX, stackY, locoAngleDeg, p, steamStrength) {
  ctx.clearRect(0, 0, cw, ch);
  if (steamStrength <= 0.02) return;
  const driftRad = ((locoAngleDeg + 180) * Math.PI) / 180;
  for (let i = 0; i < PUFFS.length; i++) {
    const pf = PUFFS[i];
    const age = (pf.lag + p * 2.2) % 1;
    const dist = 4 + age * 66;
    const wx = stackX + Math.cos(driftRad) * dist + Math.cos(driftRad + 1.57) * pf.spread * age;
    const wy = stackY + Math.sin(driftRad) * dist + Math.sin(driftRad + 1.57) * pf.spread * age;
    const pt = toScreen(wx, wy);
    const alpha = (1 - age) * (1 - age) * 0.28 * steamStrength;
    ctx.fillStyle = `rgba(225, 232, 240, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, (pf.size * (0.4 + age * 0.8)) * pt.s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function clamp(v, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function render(progress) {
  const p = clamp(progress);

  let bridgeAngle = 0;
  let locoAngle = 0;
  let locoOffset = -158;
  let beamOpacity = 1;
  let steamStrength = 0.85;
  let locked = true;
  let actorLabel = 'NO. 4412';

  if (p < 0.22) {
    // Roll onto bridge horizontally
    const k = easeInOut(p / 0.22);
    bridgeAngle = 0;
    locoAngle = 0;
    locoOffset = lerp(-158, 0, k);
    beamOpacity = 0.95;
    steamStrength = 0.9;
    locked = true;
  } else if (p < 0.66) {
    // Heavy turntable pivots counter-clockwise toward Stall 01 (-60°)
    const k = easeInOut((p - 0.22) / 0.44);
    bridgeAngle = lerp(0, HOME_ANGLE, k);
    locoAngle = bridgeAngle;
    locoOffset = 0;
    beamOpacity = 1.0;
    steamStrength = 0.85;
    locked = false;
  } else if (p < 0.84) {
    // Engine rolls off bridge into cutaway Stall 01
    const k = easeInOut((p - 0.66) / 0.18);
    bridgeAngle = HOME_ANGLE;
    locoAngle = HOME_ANGLE;
    locoOffset = lerp(0, 240, k);
    beamOpacity = lerp(1.0, 0.0, k);
    steamStrength = lerp(0.8, 0.3, k);
    locked = true;
  } else {
    // Empty bridge unlocks and rotates cleanly back to horizontal 0° ready position
    const k = easeInOut((p - 0.84) / 0.16);
    bridgeAngle = lerp(HOME_ANGLE, 0, k);
    locoAngle = HOME_ANGLE;
    locoOffset = 240;
    beamOpacity = 0;
    steamStrength = 0.14;
    locked = k > 0.94;
    actorLabel = 'BERTHED';
  }

  bridgeGroup.setAttribute('transform', `translate(${CX}, ${CY}) rotate(${bridgeAngle.toFixed(2)})`);
  locoGroup.setAttribute(
    'transform',
    `translate(${CX}, ${CY}) rotate(${locoAngle.toFixed(2)}) translate(${locoOffset.toFixed(1)}, 0)`
  );
  headlampBeam.setAttribute('opacity', beamOpacity.toFixed(2));

  // Control cabin & bridge end lock indicator lamps
  const lockColor = locked ? '#58c284' : '#f0aa4e';
  lockLampW.setAttribute('fill', lockColor);
  lockLampE.setAttribute('fill', lockColor);
  cabinLamp.setAttribute('fill', locked ? '#f0aa4e' : '#ff6b42');

  // Target Stall 01 glow intensifies when engine enters
  if (stall1Glow) {
    const glowOp = p > 0.6 ? lerp(0.5, 1.0, clamp((p - 0.6) / 0.25)) : 0.42;
    stall1Glow.setAttribute('opacity', glowOp.toFixed(2));
  }
  if (stall1DoorL && stall1DoorR) {
    // Doors gently open slightly further as engine passes
    const open = lerp(1, 1.15, clamp((p - 0.5) / 0.2));
    stall1DoorL.setAttribute('transform', `rotate(${((open - 1) * -28).toFixed(1)}, ${R_INNER}, -27)`);
    stall1DoorR.setAttribute('transform', `rotate(${((open - 1) * 28).toFixed(1)}, ${R_INNER}, 27)`);
  }

  // Telemetry & editorial phase copy
  const displayDeg = ((Math.round(bridgeAngle) % 360) + 360) % 360;
  mAngle.textContent = `${String(displayDeg).padStart(3, '0')}°`;
  mBridge.textContent = locked ? 'LOCKED' : 'PIVOT';
  mBridge.className = locked ? 'metric-val green' : 'metric-val amber';
  mActor.textContent = actorLabel;
  barFill.style.transform = `scaleX(${p.toFixed(4)})`;

  let phaseIdx = 0;
  if (p < 0.22) {
    phaseIdx = 0;
    phaseTitle.textContent = '01 · Inbound on lead track';
    phaseDesc.textContent = 'The 120-foot truss bridge locks horizontal to receive Engine 4412 from the west lead.';
  } else if (p < 0.66) {
    phaseIdx = 1;
    phaseTitle.textContent = '02 · Pivoting across the pit';
    phaseDesc.textContent = 'Balanced over the center king-pin, the engine sweeps past seven fanned brick stalls.';
  } else if (p < 0.84) {
    phaseIdx = 2;
    phaseTitle.textContent = '03 · Entering Stall 01';
    phaseDesc.textContent = 'The table latches at 300° as Engine 4412 rolls cleanly into its heated masonry berth.';
  } else {
    phaseIdx = 3;
    phaseTitle.textContent = '04 · Bridge returning empty';
    phaseDesc.textContent = 'With the locomotive housed for service, the empty truss swings back toward the lead track.';
  }
  stopLabels.forEach((s, i) => s.classList.toggle('active', i === phaseIdx));

  // World position of smokebox stack (local x = 52 inside locoGroup)
  const rad = (locoAngle * Math.PI) / 180;
  const stackDist = locoOffset + 52;
  const stackX = CX + Math.cos(rad) * stackDist;
  const stackY = CY + Math.sin(rad) * stackDist;
  drawSteam(stackX, stackY, locoAngle, p, steamStrength);
}

resizeCanvas();
window.addEventListener('resize', () => {
  resizeCanvas();
  render(state.p);
});

const state = { p: 0 };
render(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  render(0.5);
} else {
  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
  tl.to(state, {
    p: 1,
    duration: 1,
    ease: 'none',
    onUpdate: () => render(state.p),
  });
}
