import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const OUTER_TURN = -240; // degrees CCW
const INNER_TURN = 225;  // degrees CW
const NS = 'http://www.w3.org/2000/svg';

const el = (tag, attrs = {}, parent = null) => {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, v);
  }
  if (parent) parent.appendChild(node);
  return node;
};

// Lightweight procedural letterpress grain pattern via tiny offscreen canvas
const grainEl = document.getElementById('grain');
try {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(128, 128);
  let seed = 4219;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const v = 100 + ((seed % 110));
    img.data[i] = v;
    img.data[i + 1] = v - 6;
    img.data[i + 2] = v - 14;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  grainEl.style.backgroundImage = `url(${c.toDataURL('image/png')})`;
} catch (_) {
  // Ignore if canvas unavailable
}

// Stationary plate degree ticks
const plateTicks = document.getElementById('plateTicks');
for (let i = 0; i < 72; i++) {
  const a = (i * 5 * Math.PI) / 180;
  const isMajor = i % 6 === 0;
  const r0 = isMajor ? 295 : 300;
  const r1 = 306;
  el('line', {
    x1: (Math.cos(a) * r0).toFixed(1),
    y1: (Math.sin(a) * r0).toFixed(1),
    x2: (Math.cos(a) * r1).toFixed(1),
    y2: (Math.sin(a) * r1).toFixed(1),
    stroke: isMajor ? '#b73222' : '#5f4b3b',
    'stroke-width': isMajor ? '1.8' : '0.9',
  }, plateTicks);
}

// Build Outer Printed Wheel (12 months + seasonal washes + 4 projecting red tabs)
const MONTHS = [
  { code: 'MAR', full: 'March', season: 'Vernal Spring', tint: '#dfe8d4', task: 'Direct sow peas, radishes, and hardy spring brassicas in warmed loam.' },
  { code: 'APR', full: 'April', season: 'Vernal Spring', tint: '#d8e3cd', task: 'Thin carrots, harden tomato starts, and dress herb borders.' },
  { code: 'MAY', full: 'May', season: 'Late Spring', tint: '#e4e3ca', task: 'Plant pole beans, set out squash hills, and stake climbing vines.' },
  { code: 'JUN', full: 'June', season: 'High Summer', tint: '#f0e2c2', task: 'Pinch basil tips, earth up potatoes, and gather meadow chamomile.' },
  { code: 'JUL', full: 'July', season: 'High Summer', tint: '#edd8b0', task: 'Lift cured garlic, mulch peppers deeply, and cut the first hay.' },
  { code: 'AUG', full: 'August', season: 'Late Summer', tint: '#ead0a3', task: 'Save heirloom seed pods, sow autumn turnips, and press orchard cider.' },
  { code: 'SEP', full: 'September', season: 'Equinox Autumn', tint: '#e6c5a3', task: 'Harvest late squash, divide chives, and broadcast winter rye.' },
  { code: 'OCT', full: 'October', season: 'Equinox Autumn', tint: '#dfba9a', task: 'Lift maincrop carrots, store apples in straw, and prune cane fruit.' },
  { code: 'NOV', full: 'November', season: 'Late Autumn', tint: '#d9c4b0', task: 'Bank winter kale, set garlic cloves, and lime empty kitchen beds.' },
  { code: 'DEC', full: 'December', season: 'Deep Winter', tint: '#d7dde0', task: 'Oil spade blades, mend trellises, and force cellar chicory.' },
  { code: 'JAN', full: 'January', season: 'Deep Winter', tint: '#d3dce2', task: 'Audit saved seed jars, chart crop rotation, and prune apple spurs.' },
  { code: 'FEB', full: 'February', season: 'Waking Winter', tint: '#dfe3dc', task: 'Start onion trays under glass and spread aged leaf mould.' },
];

const outerWheel = document.getElementById('outerWheel');

// Base outer disc
el('circle', { r: 288, fill: 'url(#wheelPaper)', stroke: '#3a2a1e', 'stroke-width': 2 }, outerWheel);
el('circle', { r: 280, fill: 'none', stroke: '#b73222', 'stroke-width': 1.2 }, outerWheel);

