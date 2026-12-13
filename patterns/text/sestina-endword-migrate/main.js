/**
 * Sestina end-word migration.
 * The poem shows one stanza at a time on a dark specimen plate: its body text on the
 * left, its six end-words right-aligned one per line on the right. As the scroll hands
 * one stanza to the next, the end-words glide from their old line-ends to their new
 * ones along the sestina permutation (last, first, fifth, second, fourth, third),
 * arcing over faint trails while the old body ghosts out and the new one fades in.
 * Everything is computed directly from ScrollTrigger progress, so every scroll stop
 * settles into an exact state.
 */

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ROW_H = 64;        // height of one line row, px
const WORD_TOP = 12;     // offset of a word inside its row
const MIG_LEN = 0.32;    // share of the scroll each migration takes
const FLIGHT0 = 0.19;    // migration progress when the first word leaves
const FLIGHT_LEN = 0.36; // how long one word's own flight takes
const STAG = 0.06;       // how much later a word leaves than the one before it
const FLIGHT_ORDER = [2, 5, 4, 0, 1, 3]; // departure order of the six end-words
const BODY_OUT = 0.8;    // migration progress when the old body is gone
const BODY_IN = 0.82;    // migration progress when the new body starts to arrive
const PATH_REST = 0.14;  // faint opacity the trails keep after arrival
const TRACK_VH = 880;    // scroll range in viewport heights
const WORDCOL_W = 260;   // width of the end-word column, px
// ---------------------------------------------------------------------------------------------

const WORDS = ['sea', 'wind', 'lantern', 'salt', 'name', 'home'];
const BODIES = [
  [
    'We left at dusk on the open',
    'with nothing at our backs but the',
    'a gull keeps pace with the',
    'and the hull remembers the',
    'someone sings to keep the',
    'of the harbour we call',
  ],
  [
    'Six nights out and the coble is',
    'and the chart still answers',
    'our coats dried stiff with',
    'the mast hums with the',
    'the coast wakes us by',
    'each pier lifts its own',
  ],
  [
    'at the masthead a swaying',
    'and the light walks us',
    'into the teeth of the',
    'one more hour of the',
    'till we taste nothing but',
    'and answer to our',
  ],
];
// end-word order of each stanza, as indices into WORDS
const ORDERS = [
  [0, 1, 2, 3, 4, 5],
  [5, 0, 4, 1, 3, 2],
  [2, 5, 3, 0, 1, 4],
];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
// scroll segments: stanza 0, migration 0, stanza 1, migration 1, stanza 2
const SEG = [0, 0.13, 0.13 + MIG_LEN, 0.56, 0.56 + MIG_LEN, 1];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

const bodiesHost = document.querySelector('[data-bodies]');
const wordsHost = document.querySelector('[data-words]');
const pathsSvg = document.querySelector('[data-paths]');
const stanzaEl = document.querySelector('[data-stanza]');
const orderEl = document.querySelector('[data-order]');
const fill = document.querySelector('[data-fill]');

const bodies = BODIES.map((lines, s) => {
  const el = document.createElement('div');
  el.className = 'body';
  lines.forEach((text) => {
    const row = document.createElement('div');
    row.className = 'row';
    const span = document.createElement('span');
    span.textContent = text;
    const lead = document.createElement('i');
    lead.className = 'lead';
    row.append(span, lead);
    el.appendChild(row);
  });
  el.style.opacity = s === 0 ? '1' : '0';
  bodiesHost.appendChild(el);
  return el;
});

const words = WORDS.map((w) => {
  const el = document.createElement('span');
  el.className = 'word';
  el.textContent = w;
  wordsHost.appendChild(el);
  return el;
});

const paths = WORDS.map(() => {
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('fill', 'none');
  p.setAttribute('stroke', '#c96a35');
  p.setAttribute('stroke-width', '3');
  pathsSvg.appendChild(p);
  return p;
});

let shownStanza = -1;
const pathKeys = new Array(WORDS.length).fill('');

// one word's glide between stanza m and m+1, in the 260x384 word column
function wordMove(m, i) {
  const fromRow = ORDERS[m].indexOf(i);
  const toRow = ORDERS[m + 1].indexOf(i);
  const dir = toRow > fromRow ? 1 : -1; // down-movers arc right, up-movers arc left
  const travel = Math.abs(toRow - fromRow) / 5;
  return { fromRow, toRow, dir, travel };
}

