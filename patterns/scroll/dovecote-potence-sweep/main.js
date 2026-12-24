import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SVG_NS = 'http://www.w3.org/2000/svg';
const nicheCount = 18;
const sweepDeg = 360;
const scrub = 0.6;
const CX = 360;
const CY = 360;

function el(tag, attrs, parent) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  parent.appendChild(node);
  return node;
}

// 1. Build 36 radial ashlar masonry joints around outer stone ring
const ashlarLayer = document.getElementById('ashlar-joints');
for (let i = 0; i < 36; i++) {
  const a = (i * 10 * Math.PI) / 180;
  const x1 = CX + Math.cos(a) * 265;
  const y1 = CY + Math.sin(a) * 265;
  const x2 = CX + Math.cos(a) * 312;
  const y2 = CY + Math.sin(a) * 312;
  el('line', {
    x1: x1.toFixed(1),
    y1: y1.toFixed(1),
    x2: x2.toFixed(1),
    y2: y2.toFixed(1),
    stroke: '#4e4539',
    'stroke-width': i % 2 === 0 ? 1.8 : 1.1,
    opacity: '0.68',
  }, ashlarLayer);
}

// 2. Build 18 wall niches + hinged lids + fresh golden straw tufts + stone numbers
const nichesLayer = document.getElementById('niches-layer');
const pipsWrap = document.getElementById('pips');
const nicheRecords = [];
const pipNodes = [];

for (let i = 0; i < nicheCount; i++) {
  const angleDeg = i * (360 / nicheCount); // 0° at 12 o'clock
  const g = el('g', { transform: `translate(${CX}, ${CY}) rotate(${angleDeg})` }, nichesLayer);

  // Terracotta & limestone niche surround recess (centered on top -Y axis)
  el('rect', {
    x: -22,
    y: -259,
    width: 44,
    height: 58,
    rx: 10,
    fill: '#1b1611',
    stroke: '#b56142',
    'stroke-width': 2.2,
  }, g);

  // Fresh golden straw bundle nested inside (starts hidden/dim until swept)
  const straw = el('g', { opacity: 0 }, g);
  el('ellipse', { cx: 0, cy: -228, rx: 16, ry: 12, fill: '#d9a43b' }, straw);
  el('path', {
    d: 'M -14 -226 Q -4 -240 6 -225 M -9 -220 Q 2 -238 14 -224 M -12 -234 L 12 -220 M -10 -218 L 11 -234',
    stroke: '#fae294',
    'stroke-width': 2,
    'stroke-linecap': 'round',
    fill: 'none',
  }, straw);

  // Hinged oak nest lid that swings outward as potence passes
  const lid = el('g', { transform: 'translate(-20, -256) rotate(0)' }, g);
  el('rect', {
    x: 0,
    y: 0,
    width: 40,
    height: 52,
    rx: 8,
    fill: '#6e523a',
    stroke: '#261a11',
    'stroke-width': 1.5,
  }, lid);
  el('line', { x1: 6, y1: 16, x2: 34, y2: 16, stroke: '#453120', 'stroke-width': 1.5 }, lid);
  el('line', { x1: 6, y1: 34, x2: 34, y2: 34, stroke: '#453120', 'stroke-width': 1.5 }, lid);
  el('circle', { cx: 32, cy: 26, r: 2.5, fill: '#d4ab55' }, lid);

  // Upright masonry number etched on the stone rim outside the niche
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const nx = CX + Math.cos(rad) * 298;
  const ny = CY + Math.sin(rad) * 298 + 3;
  const num = el('text', {
    class: 'niche-num',
    x: nx.toFixed(1),
    y: ny.toFixed(1),
    'text-anchor': 'middle',
  }, nichesLayer);
  num.textContent = String(i + 1).padStart(2, '0');

  nicheRecords.push({ straw, lid, angleDeg });

  const pip = document.createElement('span');
  pip.className = 'pip';
  pipsWrap.appendChild(pip);
  pipNodes.push(pip);
}

// 3. Configure golden inspection progress ring
const arc = document.getElementById('sweep-progress-arc');
const arcLen = 2 * Math.PI * 186;
arc.style.strokeDasharray = `${arcLen.toFixed(1)}`;
arc.style.strokeDashoffset = `${arcLen.toFixed(1)}`;

