/**
 * Grab-and-throw marquee. While the pointer is down the belt tracks it one-to-one and a
 * small ring buffer of the last 120 ms of movement estimates release velocity; on release
 * that velocity becomes momentum which decays exponentially back to a fixed cruise speed,
 * in whichever direction the throw went. The wrap is one phrase width, so the strip is
 * endless in both directions.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CRUISE = 150; // px/s the belt settles into after a throw decays
const TAU = 0.55; // seconds; time constant of the decay toward cruise
const MAX_THROW = 5200; // px/s cap on the release velocity
const REPEAT = 10; // copies of the phrase in the belt
const PHRASE_HTML = 'Grab the line <em>·</em> throw it <em>·</em> let it coast <em>·</em> ';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const belt = document.querySelector('[data-belt]');
const velEl = document.querySelector('[data-vel]');
const velBar = document.querySelector('[data-velbar]');

for (let i = 0; i < REPEAT; i++) {
  const chunk = document.createElement('span');
  chunk.className = 'chunk';
  chunk.innerHTML = PHRASE_HTML;
  belt.appendChild(chunk);
}

let segW = 1;
let x = 0;
let v = CRUISE; // positive v moves the belt left
let dragging = false;
let samples = [];

function measure() {
  segW = belt.firstElementChild.getBoundingClientRect().width || 1;
}

stage.addEventListener('pointerdown', (event) => {
  dragging = true;
  samples = [{ x: event.clientX, t: performance.now() }];
  stage.setPointerCapture(event.pointerId);
  stage.classList.add('is-grabbing');
});

stage.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const prev = samples[samples.length - 1];
  x -= event.clientX - prev.x;
  const now = performance.now();
  samples.push({ x: event.clientX, t: now });
  while (samples.length > 2 && now - samples[0].t > 120) samples.shift();
});

function release(event) {
  if (!dragging) return;
  dragging = false;
  stage.classList.remove('is-grabbing');
  samples.push({ x: event.clientX, t: performance.now() });
  const first = samples[0];
  const last = samples[samples.length - 1];
  const dt = (last.t - first.t) / 1000;
  const thrown = dt > 0.016 ? (last.x - first.x) / dt : 0;
  v = Math.max(-MAX_THROW, Math.min(MAX_THROW, -thrown));
}

stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!dragging) {
    const target = CRUISE * (v >= 0 ? 1 : -1);
    v += (target - v) * (1 - Math.exp(-dt / TAU));
    x += v * dt;
  }
  const shift = -(((x % segW) + segW) % segW);
  belt.style.transform = `translate3d(${shift.toFixed(1)}px, 0, 0)`;
  const arrow = v >= 0 ? '←' : '→';
  velEl.textContent = `${String(Math.abs(Math.round(v))).padStart(4, '0')} px/s ${arrow}`;
  velBar.style.transform = `scaleX(${Math.min(1, Math.abs(v) / MAX_THROW).toFixed(3)})`;
  requestAnimationFrame(frame);
}

measure();
document.fonts.ready.then(measure);
window.addEventListener('resize', measure);
requestAnimationFrame(frame);
