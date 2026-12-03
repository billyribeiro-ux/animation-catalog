/**
 * Streamline ribbons. Each ribbon head is advected through a slow layered-sine stream; near
 * the pointer a vortex adds tangential velocity plus a fraction of inward pull, so heads
 * orbit the hand in a visible curl and unwind when it moves on. Every head keeps a short
 * position history (a circular buffer, no allocation) drawn as a stroke over a persistent
 * fading cover, which tails older segments naturally.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RIBBONS = 120;
const TRAIL = 20; // stored points per ribbon
const FLOW = 46; // base stream speed, px/s
const VORTEX_R = 220; // vortex radius around the pointer, px
const SWIRL = 330; // tangential speed at the vortex core, px/s
const PULL_IN = 0.3; // fraction of swirl fed inward so orbits close
const COVER = 0.22; // alpha of the fade rect; lower means longer afterglow
// ---------------------------------------------------------------------------------------------

const COLORS = ['#e7dfcb', '#c9c2b2', '#c96f4a', '#7e8894'];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const hx = new Float32Array(RIBBONS);
const hy = new Float32Array(RIBBONS);
const tx = new Float32Array(RIBBONS * TRAIL);
const ty = new Float32Array(RIBBONS * TRAIL);
const write = new Uint8Array(RIBBONS);
const filled = new Uint8Array(RIBBONS);
const life = new Float32Array(RIBBONS);
const age = new Float32Array(RIBBONS);
const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
let W = 1;
let H = 1;
let time = 0;
let r2 = 1;

function respawn(i) {
  const roll = Math.random();
  if (roll < 0.3) {
    hx[i] = -10;
    hy[i] = Math.random() * H;
  } else if (roll < 0.4) {
    hx[i] = Math.random() * W;
    hy[i] = -10;
  } else {
    hx[i] = Math.random() * W;
    hy[i] = Math.random() * H;
  }
  for (let k = 0; k < TRAIL; k++) {
    tx[i * TRAIL + k] = hx[i];
    ty[i * TRAIL + k] = hy[i];
  }
  write[i] = 0;
  filled[i] = 0;
  age[i] = 0;
  life[i] = 7 + Math.random() * 8;
}

function resize() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  r2 = VORTEX_R * VORTEX_R;
  pointer.x = W / 2;
  pointer.y = H / 2;
  ctx.fillStyle = '#101014';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < RIBBONS; i++) respawn(i);
}

function step(dt) {
  for (let i = 0; i < RIBBONS; i++) {
    const x = hx[i];
    const y = hy[i];
    const a = Math.sin(x * 0.0042 + time * 0.22) * 1.4 +
      Math.cos(y * 0.005 - time * 0.16) * 1.4 + 0.35;
    let vx = Math.cos(a) * FLOW;
    let vy = Math.sin(a) * FLOW * 0.6;
    const dx = x - pointer.sx;
    const dy = y - pointer.sy;
    const d2 = dx * dx + dy * dy;
    if (d2 < r2) {
      const d = Math.sqrt(d2) + 1;
      const fall = Math.exp(-d2 / r2);
      const s = SWIRL * fall;
      vx += (-dy / d) * s - (dx / d) * s * PULL_IN;
      vy += (dx / d) * s - (dy / d) * s * PULL_IN;
    }
    hx[i] = x + vx * dt;
    hy[i] = y + vy * dt;
    const slot = i * TRAIL + write[i];
    tx[slot] = hx[i];
    ty[slot] = hy[i];
    write[i] = (write[i] + 1) % TRAIL;
    if (filled[i] < TRAIL) filled[i]++;
    age[i] += dt;
    if (age[i] > life[i] || hx[i] < -30 || hx[i] > W + 30 || hy[i] < -30 || hy[i] > H + 30) respawn(i);
  }
}

function draw() {
  ctx.fillStyle = `rgba(16, 16, 20, ${COVER})`;
  ctx.fillRect(0, 0, W, H);
  ctx.lineWidth = 1.7;
  for (let i = 0; i < RIBBONS; i++) {
    ctx.strokeStyle = COLORS[i % COLORS.length];
    ctx.beginPath();
    const start = (write[i] - filled[i] + TRAIL * 2) % TRAIL;
    for (let k = 0; k < filled[i]; k++) {
      const slot = i * TRAIL + ((start + k) % TRAIL);
      if (k === 0) ctx.moveTo(tx[slot], ty[slot]);
      else ctx.lineTo(tx[slot], ty[slot]);
    }
    ctx.stroke();
    ctx.fillStyle = COLORS[i % COLORS.length];
    ctx.fillRect(hx[i] - 1, hy[i] - 1, 2.8, 2.8);
  }
}

window.addEventListener('pointermove', (event) => {
  const box = hero.getBoundingClientRect();
  pointer.x = event.clientX - box.left;
  pointer.y = event.clientY - box.top;
});

new ResizeObserver(resize).observe(hero);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  time += dt;
  pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-8 * dt));
  pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-8 * dt));
  step(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
