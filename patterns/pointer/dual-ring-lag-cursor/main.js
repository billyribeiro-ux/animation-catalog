/**
 * Dual ring lag cursor: a sharp inner dot locks immediately to the pointer while a larger
 * outer ring trails with exponential smoothing and expands gently over interactive elements.
 * The native system cursor remains visible.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RING_LAG_SPEED = 2.4; // exponential catch-up rate (lower = longer, dreamier lag)
const HOVER_SCALE = 1.38; // outer ring scale multiplier over interactive rows
const VELOCITY_STRETCH = 0.0022; // subtle oval stretch along the trailing vector
const MAX_STRETCH = 0.24; // cap on velocity stretch factor
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const dotEl = document.querySelector('[data-dot]');
const ringEl = document.querySelector('[data-ring]');
const tetherEl = document.querySelector('[data-tether]');
const dotPosEl = document.querySelector('[data-dot-pos]');
const lagEl = document.querySelector('[data-lag]');

const dot = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.5 };
const ring = { x: window.innerWidth * 0.22, y: window.innerHeight * 0.28, scale: 1 };
let active = false;
let hoveringInteractive = false;
let alpha = 0;

window.addEventListener('pointermove', (event) => {
  dot.x = event.clientX;
  dot.y = event.clientY;
  if (!active) {
    // Seed the outer ring slightly behind the entry vector so initial lag reads immediately.
    ring.x = dot.x * 0.62;
    ring.y = dot.y * 0.62;
    active = true;
  }
  hoveringInteractive = Boolean(event.target.closest('[data-interactive]'));
  dotPosEl.textContent = `${String(Math.round(dot.x)).padStart(3, '0')}, ${String(Math.round(dot.y)).padStart(3, '0')}`;
});

stage.addEventListener('pointerleave', () => {
  active = false;
  hoveringInteractive = false;
});

let last = performance.now();

gsap.ticker.add(() => {
  const now = performance.now();
  const dt = Math.min(0.08, Math.max(0.001, (now - last) / 1000));
  last = now;

  const targetAlpha = active ? 1 : 0;
  alpha += (targetAlpha - alpha) * (1 - Math.exp(-10 * dt));

  const follow = 1 - Math.exp(-RING_LAG_SPEED * dt);
  ring.x += (dot.x - ring.x) * follow;
  ring.y += (dot.y - ring.y) * follow;

  const targetScale = hoveringInteractive ? HOVER_SCALE : 1;
  ring.scale += (targetScale - ring.scale) * (1 - Math.exp(-9 * dt));

  const dx = dot.x - ring.x;
  const dy = dot.y - ring.y;
  const lagDist = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx) * (180 / Math.PI);
  const stretch = Math.min(MAX_STRETCH, lagDist * VELOCITY_STRETCH);

  gsap.set(dotEl, {
    x: dot.x,
    y: dot.y,
    opacity: alpha,
  });

  gsap.set(ringEl, {
    x: ring.x,
    y: ring.y,
    rotation: angle,
    scaleX: ring.scale * (1 + stretch),
    scaleY: ring.scale * (1 - stretch * 0.55),
    opacity: alpha,
  });

  tetherEl.setAttribute('x1', ring.x.toFixed(1));
  tetherEl.setAttribute('y1', ring.y.toFixed(1));
  tetherEl.setAttribute('x2', dot.x.toFixed(1));
  tetherEl.setAttribute('y2', dot.y.toFixed(1));
  tetherEl.setAttribute('opacity', (alpha * Math.min(1, lagDist / 24)).toFixed(3));

  lagEl.textContent = `${lagDist.toFixed(1)}px`;
});
