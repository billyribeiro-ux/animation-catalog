/**
 * Variable-font weight on hover. The headline is split into word spans; every frame each word
 * eases toward a target weight — a base weight plus an ambient ripple, plus a gaussian press
 * centred on the pointer — so a word swells from hairline to black under the cursor and hands
 * the pressure to its neighbours with distance.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BASE = 300; // resting weight
const MAX = 900; // weight directly under the pointer
const FALLOFF = 150; // px: how far the press reaches before it fades
const RIPPLE = 45; // ambient weight swing while the pointer rests
const RIPPLE_SPEED = 2.4; // seconds per ripple cycle
const CHASE = 0.14; // share of the gap to the target that each frame closes
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('[data-headline]');
const words = headline.textContent.trim().split(/\s+/);
headline.textContent = '';
const spans = words.map((word) => {
  const span = document.createElement('span');
  span.className = 'w';
  span.textContent = word;
  headline.append(span, ' ');
  return span;
});

let pointerX = -1e4;
let pointerY = -1e4;
window.addEventListener('pointermove', (event) => {
  pointerX = event.clientX;
  pointerY = event.clientY;
});

const SIGMA2 = 2 * FALLOFF * FALLOFF;
const weights = spans.map(() => BASE);

function frame(time) {
  const t = time / 1000;
  const centers = spans.map((span) => {
    const box = span.getBoundingClientRect();
    return [box.left + box.width / 2, box.top + box.height / 2];
  });
  spans.forEach((span, i) => {
    const dx = pointerX - centers[i][0];
    const dy = (pointerY - centers[i][1]) * 1.35;
    const press = (MAX - BASE) * Math.exp(-((dx * dx + dy * dy) / SIGMA2));
    const ripple = RIPPLE * Math.sin(t * ((Math.PI * 2) / RIPPLE_SPEED) + i * 0.85);
    const target = Math.max(200, Math.min(MAX, BASE + ripple + press));
    weights[i] += (target - weights[i]) * CHASE;
    span.style.fontWeight = weights[i].toFixed(1);
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
