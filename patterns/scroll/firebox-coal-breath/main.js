import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Tunable constants (listed in pattern.json knobs)
const CONFIG = {
  scrub: 0.6,
  maxPressurePsi: 245,
  maxTempC: 1580,
  shovelBeats: [0.22, 0.48, 0.68],
  fireIntensity: 1.0,
};

const SVG_NS = 'http://www.w3.org/2000/svg';
const svg = document.getElementById('cab-svg');
const bgCanvas = document.getElementById('fire-glow-bg');
const bgCtx = bgCanvas.getContext('2d');
const fxCanvas = document.getElementById('cab-fx');
const fxCtx = fxCanvas.getContext('2d');

const el = (id) => document.getElementById(id);

function addSvg(parent, tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  parent.appendChild(node);
  return node;
}

function clamp(v, a = 0, b = 1) {
  return Math.max(a, Math.min(b, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smooth(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function mixHex(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, t));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, t));
  const bl = Math.round(lerp(a & 255, b & 255, t));
  return `rgb(${r},${g},${bl})`;
}

// Build boiler rivets along the backhead arch
const rivetsLayer = el('rivets-layer');
for (let i = 0; i <= 22; i++) {
  const a = Math.PI + (i / 22) * Math.PI;
  const rx = 435 + Math.cos(a) * 345;
  const ry = 330 + Math.sin(a) * 265;
  addSvg(rivetsLayer, 'circle', {
    cx: rx.toFixed(1),
    cy: ry.toFixed(1),
    r: 4.2,
    fill: '#2e2219',
    stroke: '#120d0a',
    'stroke-width': 1,
  });
}
for (let y = 370; y <= 595; y += 38) {
  for (const x of [90, 780]) {
    addSvg(rivetsLayer, 'circle', { cx: x, cy: y, r: 4.2, fill: '#2e2219', stroke: '#120d0a', 'stroke-width': 1 });
  }
}

// Build pressure gauge ticks (0..260 PSI)
const boilerTicks = el('boiler-ticks');
for (let i = 0; i <= 26; i++) {
  const deg = -132 + (i / 26) * 264;
  const rad = ((deg - 90) * Math.PI) / 180;
  const major = i % 5 === 0 || i === 26;
  const r1 = major ? 54 : 59;
  const r2 = 66;
  addSvg(boilerTicks, 'line', {
    x1: (Math.cos(rad) * r1).toFixed(1),
    y1: (Math.sin(rad) * r1).toFixed(1),
    x2: (Math.cos(rad) * r2).toFixed(1),
    y2: (Math.sin(rad) * r2).toFixed(1),
    stroke: i >= 22 ? '#e04224' : major ? '#e7d5bc' : '#7a6854',
    'stroke-width': major ? 2.4 : 1.2,
  });
  if (major && i <= 25) {
    const rt = 44;
    const t = addSvg(boilerTicks, 'text', {
      x: (Math.cos(rad) * rt).toFixed(1),
      y: (Math.sin(rad) * rt + 3).toFixed(1),
      'text-anchor': 'middle',
      fill: '#ccb79d',
      'font-size': 8.5,
      'font-weight': 600,
    });
    t.textContent = String(i * 10);
  }
}

// Secondary chest gauge ticks
const chestTicks = el('chest-ticks');
for (let i = 0; i <= 16; i++) {
  const deg = -130 + (i / 16) * 260;
  const rad = ((deg - 90) * Math.PI) / 180;
  const major = i % 4 === 0;
  addSvg(chestTicks, 'line', {
    x1: (Math.cos(rad) * (major ? 40 : 45)).toFixed(1),
    y1: (Math.sin(rad) * (major ? 40 : 45)).toFixed(1),
    x2: (Math.cos(rad) * 51).toFixed(1),
    y2: (Math.sin(rad) * 51).toFixed(1),
    stroke: major ? '#e2cfa8' : '#75624d',
    'stroke-width': major ? 2 : 1.1,
  });
}

