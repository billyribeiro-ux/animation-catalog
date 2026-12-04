/**
 * Metric bars compare. Two bars per channel — this year and last — extend in proportion to
 * their value as a scrubbed ScrollTrigger moves through the chart, with the dollar labels
 * counting alongside each bar tip, per-channel delta chips fading in as each row lands and
 * a combined total counting in the header. Bar length and label are the same function of
 * progress, so the proportions stay honest at every point of the scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCALE_MAX = 175; // top of the axis, in $k (axis spans a quarter more than the longest bar)
const ROW_STAGGER = 0.05; // scroll offset between rows, in progress
const ROW_SPAN = 0.78; // scroll span each row grows over
const GROW_EASE = (t) => 1 - (1 - t) ** 3; // ease-out cubic inside each row's span
// ---------------------------------------------------------------------------------------------

const rows = [...document.querySelectorAll('[data-row]')].map((el, index) => ({
  ly: Number(el.dataset.ly),
  ty: Number(el.dataset.ty),
  start: index * ROW_STAGGER,
  lyFill: el.querySelector('.ly .fill'),
  lyVal: el.querySelector('.ly .val'),
  tyFill: el.querySelector('.ty .fill'),
  tyVal: el.querySelector('.ty .val'),
  delta: el.querySelector('[data-delta]'),
}));
const totalEl = document.querySelector('[data-total]');

const update = (p) => {
  let total = 0;
  for (const row of rows) {
    const local = Math.min(1, Math.max(0, (p - row.start) / ROW_SPAN));
    const e = GROW_EASE(local);
    row.lyFill.style.width = `${(((row.ly / SCALE_MAX) * 100) * e).toFixed(2)}%`;
    row.tyFill.style.width = `${(((row.ty / SCALE_MAX) * 100) * e).toFixed(2)}%`;
    row.lyVal.textContent = `$${Math.round(row.ly * e)}k`;
    row.tyVal.textContent = `$${Math.round(row.ty * e)}k`;
    row.delta.style.opacity = e.toFixed(2);
    total += row.ty * e;
  }
  totalEl.textContent = `$${Math.round(total)}k`;
};

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  scrub: true,
  onUpdate(self) {
    update(self.progress);
  },
});
update(0);
