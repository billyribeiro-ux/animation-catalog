/**
 * Draggable era timeline. The ruler is generated from a year range and a px-per-year scale:
 * decade ticks, half-decade minors and the era blocks are laid out on one wide strip with
 * half a viewport of padding at each end, so the first and last years can travel under the
 * fixed centre needle. A pointer drag moves the strip through a light lerp; the year and era
 * under the needle are read straight off the strip's position. On release, the sampled
 * velocity carries momentum and the strip coasts to a stop rounded to the nearest decade.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const START_YEAR = 1890; // first year on the ruler
const END_YEAR = 2020; // last year on the ruler
const PX_PER_YEAR = 26; // horizontal scale of the ruler
const DRAG_LAG = 0.28; // share of the remaining pointer distance covered per frame
const MOMENTUM_MS = 200; // px of coast per (px/ms) of release velocity
const COAST_DURATION = 1.1; // seconds of the coast-to-decade tween
const ERAS = [
  { name: 'Foundations', from: 1890, to: 1924, copy: 'A bench, two lathes and the river trade. Everything the firm still makes began as a repair for the mill.' },
  { name: 'Avant-garde', from: 1925, to: 1949, copy: 'Bent steel and tubular chairs. The first printed catalogue leaves the valley and never quite returns.' },
  { name: 'Reconstruction', from: 1950, to: 1979, copy: 'The workshop reopens. Commissions for public halls put forty names on the payroll.' },
  { name: 'Digital dawn', from: 1980, to: 2009, copy: 'The routing machine arrives; drawings move from paper to screen without losing the hand.' },
  { name: 'Networks', from: 2010, to: 2020, copy: 'A studio of forty shipping to three continents, still closing for the county show.' },
];
// ---------------------------------------------------------------------------------------------

const view = document.querySelector('[data-view]');
const strip = document.querySelector('[data-strip]');
const yearOut = document.querySelector('[data-year]');
const eraOut = document.querySelector('[data-era]');
const eraBig = document.querySelector('[data-era-big]');
const eraRange = document.querySelector('[data-era-range]');

const YEARS = END_YEAR - START_YEAR;
const TRAVEL = YEARS * PX_PER_YEAR; // px from the first to the last year
const DECADE = PX_PER_YEAR * 10;

// Lay out the ruler: ticks, decade labels and era blocks, all positioned from the year scale.
const rulerItems = [];
for (let year = START_YEAR; year <= END_YEAR; year += 5) {
  const tick = document.createElement('div');
  const major = year % 10 === 0;
  tick.className = major ? 'tick major' : 'tick minor';
  if (major) {
    const label = document.createElement('label');
    label.textContent = year;
    tick.appendChild(label);
  }
  strip.appendChild(tick);
  rulerItems.push({ el: tick, offset: (year - START_YEAR) * PX_PER_YEAR });
}
ERAS.forEach((era) => {
  const block = document.createElement('article');
  block.className = 'era';
  block.innerHTML = `<span class="range">${era.from} — ${era.to}</span><h2>${era.name}</h2><p>${era.copy}</p>`;
  strip.appendChild(block);
  rulerItems.push({ el: block, offset: (era.from - START_YEAR) * PX_PER_YEAR });
});

let pad = 0;

function layout() {
  // Half a viewport of padding at each end keeps the end years reachable by the needle.
  pad = view.clientWidth / 2;
  strip.style.width = `${view.clientWidth + TRAVEL}px`;
  rulerItems.forEach((item) => {
    item.el.style.left = `${pad + item.offset}px`;
  });
}

const pos = { x: 0 };
let dragging = false;
let pointerStart = 0;
let posStart = 0;
let target = 0;
let lastX = 0;
let lastT = 0;
let velocity = 0;
let tween = null;

function apply() {
  gsap.set(strip, { x: pos.x });
  // The needle sits at the centre of the viewport; with the half-viewport padding, the year
  // under it is simply the start year shifted by the strip's travel.
  const year = Math.round(gsap.utils.clamp(START_YEAR, END_YEAR, START_YEAR - pos.x / PX_PER_YEAR));
  yearOut.textContent = year;
  const era = ERAS.find((candidate) => year >= candidate.from && year <= candidate.to) || ERAS[ERAS.length - 1];
  eraOut.textContent = era.name;
  eraBig.textContent = era.name;
  eraRange.textContent = `${era.from} — ${era.to}`;
}

view.addEventListener('pointerdown', (event) => {
  dragging = true;
  if (tween) {
    tween.kill();
    tween = null;
  }
  pointerStart = event.clientX;
  posStart = pos.x;
  target = pos.x;
  lastX = event.clientX;
  lastT = performance.now();
  velocity = 0;
  view.setPointerCapture(event.pointerId);
  view.classList.add('is-grabbing');
});

view.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const now = performance.now();
  const dt = Math.max(1, now - lastT);
  velocity = velocity * 0.7 + ((event.clientX - lastX) / dt) * 0.3;
  lastX = event.clientX;
  lastT = now;
  target = gsap.utils.clamp(-TRAVEL, 0, posStart + (event.clientX - pointerStart));
});

function release() {
  if (!dragging) return;
  dragging = false;
  view.classList.remove('is-grabbing');
  const projected = pos.x + velocity * MOMENTUM_MS;
  const decadeX = Math.round(-projected / DECADE) * DECADE;
  tween = gsap.to(pos, { x: -gsap.utils.clamp(0, TRAVEL, decadeX), duration: COAST_DURATION, ease: 'power3.out', onComplete: () => (tween = null) });
}

view.addEventListener('pointerup', release);
view.addEventListener('pointercancel', release);

layout();
apply();
window.addEventListener('resize', () => {
  layout();
  apply();
});

gsap.ticker.add(() => {
  if (dragging) pos.x += (target - pos.x) * DRAG_LAG;
  apply();
});
