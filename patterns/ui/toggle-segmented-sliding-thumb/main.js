/**
 * Segmented control with a sliding elevated thumb. Picking a segment glides the white thumb
 * underneath it (the thumb also resizes to the segment's width), re-colours the labels, and
 * the panel follows: bars rebuild in a stagger, the headline stat rolls to the new total and
 * the captions swap over.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GLIDE = 0.6; // seconds for the thumb to glide between segments
const GLIDE_EASE = 'power3.inOut';
const BAR_TIME = 0.7; // seconds for one bar to reach its new height
const BAR_STAGGER = 0.03; // seconds between successive bars
const ROLL = 0.9; // seconds for the headline stat to roll to the new value
const LABEL_ON = '#10141b';
const LABEL_OFF = '#8b95a3';
// ---------------------------------------------------------------------------------------------

const PERIODS = [
  {
    label: '7 days',
    total: 48.2,
    delta: '+12.4% vs prior week',
    caption: 'Sessions by day — last 7 days',
    bars: [0.42, 0.55, 0.38, 0.6, 0.48, 0.72, 0.52, 0.66, 0.45, 0.78, 0.6, 0.7],
  },
  {
    label: '4 weeks',
    total: 186.7,
    delta: '+8.1% vs prior month',
    caption: 'Sessions by week — last 4 weeks',
    bars: [0.3, 0.45, 0.55, 0.4, 0.62, 0.5, 0.75, 0.58, 0.68, 0.52, 0.8, 0.62],
  },
  {
    label: '12 months',
    total: 812.4,
    delta: '+31.9% vs prior year',
    caption: 'Sessions by month — last 12 months',
    bars: [0.2, 0.32, 0.45, 0.38, 0.52, 0.6, 0.5, 0.68, 0.62, 0.75, 0.7, 0.9],
  },
];

const seg = document.querySelector('.seg');
const thumb = seg.querySelector('.seg-thumb');
const buttons = [...seg.querySelectorAll('button')];
const bars = [...document.querySelectorAll('.bar i')];
const statEl = document.querySelector('[data-stat]');
const deltaEl = document.querySelector('[data-delta]');
const captionEl = document.querySelector('[data-caption]');

const state = { active: 0, total: PERIODS[0].total };

const setThumb = (i) => {
  gsap.set(thumb, { x: buttons[i].offsetLeft, width: buttons[i].offsetWidth });
};
const setLabels = (i) => {
  buttons.forEach((btn, j) => gsap.set(btn, { color: j === i ? LABEL_ON : LABEL_OFF }));
};

setThumb(0);
setLabels(0);
bars.forEach((bar, j) => gsap.set(bar, { scaleY: PERIODS[0].bars[j] }));
statEl.textContent = `${PERIODS[0].total.toFixed(1)}k`;
deltaEl.textContent = PERIODS[0].delta;
captionEl.textContent = PERIODS[0].caption;

const swapText = (el, text) => {
  gsap
    .timeline()
    .to(el, {
      opacity: 0,
      y: -7,
      duration: 0.18,
      ease: 'power2.in',
      overwrite: 'auto',
      onComplete: () => {
        el.textContent = text;
      },
    })
    .fromTo(el, { y: 7, opacity: 0 }, { y: 0, opacity: 1, duration: 0.28, ease: 'power2.out', immediateRender: false });
};

const select = (i) => {
  if (i === state.active) return;
  state.active = i;
  const data = PERIODS[i];
  gsap.to(thumb, {
    x: buttons[i].offsetLeft,
    width: buttons[i].offsetWidth,
    duration: GLIDE,
    ease: GLIDE_EASE,
    overwrite: 'auto',
  });
  gsap.fromTo(buttons[i], { scale: 0.96 }, { scale: 1, duration: 0.3, ease: 'power2.out', overwrite: 'auto' });
  buttons.forEach((btn, j) => {
    gsap.to(btn, { color: j === i ? LABEL_ON : LABEL_OFF, duration: 0.35, overwrite: 'auto' });
  });
  bars.forEach((bar, j) => {
    gsap.to(bar, { scaleY: data.bars[j], duration: BAR_TIME, delay: j * BAR_STAGGER, ease: 'power2.inOut', overwrite: 'auto' });
  });
  gsap.to(state, {
    total: data.total,
    duration: ROLL,
    ease: 'power2.inOut',
    overwrite: 'auto',
    onUpdate: () => {
      statEl.textContent = `${state.total.toFixed(1)}k`;
    },
  });
  swapText(deltaEl, data.delta);
  swapText(captionEl, data.caption);
};

buttons.forEach((btn, i) => btn.addEventListener('click', () => select(i)));
window.addEventListener('resize', () => setThumb(state.active));
