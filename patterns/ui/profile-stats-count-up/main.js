/**
 * Profile statistics counting up with synchronized radial rings and fill bars.
 *
 * Each metric interpolates with tabular numerals alongside its SVG ring gauge and horizontal
 * progress bar, staggering slightly across the four columns before settling on final figures.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 4.6; // seconds for the count-up sweep to reach final targets
const STAGGER = 0.22; // seconds offset between successive stat columns
const HOLD_DELAY = 2.6; // seconds to pause on the finished numbers before replaying
const EASE = 'power1.out';
// ---------------------------------------------------------------------------------------------

const STATS = [
  { target: 148.6, fill: 0.88, format: (v) => `${v.toFixed(1)}K` },
  { target: 2840, fill: 0.78, format: (v) => Math.round(v).toLocaleString('en-US') },
  { target: 94.2, fill: 0.94, format: (v) => `${v.toFixed(1)}%` },
  { target: 412, fill: 0.72, format: (v) => String(Math.round(v)) },
];

const CIRCUMFERENCE = 2 * Math.PI * 14;
const cards = gsap.utils.toArray('[data-stat]');
const replayBtn = document.querySelector('[data-replay]');

const items = cards.map((card, index) => {
  const ring = card.querySelector('[data-ring]');
  ring.setAttribute('stroke-dasharray', String(CIRCUMFERENCE));
  ring.setAttribute('stroke-dashoffset', String(CIRCUMFERENCE));
  return {
    spec: STATS[index],
    numEl: card.querySelector('[data-num]'),
    barEl: card.querySelector('[data-bar]'),
    deltaEl: card.querySelector('[data-delta]'),
    ringEl: ring,
    state: { value: 0 },
  };
});

function renderItem(item, progress) {
  const { spec, numEl, barEl, ringEl } = item;
  numEl.textContent = spec.format(spec.target * progress);
  gsap.set(barEl, { scaleX: Math.max(0.03, spec.fill * progress) });
  ringEl.setAttribute('stroke-dashoffset', String(CIRCUMFERENCE * (1 - spec.fill * progress)));
}

let master = null;

function playCountUp() {
  if (master) master.kill();
  master = gsap.timeline({ repeat: -1, repeatDelay: HOLD_DELAY });

  items.forEach((item, index) => {
    item.state.value = 0;
    renderItem(item, 0);
    gsap.set(item.deltaEl, { opacity: 0.25, y: 4 });

    const start = index * STAGGER;
    const span = DURATION - (items.length - 1) * STAGGER;

    master.to(
      item.state,
      {
        value: 1,
        duration: span,
        ease: EASE,
        onUpdate() {
          renderItem(item, item.state.value);
        },
      },
      start,
    );

    master.to(
      item.deltaEl,
      { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' },
      start + span * 0.78,
    );
  });
}

replayBtn.addEventListener('click', () => playCountUp());
playCountUp();
