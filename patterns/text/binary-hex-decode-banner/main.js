/**
 * Binary hex decode banner: a technical status banner rapidly cycles hexadecimal and binary
 * glyphs across unlocked positions before locking left-to-right into a clean plaintext phrase.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PHRASES = [
  { addr: '0x00A4', text: 'UPLINK INTEGRITY LOCKED' },
  { addr: '0x04E8', text: 'TELEMETRY STREAM NOMINAL' },
  { addr: '0x09C2', text: 'CIPHER HANDSHAKE VERIFIED' },
];
const DECODE_DURATION = 2.3; // seconds to lock the phrase from left to right
const HOLD_DURATION = 0.75; // seconds the fully decoded phrase holds before the next cycle
const SCRAMBLE_HZ = 22; // hex digit refreshes per second
const FRONTIER_WIDTH = 4; // glowing active hex characters just ahead of the lock point
const WARMUP = 0.55; // seconds already elapsed on initial load
const HEX_GLYPHS = '0123456789ABCDEF';
// ---------------------------------------------------------------------------------------------

const banner = document.querySelector('[data-banner]');
const addrEl = document.querySelector('[data-addr]');
const channelEl = document.querySelector('[data-channel]');
const badgeEl = document.querySelector('[data-badge]');
const fillEl = document.querySelector('[data-fill]');
const countEl = document.querySelector('[data-count]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const SLOT_DURATION = DECODE_DURATION + HOLD_DURATION;
const TOTAL_CYCLE = SLOT_DURATION * PHRASES.length;

function hexAt(step, index) {
  // Deterministic 32-bit mix so all 16 hex digits (0-9, A-F) distribute evenly per column.
  let h = (Math.imul(step + 1, 0x9e3779b1) ^ Math.imul(index + 1, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35) >>> 0;
  return HEX_GLYPHS[((h ^ (h >>> 16)) >>> 0) & 15];
}

let lastSignature = '';

function render(seconds) {
  const t = reduced ? DECODE_DURATION : (seconds + WARMUP) % TOTAL_CYCLE;
  const phraseIdx = Math.floor(t / SLOT_DURATION) % PHRASES.length;
  const local = t - phraseIdx * SLOT_DURATION;
  const phrase = PHRASES[phraseIdx];
  const progress = Math.min(1, local / DECODE_DURATION);
  const locked = Math.floor(progress * phrase.text.length);
  const step = Math.floor(seconds * SCRAMBLE_HZ);

  const signature = `${phraseIdx}:${locked}:${progress < 1 ? step : 'done'}`;
  if (signature === lastSignature) return;
  lastSignature = signature;

  addrEl.textContent = `ADDR ${phrase.addr}`;
  channelEl.textContent = `CHANNEL 0${phraseIdx + 1} / 0${PHRASES.length}`;
  badgeEl.textContent = progress >= 1 ? 'SIGNAL VERIFIED' : 'DECODING STREAM';
  fillEl.style.transform = `scaleX(${progress.toFixed(3)})`;
  countEl.textContent = `${String(locked).padStart(2, '0')} / ${phrase.text.length} LOCKED`;

  let lockedStr = '';
  let activeStr = '';
  let hexStr = '';

  for (let i = 0; i < phrase.text.length; i++) {
    const ch = phrase.text[i];
    if (i < locked) {
      lockedStr += ch;
    } else if (i < locked + FRONTIER_WIDTH) {
      activeStr += ch === ' ' ? ' ' : hexAt(step, i);
    } else {
      hexStr += ch === ' ' ? ' ' : hexAt(step + 3, i);
    }
  }

  banner.textContent = '';
  const appendSpan = (cls, value) => {
    if (!value) return;
    const span = document.createElement('span');
    span.className = cls;
    span.textContent = value;
    banner.appendChild(span);
  };
  appendSpan('ch-locked', lockedStr);
  appendSpan('ch-active', activeStr);
  appendSpan('ch-hex', hexStr);
}

render(0);

if (!reduced) {
  const origin = performance.now();
  function frame(now) {
    render((now - origin) / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
