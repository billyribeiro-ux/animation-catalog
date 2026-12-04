/**
 * Push-apart field. Every character of the headline is displaced horizontally away from the
 * pointer's x position by a derivative-of-Gaussian window, A · t · e^(-t²) with t the signed
 * distance in units of sigma: letters left of the hand slide left, letters right of it slide
 * right, and the field dies out smoothly at both tails. A vertical Gaussian gates the field so
 * only the line under the pointer parts, and a hairline rule marks the pointer's column.
 * Base centers are cached once because translateX does not reflow the line.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 10;       // per-second lerp rate of the pointer the field follows
const SIGMA = 120;       // px spread of the parting field along the line
const PUSH_SHARE = 0.95; // displacement scale, as a share of the font size
const VSPREAD = 1.9;     // vertical reach of the gate, in font sizes
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const rule = document.querySelector('[data-rule]');
const line1 = document.querySelector('[data-line]');
const fontSize = () => parseFloat(getComputedStyle(line1).fontSize);

const chars = [];
for (const line of document.querySelectorAll('[data-line]')) {
  const text = line.textContent;
  line.textContent = '';
  for (const glyph of text) {
    const span = document.createElement('span');
    span.className = 'ch';
    span.textContent = glyph === ' ' ? '\u00A0' : glyph;
    line.appendChild(span);
    chars.push({ el: span, x0: 0, y0: 0, tx: 0 });
  }
}

function measure() {
  for (const c of chars) {
    const r = c.el.getBoundingClientRect();
    c.x0 = r.left + r.width / 2 - c.tx;
    c.y0 = r.top + r.height / 2;
  }
}
measure();
window.addEventListener('resize', measure);

let tx = -4000;
let ty = -4000;
let px = tx;
let py = ty;
let ruleAlpha = 0;
window.addEventListener('pointermove', (event) => {
  tx = event.clientX;
  ty = event.clientY;
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const k = 1 - Math.exp(-FOLLOW * dt);
  px += (tx - px) * k;
  py += (ty - py) * k;

  const fs = fontSize();
  const amp = fs * PUSH_SHARE;
  for (const c of chars) {
    const t = (c.x0 - px) / SIGMA;
    const zv = (c.y0 - py) / (fs * VSPREAD);
    const gate = Math.exp(-(zv * zv));
    const push = amp * t * Math.exp(-(t * t)) * gate;
    c.tx = push;
    c.el.style.transform = `translateX(${push.toFixed(2)}px)`;
  }

  rule.style.transform = `translateX(${px.toFixed(1)}px)`;
  const inside = py > 0 && py < window.innerHeight && px > 0 && px < window.innerWidth;
  ruleAlpha += ((inside ? 0.85 : 0) - ruleAlpha) * Math.min(1, dt * 6);
  rule.style.opacity = ruleAlpha.toFixed(3);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
