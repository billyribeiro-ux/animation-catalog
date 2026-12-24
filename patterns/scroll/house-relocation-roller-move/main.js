import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const START_X = 122;
const END_X = 900;
const TOTAL_FT = 284;
const GRADE_Y = 532;

const SVG_NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}) => {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

const houseGroup = document.getElementById('house-group');
const steelBeams = document.getElementById('steel-beams');
const rollersLayer = document.getElementById('rollers-layer');
const cribbingLayer = document.getElementById('cribbing-layer');
const wiresLayer = document.getElementById('wires-layer');
const ghostHouse = document.getElementById('ghost-house');
const relocDim = document.getElementById('reloc-dim');
const cellarOpenLabel = document.getElementById('cellar-open-label');
const stackedCrib = document.getElementById('stacked-crib');
const rulerTicks = document.getElementById('ruler-ticks');
const rulerProg = document.getElementById('ruler-prog');
const rulerDot = document.getElementById('ruler-dot');

const hudStage = document.getElementById('hud-stage');
const hudTravel = document.getElementById('hud-travel');
const hudWires = document.getElementById('hud-wires');

// Build bottom elevation ruler ticks
function buildRuler() {
  const marks = [
    { x: 252, lbl: '0 FT · OLD SITE' },
    { x: 511, lbl: '95 FT' },
    { x: 641, lbl: '142 FT · MID-STREET' },
    { x: 771, lbl: '190 FT' },
    { x: 1030, lbl: '284 FT · NEW WALLS' },
  ];
  for (const m of marks) {
    rulerTicks.appendChild(
      el('line', {
        x1: m.x,
        y1: 682,
        x2: m.x,
        y2: 698,
        stroke: 'rgba(240,232,216,0.55)',
        'stroke-width': 1.2,
      })
    );
    const t = el('text', {
      x: m.x,
      y: 711,
      'text-anchor': 'middle',
      class: 'svg-ruler',
    });
    t.textContent = m.lbl;
    rulerTicks.appendChild(t);
  }
}

// Build 16 cylindrical timber log rollers across the street bed
const ROLLER_COUNT = 16;
const rollerNodes = [];
function buildRollers() {
  for (let i = 0; i < ROLLER_COUNT; i++) {
    const x = 152 + i * 64;
    const g = el('g', { transform: `translate(${x} 514)` });
    const log = el('circle', {
      r: 9.5,
      fill: '#c29258',
      stroke: '#3c2814',
      'stroke-width': 1.6,
    });
    const core = el('circle', {
      r: 3.4,
      fill: '#8f6230',
      opacity: 0.75,
    });
    const grain = el('line', {
      x1: -7.5,
      y1: 0,
      x2: 7.5,
      y2: 0,
      stroke: '#4e351c',
      'stroke-width': 1.4,
      'stroke-linecap': 'round',
    });
    g.append(log, core, grain);
    rollersLayer.appendChild(g);
    rollerNodes.push({ g, grain, x });
  }
}

// Build box cribbing stacks (drawn under house when perched at Start)
function buildCribbing() {
  const towers = [144, 240, 336];
  for (const tx of towers) {
    for (let layer = 0; layer < 5; layer++) {
      const y = 516 - layer * 10;
      const fill = layer % 2 === 0 ? '#a8743c' : '#855729';
      cribbingLayer.appendChild(
        el('rect', {
          x: tx - 22,
          y,
          width: 44,
          height: 9,
          fill,
          stroke: '#3b2612',
          'stroke-width': 1,
        })
      );
    }
    // Hydraulic bottle jack cap in bright safety brass/amber
    cribbingLayer.appendChild(
      el('rect', {
        x: tx - 7,
        y: 468,
        width: 14,
        height: 11,
        rx: 1.5,
        fill: '#d99a3e',
        stroke: '#402c10',
        'stroke-width': 1,
      })
    );
  }
}

// Overhead power/telephone spans across Poles 1 (524) & 2 (768)
const SPANS = [
  { x0: -20, x1: 524, y: 244 },
  { x0: 524, x1: 768, y: 244 },
  { x0: 768, x1: 1300, y: 244 },
];

const wireEls = [];
function buildWires() {
  for (let s = 0; s < SPANS.length; s++) {
    const lineMain = el('path', {
      fill: 'none',
      stroke: '#262320',
      'stroke-width': 2.1,
      'stroke-linecap': 'round',
    });
    const lineLow = el('path', {
      fill: 'none',
      stroke: 'rgba(38,35,32,0.58)',
      'stroke-width': 1.25,
      'stroke-linecap': 'round',
    });
    // Brass unhooked clamp marker & orange crew warning tag
    const clampL = el('circle', { r: 4, fill: '#e08b36', stroke: '#2c1c0e', 'stroke-width': 1, opacity: 0 });
    const clampR = el('circle', { r: 4, fill: '#e08b36', stroke: '#2c1c0e', 'stroke-width': 1, opacity: 0 });
    const tag = el('rect', { width: 10, height: 15, rx: 1, fill: '#d65532', stroke: '#2b150e', 'stroke-width': 0.9, opacity: 0 });
    wiresLayer.append(lineMain, lineLow, clampL, clampR, tag);
    wireEls.push({ lineMain, lineLow, clampL, clampR, tag });
  }
}

buildRuler();
buildRollers();
buildCribbing();
buildWires();

const state = { p: 0 };

function render(p) {
  // Smooth horizontal travel between 0.14 and 0.86; lift/lower smoothly at ends
  const moveT = smoothstep(0.12, 0.86, p);
  const hx = lerp(START_X, END_X, moveT);

  // Elevation: starts perched high on cribbing (-56px), drops onto rollers (-26px), settles flush onto fresh walls (0px)
  const dropToRollers = smoothstep(0.06, 0.18, p);
  const settleOntoWalls = smoothstep(0.84, 0.98, p);
  const liftOffset = lerp(lerp(-56, -26, dropToRollers), 0, settleOntoWalls);
  const hy = GRADE_Y + liftOffset;

  houseGroup.setAttribute('transform', `translate(${hx.toFixed(1)} ${hy.toFixed(1)})`);
  steelBeams.setAttribute('opacity', (1 - settleOntoWalls).toFixed(2));

  // Cribbing fades out cleanly as house drops off cribbing to roll; stacked curb pile appears on landing
  cribbingLayer.setAttribute('opacity', (1 - smoothstep(0.08, 0.24, p)).toFixed(2));
  stackedCrib.setAttribute('opacity', smoothstep(0.82, 0.96, p).toFixed(2));

  // Open cellar reveal & ghost original footprint after departure
  const leftClear = smoothstep(0.16, 0.42, p);
  ghostHouse.setAttribute('opacity', (leftClear * 0.95).toFixed(2));
  cellarOpenLabel.setAttribute('opacity', leftClear.toFixed(2));
  relocDim.setAttribute('opacity', smoothstep(0.86, 0.99, p).toFixed(2));

  // Rotate rollers proportional to house travel distance and hide rollers hidden behind cribbing boxes at Start
  const rotDeg = ((hx - START_X) / 9.5) * (180 / Math.PI);
  const rollersVisible = 1 - settleOntoWalls * 0.84;
  rollersLayer.setAttribute('opacity', rollersVisible.toFixed(2));
  const cribFade = 1 - smoothstep(0.08, 0.22, p);
  for (const r of rollerNodes) {
    const insideCrib = cribFade > 0.15 && r.x >= 116 && r.x <= 372;
    const active = r.x >= hx - 18 && r.x <= hx + 278;
    r.grain.setAttribute('transform', `rotate(${rotDeg.toFixed(1)})`);
    r.g.setAttribute('opacity', insideCrib ? '0' : active ? '1' : '0.46');
  }

  // Overhead wires dynamically unhook ahead of the moving brick chimneys
  const houseLeft = hx + 24;
  const houseRight = hx + 236;
  let anyUnhooked = false;
  for (let s = 0; s < SPANS.length; s++) {
    const sp = SPANS[s];
    const w = wireEls[s];
    const spanMid = (sp.x0 + sp.x1) * 0.5;
    const proximity =
      houseRight > sp.x0 - 20 && houseLeft < sp.x1 + 20 && p > 0.14 && p < 0.84
        ? 1
        : 0;

    if (proximity > 0) {
      anyUnhooked = true;
      // Split & hoist both ends cleanly above the chimneys so passage reads unmistakably
      const gapL = Math.max(sp.x0 + 18, Math.min(sp.x1 - 40, houseLeft - 14));
      const gapR = Math.min(sp.x1 - 18, Math.max(sp.x0 + 40, houseRight + 14));
      const droopY = sp.y + 62;
      const d =
        `M ${sp.x0} ${sp.y} Q ${(sp.x0 + gapL) * 0.5} ${sp.y + 24} ${gapL} ${droopY} ` +
        `M ${gapR} ${droopY} Q ${(gapR + sp.x1) * 0.5} ${sp.y + 24} ${sp.x1} ${sp.y}`;
      const dLow =
        `M ${sp.x0} ${sp.y + 12} Q ${(sp.x0 + gapL) * 0.5} ${sp.y + 38} ${gapL} ${droopY + 12} ` +
        `M ${gapR} ${droopY + 12} Q ${(gapR + sp.x1) * 0.5} ${sp.y + 38} ${sp.x1} ${sp.y + 12}`;
      w.lineMain.setAttribute('d', d);
      w.lineLow.setAttribute('d', dLow);
      w.clampL.setAttribute('cx', gapL.toFixed(1));
      w.clampL.setAttribute('cy', droopY.toFixed(1));
      w.clampL.setAttribute('opacity', '1');
      w.clampR.setAttribute('cx', gapR.toFixed(1));
      w.clampR.setAttribute('cy', droopY.toFixed(1));
      w.clampR.setAttribute('opacity', '1');
      w.tag.setAttribute('x', (gapR - 5).toFixed(1));
      w.tag.setAttribute('y', (droopY + 6).toFixed(1));
      w.tag.setAttribute('opacity', '1');
    } else {
      const sag = sp.y + 18;
      w.lineMain.setAttribute('d', `M ${sp.x0} ${sp.y} Q ${spanMid} ${sag} ${sp.x1} ${sp.y}`);
      w.lineLow.setAttribute('d', `M ${sp.x0} ${sp.y + 12} Q ${spanMid} ${sag + 14} ${sp.x1} ${sp.y + 12}`);
      w.clampL.setAttribute('opacity', '0');
      w.clampR.setAttribute('opacity', '0');
      w.tag.setAttribute('opacity', '0');
    }
  }

  // Ruler progress bar
  const centerX = hx + 130;
  rulerProg.setAttribute('x2', centerX.toFixed(1));
  rulerDot.setAttribute('cx', centerX.toFixed(1));

  // Update DOM HUD
  const ft = Math.round(moveT * TOTAL_FT);
  let stageTxt = 'Perched';
  if (p >= 0.86) stageTxt = 'Seated';
  else if (p >= 0.14) stageTxt = 'Rolling';

  hudStage.textContent = stageTxt;
  hudTravel.textContent = `${ft} ft`;
  hudWires.textContent = anyUnhooked ? 'Unhooked' : p >= 0.86 ? 'Re-clipped' : 'Taut';
}

render(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  render(0.5);
} else {
  gsap.to(state, {
    p: 1,
    ease: 'none',
    onUpdate: () => render(state.p),
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
}
