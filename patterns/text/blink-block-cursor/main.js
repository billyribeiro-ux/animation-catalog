/**
 * Typewriter with a block cursor. A timestamp-driven state machine types each bulletin at a
 * fixed rate, holds it while the block cursor blinks at the end of the line, erases the line
 * and moves to the next bulletin. The whole loop is a pure function of the clock, so it reads
 * correctly at any frame rate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HEADLINES = [
  'PORT AUTHORITY CLEARS THE MORNING BACKLOG',
  'EXCHANGE HOLDS STEADY INTO THE NOON BELL',
  'NIGHT DESK TAKES THE WIRE AT SIX',
];
const CPS = 26; // characters per second while typing
const CLEAR_CPS = 110; // characters per second while the line erases
const HOLD = 2.6; // seconds the finished line holds while the cursor blinks
const BLINK = 0.53; // seconds the cursor stays on, then off
// ---------------------------------------------------------------------------------------------

const textEl = document.querySelector('[data-text]');
const caretEl = document.querySelector('[data-caret]');
const clockEl = document.querySelector('[data-clock]');

let index = 0;
let phase = 'type';
let phaseAt = 0;

const setType = (n) => {
  textEl.textContent = HEADLINES[index].slice(0, Math.max(0, n));
};

function render(now) {
  const t = now - phaseAt;
  const len = HEADLINES[index].length;
  if (phase === 'type') {
    const n = Math.min(len, Math.floor(t * CPS));
    setType(n);
    caretEl.classList.remove('dim');
    if (n >= len) {
      phase = 'hold';
      phaseAt = now;
    }
  } else if (phase === 'hold') {
    caretEl.classList.toggle('dim', t % (BLINK * 2) >= BLINK);
    if (t >= HOLD) {
      phase = 'clear';
      phaseAt = now;
      caretEl.classList.remove('dim');
    }
  } else {
    const n = len - Math.floor(t * CLEAR_CPS);
    setType(n);
    if (n <= 0) {
      index = (index + 1) % HEADLINES.length;
      phase = 'type';
      phaseAt = now;
    }
  }
}

function frame(nowMs) {
  render(nowMs / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

setInterval(() => {
  clockEl.textContent = new Date().toUTCString().slice(17, 22) + ' UTC';
}, 1000);
