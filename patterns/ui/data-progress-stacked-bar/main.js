/**
 * Stacked storage bar with expanding segment labels.
 *
 * A five-segment storage bar (Photos / Video / Documents / Apps / Free) flexes under the
 * pointer: the hovered segment grows while the others yield proportionally so the bar always
 * sums to the track, and its size annotation expands cleanly out of the label. The legend
 * mirrors the focus. Everything settles the moment the pointer stops.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BASE = [34.4, 24.2, 14.8, 7.0, 19.6]; // percent of the track, sums to 100
const BOOST = [1.3, 1.3, 1.38, 1.5, 1.3]; // growth factor per segment when hovered
const GROW_TIME = 0.55; // seconds for widths to settle
const LABEL_TIME = 0.45; // seconds for the size annotation to expand
const LABEL_DELAY = 0.06; // seconds after the growth starts
const SIZES = ['176 GB', '124 GB', '76 GB', '36 GB', '100 GB'];
// ---------------------------------------------------------------------------------------------

const bar = document.querySelector('[data-bar]');
const segs = [...bar.querySelectorAll('.seg')];
const legendItems = [...document.querySelectorAll('[data-legend] li')];
let current = -1;

function focusSeg(i) {
  if (i === current) return;
  current = i;
  const boosted = BASE[i] * BOOST[i];
  const restScale = (100 - boosted) / (100 - BASE[i]);
  segs.forEach((seg, j) => {
    const on = j === i;
    const width = on ? boosted : BASE[j] * restScale;
    gsap.to(seg, { width: `${width}%`, duration: GROW_TIME, ease: 'power3.out', overwrite: true });
    const size = seg.querySelector('i');
    gsap.to(
      size,
      on
        ? { maxWidth: 72, opacity: 1, marginLeft: 7, duration: LABEL_TIME, delay: LABEL_DELAY, ease: 'power3.out', overwrite: true }
        : { maxWidth: 0, opacity: 0, marginLeft: 0, duration: 0.3, ease: 'power2.in', overwrite: true }
    );
  });
  legendItems.forEach((li, j) => {
    li.classList.toggle('active', j === i);
    li.classList.toggle('dim', j !== i);
  });
}

function clearSegs() {
  if (current === -1) return;
  current = -1;
  segs.forEach((seg, j) => {
    gsap.to(seg, { width: `${BASE[j]}%`, duration: GROW_TIME, ease: 'power3.out', overwrite: true });
    gsap.to(seg.querySelector('i'), { maxWidth: 0, opacity: 0, marginLeft: 0, duration: 0.3, ease: 'power2.in', overwrite: true });
  });
  legendItems.forEach((li) => li.classList.remove('active', 'dim'));
}

segs.forEach((seg, i) => {
  seg.style.width = `${BASE[i]}%`;
  seg.addEventListener('pointerenter', () => focusSeg(i));
  seg.addEventListener('pointerleave', clearSegs);
});

legendItems.forEach((li, i) => {
  li.addEventListener('pointerenter', () => focusSeg(i));
  li.addEventListener('pointerleave', clearSegs);
});
