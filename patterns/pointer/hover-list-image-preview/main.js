/**
 * Floating image preview on a list.
 *
 * All six plates are stacked inside one fixed .peek element; hovering a row toggles the
 * active image (a quick cross-fade with a slow settle from 1.08 to 1 scale) and lights the
 * row itself. The whole plate is positioned every frame by an eased chase of the pointer
 * (FOLLOW lag), tilted by its own horizontal velocity and scaled in and out as it enters
 * and leaves the list — so it is still gliding after the pointer stops. The real cursor
 * stays visible; the plate rides just above it.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 0.13;    // share of the remaining distance closed each frame
const TILT_MAX = 8;     // deg of tilt at full horizontal chase speed
const TILT_GAIN = 0.06; // deg per px of chase distance
// ---------------------------------------------------------------------------------------------

const peek = document.querySelector('[data-peek]');
const imgs = [...peek.querySelectorAll('img')];
const tag = peek.querySelector('.tag');
const rows = [...document.querySelectorAll('.row')];

let tx = 0;
let ty = 0;
let px = 0;
let py = 0;
let rot = 0;
let scale = 0.86;
let active = -1;
let shown = false;
let seen = false;

window.addEventListener('pointermove', (e) => {
  tx = e.clientX;
  ty = e.clientY;
  if (!seen) {
    px = tx;
    py = ty;
    seen = true;
  }
  const row = e.target.closest('.row');
  const idx = row ? rows.indexOf(row) : -1;
  if (idx !== active) {
    if (idx >= 0) {
      imgs.forEach((img, i) => img.classList.toggle('on', i === idx));
      rows.forEach((r, i) => r.classList.toggle('on', i === idx));
      const num = row.querySelector('.num').textContent;
      const title = row.querySelector('.title').textContent;
      tag.textContent = `${num} — ${title}`;
    } else {
      imgs.forEach((img) => img.classList.remove('on'));
      rows.forEach((r) => r.classList.remove('on'));
    }
    active = idx;
  }
  shown = idx >= 0;
  peek.classList.toggle('show', shown);
});

let prev = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;
  const k = 1 - Math.exp(-FOLLOW * dt * 60);
  const vx = tx - px;
  px += vx * k;
  py += (ty - py) * k;
  const tiltT = Math.max(-TILT_MAX, Math.min(TILT_MAX, vx * TILT_GAIN));
  rot += (tiltT - rot) * Math.min(1, 0.12 * dt * 60);
  scale += ((shown ? 1 : 0.86) - scale) * Math.min(1, 0.14 * dt * 60);
  peek.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -58%) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
