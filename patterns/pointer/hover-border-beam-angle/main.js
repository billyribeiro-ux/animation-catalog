/**
 * Border beam that follows the pointer angle.
 *
 * A conic gradient painted through a ring-shaped mask forms the beam; its start angle is a
 * CSS custom property computed from atan2 of the pointer relative to the card centre. A
 * blurred copy of the ring supplies the glow. The beam chases the target angle with an
 * exponential ease so it swings around the border like a locator, and idles in a slow
 * orbit when the pointer is elsewhere.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BEAM_LAG = 0.16; // share of the remaining angle closed per frame
const IDLE_SPEED = 26; // degrees per second of the idle orbit
const BEAM_HALF_WIDTH = 38; // degrees of glow either side of the beam centre
const UPTIME_START = 5 * 3600 + 42 * 60 + 11; // seconds shown on the uptime clock at load
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const angleEl = document.querySelector('[data-angle]');
const uptimeEl = document.querySelector('[data-uptime]');

card.style.setProperty('--beam-span', `${BEAM_HALF_WIDTH}deg`);

let target = 40; // degrees, CSS convention: 0 is up, clockwise positive
let current = 40;
let hovering = false;
let lastDeg = -1;

const wrap180 = (a) => ((a + 180) % 360 + 360) % 360 - 180;

card.addEventListener('pointerenter', () => {
  hovering = true;
});
card.addEventListener('pointerleave', () => {
  hovering = false;
});
card.addEventListener('pointermove', (event) => {
  const r = card.getBoundingClientRect();
  const dx = event.clientX - (r.left + r.width / 2);
  const dy = event.clientY - (r.top + r.height / 2);
  if (dx || dy) target = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!hovering) target += IDLE_SPEED * dt;
  current += wrap180(target - current) * BEAM_LAG;
  card.style.setProperty('--beam', `${current.toFixed(2)}deg`);
  const deg = Math.round(((current % 360) + 360) % 360);
  if (deg !== lastDeg) {
    angleEl.textContent = `beam ${String(deg).padStart(3, '0')}°`;
    lastDeg = deg;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

const t0 = performance.now();
const pad = (n) => String(n).padStart(2, '0');
setInterval(() => {
  const s = UPTIME_START + Math.floor((performance.now() - t0) / 1000);
  uptimeEl.textContent = `uptime ${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}, 1000);
