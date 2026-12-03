/**
 * Clip-path trail reveal. As the pointer travels it stamps circles into an SVG
 * <clipPath>; the hidden photograph above the ink surface is clipped to the union
 * of those circles, so it surfaces exactly along the trail. Each stamp grows in,
 * and once the trail passes its cap the oldest stamp is dropped.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPACING = 26; // px of pointer travel between stamps
const RADIUS = 88; // px a stamp grows to
const GROW = 340; // ms a stamp takes to reach full radius
const MAX_DOTS = 44; // stamps kept before the oldest is dropped
const CURSOR_EASE = 0.35; // how tightly the ring follows the pointer
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const hero = document.querySelector('[data-hero]');
const trail = document.querySelector('[data-trail]');
const cursor = document.querySelector('[data-cursor]');

const easeOut = (t) => 1 - Math.pow(1 - t, 3);

const growing = []; // stamps still animating their radius
let lastStampX = -1e4;
let lastStampY = -1e4;
let cursorX = -1e4;
let cursorY = -1e4;
let targetX = -1e4;
let targetY = -1e4;

function stamp(x, y) {
  const dot = document.createElementNS(SVG_NS, 'circle');
  dot.setAttribute('cx', x.toFixed(1));
  dot.setAttribute('cy', y.toFixed(1));
  dot.setAttribute('r', '0');
  trail.appendChild(dot);
  growing.push({ el: dot, born: performance.now() });
  if (trail.childElementCount > MAX_DOTS) trail.firstElementChild.remove();
}

hero.addEventListener('pointermove', (event) => {
  const box = hero.getBoundingClientRect();
  const x = event.clientX - box.left;
  const y = event.clientY - box.top;
  targetX = x;
  targetY = y;
  if (Math.hypot(x - lastStampX, y - lastStampY) >= SPACING) {
    stamp(x, y);
    lastStampX = x;
    lastStampY = y;
  }
});

hero.addEventListener('pointerleave', () => {
  lastStampX = -1e4;
  lastStampY = -1e4;
});

function frame(now) {
  for (let i = growing.length - 1; i >= 0; i--) {
    const dot = growing[i];
    if (!dot.el.isConnected) {
      growing.splice(i, 1);
      continue;
    }
    const t = Math.max(0, Math.min(1, (now - dot.born) / GROW));
    dot.el.setAttribute('r', (RADIUS * easeOut(t)).toFixed(1));
    if (t >= 1) growing.splice(i, 1);
  }
  cursorX += (targetX - cursorX) * CURSOR_EASE;
  cursorY += (targetY - cursorY) * CURSOR_EASE;
  cursor.style.transform = `translate(${cursorX.toFixed(1)}px, ${cursorY.toFixed(1)}px)`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
