/**
 * Pro-audio rotary knob. Pressing and dragging turns the cap across a 270°
 * sweep — horizontal drag is the primary axis, vertical assists, like real
 * plugin UIs. The rendered angle chases the target through an exponential
 * smooth, and detents every 30° magnetise the value inside a small window so
 * clicks land with a tactile settle. The amber arc, LED ladder and dB readout
 * track the value.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP = 270;        // total turn from minimum to maximum, degrees
const DRAG_GAIN = 0.55;   // degrees per px of pointer travel
const DETENT_STEP = 30;   // angle between detents
const DETENT_PULL = 0.22; // how strongly a nearby detent magnetises the value
const DETENT_WINDOW = 9;  // degrees around a detent where the pull applies
const SMOOTH = 16;        // how fast the cap chases the target (1/s)
// ---------------------------------------------------------------------------------------------

const RANGE = SWEEP / 2; // ±135°
const knob = document.querySelector('[data-knob]');
const cap = document.querySelector('[data-cap]');
const fill = document.querySelector('[data-fill]');
const ticksG = document.querySelector('[data-ticks]');
const numOut = document.querySelector('[data-num]');
const ladder = [...document.querySelectorAll('[data-ladder] i')];

const NS = 'http://www.w3.org/2000/svg';
const detents = [];
for (let a = -RANGE; a <= RANGE; a += 5) {
  const major = a % DETENT_STEP === 0;
  const rad = ((a - 90) * Math.PI) / 180;
  const r1 = 96;
  const r2 = major ? 108 : 102;
  const line = document.createElementNS(NS, 'line');
  line.setAttribute('class', major ? 'tick det' : 'tick');
  line.setAttribute('x1', (110 + Math.cos(rad) * r1).toFixed(1));
  line.setAttribute('y1', (110 + Math.sin(rad) * r1).toFixed(1));
  line.setAttribute('x2', (110 + Math.cos(rad) * r2).toFixed(1));
  line.setAttribute('y2', (110 + Math.sin(rad) * r2).toFixed(1));
  ticksG.appendChild(line);
  if (major) detents.push(line);
}

let target = 0;
let shown = 0;
let held = false;
let lastX = 0;
let lastY = 0;
let hotIdx = -1;

knob.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  held = true;
  lastX = event.clientX;
  lastY = event.clientY;
  knob.classList.add('is-held');
});
window.addEventListener('pointermove', (event) => {
  if (!held) return;
  const dx = event.clientX - lastX;
  const dy = event.clientY - lastY;
  lastX = event.clientX;
  lastY = event.clientY;
  target = Math.max(-RANGE, Math.min(RANGE, target + (dx - dy * 0.7) * DRAG_GAIN));
});
function endDrag() {
  if (!held) return;
  held = false;
  knob.classList.remove('is-held');
}
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;

  // Detent magnetisation: near a click point the target leans toward it.
  let effective = target;
  const detent = Math.max(-120, Math.min(120, Math.round(target / DETENT_STEP) * DETENT_STEP));
  if (Math.abs(target - detent) <= DETENT_WINDOW) {
    effective = target + (detent - target) * DETENT_PULL;
  }
  shown += (effective - shown) * Math.min(1, dt * SMOOTH);
  if (!held && Math.abs(effective - shown) < 0.01) shown = effective;

  cap.style.transform = `rotate(${shown.toFixed(2)}deg)`;

  const db = (shown / RANGE) * 12;
  numOut.textContent = `${db > 0.049 ? '+' : db < -0.049 ? '−' : ''}${Math.abs(db).toFixed(1)}`;
  fill.setAttribute('stroke-dasharray', `${(((shown + RANGE) / SWEEP) * 100).toFixed(2)} 100`);

  const lit = Math.round(((shown + RANGE) / SWEEP) * ladder.length);
  ladder.forEach((led, i) => {
    const on = i < lit;
    led.classList.toggle('on', on);
    led.classList.toggle('clip', on && i === ladder.length - 1 && shown > 120);
  });

  const idx = Math.max(0, Math.min(detents.length - 1, Math.round((shown + RANGE) / DETENT_STEP)));
  if (idx !== hotIdx) {
    if (hotIdx >= 0) detents[hotIdx].classList.remove('is-hot');
    detents[idx].classList.add('is-hot');
    hotIdx = idx;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
