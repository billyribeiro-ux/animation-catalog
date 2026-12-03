/**
 * Random character flicker spikes: SplitText isolates every character with a locked advance
 * width so random subsets can briefly flash into foreign glyphs during interference spikes
 * without shifting surrounding line layout.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const GLYPH_POOL = '#@%&¥§Ж019/?≠±*ΔΣ'; // replacement characters flashed during spikes
const SPIKE_RATIO = 0.32; // maximum fraction of characters flickered at spike peak
const STEP_INTERVAL = 0.11; // seconds between fresh random glyph draws inside a burst
const BURST_DURATION = 2.05; // seconds of active multi-spike bursts per cycle
const REST_DURATION = 0.5; // seconds of quiet clean copy between bursts
// ---------------------------------------------------------------------------------------------

const CYCLE = BURST_DURATION + REST_DURATION;
const targets = [...document.querySelectorAll('[data-flicker]')];
const countOut = document.querySelector('[data-count]');
const stateOut = document.querySelector('[data-state]');
const triggerBtn = document.querySelector('[data-trigger]');

let cells = [];
let timeBias = 0.25;
let lastStep = -1;

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function lockWidths() {
  cells.forEach((cell) => {
    cell.el.style.minWidth = '';
    cell.el.textContent = cell.orig;
  });
  cells.forEach((cell) => {
    const rect = cell.el.getBoundingClientRect();
    if (rect.width > 0) cell.el.style.minWidth = `${rect.width.toFixed(1)}px`;
  });
}

function resetCells() {
  cells.forEach((cell) => {
    cell.el.textContent = cell.orig;
    cell.el.classList.remove('char-spike', 'char-spike-hot');
    gsap.set(cell.el, { y: 0 });
  });
  countOut.textContent = '00';
  stateOut.textContent = 'LOCKED';
}

function applySpikes(stepIndex, ratio) {
  let activeCount = 0;
  cells.forEach((cell, index) => {
    const r = hash(stepIndex * 37 + index * 17);
    if (r < ratio) {
      const glyphIndex = Math.floor(hash(stepIndex * 53 + index * 29) * GLYPH_POOL.length);
      const hot = hash(stepIndex * 71 + index * 11) > 0.62;
      const dy = (hash(stepIndex * 83 + index * 7) - 0.5) * 4;
      cell.el.textContent = GLYPH_POOL[glyphIndex];
      cell.el.classList.toggle('char-spike', !hot);
      cell.el.classList.toggle('char-spike-hot', hot);
      gsap.set(cell.el, { y: dy });
      activeCount++;
    } else {
      cell.el.textContent = cell.orig;
      cell.el.classList.remove('char-spike', 'char-spike-hot');
      gsap.set(cell.el, { y: 0 });
    }
  });
  countOut.textContent = String(activeCount).padStart(2, '0');
  stateOut.textContent = ratio > SPIKE_RATIO * 0.6 ? 'HIGH SPIKE' : 'FLICKER';
}

function render(seconds) {
  if (!cells.length) return;
  const phase = (seconds + timeBias) % CYCLE;
  if (phase >= BURST_DURATION) {
    if (lastStep !== -2) {
      lastStep = -2;
      resetCells();
    }
    return;
  }

  const stepIndex = Math.floor((seconds + timeBias) / STEP_INTERVAL);
  if (stepIndex === lastStep) return;
  lastStep = stepIndex;

  // Modulate spike density into three distinct staccato peaks inside the burst window.
  const u = phase / BURST_DURATION;
  const pulse = 0.35 + 0.65 * Math.pow(Math.abs(Math.sin(u * Math.PI * 3)), 0.7);
  applySpikes(stepIndex, SPIKE_RATIO * pulse);
}

document.fonts.ready.then(() => {
  targets.forEach((el) => {
    const split = SplitText.create(el, { type: 'words,chars', charsClass: 'char-cell' });
    split.chars.forEach((charEl) => {
      const orig = charEl.textContent;
      if (orig.trim().length > 0) {
        cells.push({ el: charEl, orig });
      }
    });
  });

  lockWidths();
  render(0);

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      lockWidths();
      lastStep = -1;
    }, 120);
  });
});

triggerBtn.addEventListener('click', () => {
  timeBias += 0.6;
  lastStep = -1;
});
targets[0].addEventListener('click', () => {
  timeBias += 0.6;
  lastStep = -1;
});

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
