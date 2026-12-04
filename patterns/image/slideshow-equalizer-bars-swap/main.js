/**
 * Equalizer-bars slideshow swap.
 *
 * The photograph is cut into vertical bands, each backed by CSS background slices of the
 * picture (so the software compositor only paints the visible sliver, never a full-size
 * image layer). A click rolls every band's inner column up by one picture height with an
 * elastic ease, so each bar dips past the new image and springs back like an equalizer;
 * a centre-out stagger turns the swap into a travelling wave. A third buffer cell absorbs
 * the elastic overshoot so no band ever shows blank space.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PHOTOS = [
  { src: '/assets/abstract-01.jpg', title: 'Side A — Meridian arcs' },
  { src: '/assets/abstract-02.jpg', title: 'Side B — Ribbon field' },
  { src: '/assets/abstract-05.jpg', title: 'Side C — Slow dunes' },
];
const BANDS = 18; // vertical slices
const DURATION = 1.15; // seconds for one band's spring
const CENTER_SPREAD = 0.55; // seconds of stagger from centre to edges
const ELASTIC = 0.55; // elastic ease; lower = springier
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const holder = document.querySelector('[data-strips]');
const trackLabel = document.querySelector('[data-track]');

// Each band holds three stacked cells: [current, next, next-buffer].
const strips = [];
for (let i = 0; i < BANDS; i++) {
  const strip = document.createElement('div');
  strip.className = 'strip';
  const inner = document.createElement('div');
  inner.className = 'inner';
  const cells = [];
  for (let c = 0; c < 3; c++) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.style.top = `${(c * 100) / 3}%`;
    inner.appendChild(cell);
    cells.push(cell);
  }
  strip.appendChild(inner);
  holder.appendChild(strip);
  strips.push({ inner, cells });
}

// Background slices: each cell paints only its band's sliver of the full picture.
const paintCell = (cell, index, photoIndex) => {
  const W = stage.clientWidth;
  const H = stage.clientHeight;
  const bandW = W / BANDS;
  cell.style.backgroundImage = `url(${PHOTOS[photoIndex].src})`;
  cell.style.backgroundSize = `${W}px ${H}px`;
  cell.style.backgroundPosition = `${(-index * bandW).toFixed(2)}px 0`;
};

const paintCells = (current, next) => {
  strips.forEach((s, i) => {
    paintCell(s.cells[0], i, current);
    paintCell(s.cells[1], i, next);
    paintCell(s.cells[2], i, next);
  });
};

let current = 0;
let busy = false;
let activeTl = null;

paintCells(0, 1);

window.addEventListener('resize', () => {
  // Commit an in-flight swap and reset to the settled row before re-measuring.
  if (activeTl) activeTl.kill();
  if (busy) {
    busy = false;
    current = (current + 1) % PHOTOS.length;
    paintCells(current, (current + 1) % PHOTOS.length);
    trackLabel.textContent = PHOTOS[current].title;
  }
  gsap.set('.inner', { y: 0 });
  paintCells(current, (current + 1) % PHOTOS.length);
});

const waveDelay = (i) =>
  (Math.abs(i - (BANDS - 1) / 2) / ((BANDS - 1) / 2)) * CENTER_SPREAD + (i % 2) * 0.03;

stage.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  const next = (current + 1) % PHOTOS.length;
  const h = stage.clientHeight;
  activeTl = gsap.timeline({
    onComplete() {
      current = next;
      // Re-seat the columns on the new photo; the pixels are identical, so it is seamless.
      paintCells(current, (current + 1) % PHOTOS.length);
      gsap.set('.inner', { y: 0 });
      busy = false;
    },
  });
  strips.forEach((s, i) => {
    activeTl.fromTo(
      s.inner,
      { y: 0 },
      { y: -h, duration: DURATION, ease: `elastic.out(1, ${ELASTIC})` },
      waveDelay(i)
    );
  });
  trackLabel.textContent = PHOTOS[next].title;
});
