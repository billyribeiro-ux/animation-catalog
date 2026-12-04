/**
 * Confetti cannon. Each pointer down pops a cone of paper ribbons from the click point:
 * they launch upward, decelerate under drag, fall back under gravity and tumble — the flip
 * is faked by scaling each ribbon's height with a sine. Ribbon positions are closed-form
 * functions of age, so the arc reads correctly even at low frame rates.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 64; // ribbons per pop
const UP_SPEED = 700; // base upward launch speed, px/s
const SPREAD = 380; // half-width of horizontal launch speeds, px/s
const GRAVITY = 1400; // downward acceleration, px/s^2
const DRAG_Y = 0.6; // vertical drag; low values make ribbons float
const DRAG_X = 1.2; // horizontal drag
const LIFE = 2.6; // base ribbon lifetime, seconds
const COLORS = ['#ffd166', '#ef6461', '#4ecdc4', '#f7f0e3', '#a78bfa'];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const popsEl = document.querySelector('[data-pops]');
const rand = Math.random;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
const ribbons = [];
const pops = [];
const dust = [];
let popCount = 0;
let lastPop = -1;
let lastT = 0;

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  dust.length = 0;
  for (let i = 0; i < 14; i++) {
    dust.push({ x: rand() * W, y: rand() * H, sp: 4 + rand() * 10, ph: rand() * 6.28, r: 0.6 + rand() * 1.2 });
  }
}

function pop(x, y, t) {
  for (let i = 0; i < COUNT; i++) {
    ribbons.push({
      x0: x + (rand() - 0.5) * 16,
      y0: y + (rand() - 0.5) * 10,
      vx: (rand() - 0.5) * 2 * SPREAD,
      vy: -(UP_SPEED + rand() * 520),
      born: t,
      life: LIFE * (0.75 + rand() * 0.45),
      rot: rand() * Math.PI,
      spin: (rand() - 0.5) * 13,
      flip: 5 + rand() * 9,
      ph: rand() * 6.28,
      w: 9 + rand() * 8,
      h: 6 + rand() * 5,
      color: COLORS[i % COLORS.length],
    });
  }
  pops.push({ x, y, t });
  if (ribbons.length > 300) ribbons.splice(0, ribbons.length - 300);
  if (pops.length > 6) pops.shift();
  popCount += 1;
  popsEl.textContent = String(popCount).padStart(2, '0');
}

function render(now) {
  const t = now / 1000;
  ctx.clearRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(233, 217, 234, 0.1)';
  for (const m of dust) {
    const mx = (m.x + t * m.sp) % W;
    const my = (m.y + Math.sin(t * 0.4 + m.ph) * 18 + H) % H;
    ctx.beginPath();
    ctx.arc(mx, my, m.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // muzzle flash: a small expanding ring at the launch point
  for (let i = pops.length - 1; i >= 0; i--) {
    const f = pops[i];
    const q = (t - f.t) / 0.32;
    if (q >= 1) {
      pops.splice(i, 1);
      continue;
    }
    ctx.strokeStyle = `rgba(255, 240, 220, ${(0.5 * (1 - q)).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 10 + 190 * q * (2 - q), 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 244, 228, ${(0.3 * (1 - q)).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 18 * (1 - q), 0, Math.PI * 2);
    ctx.fill();
  }

  // ribbons: position from closed-form drag + gravity, tumble from a sine-scaled height
  for (let i = ribbons.length - 1; i >= 0; i--) {
    const p = ribbons[i];
    const age = t - p.born;
    if (age >= p.life || age < 0) {
      ribbons.splice(i, 1);
      continue;
    }
    const e1 = Math.exp(-DRAG_X * age);
    const px = p.x0 + (p.vx / DRAG_X) * (1 - e1);
    const e2 = Math.exp(-DRAG_Y * age);
    const py = p.y0 + ((p.vy - GRAVITY / DRAG_Y) / DRAG_Y) * (1 - e2) + (GRAVITY / DRAG_Y) * age;
    const fadeAt = p.life - 0.7;
    const al = age < fadeAt ? 1 : Math.max(0, (p.life - age) / 0.7);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(p.rot + p.spin * age);
    ctx.scale(1, 0.3 + 0.7 * Math.abs(Math.sin(p.flip * age + p.ph)));
    ctx.globalAlpha = al;
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function frame(now) {
  render(now);
  lastT = now / 1000;
  requestAnimationFrame(frame);
}

window.addEventListener('pointerdown', (e) => {
  if (lastT - lastPop < 0.12) return;
  lastPop = lastT;
  pop(e.clientX, e.clientY, lastT);
});

new ResizeObserver(layout).observe(stage);
layout();
requestAnimationFrame(frame);
