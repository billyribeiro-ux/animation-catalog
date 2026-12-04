/**
 * Gravity weight pool. Each character keeps its normalized vertical position in the headline;
 * a "pool level" between 0 and 1 decides where light turns to heavy, and the pointer's height
 * in the viewport pulls that level up or down with a soft lerp, so the type reads as if the
 * weight were liquid settling downhill.
 */

// --- Tunables ---------------------------------------------------------------------------------
const REST = 0.66; // pool level without a pointer
const PULL = 0.4; // how far the pointer can push the level from rest
const FOLLOW = 5.5; // 1/s smoothing of the level toward its target
const FALL = 0.32; // share of the headline height for the light-to-heavy transition
const W_MIN = 200; // weight above the pool
const W_MAX = 900; // weight well below the pool
const WOBBLE = 0.012; // idle drift of the level so the pool never quite sleeps
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const head = document.querySelector('[data-pool-head]');
const waterline = document.querySelector('[data-waterline]');
const poolRead = document.querySelector('[data-pool]');
const heavyRead = document.querySelector('[data-heavy]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const chars = [];
let centers = [];
let pointerY = null; // pointer height in the hero, 0 at top, 1 at bottom
let pool = REST;
let prev = 0;

{
  for (const line of head.querySelectorAll('.line')) {
    const text = line.textContent;
    line.textContent = '';
    for (const ch of text) {
      const span = document.createElement('span');
      span.textContent = ch;
      line.appendChild(span);
      chars.push(span);
    }
  }
}

function measure() {
  const box = head.getBoundingClientRect();
  centers = chars.map((span) => {
    const r = span.getBoundingClientRect();
    return (r.top + r.height / 2 - box.top) / Math.max(1, box.height);
  });
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

function frame(now) {
  const dt = Math.min(0.06, (now - prev) / 1000);
  prev = now;
  const t = now / 1000;
  const rest = reduced ? REST : REST + Math.sin(t * 0.8) * WOBBLE;
  const target = Math.max(0.05, Math.min(0.97, rest + ((pointerY ?? 0.5) - 0.5) * 2 * PULL));
  pool += (target - pool) * Math.min(1, FOLLOW * dt);

  let heavy = W_MIN;
  for (let i = 0; i < chars.length; i++) {
    const k = Math.max(0, Math.min(1, (centers[i] - pool) / FALL));
    const w = Math.round(W_MIN + (W_MAX - W_MIN) * smooth(k));
    chars[i].style.fontVariationSettings = `'wght' ${w}`;
    if (w > heavy) heavy = w;
  }
  poolRead.textContent = `${Math.round(pool * 100)}%`;
  heavyRead.textContent = String(heavy);
  waterline.style.top = `${pool * 100}%`;
  requestAnimationFrame(frame);
}

hero.addEventListener('pointermove', (e) => {
  pointerY = Math.max(-0.3, Math.min(1.3, e.clientY / hero.clientHeight));
});
hero.addEventListener('pointerleave', () => {
  pointerY = null;
});

document.fonts.ready.then(() => {
  measure();
  requestAnimationFrame(frame);
});

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(measure, 120);
});
