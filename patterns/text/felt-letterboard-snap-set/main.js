/**
 * Felt letterboard — snap set.
 *
 * A charcoal felt letterboard takes its message one letter at a time. Each gold letter drops
 * into its groove, presses a hair past flush, then snaps home standing proud of the pile,
 * while a counter and a row of ticks track the set. The pass is one timeline with absolute
 * second positions, so the captured stops land on the empty board, the half-set message and
 * the finished one.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROWS = ['STAY', 'GOLD']; // the message, one word per felt row
const FIRST = 1.7;             // seconds after load before the first letter is pressed
const STEP = 0.28;             // seconds between presses inside a word
const WORD_GAP = 0.3;          // extra pause after a word is done
const PRESS = 0.3;             // seconds for one letter: drop, press past flush, snap home
const GROOVES = 11;            // groove rows across the felt
const BASE_ROW = 5;            // groove index the first word sits on (next word sits two below)
// -----------------------------------------------------------------------------------------------

const felt = document.querySelector('[data-felt]');
const lettersBox = document.querySelector('[data-letters]');
const countEl = document.querySelector('[data-count]');
const statusEl = document.querySelector('[data-status]');
const dotEl = document.querySelector('[data-dot]');
const ticksBox = document.querySelector('[data-ticks]');

// The press schedule: starts[i] is when letter i begins to drop, seats[i] when it is flush.
const starts = [];
let cursor = FIRST;
ROWS.forEach((word) => {
  for (let i = 0; i < word.length; i++) {
    starts.push(cursor);
    cursor += STEP;
  }
  cursor += WORD_GAP;
});
const seats = starts.map((t) => t + PRESS);
const TOTAL = starts.length;
const pad = (n) => String(n).padStart(2, '0');

// Letters and ticks.
const meta = [];
ROWS.forEach((word, row) => {
  [...word].forEach((ch, col) => {
    const el = document.createElement('span');
    el.className = 'letter';
    el.textContent = ch;
    lettersBox.appendChild(el);
    meta.push({ el, row, col, word });
  });
});
const ticks = [];
for (let i = 0; i < TOTAL; i++) {
  const tick = document.createElement('i');
  ticksBox.appendChild(tick);
  ticks.push(tick);
}

// Groove pitch comes from the felt's own height so tracks and letters stay aligned at any
// size; each letter sits on its groove line, one word every two grooves.
function layout() {
  const w = felt.clientWidth;
  const h = felt.clientHeight;
  const pitch = h / GROOVES;
  const slit = Math.max(1.2, pitch * 0.045);
  felt.style.backgroundImage =
    `repeating-linear-gradient(to bottom, rgba(0,0,0,0) 0px, rgba(0,0,0,0) ${(pitch - slit).toFixed(2)}px,` +
    ` rgba(0,0,0,0.55) ${(pitch - slit).toFixed(2)}px, rgba(0,0,0,0.55) ${(pitch + slit).toFixed(2)}px)`;
  const cell = pitch * 1.5;
  const size = pitch * 1.5;
  meta.forEach(({ el, row, col, word }) => {
    const grooveY = (BASE_ROW + row * 2) * pitch;
    el.style.left = `${(w - word.length * cell) / 2 + col * cell}px`;
    el.style.width = `${cell}px`;
    el.style.fontSize = `${size}px`;
    el.style.top = `${grooveY - size * 0.86 + pitch * 0.05}px`;
  });
}
layout();
new ResizeObserver(layout).observe(felt);

// The readout reports letters seated flush, so it always agrees with the board.
function sync(t) {
  let seated = 0;
  for (const s of seats) if (s <= t) seated += 1;
  countEl.textContent = `${pad(seated)} / ${pad(TOTAL)}`;
  ticks.forEach((tick, i) => tick.classList.toggle('on', i < seated));
  const done = seated === TOTAL;
  statusEl.textContent = t < starts[0] - 1e-6 ? 'Board ready' : done ? 'All set' : 'Pressing';
  dotEl.classList.toggle('done', done);
}
sync(-1);

const build = () => {
  const pitch = felt.clientHeight / GROOVES;
  const DROP = pitch * 1.15;
  const tl = gsap.timeline();
  meta.forEach(({ el }, i) => {
    const at = starts[i];
    tl.fromTo(el, { y: -DROP, rotation: -7 }, { y: pitch * 0.06, rotation: 0, duration: 0.16, ease: 'power2.in' }, at)
      .fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.07, ease: 'none' }, at)
      .to(el, { y: -pitch * 0.04, scale: 0.97, duration: 0.06, ease: 'power2.out' }, at + 0.16)
      .to(el, { y: 0, scale: 1, duration: 0.08, ease: 'power2.out' }, at + 0.22);
  });
  tl.eventCallback('onUpdate', () => sync(tl.time()));
  tl.eventCallback('onComplete', () => sync(Number.MAX_VALUE));
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    tl.progress(1);
    sync(Number.MAX_VALUE);
  }
};

// Start once the fonts are ready, so the pass and the gate's clock share a zero.
Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 700))]).then(build);
