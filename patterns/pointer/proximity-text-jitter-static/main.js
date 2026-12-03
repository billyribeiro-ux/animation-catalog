/**
 * Proximity text jitter static.
 *
 * Splits a multi-line display headline into characters using GSAP SplitText. Characters
 * inside the pointer's interference radius jitter with stepped static noise, rotation,
 * and chromatic aberration scaled by distance, while characters outside settle cleanly.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 215; // px interference radius around the pointer
const MAX_JITTER = 18; // px peak static displacement at the pointer center
const MAX_ROTATE = 11; // deg peak random static rotation
const STATIC_HZ = 28; // stepped noise updates per second
const DECAY = 13; // exponential settle rate (1/s) when letters leave the radius
// ---------------------------------------------------------------------------------------------

const field = document.querySelector('[data-field]');
const headline = document.querySelector('[data-headline]');
const ring = document.querySelector('[data-ring]');
const statusEl = document.querySelector('[data-status]');
const countEl = document.querySelector('[data-count]');

const pointer = { x: 0, y: 0, localX: 0, localY: 0, active: false };
let fieldRect = field.getBoundingClientRect();
let chars = [];
let ringOpacity = 0;

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

function measure() {
  fieldRect = field.getBoundingClientRect();
  for (const c of chars) {
    c.el.style.transform = 'none';
  }
  for (const c of chars) {
    const rect = c.el.getBoundingClientRect();
    c.cx = rect.left + rect.width * 0.5;
    c.cy = rect.top + rect.height * 0.5;
  }
}

document.fonts.ready.then(() => {
  const split = SplitText.create(headline, {
    type: 'words,chars',
    charsClass: 'char-node',
  });

  chars = split.chars.map((el, index) => ({
    el,
    index,
    cx: 0,
    cy: 0,
    energy: 0,
    jx: 0,
    jy: 0,
    jr: 0,
  }));

  measure();
});

field.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.localX = event.clientX - fieldRect.left;
  pointer.localY = event.clientY - fieldRect.top;
  pointer.active = true;
});

field.addEventListener('pointerleave', () => {
  pointer.active = false;
});

window.addEventListener('resize', measure);

let lastTime = performance.now();

function frame(now) {
  const dt = Math.max(0, (now - lastTime) / 1000);
  lastTime = now;
  const alpha = 1 - Math.exp(-DECAY * dt);
  const tick = Math.floor((now / 1000) * STATIC_HZ);

  ringOpacity += ((pointer.active ? 1 : 0) - ringOpacity) * alpha;
  ring.style.opacity = ringOpacity.toFixed(3);
  if (pointer.active) {
    ring.style.transform = `translate3d(${pointer.localX.toFixed(1)}px, ${pointer.localY.toFixed(1)}px, 0)`;
  }

  let disturbed = 0;

  for (const c of chars) {
    let targetEnergy = 0;
    if (pointer.active) {
      const dist = Math.hypot(pointer.x - c.cx, pointer.y - c.cy);
      if (dist < RADIUS) {
        const norm = 1 - dist / RADIUS;
        targetEnergy = norm ** 1.5;
      }
    }

    c.energy += (targetEnergy - c.energy) * alpha;
    const e = c.energy;

    if (e > 0.015) {
      disturbed++;
      const seed = tick * 19.37 + c.index * 7.13;
      const nx = hash(seed);
      const ny = hash(seed + 41.2);
      const nr = hash(seed + 83.6);
      const flick = hash(seed + 129.4);

      const dx = nx * MAX_JITTER * e;
      const dy = ny * MAX_JITTER * 0.72 * e;
      const rot = nr * MAX_ROTATE * e;
      const splitPx = (2 + 6 * e).toFixed(1);

      c.el.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg)`;
      c.el.style.textShadow = `${splitPx}px 0 rgba(255, 74, 42, ${(0.85 * e).toFixed(2)}), -${splitPx}px 0 rgba(56, 232, 255, ${(0.85 * e).toFixed(2)})`;
      c.el.style.color = flick > 0.55 && e > 0.45 ? '#ff4a2a' : '#f4f1ea';
      c.el.style.opacity = (1 - Math.max(0, flick) * 0.28 * e).toFixed(3);
    } else if (c.el.style.transform !== '') {
      c.el.style.transform = '';
      c.el.style.textShadow = '';
      c.el.style.color = '';
      c.el.style.opacity = '';
    }
  }

  countEl.textContent = String(disturbed).padStart(2, '0');
  statusEl.textContent = disturbed > 0 ? 'STATIC LOCK' : 'QUIET';

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
