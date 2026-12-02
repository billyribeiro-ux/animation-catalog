/**
 * Expand Text: display characters split with SplitText expand smoothly in both variable weight
 * and width axes as the pointer approaches, with a soft horizontal breath while hovered.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const MIN_WEIGHT = 230; // resting font weight
const MAX_WEIGHT = 900; // peak font weight directly under the pointer
const MIN_WIDTH = 80; // resting font width (%)
const MAX_WIDTH = 125; // peak font width (%) near the pointer
const RADIUS = 265; // Gaussian influence radius in pixels
const DAMPING = 4.2; // exponential responsiveness of each character
const HOVER_SWEEP = 165; // gentle horizontal drift in pixels while hovered
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('[data-headline]');
const readout = document.querySelector('[data-readout]');
const bar = document.querySelector('[data-bar]');

const pointer = { x: -9999, y: -9999, active: false, enteredAt: 0 };
let items = [];

function measure() {
  for (const item of items) {
    const rect = item.el.getBoundingClientRect();
    item.cx = rect.left + rect.width * 0.5;
    item.cy = rect.top + rect.height * 0.5;
  }
}

document.fonts.ready.then(() => {
  const split = SplitText.create(headline.querySelectorAll('.line'), {
    type: 'chars',
    charsClass: 'char',
  });

  items = split.chars.map((el) => ({
    el,
    cx: 0,
    cy: 0,
    value: 0,
  }));

  measure();
  window.addEventListener('resize', measure);

  let lastTime = performance.now() / 1000;

  function tick() {
    const now = performance.now() / 1000;
    const dt = Math.min(0.08, Math.max(0.001, now - lastTime));
    lastTime = now;

    // When hovered, sweep the focal center softly across the word so letters keep breathing
    const elapsed = pointer.active ? now - pointer.enteredAt : 0;
    const fx = pointer.active ? pointer.x + Math.sin(elapsed * 1.9) * HOVER_SWEEP : -9999;
    const fy = pointer.active ? pointer.y + Math.cos(elapsed * 1.3) * 42 : -9999;

    const alpha = 1 - Math.exp(-DAMPING * dt);
    let peak = 0;

    for (const item of items) {
      let target = 0;
      if (pointer.active) {
        const dist = Math.hypot(item.cx - fx, item.cy - fy);
        target = Math.exp(-((dist / RADIUS) ** 2));
      }
      item.value += (target - item.value) * alpha;
      const v = item.value;
      if (v > peak) peak = v;

      const wght = Math.round(MIN_WEIGHT + (MAX_WEIGHT - MIN_WEIGHT) * v);
      const wdth = Math.round(MIN_WIDTH + (MAX_WIDTH - MIN_WIDTH) * v);
      const lift = -v * 10;
      const scale = 1 + v * 0.1;

      item.el.style.fontVariationSettings = `'wght' ${wght}, 'wdth' ${wdth}`;
      item.el.style.transform = `translate3d(0, ${lift.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;

      // Shift peak letters toward vermilion accent
      const r = Math.round(18 + (224 - 18) * v * 0.92);
      const g = Math.round(17 + (62 - 17) * v * 0.92);
      const b = Math.round(15 + (26 - 15) * v * 0.92);
      item.el.style.color = `rgb(${r}, ${g}, ${b})`;
    }

    const peakW = Math.round(MIN_WEIGHT + (MAX_WEIGHT - MIN_WEIGHT) * peak);
    const peakWd = Math.round(MIN_WIDTH + (MAX_WIDTH - MIN_WIDTH) * peak);
    readout.textContent = `WGHT ${peakW} · WDTH ${peakWd}`;
    bar.style.transform = `scaleX(${(0.05 + peak * 0.95).toFixed(3)})`;
  }

  gsap.ticker.add(tick);
});

headline.addEventListener('pointerenter', (event) => {
  pointer.active = true;
  pointer.enteredAt = performance.now() / 1000;
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});

headline.addEventListener('pointermove', (event) => {
  pointer.active = true;
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});

headline.addEventListener('pointerleave', () => {
  pointer.active = false;
});
