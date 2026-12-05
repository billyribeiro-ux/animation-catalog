/**
 * Modular synthesizer: a pinned rack where scroll scrubs the signal path — patch cables
 * draw themselves between modules, a signal pulse travels each one, knobs turn through
 * their sweeps and each module lights as the signal reaches it, ending on a live scope.
 * All positions are pure functions of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the rack lags behind the scroll
const PIN_END = '+=340%'; // scroll length of the pinned patch
const RACK_W = 940; // logical rack width, also the SVG coordinate space
const RACK_H = 470; // logical rack height
// ---------------------------------------------------------------------------------------------

const MODULES = [
  // name, x, y, w, h, [progress window when the signal is inside]
  { name: 'OSC', x: 24, y: 44, w: 210, h: 200, win: [0.0, 0.2] },
  { name: 'FILTER', x: 24, y: 268, w: 210, h: 178, win: [0.18, 0.45] },
  { name: 'ENV', x: 288, y: 44, w: 210, h: 200, win: [0.42, 0.64] },
  { name: 'VCA', x: 288, y: 268, w: 210, h: 178, win: [0.6, 0.8] },
  { name: 'OUT', x: 552, y: 44, w: 364, h: 402, win: [0.76, 1.01] },
];
const CABLES = [
  // x1, y1, x2, y2, color, [draw window in progress]
  [234, 150, 130, 268, '#ff7a3d', [0.05, 0.18]],
  [234, 360, 288, 150, '#3fd2bd', [0.26, 0.4]],
  [498, 110, 288, 330, '#ffd24a', [0.47, 0.6]],
  [498, 360, 552, 240, '#e8ecf4', [0.66, 0.78]],
];
const KNOBS = [
  // module index, x, y, label, [window], from°, to°
  [0, 74, 120, 'TUNE', [0.01, 0.12], -120, 30],
  [0, 160, 120, 'WAVE', [0.05, 0.17], -135, 45],
  [1, 74, 360, 'CUTOFF', [0.2, 0.36], -135, 45],
  [1, 160, 360, 'RES', [0.25, 0.41], -60, 60],
  [2, 340, 120, 'ATTACK', [0.44, 0.54], -100, 80],
  [2, 426, 120, 'DECAY', [0.49, 0.59], -135, 20],
  [3, 340, 360, 'LEVEL', [0.62, 0.72], -135, 10],
  [4, 856, 120, 'MASTER', [0.8, 0.92], -100, 40],
];

const stageEl = document.querySelector('[data-stage]');
const rack = document.querySelector('[data-rack]');
const patchSvg = document.querySelector('[data-patch]');
const statusOut = document.querySelector('[data-status]');
const chainRow = document.querySelector('[data-chain]');
const NS = 'http://www.w3.org/2000/svg';

const moduleEls = MODULES.map((m) => {
  const el = document.createElement('div');
  el.className = 'module';
  el.style.cssText = `left:${m.x}px;top:${m.y}px;width:${m.w}px;height:${m.h}px`;
  el.innerHTML = `<span class="mname">${m.name}</span><span class="led"></span>`;
  rack.appendChild(el);
  return el;
});

const knobEls = KNOBS.map(([mi, x, y, label]) => {
  const el = document.createElement('div');
  el.className = 'knob';
  el.style.left = `${x - MODULES[mi].x}px`;
  el.style.top = `${y - MODULES[mi].y}px`;
  moduleEls[mi].appendChild(el);
  const lab = document.createElement('span');
  lab.className = 'klabel';
  lab.textContent = label;
  lab.style.left = `${x - MODULES[mi].x}px`;
  lab.style.top = `${y - MODULES[mi].y + 30}px`;
  moduleEls[mi].appendChild(lab);
  return el;
});

// Scope and VU live in the OUT module.
const scope = document.createElement('canvas');
scope.className = 'scope';
scope.width = 640;
scope.height = 320;
scope.style.cssText = 'left:36px;top:64px;width:292px;height:146px';
moduleEls[4].appendChild(scope);
const scopeCtx = scope.getContext('2d');

const vu = document.createElement('div');
vu.className = 'vu';
vu.style.cssText = 'left:36px;bottom:26px;height:110px';
moduleEls[4].appendChild(vu);
const vuBars = [];
for (let i = 0; i < 16; i++) {
  const bar = document.createElement('i');
  bar.style.height = '6px';
  vu.appendChild(bar);
  vuBars.push(bar);
}

// Build the four cables as sagging beziers with a signal dot on each.
const cableEls = CABLES.map(([x1, y1, x2, y2, color]) => {
  const path = document.createElementNS(NS, 'path');
  const dx = (x2 - x1) * 0.42;
  const sag = Math.max(36, Math.abs(y2 - y1) * 0.4 + 30);
  path.setAttribute('d', `M ${x1} ${y1} C ${x1 + dx} ${y1 + sag}, ${x2 - dx} ${y2 + sag}, ${x2} ${y2}`);
  path.setAttribute('stroke', color);
  path.setAttribute('stroke-width', '5');
  patchSvg.appendChild(path);
  const dot = document.createElementNS(NS, 'circle');
  dot.setAttribute('r', '6');
  dot.setAttribute('fill', color);
  patchSvg.appendChild(dot);
  return { path, dot, len: path.getTotalLength() };
});

const STAGES = ['OSC', 'FILTER', 'ENV', 'VCA', 'OUT'];
STAGES.forEach((name, i) => {
  const span = document.createElement('span');
  span.textContent = name;
  chainRow.appendChild(span);
  if (i < STAGES.length - 1) {
    const arrow = document.createElement('i');
    arrow.textContent = '→';
    chainRow.appendChild(arrow);
  }
});
const chainStages = [...chainRow.querySelectorAll('span')];

function fit() {
  const scale = Math.min((stageEl.clientWidth * 0.92) / RACK_W, (stageEl.clientHeight * 0.62) / RACK_H, 1.05);
  rack.style.transform = `scale(${scale.toFixed(3)})`;
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));

function update(mp) {
  cableEls.forEach((cable, i) => {
    const [x1, y1, x2, y2, color, [a, b]] = CABLES[i];
    const t = clamp01((mp - a) / (b - a));
    cable.path.style.strokeDasharray = String(cable.len);
    cable.path.style.strokeDashoffset = String(cable.len * (1 - t));
    cable.path.style.opacity = t > 0 ? '0.9' : '0';
    if (t > 0 && t < 1) {
      const point = cable.path.getPointAtLength(cable.len * t);
      cable.dot.setAttribute('cx', point.x);
      cable.dot.setAttribute('cy', point.y);
      cable.dot.setAttribute('opacity', '1');
    } else {
      cable.dot.setAttribute('opacity', '0');
    }
  });

  KNOBS.forEach(([mi, x, y, label, [a, b], from, to], i) => {
    const t = clamp01((mp - a) / (b - a));
    knobEls[i].style.transform = `rotate(${(from + (to - from) * t).toFixed(1)}deg)`;
  });

  MODULES.forEach((m, i) => moduleEls[i].classList.toggle('active', mp >= m.win[0]));
  chainStages.forEach((span, i) => span.classList.toggle('lit', mp >= MODULES[i].win[0]));
  statusOut.textContent = mp > 0.9 ? 'SIGNAL LIVE' : mp > 0.3 ? 'ROUTING' : 'OSC COLD';

  // Scope: a flat trace until the signal arrives, then a growing waveform.
  const amp = clamp01((mp - 0.78) / 0.17);
  const w = scope.width;
  const h = scope.height;
  scopeCtx.clearRect(0, 0, w, h);
  scopeCtx.strokeStyle = 'rgba(94, 234, 122, 0.14)';
  scopeCtx.lineWidth = 2;
  for (let gy = 1; gy < 4; gy++) {
    scopeCtx.beginPath();
    scopeCtx.moveTo(0, (h * gy) / 4);
    scopeCtx.lineTo(w, (h * gy) / 4);
    scopeCtx.stroke();
  }
  scopeCtx.strokeStyle = '#5eea7a';
  scopeCtx.lineWidth = 5;
  scopeCtx.beginPath();
  for (let x = 0; x <= w; x += 8) {
    const y = h / 2 + Math.sin(x * 0.028 + mp * 24) * (h * 0.36) * amp * (0.6 + 0.4 * Math.sin(x * 0.011 + 2));
    if (x === 0) scopeCtx.moveTo(x, y);
    else scopeCtx.lineTo(x, y);
  }
  scopeCtx.stroke();

  const level = clamp01((mp - 0.8) / 0.18);
  vuBars.forEach((bar, i) => {
    const lift = level * (0.4 + 0.6 * Math.abs(Math.sin(mp * 21 + i * 1.7)));
    const height = Math.max(6, Math.round(lift * 106));
    bar.style.height = `${height}px`;
    bar.classList.toggle('hot', lift > 0.72);
  });
}

let progress = 0;
ScrollTrigger.create({
  trigger: stageEl,
  start: 'top top',
  end: PIN_END,
  pin: true,
  scrub: SCRUB,
  onUpdate(self) {
    progress = self.progress;
    update(progress);
  },
});

fit();
update(0);
window.addEventListener('resize', () => {
  fit();
  update(progress);
});