// 4. Build 9 fluttering doves/squabs with spreadable wings
const dovesLayer = document.getElementById('doves-layer');
const doveSpecs = [
  { restAngle: 20, restR: 184, flyAngle: 112, flyR: 118, endAngle: 18, endR: 184, scale: 1.05 },
  { restAngle: 56, restR: 186, flyAngle: 146, flyR: 78, endAngle: 58, endR: 184, scale: 0.96 },
  { restAngle: 94, restR: 185, flyAngle: 22, flyR: 130, endAngle: 96, endR: 186, scale: 1.0 },
  { restAngle: 140, restR: 185, flyAngle: 228, flyR: 92, endAngle: 142, endR: 185, scale: 0.92 },
  { restAngle: 196, restR: 186, flyAngle: 280, flyR: 122, endAngle: 198, endR: 186, scale: 1.08 },
  { restAngle: 238, restR: 184, flyAngle: 332, flyR: 88, endAngle: 242, endR: 184, scale: 0.94 },
  { restAngle: 276, restR: 185, flyAngle: 64, flyR: 62, endAngle: 34, endR: 74, scale: 1.02 },
  { restAngle: 312, restR: 186, flyAngle: 198, flyR: 144, endAngle: 214, endR: 68, scale: 0.95 },
  { restAngle: 344, restR: 185, flyAngle: 306, flyR: 152, endAngle: 340, endR: 185, scale: 1.0 },
];

const doves = doveSpecs.map((spec) => {
  const g = el('g', {}, dovesLayer);
  const wLeft = el('path', {
    d: 'M -2 0 Q -16 -10 -22 -2 Q -14 6 -2 4 Z',
    fill: '#f4f0e6',
    stroke: '#8a95a0',
    'stroke-width': 1,
  }, g);
  const wRight = el('path', {
    d: 'M 2 0 Q 16 -10 22 -2 Q 14 6 2 4 Z',
    fill: '#f4f0e6',
    stroke: '#8a95a0',
    'stroke-width': 1,
  }, g);
  // Tail fan & slender body
  el('polygon', { points: '-4,5 4,5 6,13 -6,13', fill: '#a9b3bc' }, g);
  el('ellipse', { cx: 0, cy: 1, rx: 4.5, ry: 8.5, fill: '#faf7f0' }, g);
  el('circle', { cx: 0, cy: -8, r: 3.2, fill: '#ffffff' }, g);
  return { g, wLeft, wRight, ...spec };
});

// 5. Drifting white feathers & sunlit oculus dust motes
const feathersLayer = document.getElementById('feathers-layer');
const feathers = [];
for (let i = 0; i < 14; i++) {
  const a = (i * 27 * Math.PI) / 180;
  const r = 46 + ((i * 37) % 126);
  const f = el('ellipse', {
    cx: (CX + Math.cos(a) * r).toFixed(1),
    cy: (CY + Math.sin(a) * r).toFixed(1),
    rx: 5.5,
    ry: 1.8,
    fill: '#f5f1e7',
    opacity: '0',
    transform: `rotate(${(i * 43) % 180} ${(CX + Math.cos(a) * r).toFixed(1)} ${(CY + Math.sin(a) * r).toFixed(1)})`,
  }, feathersLayer);
  feathers.push(f);
}

const beamMotes = document.getElementById('beam-motes');
for (let i = 0; i < 20; i++) {
  const a = (i * 33 * Math.PI) / 180;
  const r = 10 + ((i * 19) % 72);
  el('circle', {
    cx: (CX + Math.cos(a) * r).toFixed(1),
    cy: (CY + Math.sin(a) * r).toFixed(1),
    r: (1.2 + (i % 3) * 0.8).toFixed(1),
    fill: '#fff7d4',
    opacity: (0.45 + (i % 4) * 0.14).toFixed(2),
  }, beamMotes);
}