// Regulator quadrant notches
const qTicks = el('quadrant-ticks');
for (let i = 0; i <= 8; i++) {
  const deg = -10 + (i / 8) * 66;
  const rad = ((deg - 90) * Math.PI) / 180;
  addSvg(qTicks, 'line', {
    x1: (Math.cos(rad) * 124).toFixed(1),
    y1: (Math.sin(rad) * 124).toFixed(1),
    x2: (Math.cos(rad) * 140).toFixed(1),
    y2: (Math.sin(rad) * 140).toFixed(1),
    stroke: i >= 6 ? '#ff9f43' : '#8c6b3d',
    'stroke-width': i % 2 === 0 ? 2.5 : 1.3,
  });
}

// Deterministic seeded coal lumps inside firebox
const coalLumps = el('coal-lumps');
const lumpNodes = [];
for (let i = 0; i < 24; i++) {
  const seed = Math.sin(i * 127.1 + 31.7) * 43758.5453;
  const frac = seed - Math.floor(seed);
  const cx = 326 + (i / 23) * 218 + (frac - 0.5) * 14;
  const archDip = Math.pow((cx - 435) / 120, 2) * 16;
  const cy = 486 + archDip + (i % 3) * 12 - (frac * 14);
  const rx = 10 + (frac * 12);
  const ry = 7 + ((i * 7) % 6);
  const node = addSvg(coalLumps, 'ellipse', {
    cx: cx.toFixed(1),
    cy: cy.toFixed(1),
    rx: rx.toFixed(1),
    ry: ry.toFixed(1),
    fill: '#1b0d08',
    stroke: '#ff480a',
    'stroke-width': 1.2,
    'stroke-opacity': 0.15,
  });
  lumpNodes.push({ node, bias: frac });
}

// Falling coal pieces for mid shovel dump
const fallingCoalGroup = el('falling-coal');
const fallingPieces = [];
for (let i = 0; i < 12; i++) {
  const seed = Math.sin(i * 93.7 + 11.3) * 23421.631;
  const f = seed - Math.floor(seed);
  const piece = addSvg(fallingCoalGroup, 'polygon', {
    points: '-6,-4 4,-6 8,2 1,7 -7,3',
    fill: i % 3 === 0 ? '#4d2212' : '#1b1411',
    stroke: '#ff7b24',
    'stroke-width': 0.9,
    opacity: 0,
  });
  fallingPieces.push({ piece, f, idx: i });
}

// Deterministic ember seeds + overhead steam puff seeds
const EMBER_SEEDS = Array.from({ length: 42 }, (_, i) => {
  const s1 = Math.sin(i * 19.3 + 4.1) * 10000;
  const s2 = Math.sin(i * 47.7 + 9.2) * 10000;
  const s3 = Math.sin(i * 73.1 + 1.8) * 10000;
  return {
    x: s1 - Math.floor(s1),
    phase: s2 - Math.floor(s2),
    size: 1.5 + (s3 - Math.floor(s3)) * 3.8,
    drift: (s2 - Math.floor(s2) - 0.5) * 90,
  };
});

const STEAM_SEEDS = Array.from({ length: 18 }, (_, i) => {
  const s = Math.sin(i * 31.1 + 7.4) * 10000;
  const f = s - Math.floor(s);
  return {
    dx: (f - 0.5) * 120,
    phase: i / 18,
    r: 22 + f * 38,
  };
});

// Cached DOM nodes
const refs = {
  hg0: el('hg-0'),
  hg1: el('hg-1'),
  hg2: el('hg-2'),
  bh0: el('bh-0'),
  bh1: el('bh-1'),
  bh2: el('bh-2'),
  br0: el('br-0'),
  br1: el('br-1'),
  rg0: el('rg-0'),
  rg1: el('rg-1'),
  dl0: el('dl-0'),
  dr0: el('dr-0'),
  df0: el('df-0'),
  df1: el('df-1'),
  pipeL: el('pipe-lit-l'),
  pipeR: el('pipe-lit-r'),
  railL: el('rail-lit-l'),
  railR: el('rail-lit-r'),
  footRim: el('footplate-rim'),
  ashGlow: el('ash-glow'),
  brickRim: el('brick-rim'),
  coreGlow: el('coal-core-glow'),
  flames: el('flame-tongues'),
  fl1: el('fl-1'),
  fl2: el('fl-2'),
  fl3: el('fl-3'),
  flCore: el('fl-core'),
  slitGlow: el('door-slit-glow'),
  doorL: el('door-left'),
  doorR: el('door-right'),
  doorEdgeL: el('door-edge-l'),
  doorEdgeR: el('door-edge-r'),
  latch: el('door-latch-bar'),
  shovel: el('coal-shovel'),
  shovelHeap: el('shovel-heap'),
  boilerNeedle: el('boiler-needle'),
  chestNeedle: el('chest-needle'),
  gaugeSvg: el('gauge-readout-svg'),
  waterBar: el('water-bar'),
  waterMeniscus: el('water-meniscus'),
  regArm: el('regulator-arm'),
  regOpenLbl: el('reg-open-lbl'),
  dialGlintL: el('dial-glint-l'),
  valPsi: el('val-psi'),
  valTemp: el('val-temp'),
  valShovels: el('val-shovels'),
  valReg: el('val-reg'),
  valPct: el('val-pct'),
  progFill: el('progress-fill'),
  phaseDot: el('phase-dot'),
  phaseLbl: el('phase-label'),
  note0: el('note-0'),
  note1: el('note-1'),
  note2: el('note-2'),
};

