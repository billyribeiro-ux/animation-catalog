/**
 * Proximity Weight: a multi-line editorial paragraph split with SplitText raises variable font
 * weight and optical contrast smoothly for characters near the cursor, accompanied by a warm
 * reading-lamp halo.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const MIN_WEIGHT = 240; // resting font weight across the paragraph
const MAX_WEIGHT = 880; // peak font weight directly under the pointer
const RADIUS = 175; // proximity spotlight radius in pixels
const DAMPING = 4.8; // exponential chase speed for character weight smoothing
const DRIFT_X = 240; // gentle horizontal reading-beam drift while hovered
const DRIFT_Y = 58; // gentle vertical reading-beam drift while hovered
// ---------------------------------------------------------------------------------------------

const zone = document.querySelector('[data-zone]');
const passage = document.querySelector('[data-passage]');
const lamp = document.querySelector('[data-lamp]');
const weightOut = document.querySelector('[data-weight]');

const pointer = { x: 0, y: 0, active: false, enteredAt: 0 };
let chars = [];

function measure() {
  const zoneRect = zone.getBoundingClientRect();
  for (const item of chars) {
    const rect = item.el.getBoundingClientRect();
    item.cx = rect.left + rect.width * 0.5;
    item.cy = rect.top + rect.height * 0.5;
    item.lx = item.cx - zoneRect.left;
    item.ly = item.cy - zoneRect.top;
  }
}

document.fonts.ready.then(() => {
  const split = SplitText.create(passage.querySelectorAll('.line'), {
    type: 'chars',
    charsClass: 'char',
  });

  chars = split.chars.map((el) => ({
    el,
    cx: 0,
    cy: 0,
    lx: 0,
    ly: 0,
    value: 0,
  }));

  measure();
  window.addEventListener('resize', measure);

  let lastTime = performance.now() / 1000;
  let lampAlpha = 0;

  function tick() {
    const now = performance.now() / 1000;
    const dt = Math.min(0.08, Math.max(0.001, now - lastTime));
    lastTime = now;

    const elapsed = pointer.active ? now - pointer.enteredAt : 0;
    const fx = pointer.active ? pointer.x + Math.sin(elapsed * 1.75) * DRIFT_X : -9999;
    const fy = pointer.active ? pointer.y + Math.cos(elapsed * 1.25) * DRIFT_Y : -9999;

    const alpha = 1 - Math.exp(-DAMPING * dt);
    lampAlpha += ((pointer.active ? 1 : 0) - lampAlpha) * alpha;

    if (lampAlpha > 0.01) {
      const zoneRect = zone.getBoundingClientRect();
      lamp.style.transform = `translate3d(${(fx - zoneRect.left).toFixed(1)}px, ${(fy - zoneRect.top).toFixed(1)}px, 0)`;
      lamp.style.opacity = lampAlpha.toFixed(3);
    } else {
      lamp.style.opacity = '0';
    }

    let peak = 0;
    for (let i = 0; i < chars.length; i++) {
      const item = chars[i];
      let target = 0;
      if (pointer.active) {
        const dist = Math.hypot(item.cx - fx, item.cy - fy);
        if (dist < RADIUS * 1.65) {
          target = Math.exp(-((dist / RADIUS) ** 2));
        }
      }
      item.value += (target - item.value) * alpha;
      const v = item.value;
      if (v > peak) peak = v;

      const wght = Math.round(MIN_WEIGHT + (MAX_WEIGHT - MIN_WEIGHT) * v);
      const opsz = (20 + v * 12).toFixed(1);
      item.el.style.fontVariationSettings = `'wght' ${wght}, 'opsz' ${opsz}`;

      // Shift ink smoothly from muted taupe (#7d7569) to luminous warm ivory (#fff8ec)
      const r = Math.round(125 + (255 - 125) * v);
      const g = Math.round(117 + (248 - 117) * v);
      const b = Math.round(105 + (236 - 105) * v);
      item.el.style.color = `rgb(${r}, ${g}, ${b})`;
    }

    const peakWeight = Math.round(MIN_WEIGHT + (MAX_WEIGHT - MIN_WEIGHT) * peak);
    weightOut.textContent = String(peakWeight);
  }

  gsap.ticker.add(tick);
});

zone.addEventListener('pointerenter', (event) => {
  pointer.active = true;
  pointer.enteredAt = performance.now() / 1000;
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});

zone.addEventListener('pointermove', (event) => {
  pointer.active = true;
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});

zone.addEventListener('pointerleave', () => {
  pointer.active = false;
});
