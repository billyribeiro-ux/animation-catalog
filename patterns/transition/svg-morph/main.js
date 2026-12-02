/**
 * SVG morph transition. The picture sits inside a blob used as an SVG clip path. One
 * click sends the blob through four outlines in turn while the picture dips to a flat
 * tint and resurfaces as the next one, the copy changes underneath it, and the menu icon
 * in the trigger morphs into an arrow. Clicking again plays the whole morph back.
 */
import gsap from 'gsap';
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(MorphSVGPlugin, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const POINTS = 24; // anchors around every outline; they match one to one, so each morph is anchor to anchor
const SIZE = 0.4; // radius of the base circle, as a share of the picture box
const OUTLINES = [
  (a) => 1 + 0.12 * Math.sin(3 * a + 0.7) + 0.06 * Math.cos(2 * a - 0.4), // pebble
  (a) => 1 / (Math.abs(Math.cos(a)) ** 6 + Math.abs(Math.sin(a)) ** 6) ** (1 / 6), // square
  (a) => 1 + 0.2 * Math.cos(6 * a), // bloom
  (a) => 1 + 0.15 * Math.cos(a + 0.9) + 0.07 * Math.sin(2 * a), // drop
];
const NAMES = ['Pebble', 'Square', 'Bloom', 'Drop'];
const MORPH = 0.4; // seconds for one outline to become the next
const STEP = 0.5; // seconds between the starts of two morphs
const START = 0.12; // seconds before the first morph begins
const RING_LAG = 0.08; // seconds by which the outline behind the picture trails
const SWAP_AT = 0.5; // seconds before the two pictures start to cross-fade
const ICON = 0.55; // seconds for the menu icon to morph into an arrow
const ARROW = ['M13 6L19 12', 'M4 12L19 12', 'M19 12L13 18']; // where the three bars of the menu icon end up
const TEXT_AT = 0.45; // seconds before the incoming text starts arriving
const TEXT_DURATION = 0.8; // seconds for one line to arrive
const STAGGER = 0.09; // seconds between lines
// ---------------------------------------------------------------------------------------------

// A closed curve through POINTS anchors whose distance from the centre follows `radius`.
const outline = (radius) => {
  const points = Array.from({ length: POINTS }, (_, i) => {
    const angle = (i / POINTS) * 2 * Math.PI - Math.PI / 2;
    const r = SIZE * radius(angle);
    return [0.5 + Math.cos(angle) * r, 0.5 + Math.sin(angle) * r];
  });
  const at = (i) => points[(i + POINTS) % POINTS];
  const f = (x, y) => `${x.toFixed(3)} ${y.toFixed(3)}`;
  const curves = points.map((_, i) => {
    const [m, p, q, n] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    return `C${f(p[0] + (q[0] - m[0]) / 6, p[1] + (q[1] - m[1]) / 6)} ${f(q[0] - (n[0] - p[0]) / 6, q[1] - (n[1] - p[1]) / 6)} ${f(...q)}`;
  });
  return `M${f(...at(0))}${curves.join('')}Z`;
};
const paths = OUTLINES.map(outline);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const blob = document.querySelector('[data-blob]');
const ring = document.querySelector('[data-ring]');
const plates = [...document.querySelectorAll('.portrait img')];
const tint = document.querySelector('.tint');
const bars = [...document.querySelectorAll('.icon path')];
const labels = [...document.querySelectorAll('.trigger .label')];
const form = document.querySelector('[data-form]');
const count = document.querySelector('[data-count]');
const trigger = document.querySelector('[data-toggle]');

const parts = [...document.querySelectorAll('[data-view]')].map((view) => ({
  view,
  split: null,
  rest: [...view.querySelectorAll('.kicker, .text')],
}));
const [a, b] = parts;

// One timeline, built once: playing it morphs the first edit into the second, reversing
// it morphs back.
let morph = null;
let shown = false;

trigger.addEventListener('click', () => {
  if (!morph) return;
  shown = !shown;
  trigger.setAttribute('aria-pressed', String(shown));
  trigger.setAttribute('aria-label', shown ? 'Show the morning edit' : 'Show the evening edit');
  a.view.setAttribute('aria-hidden', String(shown));
  b.view.setAttribute('aria-hidden', String(!shown));
  count.textContent = shown ? '02' : '01';
  if (reduced) morph.progress(shown ? 1 : 0, false);
  else if (shown) morph.play();
  else morph.reverse();
});

document.fonts.ready.then(() => {
  parts.forEach((part) => {
    // autoSplit re-splits when the width or fonts change, so the masks follow the real line breaks.
    part.split = SplitText.create(part.view.querySelector('.title'), { type: 'lines', mask: 'lines', autoSplit: true });
  });
  gsap.set([blob, ring], { attr: { d: paths[0] } });

  // The readout names whichever outline the blob is turning into.
  const nameForm = () => {
    const index = Math.max(0, Math.min(NAMES.length - 1, Math.ceil((morph.time() - START) / STEP)));
    form.textContent = `0${index + 1} · ${NAMES[index]}`;
  };

  morph = gsap.timeline({ paused: true, onUpdate: nameForm });

  // The blob steps through the remaining outlines; the ring behind it follows a beat later.
  paths.slice(1).forEach((path, i) => {
    const at = START + i * STEP;
    morph
      .to(blob, { morphSVG: { shape: path, shapeIndex: 0 }, duration: MORPH, ease: 'power2.inOut' }, at)
      .to(ring, { morphSVG: { shape: path, shapeIndex: 0 }, duration: MORPH, ease: 'power2.inOut' }, at + RING_LAG);
  });

  // Menu icon to arrow: the top and bottom bars swing round to form the head. The two
  // labels cross-fade underneath it, so the button is never empty.
  bars.forEach((bar, i) => morph.to(bar, { morphSVG: { shape: ARROW[i], shapeIndex: 0 }, duration: ICON, ease: 'power2.inOut' }, 0.05));
  morph
    .to(labels[0], { autoAlpha: 0, yPercent: -100, duration: 0.3, ease: 'power2.in' }, 0.05)
    .fromTo(labels[1], { autoAlpha: 0, yPercent: 100 }, { autoAlpha: 1, yPercent: 0, duration: 0.35, ease: 'power2.out' }, 0.22);

  // Copy leaves with the first morph and comes back with the last one. Halfway, the first
  // picture sinks into a flat tint and the second surfaces out of it, so they never overlap.
  morph
    .to(a.split.lines, { yPercent: -115, duration: 0.4, ease: 'power2.in', stagger: 0.04 }, 0)
    .to(a.rest, { autoAlpha: 0, y: -14, duration: 0.3, ease: 'power2.in' }, 0)
    .to(plates[0], { autoAlpha: 0, scale: 1.12, duration: 0.4, ease: 'power2.in' }, SWAP_AT)
    .to(tint, { autoAlpha: 1, duration: 0.4, ease: 'power2.out' }, SWAP_AT)
    .set(plates[1], { autoAlpha: 1 }, SWAP_AT + 0.4)
    .fromTo(plates[1], { scale: 0.9 }, { scale: 1, duration: 0.9, ease: 'power2.out' }, SWAP_AT + 0.4)
    .to(tint, { autoAlpha: 0, duration: 0.5, ease: 'power2.inOut' }, SWAP_AT + 0.45)
    .fromTo(b.split.lines, { yPercent: 115 }, { yPercent: 0, duration: TEXT_DURATION, ease: 'power3.out', stagger: STAGGER }, TEXT_AT)
    .fromTo(b.rest, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: TEXT_DURATION * 0.8, ease: 'power3.out', stagger: 0.06 }, TEXT_AT + 0.1);

  // The second edit can now be shown: its text waits hidden in its masks.
  gsap.set(b.view, { autoAlpha: 1 });

  // The page opens on the morning edit, its headline rising into place.
  gsap
    .timeline()
    .fromTo(a.split.lines, { yPercent: 115 }, { yPercent: 0, duration: 0.9, ease: 'power3.out', stagger: 0.06 }, 0.1)
    .fromTo(a.rest, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.08 }, 0.25);
});