// Draw 12 monthly wedge sectors starting with MAR centered at 12 o'clock (-90°)
MONTHS.forEach((m, i) => {
  const startDeg = -90 - 15 + i * 30;
  const endDeg = startDeg + 30;
  const a0 = (startDeg * Math.PI) / 180;
  const a1 = (endDeg * Math.PI) / 180;
  const rOut = 278;
  const rIn = 198;

  const d = [
    `M ${(Math.cos(a0) * rIn).toFixed(1)} ${(Math.sin(a0) * rIn).toFixed(1)}`,
    `L ${(Math.cos(a0) * rOut).toFixed(1)} ${(Math.sin(a0) * rOut).toFixed(1)}`,
    `A ${rOut} ${rOut} 0 0 1 ${(Math.cos(a1) * rOut).toFixed(1)} ${(Math.sin(a1) * rOut).toFixed(1)}`,
    `L ${(Math.cos(a1) * rIn).toFixed(1)} ${(Math.sin(a1) * rIn).toFixed(1)}`,
    `A ${rIn} ${rIn} 0 0 0 ${(Math.cos(a0) * rIn).toFixed(1)} ${(Math.sin(a0) * rIn).toFixed(1)}`,
    'Z',
  ].join(' ');

  el('path', { d, fill: m.tint, stroke: '#4a3829', 'stroke-width': 1 }, outerWheel);

  // Month code printed tangentially centered in its wedge
  const midDeg = startDeg + 15;
  const txtG = el('g', { transform: `rotate(${midDeg + 90})` }, outerWheel);
  const label = el('text', {
    x: 0,
    y: -235,
    'text-anchor': 'middle',
    'font-family': 'Lora Var, serif',
    'font-size': '19',
    'font-weight': '700',
    'letter-spacing': '1.8',
    fill: i % 3 === 0 ? '#a92c1e' : '#2c2017',
  }, txtG);
  label.textContent = m.code;

  // Fine numeral tick
  const num = el('text', {
    x: 0,
    y: -212,
    'text-anchor': 'middle',
    'font-family': 'Inter Var, sans-serif',
    'font-size': '8.5',
    'font-weight': '700',
    'letter-spacing': '1',
    fill: '#5f4b3b',
  }, txtG);
  num.textContent = String(((i + 2) % 12) + 1).padStart(2, '0');
});

// 4 Red Index Thumb Tabs projecting outside the outer wheel rim
const RED_TABS = [
  { deg: -90, label: 'VERNAL' },
  { deg: 0, label: 'SOLSTICE' },
  { deg: 90, label: 'EQUINOX' },
  { deg: 180, label: 'FROST' },
];
RED_TABS.forEach((tab) => {
  const g = el('g', { transform: `rotate(${tab.deg + 90})` }, outerWheel);
  el('path', {
    d: 'M -34 -286 L -28 -314 Q 0 -322 28 -314 L 34 -286 Z',
    fill: '#b73222',
    stroke: '#3a1a14',
    'stroke-width': 1.2,
  }, g);
  const t = el('text', {
    x: 0,
    y: -298,
    'text-anchor': 'middle',
    'font-family': 'Inter Var, sans-serif',
    'font-size': '8',
    'font-weight': '700',
    'letter-spacing': '1.3',
    fill: '#f7efe0',
  }, g);
  t.textContent = tab.label;
});

// Build Inner Printed Wheel (8 Moon Phase Glyphs + Sowing Tasks)
const MOONS = [
  { name: 'Waxing Crescent', task: 'SOW PEAS', icon: 'crescent-wax' },
  { name: 'First Quarter', task: 'PLANT CORN', icon: 'first-q' },
  { name: 'Waxing Gibbous', task: 'MULCH BEDS', icon: 'gibbous-wax' },
  { name: 'Full Harvest Moon', task: 'CUT HAY', icon: 'full' },
  { name: 'Waning Gibbous', task: 'LIFT ROOTS', icon: 'gibbous-wan' },
  { name: 'Last Quarter', task: 'PRUNE VINE', icon: 'last-q' },
  { name: 'Waning Crescent', task: 'LIME SOIL', icon: 'crescent-wan' },
  { name: 'Dark New Moon', task: 'REST FALLOW', icon: 'new' },
];

const drawMoonSvg = (parent, cx, cy, r, kind) => {
  el('circle', { cx, cy, r, fill: '#28201a', stroke: '#4a3829', 'stroke-width': 1 }, parent);
  if (kind === 'full') {
    el('circle', { cx, cy, r: r - 0.8, fill: '#e8c468' }, parent);
  } else if (kind === 'crescent-wax') {
    el('path', {
      d: `M ${cx} ${cy - r + 0.8} A ${r - 0.8} ${r - 0.8} 0 0 1 ${cx} ${cy + r - 0.8} A ${(r * 0.55).toFixed(1)} ${r - 0.8} 0 0 0 ${cx} ${cy - r + 0.8} Z`,
      fill: '#e8c468',
    }, parent);
  } else if (kind === 'crescent-wan') {
    el('path', {
      d: `M ${cx} ${cy - r + 0.8} A ${r - 0.8} ${r - 0.8} 0 0 0 ${cx} ${cy + r - 0.8} A ${(r * 0.55).toFixed(1)} ${r - 0.8} 0 0 1 ${cx} ${cy - r + 0.8} Z`,
      fill: '#e8c468',
    }, parent);
  } else if (kind === 'first-q') {
    el('path', {
      d: `M ${cx} ${cy - r + 0.8} A ${r - 0.8} ${r - 0.8} 0 0 1 ${cx} ${cy + r - 0.8} Z`,
      fill: '#e8c468',
    }, parent);
  } else if (kind === 'last-q') {
    el('path', {
      d: `M ${cx} ${cy - r + 0.8} A ${r - 0.8} ${r - 0.8} 0 0 0 ${cx} ${cy + r - 0.8} Z`,
      fill: '#e8c468',
    }, parent);
  } else if (kind === 'gibbous-wax') {
    el('path', {
      d: `M ${cx} ${cy - r + 0.8} A ${r - 0.8} ${r - 0.8} 0 0 1 ${cx} ${cy + r - 0.8} A ${(r * 0.45).toFixed(1)} ${r - 0.8} 0 0 1 ${cx} ${cy - r + 0.8} Z`,
      fill: '#e8c468',
    }, parent);
  } else if (kind === 'gibbous-wan') {
    el('path', {
      d: `M ${cx} ${cy - r + 0.8} A ${r - 0.8} ${r - 0.8} 0 0 0 ${cx} ${cy + r - 0.8} A ${(r * 0.45).toFixed(1)} ${r - 0.8} 0 0 0 ${cx} ${cy - r + 0.8} Z`,
      fill: '#e8c468',
    }, parent);
  }
};

