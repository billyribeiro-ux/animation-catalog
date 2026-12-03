/**
 * Typographic scale ladder: a single variable-font headline climbs smoothly from a tracked-out
 * micro-caption to a poster-sized stretched display mark across a pinned scroll track while
 * Swiss editorial grid hairlines subdivide progressively underneath.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the typographic scale lags behind scroll
const MIN_PX = 16; // micro-caption starting font size in px
const MAX_PX = 224; // poster-sized display font size in px (fits 1280px cleanly)
const MIN_WEIGHT = 450; // starting variable weight
const MAX_WEIGHT = 860; // poster variable weight
const MIN_WIDTH = 90; // starting Mona Sans font-stretch percentage
const MAX_WIDTH = 122; // poster Mona Sans font-stretch percentage
const NOTES = [
  'Micro-caption scale sits inside a coarse two-column Swiss grid with wide letter-spacing.',
  'Subhead proportion tightens tracking as secondary quarter-grid hairlines divide the sheet.',
  'Poster display locks into an eight-column modular matrix at full extended weight.',
];
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const gCoarse = document.querySelector('[data-grid-coarse]');
const gMid = document.querySelector('[data-grid-mid]');
const gFine = document.querySelector('[data-grid-fine]');
const gCrosses = document.querySelector('[data-grid-crosses]');

const headline = document.querySelector('[data-headline]');
const boxTag = document.querySelector('[data-box-tag]');
const gridLabel = document.querySelector('[data-grid-label]');
const subNote = document.querySelector('[data-sub-note]');
const sizeVal = document.querySelector('[data-size-val]');
const wtVal = document.querySelector('[data-wt-val]');
const wdthVal = document.querySelector('[data-wdth-val]');
const divVal = document.querySelector('[data-div-val]');
const rungs = [...document.querySelectorAll('[data-rung]')];

function populateGrid(group, cols, rows, stroke, width) {
  for (let c = 1; c < cols; c++) {
    const x = (c / cols) * 1280;
    const line = document.createElementNS(NS, 'line');
    line.setAttribute('x1', x.toFixed(1));
    line.setAttribute('y1', '0');
    line.setAttribute('x2', x.toFixed(1));
    line.setAttribute('y2', '720');
    line.setAttribute('stroke', stroke);
    line.setAttribute('stroke-width', String(width));
    group.appendChild(line);
  }
  for (let r = 1; r < rows; r++) {
    const y = (r / rows) * 720;
    const line = document.createElementNS(NS, 'line');
    line.setAttribute('x1', '0');
    line.setAttribute('y1', y.toFixed(1));
    line.setAttribute('x2', '1280');
    line.setAttribute('y2', y.toFixed(1));
    line.setAttribute('stroke', stroke);
    line.setAttribute('stroke-width', String(width));
    group.appendChild(line);
  }
}

// Three nested subdivision levels: 2x2 -> 4x4 -> 8x8 + vermilion registration crosses.
populateGrid(gCoarse, 2, 2, 'rgba(18, 18, 16, 0.16)', 1.2);
populateGrid(gMid, 4, 4, 'rgba(214, 54, 31, 0.24)', 1);
populateGrid(gFine, 8, 8, 'rgba(18, 18, 16, 0.14)', 0.85);

for (let c = 1; c < 8; c++) {
  for (let r = 1; r < 8; r++) {
    if (c % 2 !== 0 && r % 2 !== 0) continue;
    const x = (c / 8) * 1280;
    const y = (r / 8) * 720;
    const h = document.createElementNS(NS, 'line');
    h.setAttribute('x1', (x - 5).toFixed(1));
    h.setAttribute('y1', y.toFixed(1));
    h.setAttribute('x2', (x + 5).toFixed(1));
    h.setAttribute('y2', y.toFixed(1));
    h.setAttribute('stroke', '#d6361f');
    h.setAttribute('stroke-width', '1.2');
    const v = document.createElementNS(NS, 'line');
    v.setAttribute('x1', x.toFixed(1));
    v.setAttribute('y1', (y - 5).toFixed(1));
    v.setAttribute('x2', x.toFixed(1));
    v.setAttribute('y2', (y + 5).toFixed(1));
    v.setAttribute('stroke', '#d6361f');
    v.setAttribute('stroke-width', '1.2');
    gCrosses.append(h, v);
  }
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const mix = (a, b, t) => a + (b - a) * t;

function render(progress) {
  // Exponential modular scale curve feels natural from 16px to poster size.
  const px = MIN_PX * Math.pow(MAX_PX / MIN_PX, progress);
  const weight = Math.round(mix(MIN_WEIGHT, MAX_WEIGHT, progress));
  const stretch = Math.round(mix(MIN_WIDTH, MAX_WIDTH, progress));
  const tracking = mix(0.22, -0.045, progress);

  headline.style.fontSize = `${px.toFixed(1)}px`;
  headline.style.fontWeight = String(weight);
  headline.style.fontStretch = `${stretch}%`;
  headline.style.letterSpacing = `${tracking.toFixed(3)}em`;

  // Subdivide grid hairlines progressively as scale rises.
  const midAlpha = clamp01((progress - 0.16) / 0.32);
  const fineAlpha = clamp01((progress - 0.52) / 0.34);
  gMid.setAttribute('opacity', midAlpha.toFixed(3));
  gFine.setAttribute('opacity', fineAlpha.toFixed(3));
  gCrosses.setAttribute('opacity', (0.2 + fineAlpha * 0.7).toFixed(3));

  const gridStage = progress < 0.32 ? '02 × 02' : progress < 0.68 ? '04 × 04' : '08 × 08';
  const tierLabel = progress < 0.32 ? 'MICRO CAPTION' : progress < 0.68 ? 'EDITORIAL SUBHEAD' : 'POSTER DISPLAY';
  gridLabel.textContent = `GRID ${gridStage} · ${tierLabel}`;
  boxTag.textContent = `${px.toFixed(1)} PX / WT ${weight} / WDTH ${stretch}%`;
  sizeVal.textContent = `${px.toFixed(1)} px`;
  wtVal.textContent = String(weight);
  wdthVal.textContent = `${String(stretch).padStart(3, '0')}%`;
  divVal.textContent = gridStage;

  const noteIdx = progress < 0.34 ? 0 : progress < 0.72 ? 1 : 2;
  subNote.textContent = NOTES[noteIdx];

  const rungIdx = Math.min(rungs.length - 1, Math.round(progress * (rungs.length - 1)));
  rungs.forEach((rung, idx) => rung.classList.toggle('active', idx === rungIdx));
}

render(0);

const proxy = { progress: 0 };
gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
}).to(proxy, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate() {
    render(proxy.progress);
  },
}, 0);
