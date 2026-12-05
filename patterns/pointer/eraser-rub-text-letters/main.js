/**
 * Eraser rub letters. An eraser block follows the pointer across a penciled headline:
 * letters under it gain a rub value that fades them toward ghost smudges and sheds
 * graphite flecks onto a canvas, and once the eraser moves on the letters ghost back.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RUB_RATE = 3.4; // rub gained per second under the eraser
const RADIUS = 82; // px reach of the eraser around its centre
const TAU = 1.15; // seconds of ghost-back decay
const FLECK_MAX = 240; // live graphite flecks allowed
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('[data-sheet]');
const pencil = document.querySelector('[data-pencil]');
const canvas = document.querySelector('[data-dust]');
const eraser = document.querySelector('[data-eraser]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const letters = [];
for (const row of pencil.querySelectorAll('.row')) {
  const text = row.textContent;
  row.textContent = '';
  for (const ch of text) {
    if (ch === ' ') {
      row.appendChild(document.createTextNode(' '));
      continue;
    }
    const span = document.createElement('span');
    span.className = 'ch';
    span.textContent = ch;
    row.appendChild(span);
    letters.push({ el: span, rub: 0, cx: 0, cy: 0 });
  }
}

function resize() {
  canvas.width = Math.round(window.innerWidth * DPR);
  canvas.height = Math.round(window.innerHeight * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  for (const l of letters) {
    const r = l.el.getBoundingClientRect();
    l.cx = r.left + r.width / 2;
    l.cy = r.top + r.height / 2;
  }
}
document.fonts.ready.then(resize);
resize();

const pointer = { x: -999, y: -999, vx: 0, t: 0, seen: false };
window.addEventListener('pointermove', (event) => {
  const now = performance.now();
  const dt = Math.max(8, now - pointer.t) / 1000;
  if (pointer.t) {
    const instant = (event.clientX - pointer.x) / dt;
    pointer.vx += (instant - pointer.vx) * 0.5;
  }
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.t = now;
  pointer.seen = true;
});

const flecks = [];
let last = 0;
function loop(now) {
  const dt = last ? Math.min(0.033, (now - last) / 1000) : 0.016;
  last = now;
  const speed = Math.min(1400, Math.abs(pointer.vx));

  let rubbing = false;
  for (const l of letters) {
    if (pointer.seen) {
      const d = Math.hypot(pointer.x - l.cx, pointer.y - l.cy);
      if (d < RADIUS) {
        const gain = RUB_RATE * (1 - d / RADIUS) * (0.55 + speed / 1100);
        l.rub = Math.min(1, l.rub + gain * dt);
        rubbing = true;
      } else {
        l.rub *= Math.exp(-dt / TAU);
        if (l.rub < 0.02) l.rub = 0;
      }
    }
    l.el.style.setProperty('--rub', l.rub.toFixed(3));
  }

  if (rubbing && flecks.length < FLECK_MAX) {
    const n = Math.max(1, Math.round(dt * 130));
    for (let i = 0; i < n; i++) {
      flecks.push({
        x: pointer.x + (Math.random() * 44 - 22),
        y: pointer.y + (Math.random() * 16 - 8),
        vx: Math.random() * 140 - 70,
        vy: Math.random() * 70 + 14,
        life: 0.9 + Math.random() * 0.9,
        size: 1.5 + Math.random() * 2.6,
      });
    }
  }

  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  ctx.fillStyle = '#575c63';
  for (let i = flecks.length - 1; i >= 0; i--) {
    const f = flecks[i];
    f.life -= dt;
    if (f.life <= 0) {
      flecks.splice(i, 1);
      continue;
    }
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.vx *= Math.exp(-1.4 * dt);
    f.vy = f.vy * Math.exp(-1.4 * dt) + 46 * dt;
    ctx.globalAlpha = Math.min(1, f.life * 1.8) * 0.55;
    ctx.fillRect(f.x, f.y, f.size, f.size);
  }
  ctx.globalAlpha = 1;

  const tilt = Math.max(-13, Math.min(13, pointer.vx * 0.01));
  eraser.style.transform = `translate3d(${(pointer.x - 26).toFixed(1)}px, ${(pointer.y - 17).toFixed(1)}px, 0) rotate(${tilt.toFixed(1)}deg)`;
  eraser.style.opacity = pointer.seen ? '1' : '0';

  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.addEventListener('resize', resize);
