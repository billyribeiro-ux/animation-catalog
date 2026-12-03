/**
 * Typewriter terminal cursor: a tokenized monospace command transcript types out character by
 * character in real DOM spans with crisp syntax highlighting and a blinking block cursor.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CPS = 34; // characters typed per second on command lines
const OUTPUT_DELAY = 0.28; // seconds each output line holds before the next line appears
const HOLD = 1.6; // seconds the finished session lingers before restarting
const BLINK_PERIOD = 0.52; // seconds for each on/off half-cycle of the block cursor
const WARMUP = 1.05; // seconds already elapsed on initial load
const LINES = [
  {
    kind: 'cmd',
    tokens: [
      ['prompt', '~/meridian $ '],
      ['cmd', 'mrdn'],
      ['plain', ' build '],
      ['flag', '--target=edge'],
      ['plain', ' '],
      ['str', '"./src/app.ts"'],
    ],
  },
  {
    kind: 'out',
    tokens: [
      ['ok', '✓ '],
      ['plain', 'Resolved 142 modules in '],
      ['flag', '184ms'],
    ],
  },
  {
    kind: 'out',
    tokens: [
      ['ok', '✓ '],
      ['plain', 'Emitted bundle '],
      ['path', 'dist/edge-worker.mjs'],
      ['dim', ' (38.4 kB)'],
    ],
  },
  {
    kind: 'cmd',
    tokens: [
      ['prompt', '~/meridian $ '],
      ['cmd', 'mrdn'],
      ['plain', ' verify '],
      ['flag', '--strict'],
      ['plain', ' '],
      ['path', 'manifest.json'],
    ],
  },
  {
    kind: 'out',
    tokens: [
      ['ok', '✓ '],
      ['plain', 'Schema checks passed · '],
      ['str', '0 warnings'],
    ],
  },
  {
    kind: 'cmd',
    tokens: [
      ['prompt', '~/meridian $ '],
      ['cmd', 'mrdn'],
      ['plain', ' deploy '],
      ['flag', '--region=global'],
      ['plain', ' '],
      ['flag', '--prod'],
    ],
  },
  {
    kind: 'out',
    tokens: [
      ['ok', '✓ '],
      ['plain', 'Promoted release '],
      ['str', '#482'],
      ['plain', ' to '],
      ['path', 'https://app.meridian.run'],
    ],
  },
];
// ---------------------------------------------------------------------------------------------

const screen = document.querySelector('[data-screen]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Compile timing schedule so every frame is a pure function of wall-clock time.
let cursorClock = 0;
const schedule = LINES.map((line) => {
  const fullText = line.tokens.map(([, text]) => text).join('');
  const promptLen = line.kind === 'cmd' ? line.tokens[0][1].length : 0;
  const typedLen = fullText.length - promptLen;
  const duration = line.kind === 'cmd' ? typedLen / CPS + 0.16 : OUTPUT_DELAY;
  const entry = { ...line, fullText, promptLen, start: cursorClock, end: cursorClock + duration };
  cursorClock += duration;
  return entry;
});
const CYCLE = cursorClock + HOLD;

function renderTokens(container, tokens, limit) {
  let remaining = limit;
  for (const [cls, text] of tokens) {
    if (remaining <= 0) break;
    const slice = text.slice(0, remaining);
    const span = document.createElement('span');
    span.className = `tok-${cls}`;
    span.textContent = slice;
    container.appendChild(span);
    remaining -= slice.length;
  }
}

let lastKey = '';

function render(elapsed) {
  const t = reduced ? cursorClock : (elapsed + WARMUP) % CYCLE;
  const blinkOn = Math.floor(elapsed / BLINK_PERIOD) % 2 === 0;

  let activeIdx = schedule.length - 1;
  let activeChars = schedule[activeIdx].fullText.length;
  let isTyping = false;

  for (let i = 0; i < schedule.length; i++) {
    const item = schedule[i];
    if (t < item.end) {
      activeIdx = i;
      if (item.kind === 'cmd') {
        const typed = Math.floor(Math.max(0, t - item.start) * CPS);
        activeChars = Math.min(item.fullText.length, item.promptLen + typed);
        isTyping = activeChars < item.fullText.length;
      } else {
        activeChars = item.fullText.length;
      }
      break;
    }
  }

  const cursorVisible = isTyping || blinkOn;
  const key = `${activeIdx}:${activeChars}:${cursorVisible}`;
  if (key === lastKey) return;
  lastKey = key;

  screen.textContent = '';
  for (let i = 0; i <= activeIdx; i++) {
    const item = schedule[i];
    const row = document.createElement('div');
    row.className = 'line';
    const count = i < activeIdx ? item.fullText.length : activeChars;
    renderTokens(row, item.tokens, count);
    if (i === activeIdx) {
      const caret = document.createElement('span');
      caret.className = cursorVisible ? 'cursor' : 'cursor off';
      row.appendChild(caret);
    }
    screen.appendChild(row);
  }
}

render(0);

if (!reduced) {
  const start = performance.now();
  function tick(now) {
    render((now - start) / 1000);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
