import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Tunable constants (referenced in pattern.json knobs)
const CONFIG = {
  scrub: 0.65,
  maxFlowLs: 1280,
  finaleArcHeight: 205,
  sprayDensity: 1.0,
};

const svg = document.getElementById('parterre-svg');
const canvas = document.getElementById('water-canvas');
const ctx = canvas.getContext('2d');

const el = (id) => document.getElementById(id);

const refs = {
  pipW: el('pip-w'),
  pipE: el('pip-e'),
  pipNS: el('pip-ns'),
  pipG: el('pip-g'),
  phaseTag: el('phase-tag'),
  valFlow: el('val-flow'),
  footNote: el('foot-note'),
  valPct: el('val-pct'),
  chWE: el('ch-we'),
  chNS: el('ch-ns'),
  chD1: el('ch-diag-1'),
  chD2: el('ch-diag-2'),
  chOuter: el('ch-outer'),
};

function clamp(v, a = 0, b = 1) {
  return Math.max(a, Math.min(b, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smooth(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

const BASINS = {
  west: { x: 210, y: 275, r: 63 },
  east: { x: 950, y: 275, r: 63 },
  north: { x: 580, y: 102, r: 50 },
  south: { x: 580, y: 448, r: 50 },
  grand: { x: 580, y: 275, r: 92 },
};

// Seeded spray droplet offsets for deterministic mist rendering
const SPRAY_SEEDS = Array.from({ length: 18 }, (_, i) => {
  const s1 = Math.sin(i * 41.3 + 2.7) * 10000;
  const s2 = Math.sin(i * 89.1 + 6.4) * 10000;
  return {
    a: (s1 - Math.floor(s1)) * Math.PI * 2,
    r: 0.35 + (s2 - Math.floor(s2)) * 1.15,
    size: 1.4 + (s1 - Math.floor(s1)) * 2.2,
  };
});

let vw = 1280;
let vh = 720;
let dpr = 1;
let currentP = 0;

function resize() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  render(currentP);
}

// Map SVG viewBox (1160×550) coordinate to viewport CSS pixel
function getMapper() {
  const rect = svg.getBoundingClientRect();
  const s = Math.min(rect.width / 1160, rect.height / 550);
  const ox = rect.left + (rect.width - 1160 * s) * 0.5;
  const oy = rect.top + (rect.height - 550 * s) * 0.5;
  return {
    s,
    pt: (x, y) => ({ x: ox + x * s, y: oy + y * s }),
  };
}

// Draw cerulean filled water basin with expanding concentric ripple rings + sunlit glint
function drawBasinWater(map, basin, fillLevel, ripplePhase, isGrand = false) {
  if (fillLevel <= 0.01) return;
  const c = map.pt(basin.x, basin.y);
  const maxR = basin.r * map.s;
  const r = maxR * Math.sqrt(fillLevel);

  ctx.save();
  ctx.beginPath();
  ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
  ctx.clip();

  const grad = ctx.createRadialGradient(
    c.x - r * 0.25,
    c.y - r * 0.28,
    r * 0.08,
    c.x,
    c.y,
    maxR
  );
  grad.addColorStop(0, isGrand ? '#9be0f2' : '#8ed6ea');
  grad.addColorStop(0.55, isGrand ? '#2783a6' : '#3190b2');
  grad.addColorStop(1, isGrand ? '#0f4761' : '#155470');
  ctx.fillStyle = grad;
  ctx.globalAlpha = lerp(0.5, 0.96, fillLevel);
  ctx.fillRect(c.x - maxR, c.y - maxR, maxR * 2, maxR * 2);

  // Subtle concentric ripple rings radiating from brass nozzle
  const ringCount = isGrand ? 4 : 3;
  ctx.globalAlpha = 1;
  for (let i = 0; i < ringCount; i++) {
    const t = ((ripplePhase + i / ringCount) % 1);
    const rr = t * r;
    const alpha = (1 - t) * lerp(0.25, 0.62, fillLevel);
    ctx.strokeStyle = `rgba(235, 251, 255, ${alpha.toFixed(3)})`;
    ctx.lineWidth = Math.max(1, (1.8 - t * 0.9) * map.s);
    ctx.beginPath();
    ctx.arc(c.x, c.y, rr, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Sunlit specular crescent on upper-left quadrant
  ctx.strokeStyle = `rgba(255,255,255,${(fillLevel * 0.45).toFixed(3)})`;
  ctx.lineWidth = 2.4 * map.s;
  ctx.beginPath();
  ctx.arc(c.x, c.y, r * 0.78, Math.PI * 1.12, Math.PI * 1.56);
  ctx.stroke();

  // Inner foam collar around brass nozzle when active
  if (fillLevel > 0.25) {
    ctx.fillStyle = `rgba(255,255,255,${(0.55 * fillLevel).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(c.x, c.y, (isGrand ? 11 : 7) * map.s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Draw a shimmering ballistic fountain jet arc with ground shadow, ribbon strands & splash foam
function drawJetArc(map, from, to, arcHeightSvg, progress, widthSvg = 4.5, isGrandFinale = false) {
  if (progress <= 0.01) return;
  const p0 = map.pt(from.x, from.y);
  const p1 = map.pt(to.x, to.y);
  const mx = (p0.x + p1.x) * 0.5;
  const my = (p0.y + p1.y) * 0.5;

  // Control point lifts upward in screen Y for majestic 3D ballistic elevation
  const lift = arcHeightSvg * map.s;
  const cx = mx;
  const cy = my - lift;

  const evalQuad = (t) => {
    const it = 1 - t;
    return {
      x: it * it * p0.x + 2 * it * t * cx + t * t * p1.x,
      y: it * it * p0.y + 2 * it * t * cy + t * t * p1.y,
    };
  };

  // Ground shadow point offset diagonally down-right (sun from upper-left!)
  const shX = (isGrandFinale ? 18 : 10) * map.s;
  const shY = (isGrandFinale ? 28 : 16) * map.s;
  const steps = 42;
  const maxStep = Math.max(1, Math.floor(steps * clamp(progress)));

  // 1. Soft diagonal arc shadow across gravel & boxwood
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= maxStep; i++) {
    const t = (i / steps);
    const pt = evalQuad(t);
    const shadowLift = Math.sin(t * Math.PI);
    const sx = lerp(p0.x, p1.x, t) + shX * shadowLift;
    const sy = lerp(p0.y, p1.y, t) + shY * shadowLift;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.strokeStyle = isGrandFinale ? 'rgba(18, 42, 48, 0.24)' : 'rgba(20, 44, 48, 0.16)';
  ctx.lineWidth = (widthSvg * 1.45) * map.s;
  ctx.lineCap = 'round';
  ctx.stroke();

  // 2. Translucent cerulean water body
  ctx.beginPath();
  for (let i = 0; i <= maxStep; i++) {
    const pt = evalQuad(i / steps);
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  ctx.strokeStyle = isGrandFinale ? 'rgba(28, 125, 162, 0.56)' : 'rgba(42, 139, 174, 0.5)';
  ctx.lineWidth = (widthSvg * 1.65) * map.s;
  ctx.lineCap = 'round';
  ctx.stroke();

  // 3. Crisp bright sky-white sunlit water crest ribbon
  ctx.beginPath();
  for (let i = 0; i <= maxStep; i++) {
    const pt = evalQuad(i / steps);
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  ctx.strokeStyle = isGrandFinale ? 'rgba(255, 255, 255, 0.96)' : 'rgba(244, 252, 255, 0.9)';
  ctx.lineWidth = (widthSvg * 0.68) * map.s;
  ctx.lineCap = 'round';
  ctx.stroke();

  // 4. Shimmering mist spray halo near jet apex & leading tip
  const tip = evalQuad(clamp(progress));
  const apex = evalQuad(Math.min(0.5, progress));
  const sprayCount = Math.round((isGrandFinale ? 18 : 9) * CONFIG.sprayDensity);
  ctx.fillStyle = isGrandFinale ? 'rgba(255, 255, 255, 0.85)' : 'rgba(240, 252, 255, 0.7)';
  for (let i = 0; i < sprayCount; i++) {
    const sd = SPRAY_SEEDS[i % SPRAY_SEEDS.length];
    const spread = (isGrandFinale ? 24 : 11) * map.s * sd.r;
    ctx.beginPath();
    ctx.arc(apex.x + Math.cos(sd.a) * spread, apex.y + Math.sin(sd.a) * spread * 0.72, sd.size * map.s * (isGrandFinale ? 1.05 : 0.8), 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Splash crown ring at tip/landing
  if (progress > 0.1) {
    const ringR = (isGrandFinale && progress > 0.92 ? 22 : 10) * map.s;
    ctx.strokeStyle = `rgba(255, 255, 255, ${(isGrandFinale ? 0.88 : 0.72).toFixed(2)})`;
    ctx.lineWidth = 2 * map.s;
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(220, 248, 255, 0.65)';
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, ringR * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// Draw vertical crown plume from central grand basin nozzle
function drawCentralPlume(map, heightFactor) {
  if (heightFactor <= 0.02) return;
  const c = map.pt(BASINS.grand.x, BASINS.grand.y);
  const h = heightFactor * 138 * map.s;
  const spread = (28 + heightFactor * 44) * map.s;

  ctx.save();
  for (let i = -3; i <= 3; i++) {
    const fan = i / 3;
    const tx = c.x + fan * spread;
    const ty = c.y - h * (1 - Math.abs(fan) * 0.28);
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.quadraticCurveTo(c.x + fan * spread * 0.25, c.y - h * 0.72, tx, ty);
    ctx.strokeStyle = 'rgba(42, 146, 180, 0.45)';
    ctx.lineWidth = (5 - Math.abs(i) * 0.5) * map.s;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = (2.1 - Math.abs(i) * 0.2) * map.s;
    ctx.stroke();

    // Crown droplet bloom
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(tx, ty, 3.6 * map.s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft white fountain boil at center
  const boil = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, 32 * map.s * heightFactor);
  boil.addColorStop(0, 'rgba(255,255,255,0.92)');
  boil.addColorStop(0.6, 'rgba(170,232,248,0.5)');
  boil.addColorStop(1, 'rgba(120,210,235,0)');
  ctx.fillStyle = boil;
  ctx.beginPath();
  ctx.arc(c.x, c.y, 32 * map.s * heightFactor, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function render(p) {
  currentP = clamp(p);
  const map = getMapper();

  // Choreographed sequential basin filling
  const fillW = smooth(0.06, 0.34, currentP);
  const fillE = smooth(0.14, 0.42, currentP);
  const fillN = smooth(0.28, 0.58, currentP);
  const fillS = smooth(0.32, 0.62, currentP);
  const fillG = smooth(0.38, 0.78, currentP);

  // Runoff water lacing the gravel walks
  const laceInner = smooth(0.22, 0.64, currentP);
  const laceDiag = smooth(0.42, 0.82, currentP);
  const laceOuter = smooth(0.66, 0.98, currentP);
  refs.chWE.setAttribute('stroke-opacity', (laceInner * 0.42).toFixed(2));
  refs.chNS.setAttribute('stroke-opacity', (laceInner * 0.42).toFixed(2));
  refs.chD1.setAttribute('stroke-opacity', (laceDiag * 0.35).toFixed(2));
  refs.chD2.setAttribute('stroke-opacity', (laceDiag * 0.35).toFixed(2));
  refs.chOuter.setAttribute('stroke-opacity', (laceOuter * 0.32).toFixed(2));

  // Clear and paint water layers on Canvas
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, vw, vh);

  // 1. Basins fill sequentially with cerulean ripples
  drawBasinWater(map, BASINS.west, fillW, currentP * 3.1, false);
  drawBasinWater(map, BASINS.east, fillE, currentP * 2.9 + 0.3, false);
  drawBasinWater(map, BASINS.north, fillN, currentP * 2.7 + 0.5, false);
  drawBasinWater(map, BASINS.south, fillS, currentP * 2.7 + 0.1, false);
  drawBasinWater(map, BASINS.grand, fillG, currentP * 3.4, true);

  // 2. Primary satellite jets arcing into North/South and feeding Grand Central
  const jetWN = smooth(0.16, 0.46, currentP);
  const jetWS = smooth(0.20, 0.50, currentP);
  const jetEN = smooth(0.24, 0.54, currentP);
  const jetES = smooth(0.28, 0.58, currentP);
  const jetCenterIn = smooth(0.36, 0.68, currentP);

  drawJetArc(map, BASINS.west, BASINS.north, 98, jetWN, 4.2, false);
  drawJetArc(map, BASINS.west, BASINS.south, 62, jetWS, 4.0, false);
  drawJetArc(map, BASINS.east, BASINS.north, 98, jetEN, 4.2, false);
  drawJetArc(map, BASINS.east, BASINS.south, 62, jetES, 4.0, false);

  // Cardinal feeder jets converging into Grand Central basin
  drawJetArc(map, BASINS.north, BASINS.grand, 74, jetCenterIn, 3.8, false);
  drawJetArc(map, BASINS.south, BASINS.grand, 52, jetCenterIn, 3.8, false);
  drawJetArc(map, BASINS.west, BASINS.grand, 88, smooth(0.42, 0.72, currentP), 4.0, false);
  drawJetArc(map, BASINS.east, BASINS.grand, 88, smooth(0.42, 0.72, currentP), 4.0, false);

  // 3. Central fountain crown rising in final act
  const plumeH = smooth(0.56, 0.96, currentP);
  drawCentralPlume(map, plumeH);

  // 4. GRAND FINALE: Two monumental crossing arcs leaping directly between filled brass nozzles!
  const finaleProg = smooth(0.66, 0.98, currentP);
  if (finaleProg > 0.01) {
    // High soaring West-to-East grand bridge arc across entire parterre plan
    drawJetArc(
      map,
      BASINS.west,
      BASINS.east,
      CONFIG.finaleArcHeight * 1.18,
      finaleProg,
      7.4,
      true
    );
    // Counter-crossing symmetrical mid-arch from East back to West
    drawJetArc(
      map,
      BASINS.east,
      BASINS.west,
      CONFIG.finaleArcHeight * 0.66,
      smooth(0.72, 1.0, currentP),
      5.4,
      true
    );
  }

  ctx.restore();

  // Header pips & readouts
  const setPip = (node, v) => {
    if (v > 0.72) {
      node.style.background = '#1b6d8f';
      node.style.borderColor = '#1b6d8f';
    } else if (v > 0.08) {
      node.style.background = '#7cc2d9';
      node.style.borderColor = '#3f8fa8';
    } else {
      node.style.background = 'transparent';
      node.style.borderColor = '#96876d';
    }
  };
  setPip(refs.pipW, fillW);
  setPip(refs.pipE, fillE);
  setPip(refs.pipNS, Math.max(fillN, fillS));
  setPip(refs.pipG, fillG);

  const flowLs = Math.round(lerp(0, CONFIG.maxFlowLs, smooth(0.08, 0.96, currentP)));
  refs.valFlow.textContent = flowLs.toLocaleString();
  refs.valPct.textContent = `${String(Math.round(currentP * 100)).padStart(2, '0')}%`;

  if (currentP < 0.25) {
    refs.phaseTag.textContent = 'Dry Stone';
    refs.footNote.textContent = 'Quiet stone plan. Carved limestone basins stand empty beside boxwood broderie walks.';
  } else if (currentP < 0.72) {
    refs.phaseTag.textContent = 'Cascading Arcs';
    refs.footNote.textContent = 'Outer jets wake in turn, arcing over clipped parterre hedges as water laces the gravel promenade.';
  } else {
    refs.phaseTag.textContent = 'Grand Finale';
    refs.footNote.textContent = 'Every basin brimming. Twin grand finale arcs span the entire plan beneath the sunlit crown plume.';
  }
}

resize();
window.addEventListener('resize', resize);

const state = { p: 0 };
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '#track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reducedMotion ? true : CONFIG.scrub,
  },
});

tl.to(state, {
  p: 1,
  duration: 1,
  ease: 'none',
  onUpdate: () => render(state.p),
});

render(0);
