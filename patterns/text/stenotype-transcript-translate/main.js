/**
 * Stenotype transcript translate. A stenotype writer takes a deposition on its own: each
 * word is written as a chord (several keys dip at once), the raw phonetic stroke prints
 * wet onto the paper tape, and moments later the polished English word appears in the
 * caption line above. Every frame is a pure function of the clock, so the loop
 * warm-starts, holds and fades without carrying state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 0.78; // seconds from one chord dip to the next
const DIP_TOTAL = 0.3; // seconds the chord holds its keys down
const TYPING = 0.16; // seconds a stroke takes to finish printing on the tape
const FLASH = 0.24; // seconds a freshly resolved word glows before settling
const WARMUP = 3.0; // seconds of script already written when the page opens
const HOLD = 2.4; // seconds the finished sentence rests before the fade
const FADE = 0.5; // seconds the tape and transcript fade out over
const BLINK = 0.53; // seconds the caret stays on, then off
// ---------------------------------------------------------------------------------------------

const SCRIPT = [
  { word: 'When', tape: 'WHEPB', keys: ['W', 'H', 'E', 'B'] },
  { word: 'in', tape: 'EUPB', keys: ['E', 'U', 'P'] },
  { word: 'the', tape: '-T', keys: ['T'] },
  { word: 'course', tape: 'KORS', keys: ['K', 'O', 'R2', 'S'] },
  { word: 'of', tape: 'OF', keys: ['O', 'F'] },
  { word: 'human', tape: 'HAOUPL', keys: ['H', 'A', 'O', 'U', 'P', 'L'] },
  { word: 'events', tape: 'AOEFPS', keys: ['A', 'O', 'E', 'F', 'P', 'S'] },
  { word: 'it', tape: 'EUT', keys: ['E', 'U', 'T'] },
  { word: 'becomes', tape: 'PW-FPLS', keys: ['P1', 'W', 'F', 'P', 'L', 'S'] },
  { word: 'necessary', tape: 'TPHES-Z', keys: ['T1', 'P1', 'H', 'E', 'Z'] },
];

const machine = document.querySelector('[data-machine]');
const keysById = new Map();

// The steno keyboard: number bar, two rows of ten, then the wide vowel keys.
const numbar = document.createElement('div');
numbar.className = 'numbar';
for (let i = 0; i < 10; i++) numbar.appendChild(document.createElement('span'));
machine.appendChild(numbar);

const makeKey = (id, label, flex) => {
  const key = document.createElement('span');
  key.className = 'key' + (label === '*' ? ' star' : '');
  key.textContent = label;
  if (flex) key.style.flex = flex;
  keysById.set(id, key);
  return key;
};

const row1 = document.createElement('div');
row1.className = 'krow';
[['S1', 'S'], ['T1', 'T'], ['P1', 'P'], ['H1', 'H'], ['*1', '*'], ['F', 'F'], ['P', 'P'], ['L', 'L'], ['T', 'T'], ['D', 'D']]
  .forEach(([id, label]) => row1.appendChild(makeKey(id, label)));
machine.appendChild(row1);

const row2 = document.createElement('div');
row2.className = 'krow';
[['S2', 'S'], ['K', 'K'], ['W', 'W'], ['R', 'R'], ['*2', '*'], ['R2', 'R'], ['B', 'B'], ['G', 'G'], ['S', 'S'], ['Z', 'Z']]
  .forEach(([id, label]) => row2.appendChild(makeKey(id, label)));
machine.appendChild(row2);

const row3 = document.createElement('div');
row3.className = 'krow';
[['A', 'A', '1.7'], ['O', 'O', '1.7']].forEach(([id, label, flex]) => row3.appendChild(makeKey(id, label, flex)));
const voidEl = document.createElement('span');
voidEl.className = 'void';
row3.appendChild(voidEl);
[['E', 'E', '1.7'], ['U', 'U', '1.7']].forEach(([id, label, flex]) => row3.appendChild(makeKey(id, label, flex)));
machine.appendChild(row3);

const paper = document.querySelector('[data-paper]');
const transcript = document.querySelector('[data-transcript]');
const strip = document.querySelector('[data-strip]');
const recEl = document.querySelector('[data-rec]');
const strokesEl = document.querySelector('[data-strokes]');
const wpmEl = document.querySelector('[data-wpm]');

const words = SCRIPT.map(({ word }) => {
  const span = document.createElement('span');
  span.className = 'word';
  span.textContent = word;
  transcript.appendChild(span);
  transcript.appendChild(document.createTextNode(' '));
  return span;
});
const caret = document.createElement('span');
caret.className = 'caret';
transcript.appendChild(caret);

const strokes = SCRIPT.map(({ tape }) => {
  const span = document.createElement('span');
  span.className = 'stroke';
  span.textContent = tape;
  strip.appendChild(span);
  return span;
});

const WRITE_END = SCRIPT.length * PERIOD; // moment the last chord dips
const LOOP = WRITE_END + HOLD + FADE;
const dipStart = (i) => i * PERIOD + 0.06;
const landAt = (i) => dipStart(i) + 0.1; // the stroke starts printing on the tape
const wordAt = (i) => landAt(i) + TYPING + 0.2; // the English word resolves

let shownWords = 0;
let activeKeys = [];
let stripX = 0;
let lastNow = 0;

function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, Math.max(0, now - lastNow));
  lastNow = now;
  const t = (now + WARMUP) % LOOP;

  // Loop wrap: put the transcript, tape and counters back to their resting state.
  if (t < landAt(0)) {
    shownWords = 0;
    words.forEach((w) => w.classList.remove('on', 'new'));
    strokes.forEach((s, i) => {
      s.className = 'stroke';
      s.textContent = SCRIPT[i].tape;
    });
  }
  const fade = t > WRITE_END + HOLD ? Math.max(0, 1 - (t - WRITE_END - HOLD) / FADE) : 1;
  paper.style.opacity = fade.toFixed(3);

  // Transcript: words appear one after another, each glowing briefly as it resolves.
  while (shownWords < SCRIPT.length && t >= wordAt(shownWords)) shownWords++;
  for (let i = 0; i < shownWords; i++) {
    words[i].classList.add('on');
    words[i].classList.toggle('new', t < wordAt(i) + FLASH);
  }
  const anchor = words[shownWords];
  if (anchor) transcript.insertBefore(caret, anchor);
  else transcript.appendChild(caret);
  caret.style.opacity = now % (BLINK * 2) < BLINK ? '1' : '0';

  // Tape: strokes print left to right in bright wet ink, then dry to pressed brown.
  let landed = 0;
  for (let i = 0; i < SCRIPT.length; i++) {
    if (t < landAt(i)) break;
    const span = strokes[i];
    const local = t - landAt(i);
    span.classList.add('on');
    if (local < TYPING) {
      span.classList.add('wet');
      span.textContent = SCRIPT[i].tape.slice(0, Math.max(1, Math.ceil((local / TYPING) * SCRIPT[i].tape.length)));
    } else {
      span.classList.remove('wet');
      if (span.textContent !== SCRIPT[i].tape) span.textContent = SCRIPT[i].tape;
    }
    landed++;
  }
  strokesEl.textContent = String(landed).padStart(4, '0');

  // Keep the newest stroke in view: slide the strip when the tape overflows.
  const overflow = Math.max(0, strip.scrollWidth - strip.parentElement.clientWidth + 30);
  stripX += (-overflow - stripX) * Math.min(1, dt * 7);
  strip.style.transform = `translate(${stripX.toFixed(1)}px, -50%)`;

  // Keys: the current chord dips together, flashes amber, releases.
  const idx = Math.floor((t - 0.06) / PERIOD);
  const inWindow = idx >= 0 && idx < SCRIPT.length && t < WRITE_END && t >= dipStart(idx) && t < dipStart(idx) + DIP_TOTAL;
  const chord = inWindow ? SCRIPT[idx].keys : [];
  const local = inWindow ? t - dipStart(idx) : 0;
  const DIP_IN = 0.07;
  const DIP_OUT = 0.14;
  const amt = inWindow
    ? local < DIP_IN ? local / DIP_IN : local > DIP_TOTAL - DIP_OUT ? (DIP_TOTAL - local) / DIP_OUT : 1
    : 0;
  const set = new Set(chord);
  for (const key of activeKeys) {
    if (!set.has(key.dataset.kid)) {
      key.style.transform = '';
      key.classList.remove('down');
    }
  }
  activeKeys = amt > 0 ? [] : activeKeys.filter((key) => set.has(key.dataset.kid));
  if (amt > 0) {
    for (const id of chord) {
      const key = keysById.get(id);
      if (!key) continue;
      key.dataset.kid = id;
      key.style.transform = `translateY(${(4.5 * amt).toFixed(2)}px)`;
      key.classList.toggle('down', amt > 0.4);
      activeKeys.push(key);
    }
  }

  // Readouts: the wall clock, a stroke counter and a live words-per-minute estimate.
  recEl.textContent = `${String(Math.floor(now / 60)).padStart(2, '0')}:${String(Math.floor(now % 60)).padStart(2, '0')}`;
  wpmEl.textContent = String(Math.round(206 + 16 * Math.sin(t * 1.6) + 7 * Math.sin(t * 4.7))).padStart(3, '0');

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
