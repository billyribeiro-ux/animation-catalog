/**
 * Scrambled cipher lock.
 * Encrypted Caesar-cipher characters cascade left-to-right into plain text, stepping back
 * through alphabet offsets and flashing amber at the exact moment each glyph locks in.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PHRASES = [
  ['SILENT KEYS', 'OPEN VAULTS'],
  ['CIPHER LOCK', 'SIGNAL TRUE'],
  ['ZERO DRIFT', 'CLEAR TRUST'],
];
const CAESAR_SHIFT = 13; // starting alphabet rotation offset for encrypted glyphs
const CHAR_STAGGER = 0.19; // seconds between consecutive characters locking in
const FLASH_WINDOW = 0.32; // seconds a glyph holds its amber lock-in flash
const HOLD_DURATION = 1.4; // seconds the decoded phrase holds before cycling to the next
const WARMUP = 0.85; // seconds into the first cascade on initial load
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('[data-headline]');
const countEl = document.querySelector('[data-count]');
const fillEl = document.querySelector('[data-fill]');
const statusEl = document.querySelector('[data-status]');
const badgeEl = document.querySelector('[data-badge]');
const replayBtn = document.querySelector('[data-replay]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function caesar(ch, shift) {
  const idx = ALPHABET.indexOf(ch);
  if (idx < 0) return ch;
  return ALPHABET[(idx + ((shift % 26) + 26)) % 26];
}

let activePhraseIndex = -1;
let glyphs = [];
let letterCount = 1;
let cycleDuration = 5;

function mountPhrase(phraseIndex) {
  activePhraseIndex = phraseIndex;
  const lines = PHRASES[phraseIndex];
  headline.innerHTML = '';
  headline.setAttribute('aria-label', lines.join(' '));
  glyphs = [];
  let seq = 0;

  for (const lineText of lines) {
    const row = document.createElement('span');
    row.className = 'line';
    for (const ch of lineText) {
      const span = document.createElement('span');
      const isSpace = ch === ' ';
      span.className = isSpace ? 'glyph space' : 'glyph';
      span.textContent = isSpace ? '\u00A0' : caesar(ch, CAESAR_SHIFT);
      row.appendChild(span);
      if (!isSpace) {
        glyphs.push({ el: span, target: ch, seq });
        seq++;
      }
    }
    headline.appendChild(row);
  }
  letterCount = Math.max(1, glyphs.length);
  cycleDuration = letterCount * CHAR_STAGGER + FLASH_WINDOW + HOLD_DURATION;
}

function render(elapsed) {
  const totalTime = elapsed + WARMUP;
  const phraseIdx = Math.floor(totalTime / cycleDuration) % PHRASES.length;
  if (phraseIdx !== activePhraseIndex) mountPhrase(phraseIdx);

  const local = totalTime % cycleDuration;
  let lockedCount = 0;

  for (const g of glyphs) {
    const lockAt = (g.seq + 1) * CHAR_STAGGER;
    const dist = local - lockAt;

    if (dist >= FLASH_WINDOW) {
      lockedCount++;
      if (g.el.textContent !== g.target) g.el.textContent = g.target;
      g.el.className = 'glyph locked';
    } else if (dist >= 0) {
      lockedCount++;
      if (g.el.textContent !== g.target) g.el.textContent = g.target;
      g.el.className = 'glyph locking';
    } else {
      const remain = Math.max(0, -dist);
      const step = Math.max(1, Math.ceil((remain / (CHAR_STAGGER * 5)) * CAESAR_SHIFT));
      const flutter = Math.floor(local * 14 + g.seq * 3) % 3;
      g.el.textContent = caesar(g.target, step + flutter);
      g.el.className = 'glyph';
    }
  }

  const ratio = lockedCount / letterCount;
  countEl.textContent = `${String(lockedCount).padStart(2, '0')} / ${String(letterCount).padStart(2, '0')}`;
  gsap.set(fillEl, { scaleX: ratio });
  const shiftLeft = Math.round((1 - ratio) * CAESAR_SHIFT);
  badgeEl.textContent = `SHIFT +${String(shiftLeft).padStart(2, '0')} → +00`;
  statusEl.textContent = lockedCount >= letterCount ? 'PLAIN TEXT LOCKED' : 'DECRYPTING STREAM';
}

mountPhrase(0);
let origin = performance.now();

replayBtn.addEventListener('click', () => {
  origin = performance.now() + WARMUP * 1000;
});

if (reduced) {
  render(cycleDuration - 0.5);
} else {
  render(0);
  gsap.ticker.add(() => {
    const elapsed = Math.max(0, (performance.now() - origin) / 1000);
    render(elapsed);
  });
}
