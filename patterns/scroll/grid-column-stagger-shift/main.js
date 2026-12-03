/**
 * Grid column stagger shift: five vertical columns of minimal exhibition posters travel
 * across distinct vertical offsets and alternating velocities on scroll, composing a rhythmic
 * architectural wave across the viewport.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the column wave lags behind scroll
// [startYPercent, endYPercent] per column — staggered phases and counter-velocities keep all
// five columns full-bleed across the entire 0..1 scroll range without edge gaps.
const COLUMN_RANGES = [
  [-2, -40],
  [-36, -4],
  [-8, -46],
  [-42, -8],
  [-14, -48],
];
const CARDS_PER_COL = 5;
// ---------------------------------------------------------------------------------------------

const POSTERS = [
  { num: '01', title: 'Chroma 01', year: '2026', img: '/assets/abstract-01.jpg', bg: '#f2ece1', ink: '#141311' },
  { num: '02', title: 'Radial Arc', year: '2025', img: '/assets/abstract-02.jpg', bg: '#191c22', ink: '#f4f1ea' },
  { num: '03', title: 'Band Study', year: '2026', img: '/assets/abstract-03.jpg', bg: '#d9481f', ink: '#f8f4ec' },
  { num: '04', title: 'Matrix Grid', year: '2024', img: '/assets/abstract-04.jpg', bg: '#1c2028', ink: '#f4f1ea' },
  { num: '05', title: 'Dune Relief', year: '2026', img: '/assets/abstract-05.jpg', bg: '#e9e2d3', ink: '#151412' },
  { num: '06', title: 'Signal Cut', year: '2025', img: '/assets/abstract-06.jpg', bg: '#1b2638', ink: '#eaf1fa' },
  { num: '07', title: 'Solar Disc', year: '2026', img: '/assets/abstract-07.jpg', bg: '#26211c', ink: '#f4eee4' },
  { num: '08', title: 'Tile Field', year: '2025', img: '/assets/abstract-08.jpg', bg: '#f0e9db', ink: '#151412' },
];

const grid = document.querySelector('[data-grid]');
const bars = [...document.querySelectorAll('[data-bar]')];
const readout = document.querySelector('[data-readout]');

const columns = COLUMN_RANGES.map((_, colIdx) => {
  const col = document.createElement('div');
  col.className = 'poster-col';
  for (let row = 0; row < CARDS_PER_COL; row++) {
    const spec = POSTERS[(colIdx * 3 + row) % POSTERS.length];
    const edition = String(colIdx * CARDS_PER_COL + row + 1).padStart(2, '0');
    const card = document.createElement('article');
    card.className = 'poster';
    card.style.setProperty('--card-bg', spec.bg);
    card.style.setProperty('--card-ink', spec.ink);
    card.innerHTML = `
      <div class="poster-art">
        <img src="${spec.img}" alt="${spec.title} exhibition poster" />
        <span class="poster-badge">NO.${edition}</span>
      </div>
      <div class="poster-meta">
        <span class="poster-title">${spec.title}</span>
        <span class="poster-year">${spec.year}</span>
      </div>
    `;
    col.appendChild(card);
  }
  grid.appendChild(col);
  return col;
});

const state = { progress: 0 };

function applyWave(p) {
  columns.forEach((col, i) => {
    const [fromPct, toPct] = COLUMN_RANGES[i];
    const current = fromPct + (toPct - fromPct) * p;
    gsap.set(col, { yPercent: current });

    const norm = Math.abs(current) / 50;
    gsap.set(bars[i], { scaleY: 0.25 + 0.75 * Math.min(1, norm) });
  });
  readout.textContent = `WAVE ${String(Math.round(p * 100)).padStart(3, '0')}%`;
}

applyWave(0);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate() {
      applyWave(state.progress);
    },
  },
});

timeline.to(state, {
  progress: 1,
  onUpdate: () => applyWave(state.progress),
}, 0);
