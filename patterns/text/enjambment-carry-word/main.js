/**
 * Enjambment, performed. A carried word hangs past the end of its line at the right margin;
 * a reading line sweeps down the poem as the page scrolls, and as it arrives the word slips
 * down in a small arc and re-seats itself as the first word of the line below, which slides
 * aside to make room. Every position is a pure function of scroll progress, so the gate's
 * stops land on the composed states: word at margin, mid-slip, re-seated line.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SLIP_START = 0.44; // scroll progress where the word leaves its line
const SLIP_END = 0.58; // progress where it is seated on the line below
const RL_START = 0.14; // the reading line starts its sweep down the stanza
const RL_END = 0.66; // and comes to rest just below it
const ARC = 20; // px the word clings upward mid-slip
const TILT = -4; // deg the word tilts while it slips
const RULE_GAP = 26; // px of rule kept clear on each side of the word where they meet
const NOTE_SWAP_A = 0.56; // margin note crossfade begins
const NOTE_SWAP_B = 0.66; // and completes
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-plate]');
const ground = document.querySelector('[data-ground]');
const poem = document.querySelector('[data-poem]');
const line1 = document.querySelector('[data-ln1]');
const line4 = document.querySelector('[data-ln4]');
const word = document.querySelector('[data-word]');
const rest = document.querySelector('[data-rest]');
const rail = document.querySelector('[data-rail]');
const segL = document.querySelector('[data-seg-l]');
const segR = document.querySelector('[data-seg-r]');
const note = document.querySelector('[data-note]');
const noteA = document.querySelector('[data-note-a]');
const noteB = document.querySelector('[data-note-b]');
const readout = document.querySelector('[data-readout]');

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (t) => t * t * (3 - 2 * t);

let m = null;
let lastP = 0;

function measure() {
  // Read natural positions with the transforms cleared.
  word.style.transform = 'none';
  rest.style.transform = 'none';
  const pl = plate.getBoundingClientRect();
  const w = word.getBoundingClientRect();
  const r = rest.getBoundingClientRect();
  const p = poem.getBoundingClientRect();
  const l1 = line1.getBoundingClientRect();
  const l4 = line4.getBoundingClientRect();
  m = {
    dx: r.left - w.left,
    dy: r.top - w.top,
    ww: w.width,
    wh: w.height,
    wordLeft: w.left - p.left,
    wordTop: w.top - pl.top,
    poemLeft: p.left - pl.left,
    poemRight: p.right - pl.left,
    ruleTop: l1.top - pl.top - 40,
    ruleBottom: l4.bottom - pl.top + 44,
    stanzaBottom: l4.bottom - pl.top,
    noteTop: l4.top - pl.top + 16,
  };
  ground.style.left = `${Math.round(m.poemLeft - 40)}px`;
  ground.style.top = `${Math.round(m.ruleTop - 28)}px`;
  ground.style.width = `${Math.round(m.poemRight - m.poemLeft + 56)}px`;
  ground.style.height = `${Math.round(m.stanzaBottom + 52 - (m.ruleTop - 28))}px`;
  rail.style.left = `${Math.round(m.poemLeft)}px`;
  rail.style.width = `${Math.round(m.poemRight - m.poemLeft)}px`;
  note.style.top = `${Math.round(m.noteTop)}px`;
}

function render(p) {
  lastP = p;
  if (!m) return;

  // The carried word: hang at the margin, slip in an arc, re-seat.
  const s = clamp01((p - SLIP_START) / (SLIP_END - SLIP_START));
  const e = smooth(s);
  const lift = ARC * Math.sin(Math.PI * s);
  word.style.transform = `translate(${(m.dx * e).toFixed(2)}px, ${(m.dy * e - lift).toFixed(2)}px) rotate(${(TILT * (1 - e)).toFixed(2)}deg)`;
  rest.style.transform = `translateX(${(m.ww * e).toFixed(2)}px)`;

  // The reading line sweeps from above the stanza to just below it.
  const rt = clamp01((p - RL_START) / (RL_END - RL_START));
  const y = m.ruleTop + (m.ruleBottom - m.ruleTop) * rt;
  rail.style.top = `${Math.round(y)}px`;

  // The rule parts around the word where their paths cross.
  const wy = m.wordTop + m.dy * e - lift;
  const wb = wy + m.wh;
  const wx = m.wordLeft + m.dx * e;
  const near = y > wy - 14 && y < wb + 14;
  if (near) {
    const gapL = Math.max(0, wx - RULE_GAP - m.poemLeft);
    segL.style.width = `${Math.round(gapL)}px`;
    const rStart = wx + m.ww + RULE_GAP - m.poemLeft;
    const rw = Math.max(0, m.poemRight - m.poemLeft - rStart);
    segR.style.left = `${Math.round(rStart)}px`;
    segR.style.width = `${Math.round(rw)}px`;
  } else {
    segL.style.width = '100%';
    segR.style.width = '0px';
  }

  // The margin note hands over once the word is seated.
  const n = clamp01((p - NOTE_SWAP_A) / (NOTE_SWAP_B - NOTE_SWAP_A));
  noteA.style.opacity = String(1 - n);
  noteB.style.opacity = String(n);

  readout.textContent = String(Math.round(p * 100)).padStart(3, '0');
}

function init() {
  measure();
  render(lastP);
  ScrollTrigger.create({
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate(self) {
      render(self.progress);
    },
  });
}

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.fonts.ready.then(() => {
    measure();
    render(SLIP_END + 0.04);
  });
} else {
  document.fonts.ready.then(init);
}

window.addEventListener('resize', () => {
  measure();
  render(lastP);
});
