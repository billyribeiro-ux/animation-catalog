/**
 * Split-flap sentence board. A five-word line rests on five Solari-style word tiles.
 * Every few seconds the whole sentence ripples to the next one: each tile folds its
 * upper flap down around the tile's mid hinge, then unfolds a lower flap carrying the
 * new word, so the sentence updates word by word like a departure board.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SENTENCES = [
  'THE NIGHT TRAIN DEPARTS MIDNIGHT',
  'EVERY PLATFORM SMELLS OF RAIN',
  'STAND BEHIND THE YELLOW LINE',
  'ARRIVALS ARE DELAYED UNTIL DAWN',
  'ALL GOOD JOURNEYS BEGIN UNFINISHED',
];
const FLIP = 0.5; // seconds one tile takes to fold and land
const STAGGER = 0.16; // seconds between tiles starting their flip
const HOLD = 0.3; // seconds the settled sentence rests before the next ripple
const FS = 64; // tile font size before the board is scaled to fit
// ---------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const scaleEl = document.querySelector('[data-scale]');
const slotsWrap = document.querySelector('[data-slots]');
const footIndex = document.querySelector('[data-index]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const words = SENTENCES.map((line) => line.split(' '));
const SLOTS = words[0].length;

const meas = document.createElement('span');
meas.className = 'measure';
document.body.appendChild(meas);

function makeSlot(width) {
  const slot = {
    el: document.createElement('div'),
    halves: {},
    txt: {},
    cur: '',
  };
  slot.el.className = 'slot';
  slot.el.style.width = width + 'px';
  ['top', 'bottom', 'ft', 'fb'].forEach((key) => {
    const half = document.createElement('div');
    half.className = key[0] === 'f' ? 'half flap ' + key : 'half ' + key;
    const txt = document.createElement('span');
    txt.className = 'txt';
    half.appendChild(txt);
    slot.el.appendChild(half);
    slot.halves[key] = half;
    slot.txt[key] = txt;
  });
  return slot;
}

const slots = [];
let timeline = null;

function build() {
  const widths = [];
  for (let i = 0; i < SLOTS; i++) {
    let widest = 0;
    words.forEach((line) => {
      meas.textContent = line[i];
      widest = Math.max(widest, meas.offsetWidth);
    });
    widths.push(Math.ceil(widest + FS * 0.14));
  }
  slotsWrap.textContent = '';
  slots.length = 0;
  for (let i = 0; i < SLOTS; i++) {
    const slot = makeSlot(widths[i]);
    const first = words[0][i];
    slot.cur = first;
    slot.txt.top.textContent = first;
    slot.txt.bottom.textContent = first;
    slotsWrap.appendChild(slot.el);
    slots.push(slot);
  }
  const hinge = document.createElement('div');
  hinge.className = 'hinge';
  slotsWrap.appendChild(hinge);
  board.style.setProperty('--fs', FS + 'px');
  fit();
}

function fit() {
  const natural = board.offsetWidth; // unaffected by the wrapper's transform
  const avail = scaleEl.parentElement.clientWidth;
  const scale = Math.min(1, avail / Math.max(1, natural));
  scaleEl.style.transform = 'scale(' + scale + ')';
}

function flipWord(tl, at, slot, word) {
  tl.call(
    () => {
      slot.txt.top.textContent = word; // sits behind the falling flap
      slot.txt.ft.textContent = slot.cur; // the flap carries the old word down
      slot.txt.fb.textContent = word; // the lower flap lands with the new word
    },
    null,
    at
  );
  tl.set(slot.halves.ft, { autoAlpha: 1, rotateX: 0 }, at);
  tl.to(slot.halves.ft, { rotateX: -90, duration: FLIP / 2, ease: 'power2.in' }, at);
  tl.call(
    () => {
      slot.txt.bottom.textContent = word;
      slot.cur = word;
    },
    null,
    at + FLIP / 2
  );
  tl.set(slot.halves.ft, { autoAlpha: 0 }, at + FLIP / 2);
  tl.set(slot.halves.fb, { autoAlpha: 1, rotateX: 90 }, at + FLIP / 2);
  tl.to(slot.halves.fb, { rotateX: 0, duration: FLIP / 2, ease: 'power2.out' }, at + FLIP / 2);
  tl.set(slot.halves.fb, { autoAlpha: 0 }, at + FLIP);
}

document.fonts.ready.then(() => {
  build();
  if (reduced) return;
  timeline = gsap.timeline({ repeat: -1, repeatDelay: HOLD });
  const settle = (SLOTS - 1) * STAGGER + FLIP;
  let cursor = 0.2;
  SENTENCES.forEach((line, s) => {
    const next = words[(s + 1) % SENTENCES.length];
    slots.forEach((slot, i) => flipWord(timeline, cursor + i * STAGGER, slot, next[i]));
    timeline.call(
      () => {
        const shown = ((s + 1) % SENTENCES.length) + 1;
        footIndex.textContent =
          String(shown).padStart(2, '0') + ' / ' + String(SENTENCES.length).padStart(2, '0');
      },
      null,
      cursor + settle
    );
    cursor += settle + HOLD;
  });
});

window.addEventListener('resize', fit);
