/**
 * Slingshot launch. Dragging the orb back stretches the bands along a forked
 * stand; the pull vector, inverted and scaled, is the launch velocity, and a
 * dotted arc integrates that velocity through gravity so the shot can be aimed
 * before release. Releasing hands the stored pull to a projectile with gravity,
 * wall and ground bounces, a warm trail, and a respawn with a ring burst.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_PULL = 200;       // how far the pouch can be drawn back, px
const POWER = 8.2;          // launch px/s per pulled px
const GRAVITY = 1500;       // flight gravity, px/s²
const GROUND_BOUNCE = 0.52; // speed kept after a ground bounce
const WALL_BOUNCE = 0.6;    // speed kept after a wall bounce
const DOT_COUNT = 26;       // dots in the predicted arc
const DOT_DT = 0.045;       // s per integration step of the predicted arc
const ORB_R = 29;           // orb radius in px
const REST_X = 0.36;        // slingshot anchor, fraction of the stage width
const REST_Y = 0.56;        // slingshot anchor, fraction of the stage height
const GROUND_Y = 0.86;      // ground line, fraction of the stage height
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-flight]');
const ctx = canvas.getContext('2d');
const orb = document.querySelector('[data-orb]');
const angleOut = document.querySelector('[data-angle]');
const powerOut = document.querySelector('[data-power]');
const stateOut = document.querySelector('[data-state]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let ground = 0;
const anchor = { x: 0, y: 0 };

// Warm glow, drawn once to an offscreen sprite and blitted — never rebuilt per frame.
const glow = document.createElement('canvas');
glow.width = 96;
glow.height = 96;
{
  const g = glow.getContext('2d');
  const grad = g.createRadialGradient(48, 48, 2, 48, 48, 48);
  grad.addColorStop(0, 'rgba(255, 214, 140, 0.9)');
  grad.addColorStop(0.4, 'rgba(255, 158, 64, 0.38)');
  grad.addColorStop(1, 'rgba(255, 158, 64, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 96, 96);
}

let mode = 'idle'; // idle | aim | fly | out
let ox = 0;
let oy = 0;
let vx = 0;
let vy = 0;
const pull = { x: 0, y: 0 };
let pullLen = 0;
let lastAngle = 0;
let lastPower = 0;
let life = 0;
let bounces = 0;
let fade = 1;
let burstAt = -1;
const trail = [];

function measure() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ground = H * GROUND_Y;
  anchor.x = W * REST_X;
  anchor.y = H * REST_Y;
  if (mode === 'idle') {
    ox = anchor.x;
    oy = anchor.y;
    placeOrb();
  }
}
measure();
new ResizeObserver(measure).observe(stage);

function placeOrb() {
  orb.style.transform = `translate3d(${ox.toFixed(1)}px, ${oy.toFixed(1)}px, 0)`;
}

function setText(el, text) {
  if (el.textContent !== text) el.textContent = text;
}

function aimAt(px, py) {
  let dx = px - anchor.x;
  let dy = py - anchor.y;
  pullLen = Math.hypot(dx, dy);
  if (pullLen > MAX_PULL) {
    dx = (dx / pullLen) * MAX_PULL;
    dy = (dy / pullLen) * MAX_PULL;
    pullLen = MAX_PULL;
  }
  pull.x = dx;
  pull.y = dy;
  ox = anchor.x + dx;
  oy = anchor.y + dy;
  placeOrb();
  const lvx = -dx * POWER;
  const lvy = -dy * POWER;
  lastAngle = Math.round(-Math.atan2(lvy, lvx) * (180 / Math.PI) * 10) / 10;
  lastPower = Math.round((pullLen / MAX_PULL) * 100);
}

orb.addEventListener('pointerdown', (event) => {
  if (mode !== 'idle') return;
  event.preventDefault();
  mode = 'aim';
  orb.classList.add('is-held');
  stateOut.textContent = 'aiming';
  aimAt(event.clientX, event.clientY);
});
window.addEventListener('pointermove', (event) => {
  if (mode !== 'aim') return;
  aimAt(event.clientX, event.clientY);
});
function release() {
  if (mode !== 'aim') return;
  orb.classList.remove('is-held');
  mode = 'fly';
  vx = -pull.x * POWER;
  vy = -pull.y * POWER;
  life = 0;
  bounces = 0;
  trail.length = 0;
  stateOut.textContent = 'flight';
}
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;

  if (mode === 'fly') {
    const h = dt / 2;
    for (let step = 0; step < 2; step++) {
      vy += GRAVITY * h;
      ox += vx * h;
      oy += vy * h;
      if (ox < ORB_R && vx < 0) { ox = ORB_R; vx = -vx * WALL_BOUNCE; bounces++; }
      else if (ox > W - ORB_R && vx > 0) { ox = W - ORB_R; vx = -vx * WALL_BOUNCE; bounces++; }
      if (oy < ORB_R && vy < 0) { oy = ORB_R; vy = -vy * WALL_BOUNCE; }
      if (oy > ground - ORB_R && vy > 0) {
        oy = ground - ORB_R;
        vy = -vy * GROUND_BOUNCE;
        vx *= 0.96;
        bounces++;
        if (Math.abs(vy) < 100) vy = 0;
      }
      if (oy >= ground - ORB_R - 0.5) vx *= Math.exp(-1.6 * h);
    }
    life += dt;
    trail.push({ x: ox, y: oy, t: life });
    while (trail.length && life - trail[0].t > 0.65) trail.shift();
    const spent = life > 4 || (bounces > 1 && oy >= ground - ORB_R - 1 && Math.hypot(vx, vy) < 50);
    if (spent) {
      mode = 'out';
      fade = 1;
    }
  } else if (mode === 'out') {
    fade -= dt / 0.35;
    orb.style.opacity = String(Math.max(0, fade));
    if (fade <= 0) {
      ox = anchor.x;
      oy = anchor.y;
      pull.x = 0;
      pull.y = 0;
      pullLen = 0;
      vx = 0;
      vy = 0;
      placeOrb();
      orb.style.opacity = '1';
      burstAt = now;
      mode = 'idle';
      stateOut.textContent = 'resting';
      setText(angleOut, '—');
      setText(powerOut, '0%');
    }
  }

  draw(now);

  if (mode === 'aim') {
    setText(angleOut, `${lastAngle >= 0 ? '+' : '−'}${Math.abs(lastAngle).toFixed(1)}°`);
    setText(powerOut, `${lastPower}%`);
  } else if (mode === 'fly') {
    setText(angleOut, `${lastAngle >= 0 ? '+' : '−'}${Math.abs(lastAngle).toFixed(1)}°`);
    setText(powerOut, `${lastPower}%`);
  }
  requestAnimationFrame(frame);
}

function draw(now) {
  ctx.clearRect(0, 0, W, H);

  // Ground line and survey ticks.
  ctx.strokeStyle = 'rgba(232, 230, 223, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, ground + 0.5);
  ctx.lineTo(W, ground + 0.5);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(232, 230, 223, 0.07)';
  ctx.beginPath();
  for (let x = 60; x < W; x += 90) {
    ctx.moveTo(x + 0.5, ground + 3);
    ctx.lineTo(x + 0.5, ground + 8);
  }
  ctx.stroke();

  // Rest marker: where the orb seats between shots.
  ctx.strokeStyle = 'rgba(255, 180, 84, 0.22)';
  ctx.setLineDash([3, 6]);
  ctx.beginPath();
  ctx.arc(anchor.x, anchor.y, 40, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Fork: post and two sprung arms.
  ctx.strokeStyle = '#3d4352';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(anchor.x, ground);
  ctx.lineTo(anchor.x, anchor.y + 14);
  ctx.moveTo(anchor.x, anchor.y + 14);
  ctx.quadraticCurveTo(anchor.x - 16, anchor.y, anchor.x - 40, anchor.y - 8);
  ctx.moveTo(anchor.x, anchor.y + 14);
  ctx.quadraticCurveTo(anchor.x + 16, anchor.y, anchor.x + 40, anchor.y - 8);
  ctx.stroke();
  ctx.fillStyle = '#4c5468';
  ctx.beginPath();
  ctx.arc(anchor.x - 40, anchor.y - 8, 3.5, 0, Math.PI * 2);
  ctx.arc(anchor.x + 40, anchor.y - 8, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Bands: slack loops at rest, stretched to the orb while aiming.
  ctx.strokeStyle = '#6b4a3e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  if (mode === 'aim') {
    ctx.moveTo(anchor.x - 40, anchor.y - 8);
    ctx.lineTo(ox, oy);
    ctx.moveTo(anchor.x + 40, anchor.y - 8);
    ctx.lineTo(ox, oy);
  } else {
    ctx.moveTo(anchor.x - 40, anchor.y - 8);
    ctx.quadraticCurveTo(anchor.x - 22, anchor.y + 8, anchor.x - 8, anchor.y + 4);
    ctx.moveTo(anchor.x + 40, anchor.y - 8);
    ctx.quadraticCurveTo(anchor.x + 22, anchor.y + 8, anchor.x + 8, anchor.y + 4);
  }
  ctx.stroke();

  // Predicted flight while aiming.
  if (mode === 'aim' && pullLen > 14) {
    let px = ox;
    let py = oy;
    let tvx = -pull.x * POWER;
    let tvy = -pull.y * POWER;
    for (let i = 1; i <= DOT_COUNT; i++) {
      px += tvx * DOT_DT;
      py += tvy * DOT_DT;
      tvy += GRAVITY * DOT_DT;
      if (py > ground - ORB_R) break;
      const alpha = (1 - i / DOT_COUNT) * 0.75;
      ctx.fillStyle = `rgba(255, 196, 120, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(1.4, 2.6 - i * 0.045), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Flight trail: blitted glow sprites plus a hot core.
  for (const p of trail) {
    const age = (life - p.t) / 0.65;
    const a = Math.max(0, 1 - age);
    ctx.globalAlpha = a * 0.55;
    ctx.drawImage(glow, p.x - 17, p.y - 17, 34, 34);
    ctx.globalAlpha = a * 0.5;
    ctx.fillStyle = 'rgba(255, 220, 160, 1)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Respawn burst.
  if (burstAt >= 0) {
    const age = (now - burstAt) / 450;
    if (age < 1) {
      ctx.strokeStyle = `rgba(255, 180, 84, ${(0.7 * (1 - age)).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 10 + age * 46, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      burstAt = -1;
    }
  }
}

requestAnimationFrame(frame);