// UI references
const ui = {
  angle: document.getElementById('val-angle'),
  niches: document.getElementById('val-niches'),
  squabs: document.getElementById('val-squabs'),
  light: document.getElementById('val-light'),
  pct: document.getElementById('val-pct'),
};

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function updateSweep(progress) {
  const p = Math.max(0, Math.min(1, progress));
  const deg = p * sweepDeg;

  // Rotate central oak potence ladder smoothly around tower center
  document.getElementById('potence-arm').setAttribute('transform', `translate(${CX}, ${CY}) rotate(${deg.toFixed(2)})`);
  arc.style.strokeDashoffset = `${(arcLen * (1 - p)).toFixed(1)}`;

  // Open nest lids sequentially and fill each niche with fresh golden straw
  let checkedCount = 0;
  nicheRecords.forEach((n, idx) => {
    // Niche 0 cracks open right at start so frame 0 reads clearly
    const delta = deg - n.angleDeg;
    const rawOpen = idx === 0 && p < 0.05 ? 0.35 : Math.max(0, Math.min(1, (delta + 12) / 22));
    if (rawOpen > 0.25) checkedCount += 1;

    // Hinge lid sharply outward like a small wooden shutter door
    const lidRot = -rawOpen * 98;
    const lidScale = Math.max(0.24, 1 - rawOpen * 0.68);
    n.lid.setAttribute('transform', `translate(-20, -256) rotate(${lidRot.toFixed(1)}) scale(${lidScale.toFixed(2)}, 1)`);
    n.lid.setAttribute('opacity', (1 - rawOpen * 0.35).toFixed(2));
    n.straw.setAttribute('opacity', Math.min(1, rawOpen * 1.15).toFixed(2));
    pipNodes[idx].classList.toggle('checked', rawOpen > 0.25);
  });

  // Squabs flutter energetically across the mid-sweep (peak around p = 0.5)
  const flutterAmt = Math.sin(p * Math.PI); // 0 -> 1 -> 0
  let airborne = 0;
  doves.forEach((d, idx) => {
    let curA;
    let curR;
    let wingSpread;
    if (p <= 0.5) {
      const t = p * 2;
      curA = lerp(d.restAngle, d.flyAngle, Math.pow(t, 0.85));
      curR = lerp(d.restR, d.flyR, Math.sin(t * Math.PI * 0.5));
      wingSpread = 0.32 + t * 0.92;
    } else {
      const t = (p - 0.5) * 2;
      curA = lerp(d.flyAngle, d.endAngle, t);
      curR = lerp(d.flyR, d.endR, t);
      wingSpread = d.endR < 100 ? 1.05 : lerp(1.24, 0.38, t);
    }

    const rad = ((curA - 90) * Math.PI) / 180;
    const x = CX + Math.cos(rad) * curR;
    const y = CY + Math.sin(rad) * curR;
    const faceDeg = curA + (curR < 160 ? 55 : 0);

    if (curR < 165) airborne += 1;

    const flap = Math.sin(p * 26 + idx * 1.7) * 0.24 * flutterAmt;
    const scaleX = Math.max(0.28, wingSpread + flap);

    d.g.setAttribute('transform', `translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${faceDeg.toFixed(1)}) scale(${d.scale})`);
    d.wLeft.setAttribute('transform', `scale(${scaleX.toFixed(2)}, 1)`);
    d.wRight.setAttribute('transform', `scale(${scaleX.toFixed(2)}, 1)`);
  });

  // Scattered white feathers appear mid-flight
  feathers.forEach((f, i) => {
    const alpha = Math.max(0, flutterAmt * (i % 2 === 0 ? 0.65 : 0.42));
    f.setAttribute('opacity', alpha.toFixed(2));
  });

  // Shift lighting from cool dusk slit -> rising amber -> radiant zenith oculus shaft
  const poolOpacity = 0.12 + Math.pow(p, 1.35) * 0.84;
  const beamOpacity = 0.08 + Math.pow(p, 1.6) * 0.92;
  document.getElementById('floor-sun-pool').setAttribute('opacity', poolOpacity.toFixed(2));
  document.getElementById('oculus-beam').setAttribute('opacity', beamOpacity.toFixed(2));

  // Readout ledger
  ui.angle.textContent = `${String(Math.round(deg)).padStart(3, '0')}°`;
  ui.niches.textContent = `${String(checkedCount).padStart(2, '0')} / ${nicheCount}`;
  ui.squabs.textContent = `${airborne}`;
  ui.pct.textContent = `${Math.round(Math.max(6, (checkedCount / nicheCount) * 100))}%`;
  ui.light.textContent = p < 0.3 ? 'Dawn Slit' : p < 0.78 ? 'Rising Beam' : 'Full Zenith';
  ui.light.style.color = p >= 0.78 ? '#ecc968' : '#f3eee4';
}

const mm = gsap.matchMedia();

mm.add('(prefers-reduced-motion: reduce)', () => {
  updateSweep(1);
});

mm.add('(prefers-reduced-motion: no-preference)', () => {
  updateSweep(0);

  gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub,
      onUpdate: (self) => updateSweep(self.progress),
    },
  }).to({}, { duration: 1 });
});
