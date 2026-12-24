import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const CRANK_Y = 556;
const CRANK_R = 40;
const ROD_LEN = 138;
const PISTON_OFFSET = 138;

const NS = 'http://www.w3.org/2000/svg';
function el(tag, attrs = {}, parent = null) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  if (parent) parent.appendChild(n);
  return n;
}

const CYLINDERS = [
  {
    key: 'HP',
    cx: 230,
    bore: 68,
    phaseDeg: 0,
    group: document.getElementById('movingHP'),
    steam: document.getElementById('steamFillHP'),
    valve: document.getElementById('valveHP'),
    lbl: document.getElementById('lblHP'),
    gauge: document.getElementById('gHP'),
    pressure: document.getElementById('pHP'),
    pMin: 120,
    pMax: 220,
    rodW: 11,
  },
  {
    key: 'IP',
    cx: 466,
    bore: 114,
    phaseDeg: 240, // Wait: so at global theta=120°, IP hits TDC (0° mod 360)!
    group: document.getElementById('movingIP'),
    steam: document.getElementById('steamFillIP'),
    valve: document.getElementById('valveIP'),
    lbl: document.getElementById('lblIP'),
    gauge: document.getElementById('gIP'),
    pressure: document.getElementById('pIP'),
    pMin: 36,
    pMax: 92,
    rodW: 14,
  },
  {
    key: 'LP',
    cx: 766,
    bore: 180,
    phaseDeg: 120, // At global theta=240°, LP hits TDC (0° mod 360)!
    group: document.getElementById('movingLP'),
    steam: document.getElementById('steamFillLP'),
    valve: document.getElementById('valveLP'),
    lbl: document.getElementById('lblLP'),
    gauge: document.getElementById('gLP'),
    pressure: document.getElementById('pLP'),
    pMin: 6,
    pMax: 24,
    rodW: 18,
  },
];

// Build dynamic reciprocating parts once (no DOM churn inside frame updates)
const parts = CYLINDERS.map((c) => {
  const web = el('line', { stroke: '#c79338', 'stroke-width': 18, 'stroke-linecap': 'round' }, c.group);
  const webHi = el('line', { stroke: '#f5d27b', 'stroke-width': 6, 'stroke-linecap': 'round', opacity: 0.7 }, c.group);
  const rod = el('line', { stroke: '#c4d4e3', 'stroke-width': c.rodW, 'stroke-linecap': 'round' }, c.group);
  const rodHi = el('line', { stroke: '#ffffff', 'stroke-width': 3, 'stroke-linecap': 'round', opacity: 0.65 }, c.group);
  const pistonRod = el('rect', { x: c.cx - c.rodW * 0.48, width: c.rodW * 0.96, fill: 'url(#steelRod)' }, c.group);
  const crosshead = el('rect', { x: c.cx - 22, width: 44, height: 22, rx: 3, fill: 'url(#brassFlat)', stroke: '#4c320c', 'stroke-width': 1.2 }, c.group);
  const crossPin = el('circle', { cx: c.cx, r: 6, fill: '#dce6ef', stroke: '#354859', 'stroke-width': 1.4 }, c.group);
  const crankPin = el('circle', { r: 8, fill: '#f2e8cf', stroke: '#4c320c', 'stroke-width': 2 }, c.group);
  const journal = el('circle', { cx: c.cx, cy: CRANK_Y, r: 9.5, fill: '#d6a447', stroke: '#422b0a', 'stroke-width': 1.5 }, c.group);

  const pW = c.bore;
  const pistonBody = el('rect', { x: c.cx - pW / 2, width: pW, height: 24, rx: 2, fill: 'url(#brassCyl)', stroke: '#4a310b', 'stroke-width': 1.2 }, c.group);
  const ringTop = el('rect', { x: c.cx - pW / 2 - 1, width: pW + 2, height: 3, fill: '#ffdf8c' }, c.group);
  const ringBot = el('rect', { x: c.cx - pW / 2 - 1, width: pW + 2, height: 3, fill: '#ffdf8c' }, c.group);

  return { ...c, web, webHi, rod, rodHi, pistonRod, crosshead, crossPin, crankPin, journal, pistonBody, ringTop, ringBot };
});

// Build 3-blade marine bronze propeller blades
const propBladesEl = document.getElementById('propBlades');
const blades = [0, 120, 240].map(() => {
  const path = el('path', { fill: 'url(#brassFlat)', stroke: '#4a310c', 'stroke-width': 1.3 }, propBladesEl);
  return path;
});

