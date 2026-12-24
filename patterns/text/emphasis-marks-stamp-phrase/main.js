/**
 * Emphasis marks, stamped word by word.
 *
 * A pull quote on ruled exercise paper. After the fonts are ready every word is measured and
 * a row of vermilion dots is laid above it in a marks layer. As the scroll advances the rows
 * stamp in reading order — each lands with a small overshoot and settles, like a tutor's
 * pen — while a chip counts the words emphasised so far. By the end of the scroll every word
 * of the quote is dotted and the pass is complete.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1;          // seconds the plate lags behind the scroll
const TRACK_VH = 480;     // scroll range of the page, in viewport heights
const STAMP_START = 0.05; // timeline time the first word is stamped
const STAMP_END = 0.84;   // timeline time the last word begins to stamp
const STAMP_LAND = 0.055; // timeline time one row takes to land and settle
const DOT_GAP = 9;        // px between the dots of one row
const DOT_CLEAR = 3;      // px between a word's inline-box top and its dot row
// -----------------------------------------------------------------------------------------------

const QUOTE =
  'A reader meets the page as a field of noise; emphasis is how a page admits what matters: the marks a teacher inked above our lines land, word by word, where the eye must stop.';

const qwrap = document.querySelector('[data-qwrap]');
const quote = document.querySelector('[data-quote]');
const layer = document.querySelector('[data-marks]');
const countOut = document.querySelector('[data-count]');
const totalOut = document.querySelector('[data-total]');
const stateOut = document.querySelector('[data-state]');

quote.innerHTML = QUOTE.trim().split(/\s+/).map((w) => `<span class="q">${w}</span>`).join(' ');
const spans = [...quote.querySelectorAll('.q')];

let timeline = null;
let stamps = [];

function build() {
  if (timeline) {
    timeline.scrollTrigger?.kill();
    timeline.kill();
    timeline = null;
  }
  layer.replaceChildren();
  const qb = qwrap.getBoundingClientRect();
  stamps = spans.map((el) => {
    const r = el.getBoundingClientRect();
    const n = Math.max(3, Math.min(9, Math.floor((r.width - 12) / (10 + DOT_GAP))));
    const row = document.createElement('div');
    row.className = 'mark';
    row.style.gap = `${DOT_GAP}px`;
    for (let i = 0; i < n; i++) row.appendChild(document.createElement('i'));
    layer.appendChild(row);
    const w = n * 10 + (n - 1) * DOT_GAP;
    gsap.set(row, {
      left: r.left + r.width / 2 - w / 2 - qb.left,
      top: r.top - qb.top + DOT_CLEAR,
      opacity: 0,
      scale: 1.6,
      transformOrigin: '50% 50%',
    });
    return { row, t: 0 };
  });
  totalOut.textContent = String(stamps.length).padStart(2, '0');

  timeline = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
  stamps.forEach((s, i) => {
    s.t = STAMP_START + (STAMP_END - STAMP_START) * (i / Math.max(1, stamps.length - 1));
    timeline.fromTo(
      s.row,
      { opacity: 0, scale: 1.6 },
      { opacity: 1, scale: 1, duration: STAMP_LAND, ease: 'back.out(2.4)' },
      s.t
    );
  });
  // The readout belongs on the timeline's own onUpdate: the ScrollTrigger stops firing while
  // the scrub is still settling, and the chip would freeze on a mid-count number.
  timeline.eventCallback('onUpdate', () => readout(timeline.totalProgress()));
  readout(0);
  ScrollTrigger.refresh();
}

function readout(p) {
  const done = stamps.filter((s) => p >= s.t).length;
  countOut.textContent = String(done).padStart(2, '0');
  stateOut.textContent =
    p <= STAMP_START + 0.01 ? 'awaiting the pass'
    : p < STAMP_END + STAMP_LAND - 0.01 ? 'marking the copy'
    : 'pass complete — every word dotted';
}

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(build, 180);
});

document.fonts.ready.then(() => requestAnimationFrame(build));
