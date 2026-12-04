/**
 * Equalizer-bars slideshow swap.
 *
 * The photograph is cut into vertical bands. A click rolls every band's inner column up
 * by one picture height with an elastic ease, so each bar dips past the new image and
 * springs back like an equalizer; a centre-out stagger turns the whole swap into a
 * travelling wave. A third buffer cell absorbs the elastic overshoot so no band ever
 * shows blank space.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PHOTOS = [
  { src: '/assets/abstract-01.jpg', title: 'Side A — Meridian arcs' },
  { src: '/assets/abstract-02.jpg', title: 'Side B — Ribbon field' },
  { src: '/assets/abstract-05.jpg', title: 'Side C — Slow dunes' },
];
const BANDS = 36; // vertical slices
const DURATION = 1.5; // seconds for one band's spring
const CENTER_SPREAD = 0.5; // seconds of stagger from centre to edges
const ELASTIC = 0.55; // elastic ease; lower = springier
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const holder = document.querySelector('[data-strips]');
const trackLabel = document.querySelector('[data-track]');
const clamp01 = (v) => Math.min(1, Math.max(0, v));

// Each band holds three stacked cells: [current, next, next-buffer].
const strips = [];
for (let i = 0; i < BANDS; i++) {
  const strip = document.createElement('div');
  strip.className = 'strip';
  const inner = document.createElement('div');
  inner.className = 'inner';
  for (let c = 0; c < 3; c++) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.style.top = `${(c * 100) / 3}%`;
    const img = document.createElement('img');
    img.alt = '';
    img.draggable = false;
    cell.appendChild(img);
    inner.appendChild(cell);
  }
  strip.appendChild(inner);
  holder.appendChild(strip);
  strips.push({ strip, inner, imgs: [...inner.querySelectorAll('img')] });
}

const placeImages = () => {
  const W = stage.clientWidth;
  const bandW = W / BANDS;
  strips.forEach((s, i) => {
    s.imgs.forEach((img) => {
      img.style.width = `${W}px`;
      img.style.left = `${-i * bandW}px`;
    });
  });
};

// Cells 0 shows the current photo; cells 1 and 2 show the one being swapped in.
const paintCells = (current, next) => {
  strips.forEach((s) => {
    s.imgs[0].src = PHOTOS[current].src;
    s.imgs[1].src = PHOTOS[next].src;
    s.imgs[2].src = PHOTOS[next].src;
  });
};

let current = 0;
let busy = false;
let activeTl = null;

paintCells(0, 1);
placeImages();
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
  placeImages();
});

const waveDelay = (i) =>
  (Math.abs(i - (BANDS - 1) / 2) / ((BANDS - 1) / 2)) * CENTER_SPREAD + (i % 2) * 0.04;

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
