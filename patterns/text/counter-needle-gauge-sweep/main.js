/**
 * Analog needle sweep with a digital count.
 *
 * The dial is drawn once as SVG: a zoned outer ring, minor and major ticks,
 * numerals, and a tapered needle group rotated around the hub with svgOrigin. A
 * run snaps the needle home, sweeps it to a fresh target with an overshoot and
 * settle, and drives the digital readout from the same value object, so pointer
 * and count can never disagree. A peak-hold triangle tracks the best value and
 * each finished run appends a line to the log.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_VALUE = 8;      // dial maximum, in thousands of rpm
const SWEEP_ANGLE = 246;  // degrees of dial the scale uses
const START_ANGLE = -123; // needle angle at zero
const SWEEP_TIME = 1.7;   // seconds for the main sweep
const OVERSHOOT = 0.34;   // dial units the needle overshoots by
const SETTLE_TIME = 0.55; // seconds to settle back onto the target
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const CX = 240;
const CY = 172;
const R = 118;
const dial = document.querySelector('[data-dial]');
const runBtn = document.querySelector('[data-run]');
const valueEl = document.querySelector('[data-value]');
const peakEl = document.querySelector('[data-peak]');
const logEl = document.querySelector('[data-log]');
const runsEl = document.querySelector('[data-runs]');

const angleAt = (v) => START_ANGLE + (v / MAX_VALUE) * SWEEP_ANGLE;
const pointAt = (v, radius) => {
  const a = (angleAt(v) * Math.PI) / 180;
  return [CX + Math.sin(a) * radius, CY - Math.cos(a) * radius];
};
const make = (name, attrs = {}) => {
  const node = document.createElementNS(NS, name);
  Object.entries(attrs).forEach(([key, val]) => node.setAttribute(key, String(val)));
  return node;
};
const arcPath = (from, to, radius) => {
  const [x0, y0] = pointAt(from, radius);
  const [x1, y1] = pointAt(to, radius);
  const large = ((to - from) / MAX_VALUE) * SWEEP_ANGLE > 180 ? 1 : 0;
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${radius} ${radius} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
};

dial.appendChild(make('path', { d: arcPath(0, MAX_VALUE, R + 18), fill: 'none', stroke: '#2c2822', 'stroke-width': 12 }));
dial.appendChild(make('path', { d: arcPath(0, 5.8, R + 18), fill: 'none', stroke: '#4a7d59', 'stroke-width': 12 }));
dial.appendChild(make('path', { d: arcPath(5.8, 6.8, R + 18), fill: 'none', stroke: '#e0a63c', 'stroke-width': 12 }));
dial.appendChild(make('path', { d: arcPath(6.8, MAX_VALUE, R + 18), fill: 'none', stroke: '#d43e2a', 'stroke-width': 12 }));

for (let i = 0; i <= MAX_VALUE * 4; i++) {
  const value = i / 4;
  const major = i % 4 === 0;
  const [x0, y0] = pointAt(value, R);
  const [x1, y1] = pointAt(value, major ? R - 18 : R - 9);
  dial.appendChild(make('line', {
    x1: x0.toFixed(2), y1: y0.toFixed(2), x2: x1.toFixed(2), y2: y1.toFixed(2),
    stroke: major ? '#f2ead8' : 'rgba(242, 234, 216, 0.5)', 'stroke-width': major ? 3 : 1.5,
  }));
  if (major) {
    const [tx, ty] = pointAt(value, R - 38);
    const label = make('text', {
      x: tx.toFixed(2), y: ty.toFixed(2), 'text-anchor': 'middle', 'dominant-baseline': 'central',
      fill: '#f2ead8', style: 'font: 600 17px ui-monospace, SFMono-Regular, Menlo, monospace;',
    });
    label.textContent = String(value);
    dial.appendChild(label);
  }
}

const needle = make('g', {});
needle.appendChild(make('polygon', { points: `${CX},${CY - R + 14} ${CX - 10},${CY + 20} ${CX + 10},${CY + 20}`, fill: '#ff4430' }));
needle.appendChild(make('circle', { cx: CX, cy: CY, r: 15, fill: '#14110c' }));
needle.appendChild(make('circle', { cx: CX, cy: CY, r: 6, fill: '#e8b04b' }));
dial.appendChild(needle);
gsap.set(needle, { svgOrigin: `${CX} ${CY}`, rotation: START_ANGLE });

const peakMark = make('g', {});
peakMark.appendChild(make('path', { d: 'M -7 0 L 7 0 L 0 11 Z', fill: '#f2ead8' }));
peakMark.setAttribute('opacity', '0');
dial.appendChild(peakMark);
const setPeak = (v) => {
  const [x, y] = pointAt(v, R + 30);
  peakMark.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${angleAt(v).toFixed(2)})`);
};
setPeak(0);

const group = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

let running = false;
let peak = 0;
let runs = 0;
let shown = 0;

const apply = (v) => {
  shown = v;
  gsap.set(needle, { rotation: angleAt(v) });
  valueEl.textContent = v.toFixed(2);
  if (v > peak) {
    peak = v;
    setPeak(v);
  }
};

function record(target) {
  runs += 1;
  runsEl.textContent = String(runs).padStart(2, '0');
  peakEl.textContent = `${group(Math.round(target * 1000))} rpm`;
  const li = document.createElement('li');
  li.className = 'new';
  const name = document.createElement('span');
  name.textContent = `Run ${String(runs).padStart(2, '0')} — pass`;
  const val = document.createElement('b');
  val.textContent = `${group(Math.round(target * 1000))} rpm`;
  li.append(name, val);
  logEl.prepend(li);
  gsap.fromTo(li, { autoAlpha: 0, y: -8 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out' });
  [...logEl.querySelectorAll('li')].forEach((item, i) => {
    if (i > 0) item.classList.remove('new');
  });
  while (logEl.children.length > 5) logEl.lastElementChild.remove();
  gsap.fromTo(runsEl, { scale: 1.3 }, { scale: 1, duration: 0.3, ease: 'power2.out' });
  peakMark.setAttribute('opacity', '1');
}

function run() {
  if (running) return;
  running = true;
  peak = 0;
  peakMark.setAttribute('opacity', '0');
  const target = Math.round(gsap.utils.random(2.6, 7.6) * 100) / 100;
  apply(0);
  const state = { v: 0 };
  const trace = () => apply(state.v);
  gsap.timeline({ onComplete: () => { running = false; record(target); } })
    .to(state, { v: target, duration: SWEEP_TIME, ease: 'power2.inOut', onUpdate: trace })
    .to(state, { v: Math.min(MAX_VALUE, target + OVERSHOOT), duration: 0.2, ease: 'power1.out', onUpdate: trace })
    .to(state, { v: target, duration: SETTLE_TIME, ease: 'power2.inOut', onUpdate: trace });
}

runBtn.addEventListener('click', run);
