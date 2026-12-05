/**
 * Morse lamp: scroll scrubs the timeline of a signal lamp transmitting "SS NORTHERN LIGHT".
 * The lamp blinks each dot and dash (glow and beam flare while keyed), the decoded
 * transcript fills letter by letter beneath it, the word gaps light as they pass, and the
 * A-Z key lights each letter as it is decoded. Every frame is a pure function of progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the lamp lags behind the scroll
const TRACK_VH = 520; // scroll range in viewport heights
const MESSAGE = 'SS NORTHERN LIGHT';
const LEAD_IN = 0.35; // timeline units already elapsed at progress zero (lamp starts keyed)
const DOT = 1; // timeline units per dot; dash is 3, symbol gap 1, letter gap 3, word gap 7
// ---------------------------------------------------------------------------------------------

const MORSE = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..',
  J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.',
  S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
};

// Compile the message into a timeline: keyed segments, letters and their marks.
const onSegs = [];
const letters = [];
let t = 0;
MESSAGE.split(' ').forEach((word, wi, words) => {
  [...word].forEach((ch) => {
    const code = MORSE[ch];
    const start = t;
    const marks = [];
    [...code].forEach((s, si) => {
      const d = s === '.' ? DOT : DOT * 3;
      onSegs.push([t, t + d]);
      marks.push([t, t + d]);
      t += d;
      if (si < code.length - 1) t += DOT;
    });
    letters.push({ ch, start, end: t, marks });
    t += DOT * 3;
  });
  if (wi < words.length - 1) t += DOT * 4; // word gap on top of the trailing letter gap
});
const END = t - DOT * 3; // the final letter gap is not part of the transmission

const run = document.querySelector('[data-run]');
const lamp = document.querySelector('[data-lamp]');
const glow = document.querySelector('[data-glow]');
const beam = document.querySelector('[data-beam]');
const sending = document.querySelector('[data-sending]');
const symbolOut = document.querySelector('[data-symbol]');
const transcript = document.querySelector('[data-transcript]');
const tilesRow = document.querySelector('[data-tiles]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const timeAt = (p) => LEAD_IN + p * (END - LEAD_IN);

// Transcript cells with their dot/dash marks, and a slash at each word gap.
const cells = [];
const gaps = [];
const used = new Set();
MESSAGE.split(' ').forEach((word, wi, words) => {
  if (wi > 0) {
    const gap = document.createElement('span');
    gap.className = 'wgap';
    gap.textContent = '/';
    transcript.appendChild(gap);
    gaps.push({ el: gap, at: letters[cells.length - 1].end });
  }
  [...word].forEach((ch) => {
    const letter = letters.find((l) => l.ch === ch && !used.has(l));
    used.add(letter);
    const cell = document.createElement('div');
    cell.className = 'cell';
    const marksRow = document.createElement('div');
    marksRow.className = 'marks';
    const markEls = letter.marks.map(([a, b]) => {
      const mark = document.createElement('i');
      mark.className = b - a > DOT ? 'h' : 'd';
      marksRow.appendChild(mark);
      return mark;
    });
    const chEl = document.createElement('div');
    chEl.className = 'ch';
    chEl.textContent = ch;
    cell.appendChild(marksRow);
    cell.appendChild(chEl);
    transcript.appendChild(cell);
    cells.push({ el: cell, letter, markEls });
  });
});

// Key legend, one tile per letter of the alphabet.
const tiles = {};
Object.keys(MORSE).forEach((ch) => {
  const tile = document.createElement('div');
  tile.className = 'tile';
  tile.innerHTML = `<b>${ch}</b><span>${MORSE[ch]}</span>`;
  tilesRow.appendChild(tile);
  tiles[ch] = tile;
});

const isKeyed = (time) => onSegs.some(([a, b]) => a <= time && time <= b);

function update(progress) {
  const time = timeAt(progress);
  const complete = time >= END;
  const keyed = complete || isKeyed(time);

  lamp.classList.toggle('on', keyed);
  glow.style.opacity = keyed ? '1' : '0.1';
  beam.style.opacity = keyed ? '1' : '0';

  const active = letters.find((l) => time >= l.start && time < l.end + DOT * 3);
  if (complete) {
    sending.textContent = 'MESSAGE COMPLETE';
    symbolOut.textContent = '●';
  } else if (active) {
    sending.textContent = `SENDING ${active.ch}`;
    const mark = active.marks.find(([a, b]) => a <= time && time <= b);
    symbolOut.textContent = mark ? (mark[1] - mark[0] > DOT ? '—' : '·') : '·';
  } else {
    sending.textContent = 'KEY UP';
    symbolOut.textContent = '';
  }

  cells.forEach(({ el, letter, markEls }) => {
    const done = time >= letter.end;
    const hot = time >= letter.start;
    el.classList.toggle('hot', hot);
    el.classList.toggle('done', done);
    markEls.forEach((mark, i) => {
      const [a, b] = letter.marks[i];
      mark.classList.toggle('lit', time >= b || (time >= a && time <= b));
    });
  });
  gaps.forEach(({ el, at }) => el.classList.toggle('lit', time >= at));
  letters.forEach((letter) => tiles[letter.ch].classList.toggle('lit', time >= letter.end));

  readout.textContent = String(Math.round(progress * 100)).padStart(3, '0');
  fill.style.transform = `scaleX(${progress})`;
}

let progress = 0;
ScrollTrigger.create({
  trigger: run,
  start: 'top top',
  end: 'bottom bottom',
  scrub: SCRUB,
  onUpdate(self) {
    progress = self.progress;
    update(progress);
  },
});

update(0);
window.addEventListener('resize', () => update(progress));
