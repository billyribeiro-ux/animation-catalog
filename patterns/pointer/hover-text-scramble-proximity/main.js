/**
 * Proximity scramble field. Each character of the headline watches its distance to a smoothed
 * pointer: inside the influence radius it re-rolls through a glyph set on a timer, and the
 * chance of showing its true letter rises with distance, so glyphs flicker under the hand and
 * settle back as it moves away. The headline is set in a monospace face so a swapped glyph
 * never reflows the line.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 190;      // px around the pointer where glyphs destabilise
const CORE = 70;         // px where a glyph almost never settles
const FLIP_EVERY = 60;   // ms a glyph holds before the next roll
const SETTLE_MIN = 0.15; // settle probability at the core; rises to 1 at the radius edge
const FOLLOW = 0.16;     // lerp share per frame; how tightly the field follows the pointer
const GLYPHS = 'ABCDEFGHKLMNPRSTUVXYZ#0123456789$%&@*+=<>/';
// ---------------------------------------------------------------------------------------------

const lines = [...document.querySelectorAll('[data-line]')];
const readout = document.querySelector('[data-readout]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const chars = [];
for (const line of lines) {
  const text = line.textContent;
  line.textContent = '';
  for (const glyph of text) {
    const span = document.createElement('span');
    span.className = 'ch';
    span.textContent = glyph === ' ' ? '\u00A0' : glyph;
    line.appendChild(span);
    if (glyph !== ' ') chars.push({ el: span, real: glyph, shown: glyph, x: 0, y: 0, next: 0 });
  }
}

function measure() {
  for (const c of chars) {
    const r = c.el.getBoundingClientRect();
    c.x = r.left + r.width / 2;
    c.y = r.top + r.height / 2;
  }
}
measure();
window.addEventListener('resize', measure);

let tx = -4000;
let ty = -4000;
let px = tx;
let py = ty;
window.addEventListener('pointermove', (event) => {
  tx = event.clientX;
  ty = event.clientY;
});

const pad = (value, width) => String(Math.max(0, Math.round(value))).padStart(width, '0');
let lastReadout = 0;

function frame(now) {
  px += (tx - px) * FOLLOW;
  py += (ty - py) * FOLLOW;

  let active = 0;
  if (!reduced) {
    for (const c of chars) {
      const d = Math.hypot(c.x - px, c.y - py);
      if (d >= RADIUS) {
        if (c.shown !== c.real) {
          c.shown = c.real;
          c.el.textContent = c.real;
          c.el.classList.remove('hot');
        }
        continue;
      }
      active++;
      if (now < c.next) continue;
      c.next = now + FLIP_EVERY + Math.random() * 70;
      const edge = Math.min(1, Math.max(0, (d - CORE) / (RADIUS - CORE)));
      const settle = SETTLE_MIN + (1 - SETTLE_MIN) * edge * edge;
      const glyph = Math.random() < settle ? c.real : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      if (glyph !== c.shown) {
        c.shown = glyph;
        c.el.textContent = glyph;
        c.el.classList.toggle('hot', glyph !== c.real);
      }
    }
  }

  if (now - lastReadout > 110) {
    lastReadout = now;
    readout.textContent = `x ${pad(px, 4)} · y ${pad(py, 4)} · glyphs adrift ${pad(active, 2)}`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
