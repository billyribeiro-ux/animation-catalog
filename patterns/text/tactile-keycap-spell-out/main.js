/**
 * Tactile keycap spell out.
 * Minimalist dark keycap tiles depress sequentially with realistic travel depth, skirt shadow
 * collapse and cyan underglow while echoing the command phrase onto an OLED readout.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PHRASE = 'SHIP IT NOW'; // short command phrase mapped onto tactile keycap tiles
const STEP_INTERVAL = 0.52; // seconds between consecutive keystrokes
const PRESS_DURATION = 0.62; // seconds a single keycap depresses and rebounds
const PRESS_DEPTH = 9; // vertical key travel in pixels at bottom-out
const HOLD_DURATION = 0.95; // seconds the completed phrase holds before resetting
const WARMUP = 0.12; // seconds already elapsed on load so keys are actively depressing
// ---------------------------------------------------------------------------------------------

const deck = document.querySelector('[data-deck]');
const outputEl = document.querySelector('[data-output]');
const caretEl = document.querySelector('[data-caret]');
const counterEl = document.querySelector('[data-counter]');
const statusEl = document.querySelector('[data-status]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const keys = [];
let seq = 0;

PHRASE.split(' ').forEach((word, wIndex) => {
  if (wIndex > 0) {
    const spacer = document.createElement('div');
    spacer.className = 'word-spacer';
    deck.appendChild(spacer);
  }
  const group = document.createElement('div');
  group.className = 'word-group';

  for (const ch of word) {
    const well = document.createElement('div');
    well.className = 'key-well';
    well.innerHTML = `
      <div class="key-glow" data-glow></div>
      <div class="keycap" data-cap>
        <span class="key-led" data-led></span>
        <span class="key-legend" data-legend>${ch}</span>
        <span class="key-sub">${String(seq + 1).padStart(2, '0')}</span>
      </div>
    `;
    group.appendChild(well);
    keys.push({
      char: ch,
      seq,
      cap: well.querySelector('[data-cap]'),
      glow: well.querySelector('[data-glow]'),
      led: well.querySelector('[data-led]'),
      legend: well.querySelector('[data-legend]'),
    });
    seq++;
  }
  deck.appendChild(group);
});

const TOTAL = keys.length;
const SEQUENCE_END = TOTAL * STEP_INTERVAL + PRESS_DURATION;
const CYCLE = SEQUENCE_END + HOLD_DURATION;

// Build phrase mapping so spaces appear cleanly in the OLED output.
function typedString(pressedCount) {
  let out = '';
  let seen = 0;
  for (const ch of PHRASE) {
    if (ch === ' ') {
      if (seen < pressedCount) out += ' ';
    } else if (seen < pressedCount) {
      out += ch;
      seen++;
    }
  }
  return out;
}

function render(elapsed) {
  const local = (elapsed + WARMUP) % CYCLE;
  let pressedCount = 0;

  for (const key of keys) {
    const startAt = key.seq * STEP_INTERVAL;
    const dt = local - startAt;
    const isTyped = dt >= 0.08;
    if (isTyped) pressedCount++;

    let depth = 0;
    let glow = 0;

    if (dt >= 0 && dt <= PRESS_DURATION) {
      const u = dt / PRESS_DURATION;
      // Fast snap down (0..0.32), crisp damped spring return (0.32..1).
      depth = u < 0.32 ? Math.sin((u / 0.32) * (Math.PI / 2)) : Math.cos(((u - 0.32) / 0.68) * (Math.PI / 2));
      depth = Math.max(0, depth);
      glow = 0.35 + 0.65 * depth;
    } else if (isTyped) {
      const fadeHold = local > SEQUENCE_END ? Math.max(0, 1 - (local - SEQUENCE_END) / HOLD_DURATION) : 1;
      glow = 0.32 * fadeHold;
    }

    const ty = depth * PRESS_DEPTH;
    const skirt = Math.max(1, Math.round(8 - ty * 0.78));
    gsap.set(key.cap, { y: ty });
    key.cap.style.background = depth > 0.2
      ? 'linear-gradient(180deg, #1b3145 0%, #111f2e 100%)'
      : 'linear-gradient(180deg, #212633 0%, #171b24 100%)';
    key.cap.style.boxShadow =
      `0 ${skirt}px 0 #0c0e14, ` +
      `0 ${skirt + 2}px ${Math.round(16 - ty * 0.7)}px rgba(0, 0, 0, 0.78), ` +
      `0 0 ${Math.round(24 * glow)}px rgba(56, 189, 248, ${(glow * 0.45).toFixed(2)}), ` +
      `inset 0 1px 0 rgba(186, 230, 253, ${(0.14 + glow * 0.45).toFixed(2)})`;
    key.cap.style.borderColor = `rgba(56, 189, 248, ${(0.09 + glow * 0.78).toFixed(2)})`;
    key.glow.style.opacity = Math.min(1, glow * 1.25).toFixed(2);
    key.led.style.background = glow > 0.15 ? '#7dd3fc' : '#232a38';
    key.led.style.boxShadow = glow > 0.15 ? `0 0 ${Math.round(12 * glow)}px #38bdf8` : 'none';
    key.legend.style.color = glow > 0.45 ? '#ffffff' : isTyped ? '#cfefff' : '#8f9bb0';
  }

  outputEl.textContent = typedString(pressedCount);
  counterEl.textContent = `KEY ${String(pressedCount).padStart(2, '0')} / ${String(TOTAL).padStart(2, '0')}`;
  statusEl.textContent = pressedCount >= TOTAL ? 'COMMAND READY' : 'TYPING SEQUENCE';
  caretEl.style.opacity = Math.floor(elapsed * 2.4) % 2 === 0 ? '1' : '0.25';
}

if (reduced) {
  render(SEQUENCE_END);
} else {
  render(0);
  const start = performance.now();
  gsap.ticker.add(() => {
    const elapsed = (performance.now() - start) / 1000;
    render(elapsed);
  });
}
