/**
 * Karaoke lyric highlight. Every word is rendered twice: a dim base copy and an absolutely
 * positioned accent copy clipped from the right. One transport clock advances the playhead;
 * while it crosses a word's time window the clip wipes open left to right, so the lyric
 * fills with highlight exactly on the beat. Play / pause drives the clock; the track loops.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WORD_BASE = 0.16; // minimum seconds a word takes
const CHAR_WEIGHT = 0.03; // extra seconds per character of word length
const WORD_GAP = 0.075; // seconds between words
const LINE_GAP = 0.4; // seconds of rest between lines
const LEAD_IN = 0.6; // seconds before the first word
// ---------------------------------------------------------------------------------------------

const LYRICS = [
  'Headlights bloom on the wet asphalt',
  'The city exhales its last soft light',
  'Every window is a screen of gold',
  'And the radio keeps our secret time',
  'We ride the loop until morning comes',
  'Nothing outside this car is real yet',
  'Hold the night a little longer',
  'Let the towers count us home',
];

const lyricsEl = document.querySelector('[data-lyrics]');
const playBtn = document.querySelector('[data-play]');
const prevBtn = document.querySelector('[data-prev]');
const nextBtn = document.querySelector('[data-next]');
const fillEl = document.querySelector('[data-fill]');
const curEl = document.querySelector('[data-cur]');
const totalEl = document.querySelector('[data-total]');

// Compile the lyric sheet into timed words and line ranges.
const words = [];
const lineEls = [];
const lineRanges = [];
let clock = LEAD_IN;
for (const text of LYRICS) {
  const line = document.createElement('p');
  line.className = 'line';
  line.dataset.state = 'future';
  const start = clock;
  for (const token of text.split(' ')) {
    const dur = WORD_BASE + token.length * CHAR_WEIGHT;
    const span = document.createElement('span');
    span.className = 'w';
    const base = document.createElement('span');
    base.className = 'w-base';
    base.textContent = token;
    const fill = document.createElement('span');
    fill.className = 'w-fill';
    fill.setAttribute('aria-hidden', 'true');
    fill.textContent = token;
    fill.style.clipPath = 'inset(0 100% 0 0)';
    span.append(base, fill);
    line.append(span, document.createTextNode(' '));
    words.push({ fill, base, start, end: clock + dur, p: -1, lit: false });
    clock += dur + WORD_GAP;
  }
  lyricsEl.append(line);
  lineEls.push(line);
  lineRanges.push({ start, end: clock - WORD_GAP });
  clock += LINE_GAP;
}
const TOTAL = clock;

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
totalEl.textContent = fmt(TOTAL);

const state = { playing: false, t: 0, wall: 0, lastSec: -1 };

function render(now) {
  let el = state.playing ? state.t + (now - state.wall) / 1000 : state.t;
  if (el >= TOTAL) {
    // Wrap the loop and keep any remainder so the highlight never stutters.
    state.wall += (TOTAL - state.t) * 1000;
    state.t = 0;
    el = state.playing ? (now - state.wall) / 1000 : 0;
  }
  for (const w of words) {
    const p = Math.max(0, Math.min(1, (el - w.start) / (w.end - w.start)));
    if (p !== w.p) {
      w.p = p;
      w.fill.style.clipPath = `inset(0 ${((1 - p) * 100).toFixed(2)}% 0 0)`;
      if ((p > 0.02) !== w.lit) {
        w.lit = p > 0.02;
        w.base.classList.toggle('is-lit', w.lit);
      }
    }
  }
  lineRanges.forEach((range, i) => {
    const s = el >= range.end + 0.05 ? 'past' : el >= range.start - 0.12 ? 'live' : 'future';
    if (lineEls[i].dataset.state !== s) lineEls[i].dataset.state = s;
  });
  fillEl.style.transform = `scaleX(${(el / TOTAL).toFixed(4)})`;
  const sec = Math.floor(el);
  if (sec !== state.lastSec) {
    state.lastSec = sec;
    curEl.textContent = fmt(el);
  }
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function toggle() {
  if (state.playing) {
    state.t = (state.t + (performance.now() - state.wall) / 1000) % TOTAL;
    state.playing = false;
  } else {
    state.wall = performance.now();
    state.playing = true;
  }
  playBtn.classList.toggle('is-playing', state.playing);
  playBtn.setAttribute('aria-label', state.playing ? 'Pause' : 'Play');
}
playBtn.addEventListener('click', toggle);
prevBtn.addEventListener('click', () => {
  state.playing = false;
  state.t = 0;
  playBtn.classList.remove('is-playing');
});
nextBtn.addEventListener('click', () => {
  const next = lineRanges.find((r) => r.start > state.t + 0.1);
  const target = next ? next.start : 0;
  if (state.playing) {
    state.wall = performance.now() - target * 1000;
    state.t = target;
  } else {
    state.t = target;
  }
});

gsap.from(lineEls, { y: 26, autoAlpha: 0, duration: 0.55, ease: 'power3.out', stagger: 0.04, delay: 0.05 });