const innerWheel = document.getElementById('innerWheel');
el('circle', { r: 196, fill: 'url(#innerPaper)', stroke: '#3a2a1e', 'stroke-width': 2 }, innerWheel);
el('circle', { r: 186, fill: 'none', stroke: '#b73222', 'stroke-width': 1.2 }, innerWheel);
el('circle', { r: 122, fill: 'none', stroke: '#5a4635', 'stroke-width': 1, 'stroke-dasharray': '2 4' }, innerWheel);

MOONS.forEach((m, i) => {
  const deg = -90 + i * 45;
  const g = el('g', { transform: `rotate(${deg + 90})` }, innerWheel);

  // Radial divider between sectors
  const divG = el('g', { transform: `rotate(${deg + 22.5 + 90})` }, innerWheel);
  el('line', { x1: 0, y1: -32, x2: 0, y2: -195, stroke: '#5e4937', 'stroke-width': 0.85, opacity: 0.55 }, divG);

  // Moon phase medallion
  drawMoonSvg(g, 0, -154, 14, m.icon);

  // Small gilded star pin beside moon
  el('circle', { cx: 22, cy: -164, r: 1.5, fill: '#b73222' }, g);

  // Sowing task printed radially
  const t = el('text', {
    x: 0,
    y: -94,
    'text-anchor': 'middle',
    'font-family': 'Inter Var, sans-serif',
    'font-size': '9.5',
    'font-weight': '700',
    'letter-spacing': '1.2',
    fill: '#2c2017',
  }, g);
  t.textContent = m.task;

  // Tiny botanical sprout flourish
  el('path', {
    d: 'M 0 -76 L 0 -64 M 0 -70 Q -6 -76 -9 -71 M 0 -68 Q 6 -74 9 -69',
    fill: 'none',
    stroke: '#4e6844',
    'stroke-width': 1.3,
    'stroke-linecap': 'round',
  }, g);
});

// Center collar under brad
el('circle', { r: 46, fill: '#e6d7bb', stroke: '#4a3829', 'stroke-width': 1.2 }, innerWheel);
el('circle', { r: 38, fill: 'none', stroke: '#b73222', 'stroke-width': 1, 'stroke-dasharray': '3 3' }, innerWheel);

// DOM readout elements
const seasonVal = document.getElementById('seasonVal');
const degVal = document.getElementById('degVal');
const monthVal = document.getElementById('monthVal');
const moonVal = document.getElementById('moonVal');
const moonIcon = document.getElementById('moonIcon');
const taskVal = document.getElementById('taskVal');
const meterFill = document.getElementById('meterFill');
const brassBrad = document.getElementById('brassBrad');

const updateMoonChip = (kind) => {
  while (moonIcon.firstChild) moonIcon.removeChild(moonIcon.firstChild);
  drawMoonSvg(moonIcon, 12, 12, 9.5, kind);
};

const applyState = (p) => {
  const t = Math.max(0, Math.min(1, p));
  const outerRot = t * OUTER_TURN;
  const innerRot = t * INNER_TURN;

  outerWheel.setAttribute('transform', `translate(855 360) rotate(${outerRot.toFixed(2)})`);
  innerWheel.setAttribute('transform', `translate(855 360) rotate(${innerRot.toFixed(2)})`);
  brassBrad.setAttribute('transform', `translate(855 360) rotate(${(t * 90).toFixed(1)})`);

  // Determine which month & moon currently sit at the 12 o'clock index pointer
  const monthIdx = Math.round(((-outerRot) % 360 + 360) % 360 / 30) % 12;
  const moonIdx = Math.round(((-innerRot) % 360 + 360) % 360 / 45) % 8;

  const activeMonth = MONTHS[monthIdx];
  const activeMoon = MOONS[moonIdx];

  seasonVal.textContent = activeMonth.season;
  monthVal.textContent = activeMonth.full;
  moonVal.textContent = activeMoon.name;
  taskVal.textContent = activeMonth.task;
  degVal.textContent = `${String(Math.round(Math.abs(outerRot))).padStart(3, '0')}°`;
  meterFill.style.transform = `scaleX(${t.toFixed(3)})`;
  updateMoonChip(activeMoon.icon);
};

applyState(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reduced) {
  const proxy = { p: 0 };
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => applyState(proxy.p),
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
} else {
  window.addEventListener('scroll', () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    applyState(max > 0 ? window.scrollY / max : 0);
  }, { passive: true });
}
