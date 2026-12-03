/**
 * Human typewriter reveal. Every block is split into characters after the fonts are ready and
 * hidden; a timeline then uncovers them one at a time at uneven, human intervals — a seeded
 * jitter on every gap, plus a longer breath after punctuation — while a caret tracks the
 * typing position across the page and blinks while the text waits.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const BASE_GAP = 0.052; // mean seconds between typed characters
const JITTER = 1.1; // share of random variation applied to every gap
const PUNCT_PAUSE = 0.34; // extra seconds of thought after . , ; : — ? !
const START_AT = 0.25; // seconds before the first character appears
// ---------------------------------------------------------------------------------------------

const blocks = [...document.querySelectorAll('[data-type]')];
const field = document.querySelector('[data-field]');
const caret = document.querySelector('[data-caret]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Seeded random, so the rhythm is identical on every visit.
let seed = 11;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

let splits = [];
let typing = null;
let chars = [];
let times = [];

function build() {
  // Split words as well as characters, so lines can only break between words.
  splits = blocks.map((block) => SplitText.create(block, { type: 'chars,words' }));
  chars = splits.flatMap((split) => split.chars);
  gsap.set(blocks, { autoAlpha: 1 });
  chars.forEach((char) => gsap.set(char, { autoAlpha: 0 }));
  typing = gsap.timeline({ delay: START_AT });
  let at = 0;
  times = chars.map((char) => {
    typing.set(char, { autoAlpha: 1 }, at);
    const letter = char.textContent;
    let gap = BASE_GAP * (1 - JITTER * 0.5 + rand() * JITTER);
    if (letter === ' ') gap += 0.02;
    if ('.,;:—?!'.includes(letter)) gap += PUNCT_PAUSE * (0.5 + rand());
    at += gap;
    return at;
  });
}

if (reduced) {
  document.querySelectorAll('[data-type]').forEach((el) => {
    el.style.visibility = 'visible';
  });
  if (caret) caret.style.display = 'none';
} else {
  document.fonts.ready.then(build);

  // The caret chases the first character that has not been typed yet.
  gsap.ticker.add(() => {
    if (!typing || !chars.length) return;
    let count = 0;
    const now = typing.time();
    while (count < times.length && times[count] <= now) count++;
    const atEnd = count >= chars.length;
    const target = chars[Math.min(count, chars.length - 1)];
    const x = atEnd ? target.offsetLeft + target.offsetWidth : target.offsetLeft;
    caret.style.transform = `translate(${x}px, ${target.offsetTop}px)`;
    caret.style.height = `${target.offsetHeight * 0.92}px`;
  });

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!splits.length) return;
      if (typing) typing.kill();
      splits.forEach((split) => split.revert());
      build();
    }, 250);
  });
}
