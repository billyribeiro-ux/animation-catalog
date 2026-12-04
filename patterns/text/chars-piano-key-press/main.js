/**
 * Chars piano key press. The headline is a keybed: each letter sits on a piano
 * key under a red felt strip. An endlessly repeating timeline plays a traveling
 * arpeggio — keys tap down, rebound on an elastic spring, light an amber glow
 * and update a note readout — while the black keys answer between the beats
 * and a final chord brings the whole word down together.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STEP = 0.16; // seconds between successive keys in the arpeggio
const PRESS_DEPTH = 9; // pixels a white key travels down
const BLACK_DEPTH = 7; // pixels a black key travels down
const GLOW_PEAK = 0.85; // how far the amber underglow opens
const CHORD_T = 1.9; // when the full-word chord lands, seconds
const NOTES = ['C3', 'D3', 'E3', 'F3', 'G3', 'A3', 'B3', 'C4', 'D4'];
// ---------------------------------------------------------------------------------------------

const keys = [...document.querySelectorAll('.key')];
const faces = [...document.querySelectorAll('.face')];
const glows = [...document.querySelectorAll('.glow')];
const blacks = [...document.querySelectorAll('[data-black]')].sort(
  (a, b) => Number(a.dataset.black) - Number(b.dataset.black)
);
const noteEl = document.querySelector('[data-note]');

function setNote(name) {
  noteEl.textContent = name;
}

const tl = gsap.timeline({ repeat: -1, defaults: { ease: 'none' } });

keys.forEach((key, i) => {
  const t = i * STEP;
  tl.to(key, { y: PRESS_DEPTH, duration: 0.1, ease: 'power2.in' }, t);
  tl.to(key, { y: 0, duration: 0.4, ease: 'elastic.out(1, 0.42)' }, t + 0.1);
  tl.to(glows[i], { opacity: GLOW_PEAK, duration: 0.08, ease: 'power1.out' }, t);
  tl.to(glows[i], { opacity: 0, duration: 0.3, ease: 'power1.in' }, t + 0.14);
  tl.to(faces[i], { color: '#b5402c', duration: 0.08 }, t);
  tl.to(faces[i], { color: '#241d15', duration: 0.25 }, t + 0.12);
  tl.call(setNote, [NOTES[i]], t);
});

// The black keys answer halfway between the white keys they sit between.
blacks.forEach((black) => {
  const b = Number(black.dataset.black);
  const t = (b - 0.5) * STEP;
  tl.to(black, { y: BLACK_DEPTH, duration: 0.08, ease: 'power2.in' }, t);
  tl.to(black, { y: 0, duration: 0.3, ease: 'elastic.out(1, 0.5)' }, t + 0.08);
});

// The chord: every key of the word down together, then the loop rests.
tl.to(keys, { y: 7, duration: 0.09, ease: 'power2.in' }, CHORD_T);
tl.to(keys, { y: 0, duration: 0.45, ease: 'elastic.out(1, 0.4)' }, CHORD_T + 0.09);
tl.to(glows, { opacity: GLOW_PEAK, duration: 0.08 }, CHORD_T);
tl.to(glows, { opacity: 0, duration: 0.34 }, CHORD_T + 0.12);
tl.call(setNote, ['C major — tutti'], CHORD_T);
