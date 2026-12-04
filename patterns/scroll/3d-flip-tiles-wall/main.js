/**
 * Flip tiles wall. A 6x4 wall of two-faced tiles lives in a fixed, slightly tilted
 * perspective stage. Scroll drives one 0-1 timeline: row by row, each tile's inner wrapper
 * tweens rotationY 0 -> 180 (front face out, back face pre-rotated 180, both hidden while
 * inverted) while a short translateZ keyframe lifts the row off the wall and seats it back.
 * The back faces carry the alternate palette, one hue per row.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1;    // seconds the wall lags behind the scroll
const COLS = 6;       // tiles across
const ROWS = 4;       // tiles down
const ROW_WIN = 0.17; // scroll fraction between the start of one row and the next
const FLIP = 0.15;    // timeline seconds a single tile's flip takes
const STAGGER = 0.028; // timeline seconds between tiles in a row
const LIFT = 64;      // px a row rises off the wall mid-flip
const PALETTE = [
  ['#ff5f3d', '#d94a2c'],
  ['#ffb03a', '#e08e28'],
  ['#6c5cff', '#5443d1'],
  ['#23c99a', '#149a75'],
];
// ---------------------------------------------------------------------------------------------

const wall = document.querySelector('[data-wall]');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const tiles = [];
for (let i = 0; i < COLS * ROWS; i++) {
  const row = Math.floor(i / COLS);
  const tile = document.createElement('div');
  tile.className = 'tile';
  const [c0, c1] = PALETTE[row];
  tile.innerHTML =
    '<div class="inner">' +
    `<div class="face front"><span class="idx">${String(i + 1).padStart(2, '0')}</span><span class="tag">recto</span></div>` +
    `<div class="face back" style="background:linear-gradient(150deg, ${c0}, ${c1})">` +
    `<span class="big">${String(i + 1).padStart(2, '0')}</span><span class="tag">verso</span></div>` +
    '</div>';
  wall.appendChild(tile);
  tiles.push({ row, inner: tile.firstElementChild });
}

const rows = Array.from({ length: ROWS }, () => []);
tiles.forEach((t) => rows[t.row].push(t.inner));

const [capA, capB] = captions;
gsap.set(capB, { autoAlpha: 0 });

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const done = Math.min(ROWS, Math.floor(self.progress * ROWS * 1.18));
      if (readout) readout.textContent = `${String(done).padStart(2, '0')} / ${String(ROWS).padStart(2, '0')}`;
      if (fill) gsap.set(fill, { scaleX: self.progress });
    },
  },
});

rows.forEach((inners, r) => {
  const at = r * ROW_WIN;
  timeline.to(inners, { rotationY: 180, duration: FLIP, ease: 'power2.inOut', stagger: STAGGER }, at);
  timeline.to(inners, { z: LIFT, duration: FLIP * 0.85, ease: 'power2.out' }, at);
  timeline.to(inners, { z: 0, duration: FLIP * 1.05, ease: 'power2.in' }, at + FLIP * 0.85);
});

timeline.to(capA, { autoAlpha: 0, yPercent: -8, duration: 0.07, ease: 'power2.in' }, 0.06);
timeline.fromTo(capB, { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out' }, 0.86);
