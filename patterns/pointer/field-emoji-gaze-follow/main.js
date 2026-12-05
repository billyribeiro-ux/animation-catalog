/**
 * Gaze follow: a wall of stylized SVG eyes. Each iris-and-pupil group shifts toward the
 * pointer so the whole wall watches the same point, eased per eye so the gaze keeps
 * travelling briefly after the cursor stops. A CSS blink runs per eye on its own delay.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL_W = 72; // px reserved for one eye horizontally
const CELL_H = 70; // px reserved for one eye vertically
const MAX_GAZE = 9; // viewBox units a pupil may travel from centre
const SPEED = 8; // how fast the gaze eases; higher snaps, lower drifts
const IRIS = ['#b4552d', '#5e7d4a', '#47698c', '#8c6a3e', '#6d4a8c', '#a83a52'];
// ---------------------------------------------------------------------------------------------

const field = document.querySelector('[data-field]');
const readout = document.querySelector('[data-readout]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let eyes = [];
let pointerX = window.innerWidth / 2;
let pointerY = window.innerHeight * 0.42;

function build() {
  field.innerHTML = '';
  eyes = [];
  const cols = Math.max(3, Math.floor((field.clientWidth - 12) / CELL_W));
  const rows = Math.max(2, Math.ceil((field.clientHeight - 12) / CELL_H));
  field.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < cols * rows; i++) {
    const eye = document.createElement('span');
    eye.className = 'eye';
    eye.style.setProperty('--iris', IRIS[i % IRIS.length]);
    eye.style.setProperty('--d', `${(Math.random() * 5.4).toFixed(2)}s`);
    eye.innerHTML =
      '<svg viewBox="0 0 44 44" aria-hidden="true">' +
      '<ellipse class="sclera" cx="22" cy="22" rx="20" ry="13"/>' +
      '<g class="gaze">' +
      '<circle class="iris" cx="22" cy="22" r="8.4"/>' +
      '<circle class="pupil" cx="22" cy="22" r="4.3"/>' +
      '<circle class="spark" cx="24.6" cy="19.4" r="1.7"/>' +
      '</g></svg>';
    frag.appendChild(eye);
  }
  field.appendChild(frag);
  // Keep a clear margin around the copy: cells under it stay in place (so the wall
  // keeps its rhythm) but are blanked instead of drawing eyes across the text.
  const zone = document.querySelector('.copy').getBoundingClientRect();
  const M = 26;
  for (const el of field.children) {
    const box = el.getBoundingClientRect();
    const underCopy =
      box.right > zone.left - M &&
      box.left < zone.right + M &&
      box.bottom > zone.top - M &&
      box.top < zone.bottom + M;
    if (underCopy) {
      el.style.visibility = 'hidden';
      continue;
    }
    eyes.push({
      gaze: el.querySelector('.gaze'),
      cx: box.left + box.width / 2,
      cy: box.top + box.height / 2,
      gx: 0,
      gy: 0,
    });
  }
}

window.addEventListener('pointermove', (event) => {
  pointerX = event.clientX;
  pointerY = event.clientY;
});
window.addEventListener('resize', build);

let last = performance.now();
let lastText = '';
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const k = 1 - Math.exp(-SPEED * dt);
  for (const eye of eyes) {
    const dx = pointerX - eye.cx;
    const dy = pointerY - eye.cy;
    const len = Math.hypot(dx, dy) || 1;
    eye.gx += ((dx / len) * MAX_GAZE - eye.gx) * k;
    eye.gy += ((dy / len) * MAX_GAZE - eye.gy) * k;
    eye.gaze.setAttribute('transform', `translate(${eye.gx.toFixed(2)} ${eye.gy.toFixed(2)})`);
  }
  const deg = Math.round(
    ((Math.atan2(pointerY - window.innerHeight / 2, pointerX - window.innerWidth / 2) * 180) /
      Math.PI +
      450) %
      360,
  );
  const text = `${eyes.length} eyes · bearing ${String(deg).padStart(3, '0')}°`;
  if (text !== lastText) {
    readout.textContent = text;
    lastText = text;
  }
  requestAnimationFrame(frame);
}

build();
if (!reduced) requestAnimationFrame(frame);
