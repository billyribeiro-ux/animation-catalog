/**
 * Semicircular progress gauge.
 *
 * A 180-degree SVG arc animates its stroke-dashoffset via GSAP while a glowing orb rides
 * the exact trigonometric tip and radial ticks illuminate as the arc passes them. Companion
 * mini-gauges sweep in harmony and preset buttons allow interactive jumps to any load level.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_DURATION = 2.1; // seconds to sweep from baseline to target load
const INITIAL_PCT = 16; // baseline percentage visible at load
const TARGET_PCT = 88; // peak percentage at the top of the cycle
const HOLD_DELAY = 3.8; // seconds to hold peak load before cycling back
const TICK_COUNT = 40; // number of radial ticks around the 180-degree perimeter
const MAX_MW = 540;
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const CX = 270;
const CY = 272;
const R = 208;

const ticksGroup = document.querySelector('[data-ticks]');
const fillArc = document.querySelector('[data-fill-arc]');
const glowArc = document.querySelector('[data-glow-arc]');
const orb = document.querySelector('[data-orb]');
const pctEl = document.querySelector('[data-pct]');
const mwEl = document.querySelector('[data-mw]');
const statusEl = document.querySelector('[data-status]');
const freqEl = document.querySelector('[data-freq]');
const reserveEl = document.querySelector('[data-reserve]');

const miniArcs = [0, 1, 2].map((i) => document.querySelector(`[data-mini-arc="${i}"]`));
const miniPcts = [0, 1, 2].map((i) => document.querySelector(`[data-mini-pct="${i}"]`));
const miniTargets = [
  { start: 22, end: 84 },
  { start: 30, end: 76 },
  { start: 14, end: 68 },
];

const el = (tag, attrs = {}) => {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
};

// Build graduated ticks and numeric labels (0, 20, 40, 60, 80, 100) around the arch.
const tickNodes = [];
for (let i = 0; i <= TICK_COUNT; i++) {
  const frac = i / TICK_COUNT;
  const angle = Math.PI + frac * Math.PI;
  const major = i % 8 === 0;
  const rIn = R + 20;
  const rOut = R + (major ? 32 : 26);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  const line = el('line', {
    x1: (CX + cos * rIn).toFixed(1),
    y1: (CY + sin * rIn).toFixed(1),
    x2: (CX + cos * rOut).toFixed(1),
    y2: (CY + sin * rOut).toFixed(1),
    stroke: '#273145',
    'stroke-width': major ? 2 : 1.25,
    'stroke-linecap': 'round',
  });
  ticksGroup.appendChild(line);
  tickNodes.push({ line, frac, major });

  if (major) {
    const rLbl = R + 46;
    const lbl = el('text', {
      class: 'tick-lbl',
      x: (CX + cos * rLbl).toFixed(1),
      y: (CY + sin * rLbl + 4).toFixed(1),
      'text-anchor': 'middle',
    });
    lbl.textContent = String(Math.round(frac * 100));
    ticksGroup.appendChild(lbl);
  }
}

// Measure arc lengths and set dasharray strictly via attributes (never in CSS).
const mainLen = fillArc.getTotalLength();
fillArc.setAttribute('stroke-dasharray', `${mainLen} ${mainLen}`);
glowArc.setAttribute('stroke-dasharray', `${mainLen} ${mainLen}`);

const miniLens = miniArcs.map((arc) => {
  const len = arc.getTotalLength();
  arc.setAttribute('stroke-dasharray', `${len} ${len}`);
  return len;
});

function colorForFrac(f) {
  if (f < 0.35) return '#38bdf8';
  if (f < 0.65) return '#34d399';
  if (f < 0.85) return '#f59e0b';
  return '#fb7185';
}

const state = { pct: INITIAL_PCT, mini0: 22, mini1: 30, mini2: 14 };

function render() {
  const frac = gsap.utils.clamp(0, 1, state.pct / 100);
  const offset = mainLen * (1 - frac);
  fillArc.setAttribute('stroke-dashoffset', offset.toFixed(2));
  glowArc.setAttribute('stroke-dashoffset', offset.toFixed(2));

  const angle = Math.PI + frac * Math.PI;
  const ox = CX + Math.cos(angle) * R;
  const oy = CY + Math.sin(angle) * R;
  const accent = colorForFrac(frac);
  orb.setAttribute('cx', ox.toFixed(1));
  orb.setAttribute('cy', oy.toFixed(1));
  orb.setAttribute('stroke', accent);

  tickNodes.forEach(({ line, frac: tf, major }) => {
    const lit = tf <= frac + 0.005;
    line.setAttribute('stroke', lit ? colorForFrac(tf) : major ? '#3b4863' : '#242e42');
  });

  const mw = (frac * MAX_MW);
  const reserve = MAX_MW - mw;
  pctEl.textContent = `${Math.round(state.pct)}%`;
  mwEl.textContent = `${mw.toFixed(1)} / ${MAX_MW.toFixed(1)} MW`;
  reserveEl.textContent = `${reserve.toFixed(1)} MW`;
  freqEl.textContent = `${(60.04 - frac * 0.06).toFixed(2)} Hz`;

  const statusText = frac >= 0.8 ? 'Peak Capacity' : frac >= 0.45 ? 'Nominal Load' : 'Low Demand';
  statusEl.textContent = statusText;
  statusEl.style.color = accent;
  statusEl.style.background = `${accent}24`;

  [state.mini0, state.mini1, state.mini2].forEach((val, i) => {
    const mf = gsap.utils.clamp(0, 1, val / 100);
    miniArcs[i].setAttribute('stroke-dashoffset', (miniLens[i] * (1 - mf)).toFixed(2));
    miniPcts[i].textContent = `${Math.round(val)}%`;
  });
}

// Render synchronously before first paint.
render();

const cycleTl = gsap.timeline({
  repeat: -1,
  repeatDelay: 0.6,
  onUpdate: render,
});

cycleTl.to(state, {
  pct: TARGET_PCT,
  mini0: miniTargets[0].end,
  mini1: miniTargets[1].end,
  mini2: miniTargets[2].end,
  duration: SWEEP_DURATION,
  ease: 'power2.inOut',
}, 0);

cycleTl.to(state, {
  pct: INITIAL_PCT,
  mini0: miniTargets[0].start,
  mini1: miniTargets[1].start,
  mini2: miniTargets[2].start,
  duration: 1.4,
  ease: 'power2.inOut',
}, SWEEP_DURATION + HOLD_DELAY);

// Interactive preset buttons override the loop and smoothly jump to the selected load.
const presetBtns = [...document.querySelectorAll('[data-presets] .preset-btn')];
presetBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = Number(btn.dataset.val);
    presetBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
    cycleTl.pause();
    gsap.to(state, {
      pct: target,
      mini0: Math.round(target * 0.94),
      mini1: Math.round(Math.min(96, target * 0.82 + 12)),
      mini2: Math.round(Math.max(12, 100 - target * 0.4)),
      duration: 1.15,
      ease: 'power3.out',
      onUpdate: render,
    });
  });
});
