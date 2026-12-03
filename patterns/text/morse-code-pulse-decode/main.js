/**
 * Morse code pulse decode: builds an exact ITU Morse timeline for a monospace headline,
 * animates dots and dashes traveling across a signal rail and resolves each character live.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MESSAGE = 'SIGNAL LOCKED';
const DOT_SEC = 0.056; // seconds per Morse dot unit (dash = 3 units)
const HOLD_SEC = 1.6; // seconds the fully decoded headline stays locked before looping
const WARMUP = 1.25; // seconds already decoded when the page loads
// ---------------------------------------------------------------------------------------------

const MORSE = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....',
  I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.',
  Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..',
};

const headlineEl = document.querySelector('[data-headline]');
const pulsesEl = document.querySelector('[data-pulses]');
const beaconEl = document.querySelector('[data-beacon]');
const activeCodeEl = document.querySelector('[data-active-code]');
const countEl = document.querySelector('[data-count]');
const rxEl = document.querySelector('[data-rx]');
const clockEl = document.querySelector('[data-clock]');

// Compile character timings and individual dot/dash pulses.
const slots = [];
const allPulses = [];
let cursor = 0.15;
let letterTotal = 0;

for (const ch of MESSAGE) {
  const isSpace = ch === ' ';
  const slotEl = document.createElement('span');
  slotEl.className = isSpace ? 'slot space' : 'slot';
  slotEl.setAttribute('aria-hidden', 'true');

  const charEl = document.createElement('span');
  charEl.className = 'char';
  charEl.textContent = isSpace ? '' : '_';

  const codeEl = document.createElement('span');
  codeEl.className = 'code';
  codeEl.textContent = '';

  slotEl.append(charEl, codeEl);
  headlineEl.appendChild(slotEl);

  if (isSpace) {
    slots.push({ ch, isSpace: true, start: cursor, end: cursor + DOT_SEC * 3, code: '', slotEl, charEl, codeEl, pulses: [] });
    cursor += DOT_SEC * 3;
    continue;
  }

  letterTotal++;
  const code = MORSE[ch] || '.';
  const start = cursor;
  const charPulses = [];

  for (let i = 0; i < code.length; i++) {
    const sym = code[i];
    const dur = (sym === '-' ? 3 : 1) * DOT_SEC;
    const p = { start: cursor, end: cursor + dur, sym };
    charPulses.push(p);
    allPulses.push(p);
    cursor += dur + DOT_SEC; // intra-character gap
  }

  const end = cursor;
  slots.push({ ch, isSpace: false, start, end, code, slotEl, charEl, codeEl, pulses: charPulses });
  cursor += DOT_SEC * 2.2; // inter-character gap
}

const DECODE_END = cursor;
const CYCLE = DECODE_END + HOLD_SEC;
const RAIL_WINDOW = 2.4; // seconds of pulse history visible across the signal rail

const pretty = (code) => code.replaceAll('.', '·').replaceAll('-', '—');

// Pre-create reusable pulse DOM elements for the signal rail.
const pulsePool = Array.from({ length: 36 }, () => {
  const el = document.createElement('span');
  el.className = 'pulse';
  el.style.display = 'none';
  pulsesEl.appendChild(el);
  return el;
});

const origin = performance.now();

function render(nowMs) {
  const elapsed = (nowMs - origin) / 1000 + WARMUP;
  const t = elapsed % CYCLE;

  let decoded = 0;
  let activeCode = t >= DECODE_END ? 'CARRIER LOCKED' : 'WORD SPACE';
  let keyDown = false;

  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    if (s.isSpace) continue;

    if (t >= s.end) {
      decoded++;
      s.slotEl.className = 'slot done';
      s.charEl.textContent = s.ch;
      s.codeEl.textContent = pretty(s.code);
    } else if (t >= s.start) {
      s.slotEl.className = 'slot active';
      let sent = '';
      for (const p of s.pulses) {
        if (t >= p.start) sent += p.sym;
        if (t >= p.start && t <= p.end) keyDown = true;
      }
      const nice = pretty(sent || '.');
      s.charEl.textContent = sent.endsWith('-') ? '—' : '·';
      s.codeEl.textContent = nice;
      activeCode = `${s.ch}  ${nice}`;
    } else {
      s.slotEl.className = 'slot';
      s.charEl.textContent = '_';
      s.codeEl.textContent = '';
    }
  }

  // Render pulses scrolling right-to-left along the signal rail.
  const railW = pulsesEl.clientWidth - 36;
  let poolIdx = 0;
  for (let i = 0; i < allPulses.length && poolIdx < pulsePool.length; i++) {
    const p = allPulses[i];
    if (p.start > t || p.end < t - RAIL_WINDOW) continue;
    const el = pulsePool[poolIdx++];
    const ageStart = t - p.start;
    const ageEnd = Math.max(0, t - p.end);
    const rightPx = Math.max(0, (1 - ageEnd / RAIL_WINDOW) * railW);
    const leftPx = Math.max(0, (1 - ageStart / RAIL_WINDOW) * railW);
    const widthPx = Math.max(8, rightPx - leftPx);

    el.style.display = 'block';
    el.style.left = `${leftPx.toFixed(1)}px`;
    el.style.width = `${widthPx.toFixed(1)}px`;
    el.className = ageEnd === 0 ? 'pulse' : 'pulse past';
  }
  for (let i = poolIdx; i < pulsePool.length; i++) {
    pulsePool[i].style.display = 'none';
  }

  beaconEl.className = keyDown ? 'beacon on' : 'beacon';
  activeCodeEl.textContent = activeCode;
  countEl.textContent = `${String(decoded).padStart(2, '0')} / ${String(letterTotal).padStart(2, '0')}`;
  rxEl.textContent = t >= DECODE_END ? 'LOCKED' : keyDown ? 'PULSE' : 'DECODE';
  clockEl.textContent = `T+${t.toFixed(1).padStart(4, '0')}S`;

  requestAnimationFrame(render);
}

render(origin);
requestAnimationFrame(render);
