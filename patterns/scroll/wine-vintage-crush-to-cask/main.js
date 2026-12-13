/**
 * A vintage in five scroll-driven scenes. One scrubbed value — page progress —
 * selects the stage and each stage's local progress; every drawing change is a
 * pure function of those two numbers, so the gate's stops land on settled states.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the scenes lag behind the scroll
const WINDOWS = [
  [0, 0.2], // the crush
  [0.2, 0.45], // cap of skins
  [0.45, 0.68], // the press
  [0.68, 0.86], // angels' share
  [0.86, 1], // the corker
];
const FEATHER = 0.02; // crossfade width at each stage's edges
// ---------------------------------------------------------------------------------------------

const SVGNS = 'http://www.w3.org/2000/svg';
const el = (name, attrs) => {
  const node = document.createElementNS(SVGNS, name);
  for (const key in attrs) node.setAttribute(key, attrs[key]);
  return node;
};
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);

const scenes = [0, 1, 2, 3, 4].map((i) => document.querySelector(`[data-scene="${i}"]`));
const copies = [0, 1, 2, 3, 4].map((i) => document.querySelector(`[data-copy="${i}"]`));
const rails = [0, 1, 2, 3, 4].map((i) => document.querySelector(`[data-rail="${i}"]`));
const tallies = [0, 1, 2, 3, 4].map((i) => document.querySelector(`[data-tally="${i}"]`));
const numEl = document.querySelector('[data-num]');

// Generated particles.
const GRAPE = ['#571a2e', '#7d2a42', '#471224'];
const streamGroup = document.querySelector('[data-stream]');
const STREAM_X0 = [250, 262, 276, 288, 300, 312, 318, 306, 294, 282, 270, 258];
const streamDots = Array.from({ length: 12 }, (_, i) => {
  const dot = el('circle', {
    cx: STREAM_X0[i].toFixed(1),
    cy: 156,
    r: 6 + (i % 3) * 2,
    fill: GRAPE[i % 3],
  });
  streamGroup.appendChild(dot);
  return dot;
});
const drips = Array.from({ length: 3 }, (_, i) => {
  const dot = el('circle', { cx: 366 + i * 8, cy: 436, r: 3, fill: '#7c2237' });
  document.querySelector('[data-drips]').appendChild(dot);
  return dot;
});
const foam = Array.from({ length: 20 }, (_, i) => {
  const puff = el('circle', {
    cx: (290 + i * 11.3).toFixed(1),
    cy: 226,
    r: (8 + (5 * ((i * 37) % 7)) / 7).toFixed(1),
    fill: '#e9dcc3',
    opacity: 0.95,
  });
  document.querySelector('[data-foam]').appendChild(puff);
  return puff;
});
const bubbles = Array.from({ length: 6 }, (_, i) => {
  const ring = el('circle', { cx: 300 + i * 32, cy: 200, r: 2.5 + (i % 3) });
  document.querySelector('[data-bubbles]').appendChild(ring);
  return ring;
});
const drops3 = Array.from({ length: 3 }, (_, i) => {
  const dot = el('circle', { cx: 534, cy: 422, r: 3, fill: '#7c2237' });
  document.querySelector('[data-drops3]').appendChild(dot);
  return dot;
});
const minisGroup = document.querySelector('[data-minis]');
[560, 625, 690].forEach((x) => {
  const g = el('g', { transform: `translate(${x},548)` });
  g.appendChild(el('use', { href: '#miniPath', fill: '#1a241d', stroke: '#3d4a3c', 'stroke-width': 1.5 }));
  g.appendChild(el('rect', { x: -10, y: -172, width: 20, height: 16, rx: 3, fill: '#6b1a2e' }));
  g.appendChild(el('rect', { x: -16, y: -70, width: 32, height: 34, fill: '#ece2cd' }));
  minisGroup.appendChild(g);
});

const bin = document.querySelector('[data-bin]');
const rollerA = document.querySelector('[data-roller-a]');
const rollerB = document.querySelector('[data-roller-b]');
const mound = document.querySelector('[data-mound]');
const pool1 = document.querySelector('[data-pool1]');
const tempEl = document.querySelector('[data-temp]');
const rod = document.querySelector('[data-rod]');
const piston = document.querySelector('[data-piston]');
const cake = document.querySelector('[data-cake]');
const pool3 = document.querySelector('[data-pool3]');
const liq1 = document.querySelector('[data-liq1]');
const liq2 = document.querySelector('[data-liq2]');
const angels = document.querySelector('[data-angels]');
const cork = document.querySelector('[data-cork]');

function stageCrush(local) {
  const tilt = -6 - 30 * Math.min(1, local * 1.5);
  bin.setAttribute('transform', `rotate(${tilt.toFixed(1)} 150 190)`);
  rollerA.setAttribute('transform', `rotate(${(local * 230).toFixed(1)} 346 366)`);
  rollerB.setAttribute('transform', `rotate(${(-local * 230).toFixed(1)} 428 366)`);
  mound.setAttribute('rx', (40 + 34 * local).toFixed(1));
  pool1.setAttribute('y', (542 - 20 * local).toFixed(1));
  pool1.setAttribute('height', (20 * local).toFixed(1));
  streamDots.forEach((dot, i) => {
    const fall = ((local * 260 + i * 26) % 170) / 170;
    dot.setAttribute('cy', (156 + fall * 170).toFixed(1));
    // The stream funnels into the hopper mouth as it falls.
    dot.setAttribute('cx', (STREAM_X0[i] + (345 - STREAM_X0[i]) * fall).toFixed(1));
  });
  drips.forEach((dot, i) => {
    dot.setAttribute('cy', (436 + ((local * 220 + i * 25) % 76)).toFixed(1));
  });
}

function stageFerment(local) {
  const baseY = 232 - local * 26;
  foam.forEach((puff, i) => {
    puff.setAttribute('cy', (baseY - 5 - 3 * Math.sin(local * 9 + i * 2.1)).toFixed(1));
  });
  bubbles.forEach((ring, i) => {
    ring.setAttribute('cy', (208 - ((local * 130 + i * 28) % 110)).toFixed(1));
    ring.setAttribute('opacity', (0.7 * Math.min(1, local * 3)).toFixed(2));
  });
  tempEl.textContent = `${(12.5 + 11.5 * local).toFixed(1)}°C`;
}

function stagePress(local) {
  const pistonY = 208 + local * 150;
  rod.setAttribute('y', 96);
  rod.setAttribute('height', (pistonY - 96).toFixed(1));
  piston.setAttribute('y', pistonY.toFixed(1));
  cake.setAttribute('y', (pistonY + 16).toFixed(1));
  cake.setAttribute('height', Math.max(14, 404 - pistonY - 16).toFixed(1));
  pool3.setAttribute('y', (506 - 34 * local).toFixed(1));
  pool3.setAttribute('height', (34 * local).toFixed(1));
  drops3.forEach((dot, i) => {
    const t = (local * 160 + i * 33) % 1;
    dot.setAttribute('cx', (534 + 26 * t).toFixed(1));
    dot.setAttribute('cy', (422 + 48 * t).toFixed(1));
  });
}

function stageBarrels(local) {
  const level1 = 0.86 - 0.12 * smooth(clamp01((local - 0.6) / 0.4));
  const y1 = 418 - 190 * level1;
  liq1.setAttribute('y', y1.toFixed(1));
  liq1.setAttribute('height', (428 - y1).toFixed(1));
  const level2 = 0.2 + 0.55 * local;
  const y2 = 418 - 190 * level2;
  liq2.setAttribute('y', y2.toFixed(1));
  liq2.setAttribute('height', (428 - y2).toFixed(1));
  angels.setAttribute('opacity', (0.85 * smooth(clamp01((local - 0.55) / 0.45))).toFixed(2));
  angels.setAttribute('transform', `translate(0 ${(-16 * local).toFixed(1)})`);
}

function stageCorker(local) {
  cork.setAttribute('y', (112 + local * 58).toFixed(1));
}

const stageUpdates = [stageCrush, stageFerment, stagePress, stageBarrels, stageCorker];
let railState = '';

function draw(p) {
  let active = WINDOWS.length - 1;
  for (let i = 0; i < WINDOWS.length; i++) {
    if (p < WINDOWS[i][1]) {
      active = i;
      break;
    }
  }

  scenes.forEach((scene, i) => {
    const [a, b] = WINDOWS[i];
    const local = clamp01((p - a) / (b - a));
    const fadeIn = i === 0 ? 1 : clamp01((p - a) / FEATHER);
    const fadeOut = i === scenes.length - 1 ? 1 : 1 - clamp01((p - (b - FEATHER)) / FEATHER);
    const vis = fadeIn * fadeOut;
    scene.setAttribute('opacity', vis.toFixed(3));
    scene.setAttribute('transform', `translate(0 ${((1 - fadeIn) * 26).toFixed(1)})`);
    copies[i].style.opacity = vis.toFixed(3);
    copies[i].style.transform = `translateY(${((1 - fadeIn) * 14).toFixed(1)}px)`;
    stageUpdates[i](local);
  });

  let state = '';
  rails.forEach((li, i) => {
    const done = p >= WINDOWS[i][1] - 0.004;
    const on = i === active && !done;
    li.classList.toggle('done', done);
    li.classList.toggle('on', on);
    state += done ? 'd' : on ? 'o' : '-';
    tallies[i].setAttribute('opacity', done ? 1 : 0.15);
  });
  if (state !== railState) {
    railState = state;
    numEl.textContent = String(active + 1);
  }
}

draw(0);

const clock = { p: 0 };
gsap.to(clock, {
  p: 1,
  ease: 'none',
  duration: 1,
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => draw(clock.p),
});
