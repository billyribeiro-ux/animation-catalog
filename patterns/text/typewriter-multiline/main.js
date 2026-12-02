/**
 * Typewriter multiline: a pure clock-driven script types multiple editorial lines with natural
 * pauses, deliberate mistypes, backspaces, and replacements, plus a blinking caret.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CPS = 26; // typing speed in characters per second
const DELETE_CPS = 34; // backspace speed in characters per second
const WARMUP = 1.6; // seconds into the script on initial load so text is already typing
const BLINK = 0.48; // seconds the caret stays on, then off
const HOLD = 2.0; // seconds to hold the completed passage before looping
const STEPS = [
  { line: 0, kind: 'type', text: 'Good writing is mostly ' },
  { line: 0, kind: 'type', text: 're-writting' },
  { line: 0, kind: 'pause', duration: 0.35 },
  { line: 0, kind: 'delete', count: 11 },
  { line: 0, kind: 'type', text: 'rewriting.' },
  { line: 0, kind: 'pause', duration: 0.3 },

  { line: 1, kind: 'type', text: 'Every sentence earns its ' },
  { line: 1, kind: 'type', text: 'spcae' },
  { line: 1, kind: 'pause', duration: 0.28 },
  { line: 1, kind: 'delete', count: 5 },
  { line: 1, kind: 'type', text: 'place on the page,' },
  { line: 1, kind: 'pause', duration: 0.25 },

  { line: 2, kind: 'type', text: 'trimmed until only the ' },
  { line: 2, kind: 'type', text: 'exact' },
  { line: 2, kind: 'pause', duration: 0.28 },
  { line: 2, kind: 'delete', count: 5 },
  { line: 2, kind: 'type', text: 'necessary rhythm remains.' },
  { line: 2, kind: 'pause', duration: 0.3 },

  { line: 3, kind: 'type', text: 'Pause, revise, and let the line land.' },
];
// ---------------------------------------------------------------------------------------------

const lineEls = [...document.querySelectorAll('[data-line]')];
const statusEl = document.querySelector('[data-status]');
const clockEl = document.querySelector('[data-clock]');
const caret = document.createElement('span');
caret.className = 'caret';

// Precompile timeline intervals so any timestamp renders deterministically.
const events = [];
let t = 0;
for (const step of STEPS) {
  let duration = 0;
  if (step.kind === 'type') duration = step.text.length / CPS;
  else if (step.kind === 'delete') duration = step.count / DELETE_CPS;
  else duration = step.duration;
  events.push({ ...step, start: t, end: t + duration });
  t += duration;
}
const TOTAL = t + HOLD;

function render(now) {
  const time = (now + WARMUP) % TOTAL;
  const buffers = lineEls.map(() => '');
  let activeLine = 0;
  let status = 'holding';

  for (const ev of events) {
    if (time < ev.start) break;
    activeLine = ev.line;
    if (ev.kind === 'type') {
      if (time >= ev.end) {
        buffers[ev.line] += ev.text;
      } else {
        const count = Math.floor((time - ev.start) * CPS);
        buffers[ev.line] += ev.text.slice(0, count);
        status = 'typing';
        break;
      }
    } else if (ev.kind === 'delete') {
      if (time >= ev.end) {
        buffers[ev.line] = buffers[ev.line].slice(0, -ev.count);
      } else {
        const count = Math.floor((time - ev.start) * DELETE_CPS);
        if (count > 0) buffers[ev.line] = buffers[ev.line].slice(0, -count);
        status = 'correcting';
        break;
      }
    } else if (time < ev.end) {
      status = 'pausing';
      break;
    }
  }

  lineEls.forEach((el, idx) => {
    el.textContent = buffers[idx];
    if (idx === activeLine) el.appendChild(caret);
  });

  const typingNow = status === 'typing' || status === 'correcting';
  caret.classList.toggle('off', !typingNow && now % (BLINK * 2) >= BLINK);
  statusEl.textContent = status;
  clockEl.textContent = `${time.toFixed(1)}s`;
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  render(TOTAL - HOLD);
} else {
  function frame(ms) {
    render(ms / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
