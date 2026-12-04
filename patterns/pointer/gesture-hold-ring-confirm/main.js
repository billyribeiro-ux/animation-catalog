/**
 * Press-and-hold confirmation. Holding the button spawns a radial progress ring around the
 * pointer; the ring follows the pointer while it is held, fills over HOLD_MS with a haptic
 * style kick at every quarter, and completes the payment when it closes. Releasing early
 * rewinds and fades the ring.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HOLD_MS = 2400; // milliseconds of held pointer needed to confirm
const TICK_EVERY = 0.25; // fraction of progress between haptic ticks
const TICK_KICK = 0.16; // scale kick of each tick
const IDLE_BUZZ = 0.015; // amplitude of the continuous haptic buzz while filling
const REWIND_RATE = 2.6; // how fast the ring unwinds per second after an early release
const RING_RADIUS = 52; // svg radius of the progress ring
// ---------------------------------------------------------------------------------------------

const C = 2 * Math.PI * RING_RADIUS;
const hold = document.querySelector('[data-hold]');
const lab = document.querySelector('[data-lab]');
const layer = document.querySelector('[data-layer]');

let ring = null; // { el, fill, pct, x, y, t0, progress }
let mode = 'idle'; // idle | hold | rewind | done
let paid = false;

function spawnRing(x, y) {
  const el = document.createElement('div');
  el.className = 'ring';
  el.innerHTML =
    `<svg viewBox="0 0 120 120" width="120" height="120">` +
    `<circle class="track" cx="60" cy="60" r="${RING_RADIUS}"></circle>` +
    `<circle class="fill" cx="60" cy="60" r="${RING_RADIUS}" transform="rotate(-90 60 60)"></circle>` +
    `</svg><span class="pct">0%</span>`;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  layer.appendChild(el);
  const fill = el.querySelector('.fill');
  fill.setAttribute('stroke-dasharray', String(C));
  fill.setAttribute('stroke-dashoffset', String(C));
  return { el, fill, pct: el.querySelector('.pct'), x, y, t0: performance.now(), progress: 0 };
}

function removeRing() {
  if (ring) {
    ring.el.remove();
    ring = null;
  }
}

hold.addEventListener('pointerdown', (event) => {
  if (paid) return;
  hold.setPointerCapture(event.pointerId);
  removeRing();
  ring = spawnRing(event.clientX, event.clientY);
  mode = 'hold';
});

window.addEventListener('pointermove', (event) => {
  if (!ring || mode === 'done') return;
  ring.x = event.clientX;
  ring.y = event.clientY;
  ring.el.style.left = `${ring.x}px`;
  ring.el.style.top = `${ring.y}px`;
});

function release() {
  if (mode === 'hold') mode = 'rewind';
}
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);

function confirmPayment() {
  paid = true;
  mode = 'done';
  hold.classList.add('paid');
  lab.textContent = 'Authorized';
  ring.el.classList.add('burst');
  setTimeout(removeRing, 620);
  setTimeout(() => {
    paid = false;
    mode = 'idle';
    hold.classList.remove('paid');
    lab.textContent = 'Hold to pay';
  }, 2900);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (ring && mode === 'hold') {
    const held = now - ring.t0;
    ring.progress = Math.min(1, held / HOLD_MS);
    const stepMs = TICK_EVERY * HOLD_MS;
    const sinceTick = Math.max(0, held - Math.floor(held / stepMs) * stepMs);
    const haptic = TICK_KICK * Math.exp(-sinceTick / 110) + IDLE_BUZZ * Math.sin(now * 0.055);
    ring.fill.setAttribute('stroke-dashoffset', String(C * (1 - ring.progress)));
    ring.pct.textContent = `${Math.round(ring.progress * 100)}%`;
    ring.el.style.transform = `translate(-50%, -50%) scale(${(1 + haptic).toFixed(3)})`;
    if (ring.progress >= 1) confirmPayment();
  } else if (ring && mode === 'rewind') {
    ring.progress = Math.max(0, ring.progress - REWIND_RATE * dt);
    ring.fill.setAttribute('stroke-dashoffset', String(C * (1 - ring.progress)));
    ring.pct.textContent = `${Math.round(ring.progress * 100)}%`;
    ring.el.style.opacity = String(Math.max(0, ring.progress * 1.4));
    if (ring.progress <= 0) removeRing();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