// trail arc for a word, drawn once per migration: anchored at the word's own line-end
// (its measured centre) and bowed so the curve meets the word at the top of its flight
function ensurePath(m, i) {
  const w = words[i].offsetWidth || 120;
  const key = `${m}:${Math.round(w)}`;
  if (pathKeys[i] === key) return;
  pathKeys[i] = key;
  const { fromRow, toRow, dir, travel } = wordMove(m, i);
  const x0 = WORDCOL_W - w / 2;
  const y0 = fromRow * ROW_H + ROW_H / 2;
  const y1 = toRow * ROW_H + ROW_H / 2;
  const cx = x0 + dir * (28 + travel * 32);
  paths[i].setAttribute('d', `M ${x0} ${y0} Q ${cx} ${(y0 + y1) / 2} ${x0} ${y1}`);
}

function render(p) {
  let phase;
  if (p < SEG[1]) phase = { type: 's', s: 0 };
  else if (p < SEG[2]) phase = { type: 'm', m: 0, t: (p - SEG[1]) / MIG_LEN };
  else if (p < SEG[3]) phase = { type: 's', s: 1 };
  else if (p < SEG[4]) phase = { type: 'm', m: 1, t: (p - SEG[3]) / MIG_LEN };
  else phase = { type: 's', s: 2 };

  bodies.forEach((el, s) => {
    let o = 0;
    if (phase.type === 's') o = s === phase.s ? 1 : 0;
    else if (s === phase.m) o = 1 - clamp(phase.t / BODY_OUT, 0, 1);
    else if (s === phase.m + 1) o = clamp((phase.t - BODY_IN) / (1 - BODY_IN), 0, 1);
    el.style.opacity = o.toFixed(3);
  });

  words.forEach((el, i) => {
    let row = 0;
    let arc = 0;
    let lift = 0;
    let flying = false;
    if (phase.type === 's') {
      row = ORDERS[phase.s].indexOf(i);
    } else {
      const { fromRow, toRow, dir, travel } = wordMove(phase.m, i);
      // each word flies in its own window, so a mid-glide stop catches some words
      // between line-ends while others wait or have landed
      const f0 = FLIGHT0 + FLIGHT_ORDER.indexOf(i) * STAG;
      const fl = easeInOutCubic(clamp((phase.t - f0) / FLIGHT_LEN, 0, 1));
      row = fromRow + (toRow - fromRow) * fl;
      arc = Math.sin(fl * Math.PI) * dir * (14 + travel * 16);
      lift = Math.sin(fl * Math.PI);
      flying = fl > 0.001 && fl < 0.999;
    }
    el.style.transform = `translate3d(${arc.toFixed(1)}px, ${(row * ROW_H + WORD_TOP).toFixed(1)}px, 0) scale(${(1 + 0.1 * lift).toFixed(3)})`;
    el.style.zIndex = flying ? '5' : '1';
    el.style.textShadow = lift > 0.05 ? '0 10px 22px rgba(0, 0, 0, 0.45)' : 'none';
  });

  paths.forEach((path, i) => {
    let o = 0;
    if (phase.type === 'm') {
      ensurePath(phase.m, i);
      const f0 = FLIGHT0 + FLIGHT_ORDER.indexOf(i) * STAG;
      const fl = clamp((phase.t - f0) / FLIGHT_LEN, 0, 1);
      o = PATH_REST + (0.65 - PATH_REST) * Math.sin(fl * Math.PI);
    } else if (phase.s > 0) {
      ensurePath(phase.s - 1, i);
      o = PATH_REST;
    }
    path.style.strokeOpacity = o.toFixed(3);
  });

  const shown = phase.type === 'm' ? (phase.t > 0.5 ? phase.m + 1 : phase.m) : phase.s;
  if (shown !== shownStanza) {
    shownStanza = shown;
    stanzaEl.textContent = `Stanza ${ROMAN[shown]}`;
    orderEl.textContent = ORDERS[shown].map((w) => ROMAN[w]).join(' · ');
  }
  gsap.set(fill, { scaleX: p });
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    render(self.progress);
  },
});
render(0);
