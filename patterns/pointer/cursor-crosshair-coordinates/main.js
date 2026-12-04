/**
 * Architectural crosshair cursor: a hairline rule spans the full viewport through the pointer
 * on both axes, with a reticle at the intersection, edge ticks along the rulers and live
 * monospace coordinate tags. Values are read straight from the pointer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 26; // exponential follow rate of the rules (higher = snappier)
const TAG_GAP = 14; // px between the rules and their coordinate tags
// ---------------------------------------------------------------------------------------------

const v = document.querySelector('[data-v]');
const h = document.querySelector('[data-h]');
const reticle = document.querySelector('[data-reticle]');
const tickX = document.querySelector('[data-tick-x]');
const tickY = document.querySelector('[data-tick-y]');
const tagX = document.querySelector('[data-tag-x]');
const tagY = document.querySelector('[data-tag-y]');

const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
const pos = { x: pointer.x, y: pointer.y };

const fmt = (value) => String(Math.max(0, Math.round(value))).padStart(4, '0');

window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});

let lastX = -1;
let lastY = -1;

function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.25);
  last = now;
  const a = 1 - Math.exp(-FOLLOW * dt);
  pos.x += (pointer.x - pos.x) * a;
  pos.y += (pointer.y - pos.y) * a;

  const rx = Math.round(pos.x);
  const ry = Math.round(pos.y);
  if (rx !== lastX || ry !== lastY) {
    lastX = rx;
    lastY = ry;
    v.style.transform = `translateX(${rx}px)`;
    h.style.transform = `translateY(${ry}px)`;
    reticle.style.transform = `translate(${rx}px, ${ry}px)`;
    tickX.style.transform = `translateX(${rx}px)`;
    tickY.style.transform = `translateY(${ry}px)`;
    tagX.style.transform = `translate(${rx + TAG_GAP}px, ${TAG_GAP}px)`;
    tagY.style.transform = `translate(${TAG_GAP}px, ${ry + TAG_GAP}px)`;
    tagX.textContent = `X ${fmt(rx)}`;
    tagY.textContent = `Y ${fmt(ry)}`;
  }
  requestAnimationFrame(frame);
}
let last = performance.now();
requestAnimationFrame(frame);