let vw = 1280;
let vh = 720;
let dpr = 1;
let currentP = 0;

function resize() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  bgCanvas.width = Math.round(vw * dpr);
  bgCanvas.height = Math.round(vh * dpr);
  fxCanvas.width = Math.round(vw * dpr);
  fxCanvas.height = Math.round(vh * dpr);
  render(currentP);
}

// Convert SVG viewBox point (870×672) into viewport screen coordinates
function svgToScreen(sx, sy) {
  const rect = svg.getBoundingClientRect();
  const scale = Math.min(rect.width / 870, rect.height / 672);
  const ox = rect.left + (rect.width - 870 * scale) * 0.5;
  const oy = rect.top + (rect.height - 672 * scale) * 0.5;
  return { x: ox + sx * scale, y: oy + sy * scale, scale };
}

function render(p) {
  currentP = clamp(p);

  // Fire heat builds from dim slit (0.08) -> roaring mid (0.68) -> incandescent full pressure (1.0)
  const doorOpen = smooth(0.08, 0.34, currentP);
  const heat = clamp(lerp(0.06, 1.0, smooth(0.06, 0.88, currentP)) * CONFIG.fireIntensity);
  const flare =
    Math.exp(-Math.pow((currentP - 0.5) / 0.14, 2)) * 0.24 +
    Math.exp(-Math.pow((currentP - 0.92) / 0.15, 2)) * 0.26;
  const glowPower = clamp(heat * 0.92 + flare * 0.55);

  // Butterfly doors swing cleanly apart horizontally + slight pivot angle
  const openAmt = lerp(0, 1, doorOpen);
  refs.doorL.setAttribute('transform', `translate(${(310 - openAmt * 18).toFixed(1)}, 416) scale(${(1 - openAmt * 0.72).toFixed(3)}, 1)`);
  refs.doorR.setAttribute('transform', `translate(${(560 + openAmt * 18).toFixed(1)}, 416) scale(${(1 - openAmt * 0.72).toFixed(3)}, 1)`);
  refs.latch.setAttribute('opacity', (1 - smooth(0.08, 0.22, currentP)).toFixed(2));
  refs.latch.setAttribute('transform', `translate(0, ${(-openAmt * 38).toFixed(1)})`);
  refs.slitGlow.setAttribute('opacity', ((1 - smooth(0.1, 0.26, currentP)) * 0.85).toFixed(2));

  // Hearth & cab iron glow colors (firelight is the ONLY light)
  refs.hg0.setAttribute('stop-color', mixHex('#5c1203', '#fff4c2', glowPower));
  refs.hg1.setAttribute('stop-color', mixHex('#290601', '#ff7b14', glowPower));
  refs.hg2.setAttribute('stop-color', mixHex('#100301', '#691504', glowPower));

  refs.bh0.setAttribute('stop-color', mixHex('#2b1109', '#9c3e10', glowPower));
  refs.bh1.setAttribute('stop-color', mixHex('#16110e', '#401f11', glowPower));
  refs.bh2.setAttribute('stop-color', mixHex('#0a0807', '#1a100c', glowPower));

  refs.br0.setAttribute('stop-color', mixHex('#664a24', '#ffd07a', glowPower));
  refs.br1.setAttribute('stop-color', mixHex('#382813', '#b36b2c', glowPower));
  refs.rg0.setAttribute('stop-color', mixHex('#7c5a2c', '#ffd989', glowPower));
  refs.rg1.setAttribute('stop-color', mixHex('#4a3418', '#b56e2d', glowPower));

  refs.dl0.setAttribute('stop-color', mixHex('#2e1a12', '#ff8229', glowPower));
  refs.dr0.setAttribute('stop-color', mixHex('#2e1a12', '#ff8229', glowPower));
  refs.df0.setAttribute('stop-color', mixHex('#2b1e15', '#6b4222', glowPower));
  refs.df1.setAttribute('stop-color', mixHex('#14100d', '#2b1910', glowPower));

  refs.pipeL.setAttribute('stroke-opacity', lerp(0.18, 0.85, glowPower).toFixed(2));
  refs.pipeR.setAttribute('stroke-opacity', lerp(0.18, 0.85, glowPower).toFixed(2));
  refs.railL.setAttribute('stroke-opacity', lerp(0.18, 0.9, glowPower).toFixed(2));
  refs.railR.setAttribute('stroke-opacity', lerp(0.18, 0.9, glowPower).toFixed(2));
  refs.footRim.setAttribute('stroke-opacity', lerp(0.22, 0.95, glowPower).toFixed(2));
  refs.ashGlow.setAttribute('fill', mixHex('#2e0902', '#ff7117', glowPower));
  refs.ashGlow.setAttribute('opacity', lerp(0.2, 0.95, glowPower).toFixed(2));
  refs.brickRim.setAttribute('stroke-opacity', lerp(0.15, 0.88, glowPower).toFixed(2));
  refs.doorEdgeL.setAttribute('opacity', lerp(0.35, 1, glowPower).toFixed(2));
  refs.doorEdgeR.setAttribute('opacity', lerp(0.35, 1, glowPower).toFixed(2));
  refs.dialGlintL.setAttribute('stroke-opacity', lerp(0.08, 0.45, glowPower).toFixed(2));

  // Coal bed incandescence
  refs.coreGlow.setAttribute('opacity', lerp(0.12, 0.98, glowPower).toFixed(2));
  refs.coreGlow.setAttribute('fill', mixHex('#b82807', '#ffdc75', clamp(glowPower * 1.15 - 0.15)));
  lumpNodes.forEach(({ node, bias }) => {
    const hot = clamp((heat - bias * 0.45) * 1.4);
    node.setAttribute('fill', mixHex('#180b07', '#702006', hot * 0.72));
    node.setAttribute('stroke', mixHex('#751c06', '#ffe48f', hot));
    node.setAttribute('stroke-opacity', lerp(0.14, 0.95, hot).toFixed(2));
  });

  // Flames expand vertically and glow incandescent yellow-white at full pressure
  const flameScaleY = lerp(0.2, 1.32, heat) + flare * 0.35;
  const flameScaleX = lerp(0.6, 1.18, heat);
  refs.flames.setAttribute('opacity', lerp(0.05, 0.98, smooth(0.08, 0.45, currentP)).toFixed(2));
  refs.flames.setAttribute(
    'transform',
    `translate(436, 496) scale(${flameScaleX.toFixed(3)}, ${flameScaleY.toFixed(3)}) translate(-436, -496)`
  );
  refs.fl1.setAttribute('fill', mixHex('#b82606', '#ff6f14', heat));
  refs.fl2.setAttribute('fill', mixHex('#cf3308', '#ff9d1f', heat));
  refs.fl3.setAttribute('fill', mixHex('#b82606', '#ff6f14', heat));
  refs.flCore.setAttribute('fill', mixHex('#ff7b1c', '#fff7cc', heat));

  // Shovel enters clearly at 0.25..0.68, dead-center hero moment at 0.50!
  const shovelIn = smooth(0.22, 0.42, currentP);
  const shovelOut = smooth(0.62, 0.78, currentP);
  const shovelPresence = shovelIn * (1 - shovelOut);
  const shovelTip = smooth(0.42, 0.58, currentP);
  const sx = lerp(740, 496, shovelIn) + shovelOut * 280;
  const sy = lerp(612, 466, shovelIn) + shovelOut * 110;
  const rot = lerp(24, -18, shovelTip) + shovelOut * 18;
  refs.shovel.setAttribute('opacity', shovelPresence.toFixed(2));
  refs.shovel.setAttribute('transform', `translate(${sx.toFixed(1)}, ${sy.toFixed(1)}) rotate(${rot.toFixed(1)})`);
  refs.shovelHeap.setAttribute('opacity', (1 - smooth(0.46, 0.58, currentP)).toFixed(2));

  // Falling coal pieces tumble off the scoop into the glowing bed around p=0.42..0.64
  const dropProg = smooth(0.40, 0.64, currentP);
  fallingPieces.forEach(({ piece, f, idx }) => {
    const localT = clamp((dropProg - f * 0.45) / 0.55);
    const active = dropProg > 0.02 && dropProg < 0.98 && localT > 0 && localT < 1;
    if (!active) {
      piece.setAttribute('opacity', '0');
      return;
    }
    const px = 474 - localT * (65 + f * 55) + Math.sin(idx) * 14;
    const py = 442 + localT * localT * 62 - Math.sin(localT * Math.PI) * 16;
    piece.setAttribute('opacity', (1 - Math.pow(localT - 0.35, 2) * 0.6).toFixed(2));
    piece.setAttribute(
      'transform',
      `translate(${px.toFixed(1)}, ${py.toFixed(1)}) rotate(${(localT * 260 + idx * 35).toFixed(1)}) scale(${lerp(1.15, 0.72, localT).toFixed(2)})`
    );
  });

  // Gauges & Water column
  const psi = Math.round(lerp(0, CONFIG.maxPressurePsi, smooth(0.08, 0.92, currentP)));
  const temp = Math.round(lerp(410, CONFIG.maxTempC, heat));
  const shovels = Math.min(6, Math.round(smooth(0.18, 0.74, currentP) * 6));
  const needleDeg = -132 + (psi / 260) * 264;
  refs.boilerNeedle.setAttribute('transform', `rotate(${needleDeg.toFixed(1)})`);
  refs.gaugeSvg.textContent = String(psi);

  // Regulator opens smoothly from 0.68 -> 1.0 (clearly OPEN on final still!)
  const regOpen = smooth(0.62, 0.96, currentP);
  const regDeg = lerp(-10, 56, regOpen);
  refs.regArm.setAttribute('transform', `rotate(${regDeg.toFixed(1)})`);
  refs.regOpenLbl.setAttribute('opacity', lerp(0.4, 1, regOpen).toFixed(2));

  // Steam chest gauge responds when regulator opens
  const chestDeg = -130 + regOpen * 224;
  refs.chestNeedle.setAttribute('transform', `rotate(${chestDeg.toFixed(1)})`);

  // Water sight glass boils slightly higher with steam pressure
  const waterY = lerp(68, 42, smooth(0.15, 0.95, currentP));
  refs.waterBar.setAttribute('y', waterY.toFixed(1));
  refs.waterBar.setAttribute('height', (128 - waterY).toFixed(1));
  refs.waterMeniscus.setAttribute('y1', waterY.toFixed(1));
  refs.waterMeniscus.setAttribute('y2', waterY.toFixed(1));
  refs.wcMid = el('wc-mid');
  if (refs.wcMid) {
    refs.wcMid.setAttribute('stop-color', mixHex('#5d8994', '#ffd899', glowPower * 0.45));
  }

  // Telemetry & state copy
  refs.valPsi.textContent = String(psi);
  refs.valTemp.textContent = temp.toLocaleString();
  refs.valShovels.textContent = String(shovels);
  refs.valReg.textContent = regOpen > 0.72 ? 'OPEN' : regOpen > 0.15 ? 'CRACK' : 'SHUT';
  refs.valReg.style.color = regOpen > 0.72 ? '#ffcf75' : '#f3eadb';
  refs.valPct.textContent = `${String(Math.round(currentP * 100)).padStart(2, '0')}%`;
  refs.progFill.style.transform = `scaleX(${currentP.toFixed(4)})`;

  const stateIdx = currentP < 0.30 ? 0 : currentP < 0.72 ? 1 : 2;
  const labels = ['Doors Sealed', 'Firing · Draft Open', 'Full Pressure · Main Open'];
  const dotColors = ['#7a1d06', '#ff6414', '#ffe184'];
  refs.phaseLbl.textContent = labels[stateIdx];
  refs.phaseDot.style.background = dotColors[stateIdx];
  refs.phaseDot.style.boxShadow = `0 0 ${6 + stateIdx * 6}px ${dotColors[stateIdx]}`;

  [refs.note0, refs.note1, refs.note2].forEach((n, i) => {
    const active = i === stateIdx;
    n.style.opacity = active ? '1' : '0';
    n.style.transform = active ? 'translateY(0)' : 'translateY(6px)';
    n.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
  });

  // --- Background Canvas: Ambient firelight cast across entire cab ---
  bgCtx.save();
  bgCtx.scale(dpr, dpr);
  bgCtx.clearRect(0, 0, vw, vh);
  const hearth = svgToScreen(435, 454);
  const rad = Math.max(vw, vh) * lerp(0.24, 0.78, glowPower);
  const g = bgCtx.createRadialGradient(hearth.x, hearth.y, 12, hearth.x, hearth.y, rad);
  g.addColorStop(0, `rgba(255, ${Math.round(lerp(60, 210, glowPower))}, ${Math.round(lerp(12, 95, glowPower))}, ${lerp(0.18, 0.56, glowPower).toFixed(3)})`);
  g.addColorStop(0.32, `rgba(255, ${Math.round(lerp(36, 108, glowPower))}, 12, ${lerp(0.08, 0.28, glowPower).toFixed(3)})`);
  g.addColorStop(0.7, `rgba(120, 26, 4, ${lerp(0.02, 0.12, glowPower).toFixed(3)})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  bgCtx.fillStyle = g;
  bgCtx.fillRect(0, 0, vw, vh);
  bgCtx.restore();

  // --- Foreground FX Canvas: Rising embers from hearth + backlit steam plume at full pressure ---
  fxCtx.save();
  fxCtx.scale(dpr, dpr);
  fxCtx.clearRect(0, 0, vw, vh);

  const emberVis = smooth(0.16, 0.44, currentP);
  if (emberVis > 0.02) {
    fxCtx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < EMBER_SEEDS.length; i++) {
      const s = EMBER_SEEDS[i];
      const life = (s.phase + currentP * 2.6) % 1;
      const ex = hearth.x + (s.x - 0.5) * 195 * hearth.scale + s.drift * life * hearth.scale;
      const ey = hearth.y + (36 - life * 390) * hearth.scale;
      const alpha = Math.sin(life * Math.PI) * emberVis * lerp(0.5, 0.95, glowPower);
      if (alpha < 0.03) continue;
      fxCtx.fillStyle = life < 0.35
        ? `rgba(255, 224, 130, ${alpha.toFixed(3)})`
        : `rgba(255, 98, 22, ${alpha.toFixed(3)})`;
      fxCtx.beginPath();
      fxCtx.arc(ex, ey, s.size * (1 - life * 0.45) * hearth.scale, 0, Math.PI * 2);
      fxCtx.fill();
    }
    fxCtx.globalCompositeOperation = 'source-over';
  }

  // Overhead safety valve venting pressurized steam backlit orange-gold at p > 0.65
  const steamVis = smooth(0.62, 0.94, currentP);
  if (steamVis > 0.02) {
    const valve = svgToScreen(435, 52);
    for (let i = 0; i < STEAM_SEEDS.length; i++) {
      const s = STEAM_SEEDS[i];
      const life = (s.phase + (currentP - 0.62) * 1.4) % 1;
      const px = valve.x + s.dx * (0.4 + life * 1.7) * valve.scale;
      const py = valve.y - (life * 92 + 6) * valve.scale;
      const pr = s.r * (0.55 + life * 1.35) * valve.scale;
      const alpha = Math.sin(life * Math.PI) * steamVis * 0.24;
      const sg = fxCtx.createRadialGradient(px, py, 2, px, py, pr);
      sg.addColorStop(0, `rgba(255, 222, 168, ${alpha.toFixed(3)})`);
      sg.addColorStop(0.55, `rgba(255, 138, 62, ${(alpha * 0.55).toFixed(3)})`);
      sg.addColorStop(1, 'rgba(255, 90, 20, 0)');
      fxCtx.fillStyle = sg;
      fxCtx.beginPath();
      fxCtx.arc(px, py, pr, 0, Math.PI * 2);
      fxCtx.fill();
    }
  }

  fxCtx.restore();
}

resize();
window.addEventListener('resize', resize);

// Single deterministic 0..1 scrubbed ScrollTrigger timeline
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
