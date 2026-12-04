/**
 * Semicircular gauge meter.
 *
 * A speedometer-style half dial: clicking re-probes the node and the needle plus the value
 * arc sweep together to the new target over a little over two seconds while the digital
 * readout counts along and the status chip re-colours as the load crosses each zone. Between
 * probes the needle keeps a small load jitter so the instrument always feels live.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CX = 160; // dial centre in the viewBox
const CY = 172;
const SWEEP_TIME = 2.4; // seconds for a probe to sweep to its target
const EASE = 'power2.inOut';
const HEART_AMP = 0.7; // percent points of idle jitter around the target
const ZONES = [
  { upTo: 0.6, label: 'Nominal', color: '#3ecf8e', bg: 'rgba(62, 207, 142, 0.14)' },
  { upTo: 0.85, label: 'Elevated', color: '#f2a93b', bg: 'rgba(242, 169, 59, 0.14)' },
  { upTo: 1.01, label: 'Critical', color: '#ef6b4a', bg: 'rgba(239, 107, 74, 0.15)' },
];
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const gauge = document.querySelector('[data-gauge]');
const prog = document.querySelector('[data-prog]');
const needle = document.querySelector('[data-needle]');
const ticksGroup = document.querySelector('[data-ticks]');
const zonesGroup = document.querySelector('[data-zones]');
const valEl = document.querySelector('[data-val]');
const subEl = document.querySelector('[data-sub]');
const chip = document.querySelector('[data-status]');

// angleToXY uses screen space: value 0 points left, 1 points right, over the top.
const angleToXY = (r, p) => {
  const a = ((180 - p * 180) * Math.PI) / 180;
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)];
};

// Zone strip and ticks are built once.
[
  [0, 0.6, '#3ecf8e'],
  [0.6, 0.85, '#f2a93b'],
  [0.85, 1, '#ef6b4a'],
].forEach(([p0, p1, color]) => {
  const [x0, y0] = angleToXY(88, p0);
  const [x1, y1] = angleToXY(88, p1);
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', `M ${x0} ${y0} A 88 88 0 0 1 ${x1} ${y1}`);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', color);
  path.setAttribute('stroke-width', '5');
  path.setAttribute('opacity', '0.55');
  zonesGroup.appendChild(path);
});

for (let i = 0; i <= 20; i++) {
  const p = i / 20;
  const major = i % 5 === 0;
  const [x0, y0] = angleToXY(118, p);
  const [x1, y1] = angleToXY(major ? 126 : 122, p);
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', x0);
  line.setAttribute('y1', y0);
  line.setAttribute('x2', x1);
  line.setAttribute('y2', y1);
  line.setAttribute('stroke', major ? '#5d6879' : '#39414d');
  line.setAttribute('stroke-width', major ? '2' : '1');
  ticksGroup.appendChild(line);
  if (major) {
    const [tx, ty] = angleToXY(136, p);
    const text = document.createElementNS(SVG_NS, 'text');
    text.setAttribute('x', tx);
    text.setAttribute('y', ty + 3);
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace');
    text.setAttribute('font-size', '10');
    text.setAttribute('fill', '#5d6879');
    text.textContent = String(p * 100);
    ticksGroup.appendChild(text);
  }
}

const L = prog.getTotalLength();
prog.setAttribute('stroke-dasharray', String(L));
prog.setAttribute('stroke-dashoffset', String(L));

let zoneIndex = -1;
let target = 58;
let sweeping = true;
let heartT0 = performance.now();
const state = { p: 0.04 };

function apply(raw) {
  const p = Math.min(1, Math.max(0, raw));
  prog.setAttribute('stroke-dashoffset', String(L * (1 - p)));
  gsap.set(needle, { rotation: p * 180, svgOrigin: '160 172' });
  valEl.textContent = (p * 100).toFixed(1);
  subEl.textContent = `target ${Math.round(target)}% · sm_90 · ${Math.round(118 + p * 164)} W`;
  const zi = ZONES.findIndex((zone) => p < zone.upTo);
  if (zi !== zoneIndex) {
    zoneIndex = zi;
    chip.textContent = ZONES[zi].label;
    chip.style.color = ZONES[zi].color;
    chip.style.background = ZONES[zi].bg;
    chip.style.borderColor = ZONES[zi].color;
    gsap.fromTo(chip, { autoAlpha: 0.35 }, { autoAlpha: 1, duration: 0.5, overwrite: true });
  }
}

apply(state.p);
gsap.to(state, {
  p: target / 100,
  duration: 1.7,
  ease: 'power2.inOut',
  delay: 0.3,
  overwrite: true,
  onUpdate: () => apply(state.p),
  onComplete: () => {
    sweeping = false;
    heartT0 = performance.now();
  },
});

function probe() {
  target = Math.round(14 + Math.random() * 84);
  sweeping = true;
  gsap.to(state, {
    p: target / 100,
    duration: SWEEP_TIME,
    ease: EASE,
    overwrite: true,
    onUpdate: () => apply(state.p),
    onComplete: () => {
      sweeping = false;
      heartT0 = performance.now();
    },
  });
}

gauge.addEventListener('click', probe);

function frame(now) {
  if (!sweeping) {
    const t = (now - heartT0) / 1000;
    const jitter = Math.sin(t * 5.4) * HEART_AMP + Math.sin(t * 2.3 + 1.2) * HEART_AMP * 0.6;
    apply((target + jitter) / 100);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
