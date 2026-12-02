/**
 * Karaoke-style word highlight synced to a beat clock.
 *
 * Each word is rendered twice: a muted base layer and an inked overlay clipped with
 * `clip-path: inset(0 <rem>% 0 0)`. As the playhead crosses a word's [start, end] window,
 * the clip inset sweeps smoothly from 100% to 0% while the active word lifts gently off the
 * baseline and underlines its exact progress. Clicking any word jumps the playhead there.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PHRASES = [
  [
    ['Streetlights', 0.42],
    ['bloom', 0.34],
    ['along', 0.3],
    ['the', 0.18],
    ['avenue', 0.46],
  ],
  [
    ['Every', 0.34],
    ['window', 0.4],
    ['hums', 0.34],
    ['a', 0.16],
    ['copper', 0.36],
    ['tune', 0.44],
  ],
  [
    ['Hold', 0.34],
    ['the', 0.18],
    ['chord', 0.4],
    ['before', 0.36],
    ['evening', 0.42],
    ['fades', 0.46],
  ],
  [
    ['We', 0.24],
    ['carry', 0.36],
    ['rhythm', 0.38],
    ['into', 0.3],
    ['quiet', 0.4],
    ['rooms', 0.5],
  ],
];
const START_OFFSET = 0.58; // seconds into the verse so frame one opens mid-sweep
const ACTIVE_LIFT = 5; // pixels the active word rises while being sung
const BAR_COUNT = 12; // equalizer bars in the top bar
// ---------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const eqRoot = document.querySelector('[data-eq]');
const beatDot = document.querySelector('[data-beat-dot]');
const currentWordEl = document.querySelector('[data-current-word]');
const phraseLabelEl = document.querySelector('[data-phrase-label]');
const scrubFill = document.querySelector('[data-scrub-fill]');
const clockEl = document.querySelector('[data-clock]');
const toggleBtn = document.querySelector('[data-toggle]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const phraseEntries = [];
const allWords = [];
let cursor = 0;
PHRASES.forEach((words, phraseIndex) => {
  const phraseEl = document.createElement('p');
  phraseEl.className = 'phrase';
  phraseEl.dataset.state = 'upcoming';

  const start = cursor;
  const wordRefs = [];

  words.forEach(([text, dur]) => {
    const wordStart = cursor;
    const wordEnd = cursor + dur;
    cursor = wordEnd + 0.04;

    const wrap = document.createElement('span');
    wrap.className = 'k-word';
    wrap.dataset.singing = 'false';

    const base = document.createElement('span');
    base.className = 'k-base';
    base.textContent = text;

    const fill = document.createElement('span');
    fill.className = 'k-fill';
    fill.textContent = text;
    fill.setAttribute('aria-hidden', 'true');

    const underline = document.createElement('span');
    underline.className = 'k-underline';
    underline.setAttribute('aria-hidden', 'true');

    wrap.append(base, fill, underline);
    wrap.addEventListener('click', () => {
      elapsed = wordStart + 0.01;
      lastTick = performance.now();
      render(elapsed);
    });
    phraseEl.appendChild(wrap);

    const ref = { text, start: wordStart, end: wordEnd, phraseIndex, wrap, fill, underline };
    wordRefs.push(ref);
    allWords.push(ref);
  });

  const end = cursor;
  cursor += 0.16;
  board.appendChild(phraseEl);
  phraseEntries.push({ phraseEl, start, end, wordRefs });
});

const TOTAL_DURATION = cursor;

const eqBars = [];
for (let i = 0; i < BAR_COUNT; i++) {
  const bar = document.createElement('span');
  bar.className = 'eq-bar';
  eqRoot.appendChild(bar);
  eqBars.push(bar);
}

let playing = true;
let elapsed = START_OFFSET;
let lastTick = performance.now();

toggleBtn.addEventListener('click', () => {
  playing = !playing;
  toggleBtn.textContent = playing ? 'Pause' : 'Play';
  lastTick = performance.now();
});

function formatTime(sec) {
  const mins = String(Math.floor(sec / 60)).padStart(2, '0');
  const rem = (sec % 60).toFixed(1).padStart(4, '0');
  return `${mins}:${rem}`;
}

function render(sec) {
  let activePhrase = 0;
  let activeWordText = allWords[0].text;

  for (let p = 0; p < phraseEntries.length; p++) {
    const entry = phraseEntries[p];
    let state = 'upcoming';
    if (sec >= entry.end) state = 'past';
    else if (sec >= entry.start) {
      state = 'active';
      activePhrase = p;
    }
    entry.phraseEl.dataset.state = state;

    for (let w = 0; w < entry.wordRefs.length; w++) {
      const word = entry.wordRefs[w];
      let progress = 0;
      let singing = false;
      if (sec >= word.end) {
        progress = 1;
      } else if (sec > word.start) {
        progress = (sec - word.start) / (word.end - word.start);
        singing = true;
        activeWordText = word.text;
        activePhrase = word.phraseIndex;
      }

      const remaining = ((1 - progress) * 100).toFixed(2);
      word.fill.style.clipPath = `inset(0 ${remaining}% 0 0)`;
      word.wrap.dataset.singing = String(singing);
      word.underline.style.transform = `scaleX(${(singing ? progress : 0).toFixed(4)})`;

      if (!reduced) {
        const lift = singing ? -Math.sin(progress * Math.PI) * ACTIVE_LIFT : 0;
        gsap.set(word.wrap, { y: lift });
      }
    }
  }

  const norm = sec / TOTAL_DURATION;
  scrubFill.style.transform = `scaleX(${norm.toFixed(4)})`;
  currentWordEl.textContent = activeWordText.toUpperCase();
  phraseLabelEl.textContent = `PHRASE ${activePhrase + 1} OF ${phraseEntries.length}`;
  clockEl.innerHTML = `${formatTime(sec)} <span>/ ${formatTime(TOTAL_DURATION)}</span>`;

  const beatPhase = (sec * 1.6) % 1;
  const pulse = Math.pow(1 - beatPhase, 2.2);
  gsap.set(beatDot, { scale: 0.9 + pulse * 0.55 });

  for (let i = 0; i < eqBars.length; i++) {
    const wave = 0.28 + 0.68 * Math.abs(Math.sin(sec * 5.2 + i * 0.65) * Math.cos(sec * 2.3 + i * 0.3));
    eqBars[i].style.transform = `scaleY(${wave.toFixed(3)})`;
  }
}

render(elapsed);

function frame(now) {
  const dt = Math.max(0, (now - lastTick) / 1000);
  lastTick = now;
  if (playing) {
    elapsed = (elapsed + dt) % TOTAL_DURATION;
    render(elapsed);
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
