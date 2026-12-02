/**
 * Code block typing: streams a tokenized syntax-highlighted snippet character by
 * character from a pure clock, with a blinking caret and looping playback.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CPS = 34; // characters typed per second
const WARMUP_CHARS = 56; // characters already visible on load
const HOLD_SEC = 2.4; // seconds to hold the completed snippet before restarting
const BLINK_SEC = 0.5; // caret blink half-period in seconds
// ---------------------------------------------------------------------------------------------

const TOKENS = [
  ['kw', 'import'], ['plain', ' { s } '], ['kw', 'from'], ['plain', ' '], ['str', "'@forma/schema'"], ['plain', ';\n\n'],
  ['cm', '// Define once, validate everywhere\n'],
  ['kw', 'export const'], ['plain', ' Invoice = s.'], ['fn', 'object'], ['plain', '({\n'],
  ['plain', '  id: s.'], ['fn', 'uuid'], ['plain', '(),\n'],
  ['plain', '  customer: s.'], ['fn', 'string'], ['plain', '().'], ['fn', 'min'], ['plain', '('], ['num', '2'], ['plain', '),\n'],
  ['plain', '  amountCents: s.'], ['fn', 'int'], ['plain', '().'], ['fn', 'positive'], ['plain', '(),\n'],
  ['plain', '  currency: s.'], ['fn', 'enum'], ['plain', '(['], ['str', "'USD'"], ['plain', ', '], ['str', "'EUR'"], ['plain', ', '], ['str', "'GBP'"], ['plain', ']),\n'],
  ['plain', '  paidAt: s.'], ['fn', 'date'], ['plain', '().'], ['fn', 'optional'], ['plain', '(),\n'],
  ['plain', '});\n\n'],
  ['kw', 'export type'], ['plain', ' '], ['tp', 'InvoicePayload'], ['plain', ' = s.'], ['tp', 'Infer'], ['plain', '<'], ['kw', 'typeof'], ['plain', ' Invoice>;'],
];

const TOTAL_CHARS = TOKENS.reduce((sum, [, text]) => sum + text.length, 0);
const TYPE_DURATION = TOTAL_CHARS / CPS;
const LOOP_DURATION = TYPE_DURATION + HOLD_SEC;

const output = document.querySelector('[data-output]');
const caret = document.querySelector('[data-caret]');
const progressEl = document.querySelector('[data-progress]');

const escapeHtml = (str) =>
  str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function renderChars(count) {
  let remaining = count;
  let html = '';
  for (const [cls, text] of TOKENS) {
    if (remaining <= 0) break;
    const slice = text.slice(0, remaining);
    remaining -= slice.length;
    html += cls === 'plain' ? escapeHtml(slice) : `<span class="${cls}">${escapeHtml(slice)}</span>`;
  }
  output.innerHTML = html;
  progressEl.textContent = `${Math.round((count / TOTAL_CHARS) * 100)}%`;
}

let lastCount = -1;
const startTime = performance.now();

function frame(now) {
  const elapsed = (now - startTime) / 1000 + WARMUP_CHARS / CPS;
  const cycle = elapsed % LOOP_DURATION;
  const count = Math.min(TOTAL_CHARS, Math.floor(cycle * CPS));

  if (count !== lastCount) {
    renderChars(count);
    lastCount = count;
  }

  const typing = count < TOTAL_CHARS;
  const blinkOn = Math.floor(elapsed / BLINK_SEC) % 2 === 0;
  caret.style.opacity = typing || blinkOn ? '1' : '0.15';

  requestAnimationFrame(frame);
}

renderChars(WARMUP_CHARS);
requestAnimationFrame(frame);
