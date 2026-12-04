/**
 * Magnetic letter nudge. Each character is a span with its resting centre measured after
 * the fonts land. A pointer inside the word's reach gives every nearby letter a target
 * offset toward itself — squared falloff, so the nearest letters lean hardest — and a small
 * velocity spring chases that target, overshooting a touch before it settles. When the
 * pointer leaves, every target drops to zero and the letters spring home. The render loop
 * sleeps once the springs run out of energy.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 240; // px around the pointer in which letters feel the pull
const PULL = 26;    // furthest a letter drifts toward the pointer
const STIFF = 0.11; // spring stiffness, per 60 fps frame
const DAMP = 0.8;   // fraction of velocity kept each frame; lower overshoots more
const TILT = 5;     // degrees of lean at full pull
// -----------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('.frame');
const word = document.querySelector('[data-word]');

const raw = word.textContent.trim();
word.textContent = '';
const states = [...raw].map((ch) => {
  const span = document.createElement('span');
  span.className = 'ch';
  span.textContent = ch;
  word.appendChild(span);
  return { el: span, cx: 0, cy: 0, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
});

let raf = 0;
let ready = false;
let px = 0;
let py = 0;
let inside = false;

function measure() {
  states.forEach((s) => {
    s.el.style.transform = 'none';
  });
  states.forEach((s) => {
    const r = s.el.getBoundingClientRect();
    s.cx = r.left + r.width / 2;
    s.cy = r.top + r.height / 2;
  });
}

function retarget() {
  if (!ready) return;
  for (const s of states) {
    const dx = px - s.cx;
    const dy = py - s.cy;
    const d = Math.hypot(dx, dy);
    if (inside && d < RADIUS) {
      const falloff = (1 - d / RADIUS) ** 2;
      s.tx = (dx / (d || 1)) * falloff * PULL;
      s.ty = (dy / (d || 1)) * falloff * PULL;
    } else {
      s.tx = 0;
      s.ty = 0;
    }
  }
  if (!raf) raf = requestAnimationFrame(step);
}

function step() {
  raf = 0;
  let energy = 0;
  for (const s of states) {
    s.vx = (s.vx + (s.tx - s.x) * STIFF) * DAMP;
    s.vy = (s.vy + (s.ty - s.y) * STIFF) * DAMP;
    s.x += s.vx;
    s.y += s.vy;
    energy += Math.abs(s.vx) + Math.abs(s.vy) + Math.abs(s.tx - s.x);
    const lean = (s.vx / PULL) * TILT;
    s.el.style.transform = `translate(${s.x.toFixed(2)}px, ${s.y.toFixed(2)}px) rotate(${lean.toFixed(2)}deg)`;
  }
  if (energy > 0.08) raf = requestAnimationFrame(step);
}

stage.addEventListener('pointermove', (event) => {
  px = event.clientX;
  py = event.clientY;
  inside = true;
  retarget();
});
stage.addEventListener('pointerleave', () => {
  inside = false;
  retarget();
});
window.addEventListener('resize', measure);

document.fonts.ready.then(() => {
  measure();
  ready = true;
});

if (reduced) {
  ready = false; // leave the letters at rest
}
