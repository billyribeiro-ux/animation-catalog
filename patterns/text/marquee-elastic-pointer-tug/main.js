/**
 * Elastic pointer tug. Two marquee rows keep cruising at a fixed pace while every
 * character is a damped spring: a gaussian of the character's distance to the pointer
 * sets a pull target toward the cursor (mostly vertical, a little horizontal, so the
 * line stretches locally near the cursor), and when the pointer moves on the springs
 * carry the characters the rest of the way and snap them back into their track.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CRUISE = 120; // px/s idle travel of each row
const RADIUS = 240; // px falloff of the tug around the pointer
const PULL_Y = 0.55; // share of the pointer distance a pulled character covers, vertical
const PULL_X = 0.25; // horizontal share, gives the local stretch
const K = 130; // spring stiffness
const DAMP = 12; // spring damping; lower means more wobble on the snap back
const COPIES = 4; // repeats of each phrase in a row
const ROWS = [
  { phrase: 'Hold it — tug it — snap — ', top: 0.4, font: 15, weight: 800, dir: 1 },
  { phrase: 'let it snap back — ', top: 0.66, font: 8.5, weight: 700, dir: -1 },
];
// ---------------------------------------------------------------------------------------------

const stageEl = document.querySelector('[data-stage]');
const dot = document.querySelector('[data-dot]');
const readout = document.querySelector('[data-pull]');

const rows = ROWS.map((cfg) => {
  const el = document.createElement('div');
  el.className = 'row';
  el.style.top = `${cfg.top * 100}%`;
  el.style.fontSize = `${cfg.font}vh`;
  el.style.fontWeight = String(cfg.weight);
  const belt = document.createElement('div');
  belt.className = 'belt';
  const chars = [];
  for (let c = 0; c < COPIES; c++) {
    for (const ch of cfg.phrase) {
      const span = document.createElement('span');
      span.className = 'char';
      span.textContent = ch;
      belt.appendChild(span);
      chars.push({ el: span, baseX: 0, w: 0, x: 0, vx: 0, y: 0, vy: 0 });
    }
  }
  el.appendChild(belt);
  stageEl.appendChild(el);
  return { el, belt, chars, x: 0, bx: 0, w: 1, dir: cfg.dir };
});

let px = -9999;
let py = -9999;
window.addEventListener('pointermove', (event) => {
  px = event.clientX;
  py = event.clientY;
});

function measure() {
  rows.forEach((row) => {
    row.w = row.belt.scrollWidth / COPIES || 1;
    row.chars.forEach((ch) => {
      ch.baseX = ch.el.offsetLeft;
      ch.w = ch.el.offsetWidth;
    });
  });
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
  last = now;
  let pull = 0;
  for (const row of rows) {
    row.x += row.dir * CRUISE * dt;
    row.bx = -(((row.x % row.w) + row.w) % row.w);
    row.belt.style.transform = `translate3d(${row.bx.toFixed(1)}px, 0, 0)`;
    const cy = row.el.offsetTop;
    for (const ch of row.chars) {
      const cx = row.bx + ch.baseX + ch.w / 2;
      const dx = px - cx;
      const dy = py - cy;
      const g = Math.exp(-((dx * dx + dy * dy) / (RADIUS * RADIUS)));
      const tx = dx * g * PULL_X;
      const ty = dy * g * PULL_Y;
      ch.vx += ((tx - ch.x) * K - ch.vx * DAMP) * dt;
      ch.vy += ((ty - ch.y) * K - ch.vy * DAMP) * dt;
      ch.x += ch.vx * dt;
      ch.y += ch.vy * dt;
      if (Math.abs(ch.y) > pull) pull = Math.abs(ch.y);
      ch.el.style.transform = `translate3d(${ch.x.toFixed(1)}px, ${ch.y.toFixed(1)}px, 0)`;
    }
  }
  readout.textContent = `pull ${String(Math.round(pull)).padStart(3, '0')} px`;
  dot.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
  requestAnimationFrame(frame);
}

measure();
document.fonts.ready.then(measure);
window.addEventListener('resize', measure);
requestAnimationFrame(frame);
