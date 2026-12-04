/**
 * Border gradient that tracks the pointer.
 *
 * The card is a 1px-padded shell; its .rim layer paints a radial gradient whose centre is
 * the pointer position clamped to the card rect — so the bright point is always exactly the
 * edge point nearest the hand and can never leave the border. A faint interior sheen reads
 * the same custom properties. The glow position eases toward the pointer (SMOOTHING), its
 * strength rises as the pointer nears the card (REST_OPACITY when far), and a slow sine
 * pulse keeps the rim alive while hovered.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GLOW_RADIUS = 260;   // px radius of the rim gradient
const SMOOTHING = 0.16;    // rim position easing toward the pointer, per frame
const REST_OPACITY = 0.22; // rim strength when the pointer is far away
const REACH = 180;         // px outside the card over which the rim ramps up
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const rim = card.querySelector('.rim');
card.style.setProperty('--gr', GLOW_RADIUS + 'px');

let rect = null;
let tx = 0;
let ty = 0;
let gx = 0;
let gy = 0;
let prox = 0;
let tprox = 0;
let seen = false;

function measure() {
  rect = card.getBoundingClientRect();
  if (!seen) {
    tx = 0;
    ty = rect.height * 0.42;
    gx = tx;
    gy = ty;
  }
}
window.addEventListener('resize', measure);

window.addEventListener('pointermove', (e) => {
  if (!rect) measure();
  const lx = e.clientX - rect.left;
  const ly = e.clientY - rect.top;
  if (lx >= 0 && lx <= rect.width && ly >= 0 && ly <= rect.height) {
    // inside the card: the nearest point of the border, so the hot spot always sits on the rim
    const sides = [lx, rect.width - lx, ly, rect.height - ly];
    const side = sides.indexOf(Math.min(...sides));
    tx = side === 0 ? 0 : side === 1 ? rect.width : lx;
    ty = side === 2 ? 0 : side === 3 ? rect.height : ly;
  } else {
    tx = Math.max(0, Math.min(rect.width, lx));
    ty = Math.max(0, Math.min(rect.height, ly));
  }
  const dx = Math.max(rect.left - e.clientX, 0, e.clientX - rect.right);
  const dy = Math.max(rect.top - e.clientY, 0, e.clientY - rect.bottom);
  tprox = Math.max(0, 1 - Math.hypot(dx, dy) / REACH);
  seen = true;
});

let prev = performance.now();
function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;
  const k = 1 - Math.exp(-SMOOTHING * dt * 60);
  gx += (tx - gx) * k;
  gy += (ty - gy) * k;
  prox += (tprox - prox) * Math.min(1, 0.08 * dt * 60);
  const pulse = 0.92 + 0.08 * Math.sin(t * 2.1);
  card.style.setProperty('--gx', gx.toFixed(1) + 'px');
  card.style.setProperty('--gy', gy.toFixed(1) + 'px');
  rim.style.opacity = ((REST_OPACITY + (1 - REST_OPACITY) * prox) * pulse).toFixed(3);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
