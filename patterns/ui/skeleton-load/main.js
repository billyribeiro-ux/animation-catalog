/**
 * Skeleton load. Choosing a range fades the numbers out, fades grey stand-ins in over the same
 * positions and sweeps a white sheen across them. After LOADER seconds the stand-ins fade, the
 * new numbers are written in one go, and the content returns with a short stagger: the chart
 * line draws itself and the bars grow from the left.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LOADER = 0.8; // seconds the skeleton stays before the content swaps in
const SHIMMER = 1.1; // seconds for the sheen to sweep across once
const STAGGER = 0.05; // seconds between returning blocks of content
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const DATA = {
  7: { figure: '48,210', delta: '+12.4%', note: 'last 7 days', scale: 1, line: 'M0 112C28 104 42 92 70 98S118 66 146 74S196 50 224 58S274 32 302 42S352 60 380 42S440 22 468 28S506 14 520 18' },
  30: { figure: '212,940', delta: '+6.8%', note: 'last 30 days', scale: 4.4, line: 'M0 124C36 120 56 102 86 108S136 90 166 96S216 68 246 80S296 64 326 72S376 42 406 52S466 34 520 28' },
  90: { figure: '684,330', delta: '+21.2%', note: 'last 90 days', scale: 14.1, line: 'M0 132C44 128 66 116 96 120S146 98 176 106S226 94 256 98S306 74 336 86S386 58 416 68S476 38 520 32' },
};
const PAGES = [18420, 9110, 6402, 3988]; // sessions per top page in a week

const cards = gsap.utils.toArray('[data-card]');
const tabs = gsap.utils.toArray('[data-range]');
const main = cards[0];
const line = main.querySelector('[data-line]');
const format = (value) => value.toLocaleString('en-US');
let current = 7;
let timeline = null;

function paint(range) {
  const data = DATA[range];
  main.querySelector('[data-figure]').textContent = data.figure;
  main.querySelector('[data-delta]').textContent = data.delta;
  cards.forEach((card) => card.querySelector('[data-note]').textContent = data.note);
  line.setAttribute('d', data.line);
  main.querySelector('[data-area]').setAttribute('d', `${data.line} V160 H0 Z`);
  gsap.utils.toArray('[data-page]').forEach((row, i) => {
    row.querySelector('[data-count]').textContent = format(Math.round(PAGES[i] * data.scale));
  });
}

// Content arrives: the chart line draws itself and the bars grow from the left.
function draw() {
  const length = line.getTotalLength();
  gsap.fromTo(
    line,
    { strokeDasharray: length, strokeDashoffset: length },
    { strokeDashoffset: 0, duration: 1, ease: 'power2.out', onComplete: () => (line.style.strokeDasharray = 'none') },
  );
  gsap.fromTo('[data-bar]', { scaleX: 0 }, { scaleX: 1, duration: 0.8, ease: EASE, stagger: 0.05 });
}

function load(range) {
  if (range === current) return;
  current = range;
  timeline?.kill();
  tabs.forEach((tab) => {
    const on = Number(tab.dataset.range) === range;
    tab.classList.toggle('is-active', on);
    tab.setAttribute('aria-selected', String(on));
  });

  const views = cards.map((card) => card.querySelector('[data-view]'));
  const skeletons = cards.map((card) => card.querySelector('[data-skeleton]'));
  const sheens = cards.map((card) => card.querySelector('[data-sheen]'));
  const parts = views.flatMap((view) => [...view.children]);
  const inAt = LOADER + 0.35; // when the new content starts arriving

  timeline = gsap
    .timeline()
    .to(views, { autoAlpha: 0, duration: 0.18, ease: 'power1.in' }, 0)
    .fromTo(skeletons, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, 0.1)
    .fromTo(sheens, { xPercent: -100 }, { xPercent: 100, duration: SHIMMER, ease: 'power1.inOut' }, 0.15)
    .to(skeletons, { autoAlpha: 0, duration: 0.3, ease: 'power1.in' }, LOADER + 0.15)
    .add(() => {
      paint(range);
      draw();
    }, inAt)
    .fromTo(views, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.1 }, inAt)
    .fromTo(parts, { y: 14, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.55, ease: EASE, stagger: STAGGER }, inAt);
}

tabs.forEach((tab) => tab.addEventListener('click', () => load(Number(tab.dataset.range))));

paint(7);
draw();
