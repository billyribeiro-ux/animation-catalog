/**
 * Live-transcription read-on: a glowing mint caret glides from word to word through a dim
 * sentence, sweeping a highlight pill across each word it passes and brightening it; words
 * behind it fade to a spoken tone. After the last word the sentence resets with a staggered
 * sweep-out and the chase loops. Word positions are measured from the DOM after the fonts
 * settle, and rebuilt on resize so the caret never drifts off a line.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SENTENCE = 'Say it once and watch every word land exactly in place.';
const WORD_STEP = 0.52; // seconds between word arrivals
const GLIDE = 0.36; // seconds the caret takes to travel one word
const SWEEP = 0.26; // seconds a word's highlight takes to fill
const HOLD_END = 0.9; // seconds the finished sentence rests before the reset
const DIM = '#5d6b64';
const PAST = '#8fa39a';
const BRIGHT = '#ecf6f0';
// ---------------------------------------------------------------------------------------------

const sentenceEl = document.querySelector('[data-sentence]');
const wpmEl = document.querySelector('[data-wpm]');
const elapsedEl = document.querySelector('[data-elapsed]');

// The caret is built here so the sentence markup stays empty until the words are laid out.
const caret = document.createElement('span');
caret.className = 'caret';
caret.setAttribute('aria-hidden', 'true');

const words = SENTENCE.split(' ');
let spans = [];
let tl = null;

function measure(index) {
  const base = sentenceEl.getBoundingClientRect();
  const r = spans[index].getBoundingClientRect();
  const h = caret.getBoundingClientRect().height;
  return { x: r.left - base.left + r.width + 1, y: r.top - base.top + (r.height - h) / 2 };
}

function build() {
  if (tl) tl.kill();
  spans.forEach((s) => s.remove());
  spans = words.map((w) => {
    const s = document.createElement('span');
    s.className = 'word';
    s.textContent = w;
    sentenceEl.appendChild(s);
    sentenceEl.appendChild(document.createTextNode(' '));
    return s;
  });
  sentenceEl.appendChild(caret);

  const start = { x: -10, y: measure(0).y };
  gsap.set(caret, start);

  tl = gsap.timeline({ repeat: -1, repeatDelay: 0.4 });
  spans.forEach((span, i) => {
    const at = 0.2 + i * WORD_STEP;
    const p = measure(i);
    tl.to(caret, { x: p.x, y: p.y, duration: GLIDE, ease: 'power2.inOut' }, at)
      .to(span, { backgroundSize: '100% 100%', duration: SWEEP, ease: 'power2.out' }, at + GLIDE * 0.5)
      .to(span, { color: BRIGHT, duration: SWEEP, ease: 'power2.out' }, at + GLIDE * 0.5);
    if (i > 0) tl.to(spans[i - 1], { color: PAST, duration: 0.35, ease: 'none' }, at + GLIDE * 0.5);
  });

  const resetAt = 0.2 + spans.length * WORD_STEP + GLIDE + HOLD_END;
  tl.to(spans, { backgroundSize: '0% 100%', color: DIM, duration: 0.45, stagger: 0.015, ease: 'power2.in' }, resetAt)
    .to(caret, { x: start.x, y: start.y, duration: 0.6, ease: 'power3.inOut' }, resetAt + 0.15);
}

// Caret flicker, independent of the chase so it reads as a live cursor.
gsap.to(caret, { opacity: 0.65, duration: 0.46, yoyo: true, repeat: -1, ease: 'sine.inOut' });

document.fonts.ready.then(build);
window.addEventListener('resize', () => build());

// Session readouts.
let seconds = 0;
setInterval(() => {
  seconds += 1;
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  elapsedEl.textContent = `${mm}:${ss}`;
  if (seconds % 2 === 0) {
    const wpm = 138 + Math.round(Math.sin(seconds / 3) * 6);
    wpmEl.textContent = `${wpm} wpm`;
  }
}, 1000);
