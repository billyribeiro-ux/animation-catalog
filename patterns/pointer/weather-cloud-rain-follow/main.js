/**
 * Weather, personal: a small cloud chases the pointer and rains on it. The rain rate rises
 * with the cloud's own speed and every drop's sideways lean comes from the cloud velocity,
 * so a dash leaves a slanted downpour behind and a resting cloud just drizzles.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 3.4; // cloud chase rate toward the pointer (1/s)
const HOVER_ABOVE = 110; // px the cloud rides above the pointer
const DROP_RATE_MIN = 26; // drops per second while the cloud rests
const DROP_RATE_MAX = 230; // drops per second at full dash speed
const SPEED_REF = 900; // px/s of cloud speed treated as full rain
const SLANT = 0.85; // how much cloud velocity leans the drops
const DROP_SPEED = 520; // px/s fall speed
const GROUND = 0.9; // ground line, share of height
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('.sky');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const mmEl = document.querySelector('[data-mm]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let groundY = 0;
let unit = 1;

// The cloud, drawn once: white puffs with a soft grey belly.
const cloud = document.createElement('canvas');
cloud.width = 300;
cloud.height = 150;
{
  const g = cloud.getContext('2d');
  const puff = (x, y, r) => {
    const grad = g.createRadialGradient(x, y - r * 0.25, r * 0.15, x, y, r);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.72, 'rgba(255, 255, 255, 0.96)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  puff(80, 92, 46);
  puff(146, 70, 58);
  puff(214, 88, 48);
  puff(258, 100, 30);
  puff(46, 104, 30);
  const belly = g.createLinearGradient(0, 84, 0, 132);
  belly.addColorStop(0, 'rgba(126, 148, 164, 0)');
  belly.addColorStop(1, 'rgba(126, 148, 164, 0.5)');
  g.fillStyle = belly;
  g.beginPath();
  g.ellipse(152, 112, 128, 24, 0, 0, Math.PI * 2);
  g.fill();
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  groundY = height * GROUND;
  unit = Math.max(0.7, Math.min(1.3, width / 1280));
}
new ResizeObserver(resize).observe(stage);
resize();

const pointer = { x: width / 2, y: height * 0.5 };
window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});

const drops = [];
const ripples = [];
const pos = { x: width / 2, y: height * 0.3 };
let cloudVx = 0;
let energy = 0;
let spawnAcc = 0;
let shownMm = -1;
let last = performance.now();

function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - last) / 1000));
  last = nowMs;

  // The cloud chases a point above the pointer.
  const tx = pointer.x;
  const ty = Math.max(90, Math.min(height * 0.62, pointer.y - HOVER_ABOVE));
  const k = 1 - Math.exp(-dt * FOLLOW);
  const nx = pos.x + (tx - pos.x) * k;
  const ny = pos.y + (ty - pos.y) * k;
  const vx = (nx - pos.x) / dt;
  cloudVx += (vx - cloudVx) * (1 - Math.exp(-dt * 4));
  pos.x = nx;
  pos.y = ny;
  const speed = Math.abs(cloudVx);
  energy += (Math.min(1, speed / SPEED_REF) - energy) * (1 - Math.exp(-dt * 2.2));

  // Rain: the faster the cloud travels, the harder it pours.
  const rate = DROP_RATE_MIN + (DROP_RATE_MAX - DROP_RATE_MIN) * energy;
  spawnAcc += rate * dt;
  while (spawnAcc >= 1 && drops.length < 380) {
    spawnAcc -= 1;
    drops.push({
      x: pos.x + (Math.random() - 0.5) * 150 * unit,
      y: pos.y + 52 * unit,
      vx: cloudVx * SLANT * (0.55 + Math.random() * 0.7),
      vy: DROP_SPEED * (0.85 + Math.random() * 0.3),
      a: 0.38 + Math.random() * 0.36,
    });
  }

  // Sky and ground.
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#e3ecf3');
  sky.addColorStop(1, '#c3d3de');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#b2c2cd';
  ctx.fillRect(0, groundY, width, height - groundY);
  ctx.fillStyle = 'rgba(90, 116, 134, 0.4)';
  ctx.fillRect(0, groundY, width, 1.5);

  // Ripples where drops land.
  for (let i = ripples.length - 1; i >= 0; i--) {
    const age = t - ripples[i].t0;
    if (age > 0.55) {
      ripples.splice(i, 1);
      continue;
    }
    const f = age / 0.55;
    ctx.strokeStyle = `rgba(63, 112, 155, ${(0.5 * (1 - f)).toFixed(3)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(ripples[i].x, groundY + 2, 3 + f * 44, (3 + f * 44) * 0.26, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // The drops.
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    if (d.y >= groundY) {
      if (ripples.length < 60) ripples.push({ x: d.x, t0: t });
      drops.splice(i, 1);
      continue;
    }
    ctx.strokeStyle = `rgba(43, 108, 176, ${d.a.toFixed(2)})`;
    ctx.beginPath();
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - d.vx * 0.03, d.y - d.vy * 0.03);
    ctx.stroke();
  }

  // The cloud, with a gentle bob.
  const bob = Math.sin(t * 1.4) * 4 * unit;
  const s = unit;
  ctx.drawImage(cloud, pos.x - 150 * s, pos.y + bob - 75 * s, 300 * s, 150 * s);

  const mm = (1.2 + energy * 12.8).toFixed(1);
  if (mm !== shownMm) {
    shownMm = mm;
    mmEl.textContent = mm;
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
