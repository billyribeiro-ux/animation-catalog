/**
 * Piñata swing and whack. The body hangs from a damped spring pendulum, so brushing past
 * it with the pointer sets it swinging. A click anywhere is a whack: the body squashes,
 * paper scraps fly, and a couple of candies drop and bounce onto the floor. Three honest
 * whacks burst it into a confetti storm; a fresh piñata swings in to replace it.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWING_STIFFNESS = 7.5; // pendulum restoring force; higher swings faster
const SWING_DAMPING = 0.55; // how quickly the swing dies down
const WHACK_IMPULSE = 2.6; // angular kick per whack
const BRUSH_RADIUS = 170; // px around the body where a fast pointer brushes it
const WHACKS_TO_BURST = 3; // honest hits before the burst
const CANDY_PER_WHACK = 7; // candies knocked loose per whack
const BURST_CONFETTI = 130; // confetti pieces in the burst
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');

let W = 1;
let H = 1;
let floorY = 0;
const pivot = { x: 0, y: 0 };
let RL = 0; // rope length

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  pivot.x = W * 0.53;
  pivot.y = 0;
  RL = H * 0.42;
  floorY = H * 0.86;
  buildBunting();
}
window.addEventListener('resize', resize);

// Physics state
let theta = 0;
let omega = 0;
let wobble = 0;
let wobbleVel = 0;
let squash = 0;
let whacks = 0;
let spawnT = -10;
let respawnAt = -10;
const scraps = [];
const candies = [];
const confetti = [];
let halves = null;

const CANDY_COLORS = ['#ff5a7a', '#ffb14f', '#3ec6b8', '#7a8cff', '#ffd24f'];
const FRINGE_COLORS = ['#ff7aa2', '#ff9e4f', '#3ec6b8', '#ffd24f', '#7a8cff'];
const bunting = [];

function buildBunting() {
  bunting.length = 0;
  const n = Math.ceil(W / 84) + 1;
  for (let i = 0; i < n; i++) {
    bunting.push({
      x: i * 84,
      y: 26 + Math.sin(i * 0.9) * 12 + 44,
      color: FRINGE_COLORS[i % FRINGE_COLORS.length],
    });
  }
}

function bodyCenter() {
  return { x: pivot.x + Math.sin(theta) * RL, y: pivot.y + Math.cos(theta) * RL };
}

function spawnCandies(x, y, count) {
  for (let i = 0; i < count; i++) {
    candies.push({
      x: x + (Math.random() - 0.5) * 60,
      y: y + 20,
      vx: (Math.random() - 0.5) * 460,
      vy: -120 - Math.random() * 220,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 9,
      rest: false,
      color: CANDY_COLORS[Math.floor(Math.random() * CANDY_COLORS.length)],
    });
  }
}

function spawnScraps(x, y, count) {
  for (let i = 0; i < count; i++) {
    scraps.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 520,
      vy: -180 - Math.random() * 260,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 14,
      life: 1,
      seed: Math.random() * 10,
      color: FRINGE_COLORS[Math.floor(Math.random() * FRINGE_COLORS.length)],
    });
  }
}

function burst(t) {
  const b = bodyCenter();
  halves = [
    { x: b.x, y: b.y, vx: -170, vy: -240, vr: -5, rot: 0, side: -1, born: t },
    { x: b.x, y: b.y, vx: 190, vy: -300, vr: 6, rot: 0, side: 1, born: t },
  ];
  spawnCandies(b.x, b.y, 22);
  for (let i = 0; i < BURST_CONFETTI; i++) {
    confetti.push({
      x: b.x + (Math.random() - 0.5) * 90,
      y: b.y + (Math.random() - 0.5) * 70,
      vx: (Math.random() - 0.5) * 420,
      vy: -60 - Math.random() * 360,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 16,
      life: 1,
      seed: Math.random() * 10,
      color: FRINGE_COLORS[Math.floor(Math.random() * FRINGE_COLORS.length)],
    });
  }
  respawnAt = t + 2.8;
}

function whack(px, t) {
  const b = bodyCenter();
  const dir = px < b.x ? 1 : -1;
  omega += dir * WHACK_IMPULSE * (0.85 + Math.random() * 0.3);
  squash = 1;
  whacks++;
  spawnScraps(b.x + (px < b.x ? -40 : 40), b.y + 10, 12);
  spawnCandies(b.x, b.y, CANDY_PER_WHACK);
  if (whacks >= WHACKS_TO_BURST) burst(t);
}

const pointer = { x: 0, y: 0, t: 0, has: false };
let lastBrush = 0;

hero.addEventListener('pointermove', (event) => {
  const now = performance.now();
  const dt = Math.max(1, now - pointer.t);
  const speed = Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) / (dt / 1000);
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.t = now;
  pointer.has = true;
  const b = bodyCenter();
  if (speed > 260 && now - lastBrush > 90 && Math.hypot(pointer.x - b.x, pointer.y - b.y) < BRUSH_RADIUS) {
    omega += (pointer.x < b.x ? 1 : -1) * Math.min(0.55, speed / 2400);
    lastBrush = now;
  }
});
hero.addEventListener('pointerdown', (event) => {
  if (!halves) whack(event.clientX, performance.now() / 1000);
});

function update(dt, t) {
  // Damped spring pendulum, integrated in sub-steps for stability at low frame rates.
  const steps = Math.max(1, Math.ceil(dt / 0.016));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    const alpha = -SWING_STIFFNESS * Math.sin(theta) - SWING_DAMPING * omega;
    omega += alpha * h;
    theta += omega * h;
    const wAcc = (-theta - wobble) * 30 - wobbleVel * 6;
    wobbleVel += wAcc * h;
    wobble += wobbleVel * h;
  }
  squash = Math.max(0, squash - dt * 3.4);

  if (halves && t > respawnAt) {
    halves = null;
    whacks = 0;
    spawnT = t;
  }

  for (let i = scraps.length - 1; i >= 0; i--) {
    const s = scraps[i];
    s.vy += 1300 * dt;
    s.vx += Math.sin(t * 9 + s.seed) * 46 * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.rot += s.vr * dt;
    s.life -= dt / 1.35;
    if (s.life <= 0 || s.y > floorY + 10) scraps.splice(i, 1);
  }
  for (let i = confetti.length - 1; i >= 0; i--) {
    const c = confetti[i];
    c.vy = Math.min(c.vy + 500 * dt, 95);
    c.x += c.vx * dt + Math.sin(t * 4 + c.seed) * 26 * dt;
    c.y += c.vy * dt;
    c.rot += c.vr * dt;
    c.vx *= 1 - 1.1 * dt;
    c.life -= dt / 3;
    if (c.y > floorY) {
      c.y = floorY;
      c.vy = 0;
      c.vx *= 0.86;
    }
    if (c.life <= 0) confetti.splice(i, 1);
  }
  for (const c of candies) {
    if (c.rest) continue;
    c.vy += 1700 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.rot += c.vr * dt;
    if (c.y > floorY - 5) {
      c.y = floorY - 5;
      if (Math.abs(c.vy) < 90) {
        c.vy = 0;
        c.vx *= 0.72;
        c.vr *= 0.7;
        if (Math.abs(c.vx) < 14) c.rest = true;
      } else {
        c.vy *= -0.42;
        c.vx *= 0.72;
      }
    }
    if (c.x < 8 || c.x > W - 8) {
      c.vx *= -0.5;
      c.x = Math.max(8, Math.min(W - 8, c.x));
    }
  }
  if (halves) {
    for (const hv of halves) {
      hv.vy += 1500 * dt;
      hv.x += hv.vx * dt;
      hv.y += hv.vy * dt;
      hv.rot += hv.vr * dt;
    }
    if (t - halves[0].born > 2.2) halves = null;
  }
}

function drawCandy(c) {
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.rot);
  ctx.fillStyle = c.color;
  ctx.beginPath();
  ctx.ellipse(0, 0, 11, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.ellipse(-3, -2, 4, 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = c.color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-11, 0);
  ctx.lineTo(-17, -5);
  ctx.moveTo(-11, 0);
  ctx.lineTo(-17, 5);
  ctx.moveTo(11, 0);
  ctx.lineTo(17, -5);
  ctx.moveTo(11, 0);
  ctx.lineTo(17, 5);
  ctx.stroke();
  ctx.restore();
}

function drawHalf(hv, t) {
  const fade = Math.max(0, 1 - (t - hv.born) / 2.2);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(hv.x, hv.y);
  ctx.rotate(hv.rot);
  ctx.scale(hv.side, 1);
  drawBody(0.8, 0);
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawBody(scale, sq) {
  ctx.save();
  ctx.scale(scale * (1 + 0.12 * sq), scale * (1 - 0.16 * sq));
  // Legs
  const legXs = [-54, -26, 22, 50];
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = FRINGE_COLORS[(i + 1) % FRINGE_COLORS.length];
    ctx.beginPath();
    ctx.roundRect(legXs[i], 34, 13, 30, 6);
    ctx.fill();
  }
  // Striped body
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-75, -40, 150, 80, 26);
  ctx.clip();
  const bands = ['#ff7aa2', '#ff9e4f', '#3ec6b8', '#ffd24f'];
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = bands[i];
    ctx.fillRect(-76, -40 + i * 20, 152, 20);
  }
  ctx.restore();
  // Zigzag fringe under the body
  for (let i = 0; i < 14; i++) {
    const fx = -70 + i * 10.6;
    ctx.fillStyle = FRINGE_COLORS[i % FRINGE_COLORS.length];
    ctx.beginPath();
    ctx.moveTo(fx, 38);
    ctx.lineTo(fx + 10.6, 38);
    ctx.lineTo(fx + 5.3, 62);
    ctx.closePath();
    ctx.fill();
  }
  // Head
  ctx.fillStyle = '#ff7aa2';
  ctx.beginPath();
  ctx.arc(92, -54, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd9a3';
  ctx.beginPath();
  ctx.ellipse(112, -48, 12, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ears
  ctx.fillStyle = '#ff9e4f';
  ctx.beginPath();
  ctx.roundRect(80, -88, 10, 22, 5);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(96, -90, 10, 24, 5);
  ctx.fill();
  // Eyes and smile
  ctx.fillStyle = '#33302a';
  ctx.beginPath();
  ctx.arc(100, -60, 2.6, 0, Math.PI * 2);
  ctx.arc(84, -62, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#33302a';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(96, -50, 7, 0.25, Math.PI - 0.6);
  ctx.stroke();
  // Paper flower on the head
  ctx.fillStyle = '#fdf6ea';
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(92 + Math.cos(a) * 6, -84 + Math.sin(a) * 6, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.arc(92, -84, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function render(t) {
  // Warm paper backdrop and floor
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.24, 40, W * 0.5, H * 0.5, H * 0.95);
  bg.addColorStop(0, '#faf3e7');
  bg.addColorStop(1, '#efe4d0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#e7dbc5';
  ctx.fillRect(0, floorY, W, H - floorY);
  ctx.strokeStyle = 'rgba(51, 48, 42, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, floorY);
  ctx.lineTo(W, floorY);
  ctx.stroke();

  // Bunting across the top
  ctx.strokeStyle = 'rgba(51, 48, 42, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < bunting.length; i++) {
    const y = 26 + Math.sin(i * 0.9) * 12;
    if (i === 0) ctx.moveTo(bunting[i].x, y);
    else ctx.lineTo(bunting[i].x, y);
  }
  ctx.stroke();
  for (const f of bunting) {
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.moveTo(f.x - 16, f.y - 44);
    ctx.lineTo(f.x + 16, f.y - 44);
    ctx.lineTo(f.x, f.y);
    ctx.closePath();
    ctx.fill();
  }

  // The piñata itself: rope, body, secondary wobble, whack squash
  if (!halves) {
    const scale = Math.min(1, (t - spawnT) / 0.5);
    const s = scale < 1 ? 1 - (1 - scale) * (1 - scale) : 1;
    ctx.save();
    ctx.translate(pivot.x, pivot.y);
    ctx.rotate(theta);
    ctx.strokeStyle = '#a9805a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, RL - 44);
    ctx.stroke();
    ctx.translate(0, RL);
    ctx.rotate(wobble);
    drawBody(Math.max(0.05, s), squash);
    ctx.restore();
  } else {
    for (const hv of halves) drawHalf(hv, t);
  }

  for (const c of confetti) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, c.life * 2.4);
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-4.5, -2.8, 9, 5.6);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  for (const s of scraps) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, s.life);
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    ctx.fillStyle = s.color;
    ctx.fillRect(-5, -3, 10, 6);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  for (const c of candies) drawCandy(c);
}

resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.08, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  update(dt, t);
  render(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
