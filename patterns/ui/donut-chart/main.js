/**
 * Donut chart. Every segment is an SVG circle whose path length is normalised to 100, so a
 * segment's share is its dash length and its start is a dash offset. One timeline sweeps a
 * single value from 0 to 100 around the ring: segments are uncovered in order as the sweep
 * passes them, and the totals count up on the same eased progress. Choosing another period
 * wipes the ring away and sweeps in the new numbers.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GAP = 1.6; // space between segments, in ring units (100 is the full circle)
const SWEEP = 1; // seconds to draw the ring
const CLEAR = 0.3; // seconds to wipe it away before a new period draws
const EASE = 'power2.inOut';
const CLEAR_EASE = 'power2.in';
const FIRST_DELAY = 0.2; // seconds before the first sweep starts
const THUMB_TIME = 0.45; // seconds the period thumb takes to slide
const THUMB_EASE = 'power3.out';

const RANGES = {
  week: { caption: 'spent this week', budget: 800, days: 7, values: [312, 148, 62, 54, 36] },
  month: { caption: 'spent in March', budget: 4000, days: 30, values: [1120, 610, 290, 248, 212] },
  year: { caption: 'spent this year', budget: 48000, days: 365, values: [13440, 7320, 3480, 2976, 2556] },
};
// ---------------------------------------------------------------------------------------------

const q = (selector) => document.querySelector(selector);
const segments = gsap.utils.toArray('[data-arc]');
const rows = gsap.utils.toArray('.legend li');
const text = {
  total: q('[data-total]'),
  caption: q('[data-caption]'),
  left: q('[data-left]'),
  budget: q('[data-budget]'),
  daily: q('[data-daily]'),
  days: q('[data-days]'),
  top: q('[data-top]'),
  topShare: q('[data-top-share]'),
  spare: q('[data-spare]'),
  pace: q('[data-pace]'),
};
const seg = q('[data-seg]');
const thumb = seg.querySelector('i');

const sum = (values) => values.reduce((total, value) => total + value, 0);
const lerp = gsap.utils.interpolate;
const clamp = gsap.utils.clamp;
const money = (value) => `$${Math.round(value).toLocaleString('en-US')}`;
const share = (value) => `${Math.round(value * 100)}%`;
const period = (key) => ({ ...RANGES[key], values: [...RANGES[key].values], sum: sum(RANGES[key].values) });

// What is on screen: the ring's sweep position, how far the numbers have blended from the
// previous period to the next, and the two periods themselves.
const shown = { sweep: 0, blend: 0, from: period('week'), to: period('week') };
shown.from.values = shown.from.values.map(() => 0);
shown.from.sum = 0;
shown.from.budget = 0;

let timeline;

function render() {
  const { from, to, blend } = shown;
  const values = to.values.map((value, i) => lerp(from.values[i], value, blend));
  const total = lerp(from.sum, to.sum, blend);
  const budget = lerp(from.budget, to.budget, blend);
  const leading = values.indexOf(Math.max(...values));

  // Walk around the ring: each segment starts where the previous one ended.
  let start = 0;
  segments.forEach((segment, i) => {
    const length = total ? (values[i] / total) * 100 : 0;
    const gap = Math.min(GAP, length * 0.5);
    const reached = clamp(0, Math.max(0, length - gap), shown.sweep - start);
    segment.style.strokeDasharray = `${reached} 100`;
    segment.style.strokeDashoffset = -start;
    rows[i].children[2].textContent = money(values[i]);
    rows[i].children[3].textContent = total ? share(values[i] / total) : '0%';
    start += length;
  });

  text.total.textContent = money(total);
  text.caption.textContent = shown.blend < 0.5 ? from.caption : to.caption;
  text.left.textContent = money(Math.max(0, budget - total));
  text.budget.textContent = money(budget);
  text.daily.textContent = money(total / lerp(from.days, to.days, blend));
  text.days.textContent = `over ${shown.blend < 0.5 ? from.days : to.days} days`;
  text.top.textContent = rows[leading].children[1].textContent;
  text.topShare.textContent = total ? `${share(values[leading] / total)} of all spending` : '0% of all spending';
  text.spare.textContent = money(Math.max(0, budget - total));
  text.pace.textContent = `${budget ? share(Math.max(0, 1 - total / budget)) : '0%'} of your budget`;
}

function show(next, wipe) {
  // Start from whatever is on screen now, so a second choice mid-sweep does not jump.
  const { from, to, blend } = shown;
  const values = to.values.map((value, i) => lerp(from.values[i], value, blend));
  shown.from = {
    values,
    sum: lerp(from.sum, to.sum, blend),
    budget: lerp(from.budget, to.budget, blend),
    days: lerp(from.days, to.days, blend),
    caption: blend < 0.5 ? from.caption : to.caption,
  };
  shown.to = next;
  shown.blend = 0;

  timeline?.kill();
  timeline = gsap.timeline({ onUpdate: render });
  const delay = wipe ? CLEAR : FIRST_DELAY;
  const draw = SWEEP * (wipe ? 1 : 1.2);
  if (wipe) timeline.to(shown, { sweep: 0, duration: CLEAR, ease: CLEAR_EASE });
  timeline
    .to(shown, { sweep: 100, duration: draw, ease: EASE }, delay)
    .to(shown, { blend: 1, duration: delay + draw, ease: EASE }, 0);
}

const buttons = gsap.utils.toArray('[data-range]');

function choose(button) {
  if (button.getAttribute('aria-pressed') === 'true') return;
  buttons.forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
  gsap.to(thumb, { x: button.offsetLeft - 4, width: button.offsetWidth, duration: THUMB_TIME, ease: THUMB_EASE });
  show(period(button.dataset.range), true);
}

buttons.forEach((button) => button.addEventListener('click', () => choose(button)));
gsap.set(thumb, { x: buttons[0].offsetLeft - 4, width: buttons[0].offsetWidth });
show(period('week'), false);
