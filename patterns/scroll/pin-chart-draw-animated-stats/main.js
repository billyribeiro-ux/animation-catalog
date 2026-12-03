/**
 * Pinned quarterly-report panel.
 *
 * The panel is sticky inside a tall track, so it stays composed while one scrubbed timeline
 * plays the whole report: bars grow left to right in a stagger, each bar's value fades in as
 * it lands, then three headline metrics count up one after another, each with a rule that
 * fills under it, and a chip stamps the best quarter at the end. Scroll progress maps onto
 * the timeline's full duration, so every element shares one clock.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the panel lags behind the scroll
const BARS_START = 0.05; // timeline position where the first bar starts growing
const BAR_GROW = 0.1; // duration of one bar's growth
const BAR_STAGGER = 0.052; // offset between successive bars
const STAT_WINDOWS = [[0.18, 0.42], [0.4, 0.6], [0.58, 0.8]]; // [start, end] per metric
const CHIP_AT = 0.88; // timeline position where the chip lands
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('.report-track');
const bars = gsap.utils.toArray('[data-bar]');
const vals = gsap.utils.toArray('[data-val]');
const rules = gsap.utils.toArray('[data-rule]');
const chip = document.querySelector('[data-chip]');
const counts = gsap.utils.toArray('[data-count]').map((el) => ({
  el,
  value: parseFloat(el.dataset.count),
  decimals: Number(el.dataset.decimals || 0),
}));

// Starting states are set once, outside the scrubbed timeline.
gsap.set(bars, { scaleY: 0, transformOrigin: '50% 100%' });
gsap.set(vals, { autoAlpha: 0, y: 6 });
gsap.set(rules, { scaleX: 0 });
gsap.set(chip, { autoAlpha: 0, y: -8 });

const timeline = gsap.timeline({
  defaults: { ease: 'power2.out' },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

// Bars: one stagger across the first half of the track.
timeline.to(bars, { scaleY: 1, duration: BAR_GROW, stagger: BAR_STAGGER }, BARS_START);

// Each value label appears as its bar settles.
vals.forEach((val, i) => {
  timeline.to(val, { autoAlpha: 1, y: 0, duration: 0.08 }, BARS_START + BAR_STAGGER * i + BAR_GROW * 0.6);
});

// Metrics count up in sequence; a plain object carries the tweened value.
counts.forEach((count, i) => {
  const [from, to] = STAT_WINDOWS[i] || [0.2 + i * 0.2, 0.4 + i * 0.2];
  const state = { v: 0 };
  timeline.to(state, {
    v: count.value,
    duration: Math.max(0.05, to - from),
    ease: 'none',
    onUpdate: () => {
      count.el.textContent = state.v.toFixed(count.decimals);
    },
  }, from);
  timeline.to(rules[i], { scaleX: 1, duration: Math.max(0.05, to - from), ease: 'power1.inOut' }, from);
});

// The chip stamps the finished chart.
timeline.to(chip, { autoAlpha: 1, y: 0, duration: 0.12, ease: 'back.out(2)' }, CHIP_AT);
