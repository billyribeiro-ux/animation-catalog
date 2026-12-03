/**
 * Clockwork gear train: four interlocking brass gears generated at exact pitch radii rotate at
 * exact tooth-ratio speeds scrubbed by scroll, driving a live phase dial and RPM telemetry readout.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the gear train lags behind scroll
const MODULE = 7.4; // pitch diameter per tooth in SVG units
const BASE_TURNS = 1.5; // full revolutions of the 36-tooth mainspring barrel across the track
const TOOTH_COUNTS = [36, 24, 16, 12]; // interlocking train teeth from barrel to escape pinion
const GEAR_ANGLES_DEG = [0, -16, 26, -24]; // placement angle from previous gear center
const STAGES = ['01 · Mainspring Wind', '02 · Center Reduction', '03 · Third Wheel Drive', '04 · Escapement Peak'];
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}) => {
  const node = document.createElementNS(NS, tag);
  for (const [key, val] of Object.entries(attrs)) node.setAttribute(key, String(val));
  return node;
};

const chassisGroup = document.querySelector('[data-chassis]');
const gearsGroup = document.querySelector('[data-gears]');
const bridgesGroup = document.querySelector('[data-bridges]');
const phaseArc = document.querySelector('[data-phase-arc]');
const phaseNeedle = document.querySelector('[data-phase-needle]');
const phaseDegEl = document.querySelector('[data-phase-deg]');
const rpmEl = document.querySelector('[data-rpm]');
const torqueEl = document.querySelector('[data-torque]');
const revsEl = document.querySelector('[data-revs]');
const teethEl = document.querySelector('[data-teeth]');
const stageNameEl = document.querySelector('[data-stage-name]');
const gearCards = [...document.querySelectorAll('[data-gear-card]')];

// Compute exact pitch-tangent centers and phase offsets so adjacent teeth mesh cleanly.
const gears = [];
TOOTH_COUNTS.forEach((teeth, index) => {
  const pitchR = (teeth * MODULE) / 2;
  let cx = 185;
  let cy = 305;
  let ratio = 1;
  let phaseOffset = 0;

  if (index > 0) {
    const prev = gears[index - 1];
    const dist = prev.pitchR + pitchR;
    const rad = (GEAR_ANGLES_DEG[index] * Math.PI) / 180;
    cx = prev.cx + Math.cos(rad) * dist;
    cy = prev.cy + Math.sin(rad) * dist;
    ratio = -prev.ratio * (prev.teeth / teeth);
    const toothPitchDeg = 360 / teeth;
    phaseOffset = GEAR_ANGLES_DEG[index] + 180 + toothPitchDeg * 0.5 - (prev.phaseOffset - GEAR_ANGLES_DEG[index]) * (prev.teeth / teeth);
  }

  gears.push({ index, teeth, pitchR, cx, cy, ratio, phaseOffset });
});

function buildGearPath(teeth, pitchR) {
  const addendum = MODULE * 0.44;
  const dedendum = MODULE * 0.52;
  const outerR = pitchR + addendum;
  const rootR = pitchR - dedendum;
  const step = (Math.PI * 2) / teeth;
  let d = '';

  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.16;
    const a2 = a0 + step * 0.28;
    const a3 = a0 + step * 0.52;
    const a4 = a0 + step * 0.64;
    const pts = [
      [Math.cos(a0) * rootR, Math.sin(a0) * rootR],
      [Math.cos(a1) * rootR, Math.sin(a1) * rootR],
      [Math.cos(a2) * outerR, Math.sin(a2) * outerR],
      [Math.cos(a3) * outerR, Math.sin(a3) * outerR],
      [Math.cos(a4) * rootR, Math.sin(a4) * rootR],
    ];
    d += (i === 0 ? 'M' : 'L') + pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join('L');
  }
  return d + 'Z';
}

// Draw technical pitch-circle blueprint guidelines and bridge plate behind the gears.
gears.forEach((g, idx) => {
  chassisGroup.appendChild(
    el('circle', {
      cx: g.cx.toFixed(1),
      cy: g.cy.toFixed(1),
      r: (g.pitchR + 14).toFixed(1),
      fill: 'none',
      stroke: 'rgba(212,168,83,0.14)',
      'stroke-dasharray': '3 6',
      'stroke-width': 1,
    })
  );
  if (idx > 0) {
    const prev = gears[idx - 1];
    chassisGroup.appendChild(
      el('line', {
        x1: prev.cx.toFixed(1),
        y1: prev.cy.toFixed(1),
        x2: g.cx.toFixed(1),
        y2: g.cy.toFixed(1),
        stroke: 'rgba(228,189,109,0.22)',
        'stroke-width': 1,
      })
    );
  }
});

// Build each brass wheel with spokes, engraved rim, and a crimson phase index pointer.
const wheelNodes = gears.map((g) => {
  const outer = el('g', { transform: `translate(${g.cx.toFixed(1)}, ${g.cy.toFixed(1)})` });
  const rotor = el('g', { transform: `rotate(${g.phaseOffset.toFixed(2)})` });

  rotor.appendChild(
    el('path', {
      d: buildGearPath(g.teeth, g.pitchR),
      fill: g.index % 2 === 0 ? 'url(#brassMain)' : 'url(#brassDark)',
      stroke: '#3a2910',
      'stroke-width': 1.4,
    })
  );

  const rimR = g.pitchR * 0.78;
  const hubR = Math.max(14, g.pitchR * 0.24);
  rotor.appendChild(el('circle', { cx: 0, cy: 0, r: rimR.toFixed(1), fill: '#15120f', stroke: '#e6c274', 'stroke-width': 1.6 }));

  const spokes = g.teeth >= 24 ? 5 : 4;
  for (let s = 0; s < spokes; s++) {
    const ang = (s * 360) / spokes;
    rotor.appendChild(
      el('rect', {
        x: (-Math.max(4, g.pitchR * 0.055)).toFixed(1),
        y: (-rimR - 1).toFixed(1),
        width: (Math.max(8, g.pitchR * 0.11)).toFixed(1),
        height: (rimR - hubR + 4).toFixed(1),
        rx: 2,
        fill: g.index % 2 === 0 ? 'url(#brassMain)' : 'url(#brassDark)',
        transform: `rotate(${ang})`,
      })
    );
  }

  // Prominent crimson phase marker on spoke 0 so angular travel reads immediately in stills.
  rotor.appendChild(
    el('circle', {
      cx: 0,
      cy: (-rimR * 0.62).toFixed(1),
      r: Math.max(4.2, g.pitchR * 0.065).toFixed(1),
      fill: '#c83e37',
      stroke: '#f6efe2',
      'stroke-width': 1.2,
    })
  );

  rotor.appendChild(el('circle', { cx: 0, cy: 0, r: hubR.toFixed(1), fill: 'url(#brassMain)', stroke: '#3a2910', 'stroke-width': 1.2 }));
  outer.appendChild(rotor);
  gearsGroup.appendChild(outer);

  // Ruby jewel bearing and engraved tooth badge pinned to the bridge layer.
  bridgesGroup.appendChild(el('circle', { cx: g.cx.toFixed(1), cy: g.cy.toFixed(1), r: Math.max(6, g.pitchR * 0.09).toFixed(1), fill: 'url(#rubyJewel)', stroke: '#f3d58d', 'stroke-width': 1.2 }));
  const label = el('text', {
    x: g.cx.toFixed(1),
    y: (g.cy + g.pitchR + 28).toFixed(1),
    'text-anchor': 'middle',
    fill: '#a99f8e',
    'font-size': 11,
    'font-family': 'ui-monospace, Menlo, monospace',
  });
  label.textContent = `${g.teeth}T`;
  bridgesGroup.appendChild(label);

  return rotor;
});

function arcPath(progress) {
  const clamped = Math.max(0.002, Math.min(0.999, progress));
  const angle = clamped * Math.PI * 2 - Math.PI / 2;
  const x = 60 + Math.cos(angle) * 50;
  const y = 60 + Math.sin(angle) * 50;
  const large = clamped > 0.5 ? 1 : 0;
  return `M 60 10 A 50 50 0 ${large} 1 ${x.toFixed(2)} ${y.toFixed(2)}`;
}

const state = { progress: 0 };
let lastProgress = 0;

function render(progress, velocityRpm = 0) {
  const baseDeg = progress * BASE_TURNS * 360;
  gears.forEach((g, idx) => {
    const deg = g.phaseOffset + baseDeg * g.ratio;
    wheelNodes[idx].setAttribute('transform', `rotate(${deg.toFixed(2)})`);
  });

  const phaseDeg = Math.round(progress * 360);
  phaseNeedle.setAttribute('transform', `rotate(${phaseDeg} 60 60)`);
  phaseArc.setAttribute('d', arcPath(progress));
  phaseDegEl.textContent = `${String(phaseDeg).padStart(3, '0')}°`;

  // Combine steady kinematic cadence (proportional to scroll position) with live velocity surge.
  const nominalRpm = 12 + progress * 48 + Math.min(40, Math.abs(velocityRpm));
  rpmEl.textContent = nominalRpm.toFixed(1).padStart(4, '0');
  torqueEl.textContent = `${String(Math.round(progress * 100)).padStart(3, '0')}%`;
  revsEl.textContent = (progress * BASE_TURNS).toFixed(2);
  teethEl.textContent = String(Math.round(progress * BASE_TURNS * TOOTH_COUNTS[0])).padStart(3, '0');

  const stageIdx = Math.min(STAGES.length - 1, Math.floor(progress * STAGES.length));
  stageNameEl.textContent = STAGES[stageIdx];
  gearCards.forEach((card, i) => card.classList.toggle('active', i === stageIdx));
}

render(0, 0);

const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const delta = (self.progress - lastProgress) * 320;
      lastProgress = self.progress;
      render(state.progress, delta);
    },
  },
});

tl.to(state, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate() {
    render(state.progress, 0);
  },
}, 0);
