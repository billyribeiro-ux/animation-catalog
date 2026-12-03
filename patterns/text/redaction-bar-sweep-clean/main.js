/**
 * Redaction Bar Sweep Clean.
 * Crisp ink redaction bars slide off three lines of manifesto text in staggered beats, hold
 * open for reading, then reset smoothly back across the text from left to right.
 */

// --- Tunables ---------------------------------------------------------------------------------
const REVEAL_DURATION = 0.56; // seconds for one ink bar to sweep off its line
const REVEAL_STAGGER = 0.28; // seconds between successive manifesto lines
const HOLD_OPEN = 0.62; // seconds the revealed manifesto rests cleanly readable
const RESET_DURATION = 0.54; // seconds for a bar to sweep back on
const RESET_STAGGER = 0.22; // seconds between lines during reset
const HOLD_CLOSED = 0.38; // seconds all three lines stay redacted before next sweep
const WARMUP = 0.32; // seconds offset on load so lines 1-2 are sweeping while line 3 stays redacted
// ---------------------------------------------------------------------------------------------

const bars = [...document.querySelectorAll('[data-bar]')];
const stampEl = document.querySelector('[data-stamp]');
const clearedEl = document.querySelector('[data-cleared]');
const cycleEl = document.querySelector('[data-cycle]');

const revealEnd = (bars.length - 1) * REVEAL_STAGGER + REVEAL_DURATION;
const resetStart = revealEnd + HOLD_OPEN;
const resetEnd = resetStart + (bars.length - 1) * RESET_STAGGER + RESET_DURATION;
const CYCLE = resetEnd + HOLD_CLOSED;

function easeInOutCubic(x) {
  const t = Math.max(0, Math.min(1, x));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function render(now) {
  const t = (now + WARMUP) % CYCLE;
  let clearedCount = 0;

  for (let i = 0; i < bars.length; i++) {
    const bar = bars[i];
    if (t < resetStart) {
      const start = i * REVEAL_STAGGER;
      const p = easeInOutCubic((t - start) / REVEAL_DURATION);
      const scale = 1 - p;
      bar.style.transformOrigin = '100% 50%';
      bar.style.transform = `scaleX(${scale.toFixed(4)})`;
      if (p > 0.72) clearedCount++;
    } else {
      const start = resetStart + i * RESET_STAGGER;
      const p = easeInOutCubic((t - start) / RESET_DURATION);
      bar.style.transformOrigin = '0% 50%';
      bar.style.transform = `scaleX(${p.toFixed(4)})`;
      if (p < 0.28) clearedCount++;
    }
  }

  clearedEl.textContent = `${clearedCount} / ${bars.length}`;
  cycleEl.textContent = `${String(Math.round((t / CYCLE) * 100)).padStart(2, '0')}%`;
  if (t < revealEnd) {
    stampEl.textContent = 'DECLASSIFYING';
  } else if (t < resetStart) {
    stampEl.textContent = 'CLEAR RECORD';
  } else if (t < resetEnd) {
    stampEl.textContent = 'REDACTING';
  } else {
    stampEl.textContent = 'SEALED';
  }
}

render(0);

function loop(ms) {
  render(ms / 1000);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
