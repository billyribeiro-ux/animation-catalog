/**
 * Prose-to-verse re-break. The paragraph is laid out twice — justified prose and short
 * verse lines — and every word is measured in both states. The words are then absolutely
 * positioned and scrubbed by scroll from their prose spot to their line in the stanza, a
 * verse line at a time, while a measure ruler above the panel follows the longest current
 * line in pixels and in ch.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PROSE = 'The tide writes in pencil, the cliff in stone. Between the two the shore keeps every version of the hill. What the water lifts at four it lays down before six — patient as a mason who knows the wall was always his.';
const BREAKS = [5, 4, 3, 3, 5, 6, 6, 4, 3, 3]; // words per verse line; a stanza ends after lines 2 and 5
const SCRUB = 1.0; // seconds the re-break lags behind the scroll
const FLIGHT = 0.1; // travel time of one line, in scroll progress
const TAIL_AT = 0.02; // the stanza tail (verse lines 5-9) drains first, so the
const PACE_TAIL = 0.07; // mid stop shows prose head and verse tail with no word in flight
const HEAD_AT = 0.52; // the stanza head (verse lines 0-4) travels in the second half
const PACE_HEAD = 0.08; // start step between head lines
const GROW_BY = 0.45; // scroll progress by which the plate has grown to the verse height
// ----------------------------------------------------------------------------------------------

const field = document.querySelector('[data-field]');
const proseEl = document.querySelector('[data-prose]');
const verseEl = document.querySelector('[data-verse]');
const layer = document.querySelector('[data-layer]');
const bar = document.querySelector('[data-bar]');
const chEl = document.querySelector('[data-ch]');

const tokens = PROSE.split(' ');
const lines = [];
let cursor = 0;
BREAKS.forEach((count) => {
  lines.push(tokens.slice(cursor, cursor + count));
  cursor += count;
});
if (cursor < tokens.length) lines[lines.length - 1].push(...tokens.slice(cursor));

const lineOf = [];
const inLine = [];
lines.forEach((line, k) => {
  line.forEach((word, j) => {
    lineOf.push(k);
    inLine.push(j);
  });
});

const proseSpans = [];
const verseSpans = [];
const movers = [];

(function build() {
  const pFrag = document.createDocumentFragment();
  tokens.forEach((word) => {
    const span = document.createElement('span');
    span.className = 'wdt';
    span.textContent = word;
    proseSpans.push(span);
    pFrag.append(span, document.createTextNode(' '));
  });
  proseEl.appendChild(pFrag);

  const vFrag = document.createDocumentFragment();
  lines.forEach((line, k) => {
    const row = document.createElement('div');
    row.className = k === 1 || k === 4 ? 'vl gap' : 'vl';
    line.forEach((word) => {
      const span = document.createElement('span');
      span.className = 'wdt';
      span.textContent = word;
      verseSpans.push(span);
      row.append(span, document.createTextNode(' '));
    });
    vFrag.appendChild(row);
  });
  verseEl.appendChild(vFrag);

  const lFrag = document.createDocumentFragment();
  tokens.forEach((word) => {
    const span = document.createElement('span');
    span.className = 'wdt';
    span.textContent = word;
    movers.push(span);
    lFrag.appendChild(span);
  });
  layer.appendChild(lFrag);
})();

const P = [];
const V = [];
const wordW = [];
const state = { p: 0 };
let width0 = 1;
let width1 = 1;
let ch0 = 60;
let ch1 = 26;
let fieldH0 = 10;
let fieldH1 = 10;
let padTB = 0;
let padLR = 0;
let padL = 0;
const meter = document.createElement('canvas');
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (u) => u * u * (3 - 2 * u);

function measure() {
  P.length = 0;
  V.length = 0;
  wordW.length = 0;
  // Reset field width before measuring sources so prose wraps at its natural full measure.
  field.style.width = '';
  // The hidden sources are absolutely positioned, so they are the offsetParent of their
  // own spans: add each source block's offset to reach field coordinates.
  const pb = { x: proseEl.offsetLeft, y: proseEl.offsetTop };
  const vb = { x: verseEl.offsetLeft, y: verseEl.offsetTop };
  proseSpans.forEach((span) => {
    P.push({ x: pb.x + span.offsetLeft, y: pb.y + span.offsetTop });
    wordW.push(span.offsetWidth);
  });
  verseSpans.forEach((span) => V.push({ x: vb.x + span.offsetLeft, y: vb.y + span.offsetTop }));
  padL = pb.x + proseSpans[0].offsetLeft;
  const widest = (list) => list.reduce((max, span) => Math.max(max, span.offsetLeft + span.offsetWidth), 0) - proseSpans[0].offsetLeft;
  width0 = Math.max(120, widest(proseSpans));
  width1 = Math.max(80, widest(verseSpans));
  fieldH0 = proseEl.offsetHeight;
  fieldH1 = verseEl.offsetHeight;
  const cs = getComputedStyle(field);
  padTB = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
  padLR = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
  const mctx = meter.getContext('2d');
  mctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const chW = Math.max(1, mctx.measureText('0').width);
  ch0 = width0 / chW;
  ch1 = width1 / chW;
}

const starts = lines.map((_, k) => (k >= 5 ? TAIL_AT + (k - 5) * PACE_TAIL : HEAD_AT + k * PACE_HEAD));

function render(p) {
  let maxRight = 0;
  movers.forEach((span, i) => {
    const start = starts[lineOf[i]] + inLine[i] * 0.006;
    const u = smooth(clamp01((p - start) / FLIGHT));
    const a = P[i];
    const b = V[i];
    const x = a.x + (b.x - a.x) * u;
    const y = a.y + (b.y - a.y) * u;
    span.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
    if (x + wordW[i] > maxRight) maxRight = x + wordW[i];
  });
  const liveW = Math.max(width1, maxRight - padL);
  const g = smooth(clamp01(p));
  const gh = smooth(clamp01(p / GROW_BY));
  bar.style.width = `${((100 * (width0 + (width1 - width0) * g)) / width0).toFixed(2)}%`;
  chEl.textContent = `${Math.round(ch0 + (ch1 - ch0) * g)} ch`;
  field.style.width = `${(liveW + padLR + 12).toFixed(1)}px`;
  field.style.height = `${(fieldH0 + (fieldH1 - fieldH0) * gh + padTB).toFixed(1)}px`;
}

document.fonts.ready.then(() => {
  field.classList.add('ready');
  measure();
  render(0);
  gsap.to(state, {
    p: 1,
    ease: 'none',
    duration: 1,
    onUpdate() {
      render(state.p);
    },
    scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  });
});

window.addEventListener('resize', () => {
  measure();
  render(state.p);
});
