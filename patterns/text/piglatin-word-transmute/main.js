/**
 * Pig Latin transmutation. Each word's opening consonant cluster lifts, arcs over the
 * word and lands on its tail while the remaining letters slide forward to close the
 * gap; an AY suffix snaps on behind the landed cluster. The four words transmute in
 * one travelling wave, and the gloss line beneath flips word by word with the drawing.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WORDS = [
  { text: 'THE', cluster: 2 },
  { text: 'QUICK', cluster: 2 },
  { text: 'BROWN', cluster: 2 },
  { text: 'FOX', cluster: 1 },
];
const WORDS_PER_LINE = 2;
const START_AT = 1.45; // s the wave leaves the first word
const WORD_STEP = 0.5; // s between words in the wave
const ARC_TIME = 0.58; // s a cluster letter spends in the air
const ARC_RISE = 0.5; // em the arc rises above the cap line
const ARC_TILT = 9; // deg a flying letter leans at the top of its arc
const HOLD_END = 4.5; // s the pig-latin line holds before the loop turns over
const FADE_LOOP = 0.45; // s of crossfade between runs
const INK = '#ece9df';
const RUST = '#e0602c';
// ---------------------------------------------------------------------------------------------

const block = document.querySelector('.block');
const glossEl = document.querySelector('[data-gloss]');
const plate = document.querySelector('.plate');
const lines = [...document.querySelectorAll('[data-line]')];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let wordMeta = [];
let glossWords = [];
let timeline = null;
let generation = 0;

const pigForm = (w) => w.text.slice(w.cluster) + w.text.slice(0, w.cluster) + 'AY';

function buildDOM() {
  lines.forEach((line) => {
    line.innerHTML = '';
  });
  wordMeta = [];
  WORDS.forEach((w, i) => {
    const line = lines[Math.floor(i / WORDS_PER_LINE)];
    const word = document.createElement('span');
    word.className = 'w';
    const letters = [];
    for (const ch of w.text) {
      const letter = document.createElement('span');
      letter.className = 'l';
      letter.textContent = ch;
      word.appendChild(letter);
      letters.push(letter);
    }
    const ay = document.createElement('span');
    ay.className = 'ay';
    ay.textContent = 'AY';
    word.appendChild(ay);
    line.appendChild(word);
    wordMeta.push({ ...w, word, letters, ay });
  });
  glossEl.innerHTML = '';
  WORDS.forEach((w) => {
    const span = document.createElement('span');
    span.className = 'gw';
    span.textContent = w.text;
    glossEl.appendChild(span);
    glossEl.appendChild(document.createTextNode(' '));
  });
  glossWords = [...glossEl.querySelectorAll('.gw')];
}

/* The cluster letters all shift right by the remaining length R; the remaining letters
   all shift left by the cluster width C; the AY lands exactly at the word's old width. */
function measure() {
  wordMeta.forEach((m, i) => {
    m.lineIndex = Math.floor(i / WORDS_PER_LINE);
    const letters = m.letters;
    const k = m.cluster;
    const last = letters[letters.length - 1];
    const wordW = last.offsetLeft + last.offsetWidth;
    const clusterW = k < letters.length ? letters[k].offsetLeft : wordW;
    m.deltaCluster = wordW - clusterW;
    m.deltaRest = -clusterW;
    m.apex = -parseFloat(getComputedStyle(m.word).fontSize) * ARC_RISE;
    m.ay.style.left = wordW + 'px';
    m.ayWidth = m.ay.offsetWidth;
  });
}

function resetState() {
  wordMeta.forEach((m) => {
    gsap.set(m.letters, { clearProps: 'transform,color' });
    gsap.set(m.ay, { autoAlpha: 0, clearProps: 'transform' });
  });
  gsap.set(
    wordMeta.map((m) => m.word),
    { clearProps: 'transform' }
  );
  WORDS.forEach((w, i) => {
    glossWords[i].textContent = w.text;
    glossWords[i].classList.remove('pig');
  });
}

function flipGloss(index) {
  wordMeta.forEach((m, i) => {
    if (i > index) return;
    glossWords[i].textContent = pigForm(m);
    glossWords[i].classList.add('pig');
  });
}

function choreograph() {
  if (timeline) timeline.kill();
  const gen = generation;
  measure();

  const tl = gsap.timeline({ onComplete: () => { if (gen === generation) choreograph(); } });

  wordMeta.forEach((m, i) => {
    const s = START_AT + WORD_STEP * i;
    const k = m.cluster;
    m.letters.forEach((letter, j) => {
      if (j < k) {
        const t0 = s + 0.06 * j;
        tl.to(letter, { x: m.deltaCluster, duration: ARC_TIME, ease: 'power2.out' }, t0);
        tl.to(letter, { y: m.apex, scale: 1.12, rotation: -ARC_TILT, duration: ARC_TIME / 2, ease: 'power2.out' }, t0);
        tl.to(letter, { y: 0, scale: 1, rotation: ARC_TILT * 0.8, duration: ARC_TIME / 2, ease: 'power2.in' }, t0 + ARC_TIME / 2);
        tl.to(letter, { rotation: 0, duration: 0.1, ease: 'power1.out' }, t0 + ARC_TIME);
        tl.to(letter, { color: RUST, duration: 0.16, ease: 'none' }, t0);
        tl.to(letter, { color: INK, duration: 0.2, ease: 'none' }, t0 + ARC_TIME - 0.05);
      } else {
        tl.to(letter, { x: m.deltaRest, duration: 0.42, ease: 'power2.inOut' }, s + 0.22 + 0.03 * (j - k));
      }
    });
    const ayAt = s + 0.06 * (k - 1) + ARC_TIME - 0.06;
    tl.fromTo(
      m.ay,
      { autoAlpha: 0, scale: 0.4, transformOrigin: '0% 100%' },
      { autoAlpha: 1, scale: 1, duration: 0.2, ease: 'back.out(2.2)' },
      ayAt
    );
    // The suffix takes real room: everything after it on the line slides right.
    const pushed = wordMeta
      .slice(i + 1)
      .filter((n) => n.lineIndex === m.lineIndex)
      .map((n) => n.word);
    if (pushed.length) {
      tl.to(pushed, { x: '+=' + Math.round(m.ayWidth), duration: 0.3, ease: 'power2.out' }, ayAt);
    }
    tl.call(() => { if (gen === generation) flipGloss(i); }, null, ayAt + 0.12);
  });

  const settledBy = START_AT + WORD_STEP * (WORDS.length - 1) + ARC_TIME + 0.35;
  const fadeAt = settledBy + HOLD_END;
  tl.to(plate, { autoAlpha: 0, duration: FADE_LOOP, ease: 'power1.inOut' }, fadeAt);
  tl.add(() => { if (gen !== generation) return; resetState(); }, fadeAt + FADE_LOOP);
  tl.to(plate, { autoAlpha: 1, duration: FADE_LOOP, ease: 'power1.out' }, fadeAt + FADE_LOOP + 0.05);

  timeline = tl;
}

buildDOM();

if (!reduced) {
  document.fonts.ready.then(() => choreograph());
}

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (reduced) return;
    generation += 1;
    resetState();
    choreograph();
  }, 180);
});
