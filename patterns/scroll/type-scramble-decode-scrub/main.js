/**
 * Scramble-decode scrub. Three headline lines sit in scrambled glyphs; scroll scrubs a
 * ScrambleText tween across each line in sequence, so characters resolve left to right while
 * an amber sweep runs beneath the line and its status chip decodes from ENCRYPTED to DECODED.
 * Reversing the scroll re-encrypts the copy. One scrubbed timeline spans the whole sequence.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';

gsap.registerPlugin(ScrollTrigger, ScrambleTextPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the decode lags behind the scroll
const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&@$?!'; // glyph pool while scrambling
const LINE_WINDOW = 0.22; // timeline seconds for one line to decode
const FIRST_AT = 0.04; // timeline second the first line starts
const LINE_STEP = 0.26; // timeline seconds between line starts
// ---------------------------------------------------------------------------------------------

const lines = [...document.querySelectorAll('[data-text]')];
const sweeps = [...document.querySelectorAll('[data-sweep]')];
const chips = [...document.querySelectorAll('[data-chip]')];
const outro = document.querySelector('[data-outro]');
const integrity = document.querySelector('[data-integrity]');

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      integrity.textContent = `${String(Math.round(self.progress * 100)).padStart(3, '0')}%`;
    },
  },
});

lines.forEach((line, index) => {
  const start = FIRST_AT + index * LINE_STEP;
  timeline.to(line, { scrambleText: { text: line.getAttribute('data-text'), chars: CHARS }, duration: LINE_WINDOW }, start);
  timeline.to(sweeps[index], { scaleX: 1, duration: LINE_WINDOW + 0.02 }, start);
  timeline.to(chips[index], { scrambleText: { text: 'DECODED', chars: CHARS }, duration: 0.05 }, start + LINE_WINDOW - 0.03);
});
timeline.to(outro, { opacity: 1, y: 0, duration: 0.1, ease: 'power1.out' }, 0.86);