const dialRotor = document.getElementById('dialRotor');
const shaftRibbon = document.getElementById('shaftRibbon');
const propSpinArcs = document.getElementById('propSpinArcs');
const propGlowEl = document.getElementById('propGlowEl');
const propAngleTxt = document.getElementById('propAngleTxt');
const spotElHP = document.getElementById('spotElHP');
const spotElIP = document.getElementById('spotElIP');
const spotElLP = document.getElementById('spotElLP');
const steamPipeIn = document.getElementById('steamPipeIn');
const steamPipeHPtoIP = document.getElementById('steamPipeHPtoIP');
const steamPipeIPtoLP = document.getElementById('steamPipeIPtoLP');
const steamPipeCond = document.getElementById('steamPipeCond');
const stageLabel = document.getElementById('stageLabel');
const progressFill = document.getElementById('progressFill');

function normDeg(d) {
  return ((d % 360) + 360) % 360;
}

function phaseCaption(deg) {
  if (deg < 45 || deg > 315) return 'TDC Fire';
  if (deg < 150) return 'Power Down';
  if (deg < 215) return 'BDC Turn';
  return 'Exhaust Up';
}

function updateEngine(p) {
  const t = Math.max(0, Math.min(1, p));
  // Smooth sweep across exact 0° -> 120° -> 240° crank phases!
  const thetaDeg = t * 240;

  progressFill.style.transform = `scaleX(${t.toFixed(4)})`;

  // Stage label & spotlight balance
  if (t < 0.34) {
    stageLabel.textContent = `01 · HP Firing · ${Math.round(thetaDeg)}°`;
  } else if (t < 0.72) {
    stageLabel.textContent = `02 · IP Crank · ${Math.round(thetaDeg)}°`;
  } else {
    stageLabel.textContent = `03 · LP & Prop Shaft · ${Math.round(thetaDeg)}°`;
  }

  const wHP = Math.max(0.18, 1 - Math.abs(t - 0) * 2.1);
  const wIP = Math.max(0.18, 1 - Math.abs(t - 0.5) * 2.1);
  const wLP = Math.max(0.18, 1 - Math.abs(t - 1) * 2.1);
  spotElHP.setAttribute('opacity', wHP.toFixed(3));
  spotElIP.setAttribute('opacity', wIP.toFixed(3));
  spotElLP.setAttribute('opacity', wLP.toFixed(3));
  propGlowEl.setAttribute('opacity', (0.12 + t * 0.72).toFixed(3));
  propSpinArcs.setAttribute('opacity', (0.25 + t * 0.72).toFixed(3));

  // Steam pipe marching glow synced to shaft phase
  steamPipeIn.style.strokeDashoffset = `${-thetaDeg * 0.9}`;
  steamPipeHPtoIP.style.strokeDashoffset = `${-thetaDeg * 0.9}`;
  steamPipeHPtoIP.style.opacity = (0.32 + Math.sin(Math.min(1, t * 2) * Math.PI * 0.5) * 0.62).toFixed(2);
  steamPipeIPtoLP.style.strokeDashoffset = `${-thetaDeg * 0.9}`;
  steamPipeIPtoLP.style.opacity = (0.25 + Math.max(0, t - 0.25) * 0.98).toFixed(2);
  steamPipeCond.style.strokeDashoffset = `${-thetaDeg * 0.8}`;
  steamPipeCond.style.opacity = (0.22 + Math.max(0, t - 0.5) * 1.4).toFixed(2);

  // Update mini crank phase dial
  dialRotor.setAttribute('transform', `translate(34,34) rotate(${thetaDeg.toFixed(1)})`);

  // Update propeller shaft ribbon & 3-blade perspective screw
  const shift = ((thetaDeg % 60) / 60) * 50;
  shaftRibbon.setAttribute('transform', `translate(${shift.toFixed(1)}, 0)`);
  propAngleTxt.textContent = `${Math.round(thetaDeg)}° · ${t > 0.7 ? 'Full Torque' : 'In Step'}`;

  blades.forEach((blade, idx) => {
    const rad = ((thetaDeg + idx * 120) * Math.PI) / 180;
    const tipX = Math.sin(rad) * 34;
    const tipY = -Math.cos(rad) * 76;
    const perpX = Math.cos(rad) * 19;
    const perpY = Math.sin(rad) * 13;
    blade.setAttribute(
      'd',
      `M 0 0 Q ${(tipX * 0.48 + perpX).toFixed(1)} ${(tipY * 0.48 + perpY).toFixed(1)} ${tipX.toFixed(1)} ${tipY.toFixed(1)} Q ${(tipX * 0.56 - perpX * 0.72).toFixed(1)} ${(tipY * 0.56 - perpY * 0.65).toFixed(1)} 0 0 Z`
    );
  });
  propSpinArcs.setAttribute('transform', `rotate(${(thetaDeg * 0.75).toFixed(1)}, 1166, 556)`);

  // Exact slider-crank kinematics for HP, IP, LP
  parts.forEach((c) => {
    const angDeg = normDeg(thetaDeg + c.phaseDeg);
    const rad = (angDeg * Math.PI) / 180;

    const pinX = c.cx + CRANK_R * Math.sin(rad);
    const pinY = CRANK_Y - CRANK_R * Math.cos(rad);
    const dx = pinX - c.cx;
    const crossY = pinY - Math.sqrt(Math.max(1, ROD_LEN * ROD_LEN - dx * dx));
    const pistonTopY = crossY - PISTON_OFFSET;

    // Crank throw arm
    c.web.setAttribute('x1', c.cx);
    c.web.setAttribute('y1', CRANK_Y);
    c.web.setAttribute('x2', pinX.toFixed(1));
    c.web.setAttribute('y2', pinY.toFixed(1));
    c.webHi.setAttribute('x1', c.cx);
    c.webHi.setAttribute('y1', CRANK_Y);
    c.webHi.setAttribute('x2', pinX.toFixed(1));
    c.webHi.setAttribute('y2', pinY.toFixed(1));

    // Connecting rod
    c.rod.setAttribute('x1', c.cx);
    c.rod.setAttribute('y1', crossY.toFixed(1));
    c.rod.setAttribute('x2', pinX.toFixed(1));
    c.rod.setAttribute('y2', pinY.toFixed(1));
    c.rodHi.setAttribute('x1', c.cx);
    c.rodHi.setAttribute('y1', crossY.toFixed(1));
    c.rodHi.setAttribute('x2', pinX.toFixed(1));
    c.rodHi.setAttribute('y2', pinY.toFixed(1));

    c.crankPin.setAttribute('cx', pinX.toFixed(1));
    c.crankPin.setAttribute('cy', pinY.toFixed(1));

    // Crosshead shoe
    c.crosshead.setAttribute('y', (crossY - 11).toFixed(1));
    c.crossPin.setAttribute('cy', crossY.toFixed(1));

    // Vertical steel piston rod
    c.pistonRod.setAttribute('y', (pistonTopY + 22).toFixed(1));
    c.pistonRod.setAttribute('height', Math.max(2, crossY - (pistonTopY + 22)).toFixed(1));

    // Piston & compression rings
    c.pistonBody.setAttribute('y', pistonTopY.toFixed(1));
    c.ringTop.setAttribute('y', (pistonTopY + 5).toFixed(1));
    c.ringBot.setAttribute('y', (pistonTopY + 16).toFixed(1));

    // Steam chamber above piston flares brightest near TDC power stroke
    const steamH = Math.max(8, pistonTopY - 206);
    c.steam.setAttribute('height', steamH.toFixed(1));
    const nearTDC = (Math.cos(rad) + 1) * 0.5;
    c.steam.setAttribute('opacity', (0.34 + nearTDC * 0.66).toFixed(2));

    // Side slide valve runs 90° out of phase
    const vRad = rad + Math.PI / 2;
    const valveBaseY = c.key === 'HP' ? 256 : c.key === 'IP' ? 254 : 254;
    c.valve.setAttribute('y', (valveBaseY + Math.sin(vRad) * 18).toFixed(1));

    // Readout label + pressure chip highlight
    const isPeak = angDeg < 52 || angDeg > 308;
    c.lbl.textContent = `${Math.round(angDeg)}° · ${phaseCaption(angDeg)}`;
    c.gauge.classList.toggle('active', isPeak);
    const psi = Math.round(c.pMin + nearTDC * (c.pMax - c.pMin));
    c.pressure.textContent = `${psi} psi`;
  });
}

if (REDUCED) {
  updateEngine(1);
} else {
  const state = { p: 0 };
  updateEngine(0);

  gsap.to(state, {
    p: 1,
    ease: 'none',
    onUpdate: () => updateEngine(state.p),
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      invalidateOnRefresh: true,
    },
  });
}
