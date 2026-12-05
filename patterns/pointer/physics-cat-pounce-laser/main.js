/**
 * Cat chases the laser-dot cursor. The dot is the pointer itself (with a hand-held jitter).
 * The cat is a steering agent on a floor band: seek with capped acceleration and speed,
 * facing and a gallop cycle driven by velocity. When the dot sits still for a moment and
 * the cat is close enough, it crouches, wiggles, and leaps a ballistic arc onto the dot,
 * then pins it with alternating paws before the chase resumes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_SPEED = 430; // px/s on the floor
const ACCEL = 1500; // px/s^2 steering authority
const POUNCE_RANGE = 330; // px, must be this close and the dot idle to strike
const IDLE_TIME = 0.45; // s the dot must sit still before the crouch starts
const CROUCH_TIME = 0.34; // s of butt-wiggle wind-up
const LEAP_TIME = 0.52; // s of airborne arc onto the dot
const PIN_TIME = 1.15; // s spent pinning the dot with paws
const COOLDOWN = 1.5; // s before the next pounce may start
const GRAVITY = 2600; // px/s^2 for the leap arc
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1;
let h = 1;
let floorY = 0;
function resize() {
  w = Math.max(1, stage.clientWidth);
  h = Math.max(1, stage.clientHeight);
  floorY = Math.round(h * 0.8);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(resize).observe(stage);
resize();

const laser = { x: w * 0.5, y: h * 0.45, lastMove: 0, seen: false };
stage.addEventListener('pointermove', (e) => {
  const r = stage.getBoundingClientRect();
  laser.x = e.clientX - r.left;
  laser.y = e.clientY - r.top;
  laser.lastMove = performance.now() / 1000;
  laser.seen = true;
});

const cat = {
  x: w * 0.3,
  y: floorY,
  vx: 0,
  vy: 0,
  face: 1,
  state: 'chase',
  stateT: 0,
  cooldown: 0,
  leap: null,
  gallop: 0,
  blink: 2.4,
};

function startLeap() {
  const tx = Math.max(110, Math.min(w - 110, laser.x));
  const ty = Math.max(120, Math.min(floorY + 12, laser.y));
  const vx = (tx - cat.x) / LEAP_TIME;
  const vy = (ty - cat.y - 0.5 * GRAVITY * LEAP_TIME * LEAP_TIME) / LEAP_TIME;
  cat.leap = { tx, ty, vx, vy };
  cat.face = tx >= cat.x ? 1 : -1;
  cat.state = 'leap';
  cat.stateT = 0;
}

function update(dt, t) {
  cat.cooldown = Math.max(0, cat.cooldown - dt);
  const idle = laser.seen && t - laser.lastMove > IDLE_TIME;
  const dist = Math.hypot(laser.x - cat.x, laser.y - cat.y);

  if (cat.state === 'chase') {
    let ax = laser.x - cat.x;
    let ay = laser.y - cat.y;
    const d = Math.hypot(ax, ay) || 1;
    ax = (ax / d) * ACCEL;
    ay = (ay / d) * ACCEL;
    cat.vx += ax * dt;
    cat.vy += ay * dt;
    const sp = Math.hypot(cat.vx, cat.vy);
    if (sp > MAX_SPEED) {
      cat.vx = (cat.vx / sp) * MAX_SPEED;
      cat.vy = (cat.vy / sp) * MAX_SPEED;
    }
    cat.vx -= cat.vx * 2.4 * dt;
    cat.vy -= cat.vy * 2.4 * dt;
    cat.x += cat.vx * dt;
    cat.y += cat.vy * dt;
    // The floor is a depth band; the cat roams it toward the dot's height.
    const bandTop = floorY - 30;
    const bandBot = floorY + 14;
    cat.y += Math.max(-260, Math.min(260, (Math.max(bandTop, Math.min(bandBot, laser.y)) - cat.y) * 6)) * dt;
    cat.y = Math.max(bandTop - 6, Math.min(bandBot + 6, cat.y));
    cat.x = Math.max(90, Math.min(w - 90, cat.x));
    if (Math.abs(cat.vx) > 30) cat.face = cat.vx > 0 ? 1 : -1;
    cat.gallop += dt * (5 + (sp / MAX_SPEED) * 15);
    if (idle && dist < POUNCE_RANGE && cat.cooldown <= 0) {
      cat.state = 'crouch';
      cat.stateT = 0;
    }
  } else if (cat.state === 'crouch') {
    cat.stateT += dt;
    cat.vx *= 0.8;
    cat.vy *= 0.8;
    if (cat.stateT >= CROUCH_TIME) startLeap();
  } else if (cat.state === 'leap') {
    cat.stateT += dt;
    const L = cat.leap;
    cat.x += L.vx * dt;
    cat.y += L.vy * dt;
    L.vy += GRAVITY * dt;
    if (cat.stateT >= LEAP_TIME) {
      cat.x = L.tx;
      cat.y = L.ty;
      cat.state = 'pin';
      cat.stateT = 0;
      cat.cooldown = COOLDOWN;
    }
  } else if (cat.state === 'pin') {
    cat.stateT += dt;
    if (cat.stateT >= PIN_TIME) {
      cat.state = 'chase';
      cat.stateT = 0;
    }
  }
  cat.blink -= dt;
  if (cat.blink < -0.13) cat.blink = 2.2 + Math.random() * 2.4;
}

function drawRoom(t) {
  // Wall / floor split with a rug.
  ctx.fillStyle = '#181220';
  ctx.fillRect(0, floorY, w, h - floorY);
  ctx.fillStyle = 'rgba(240, 233, 223, 0.05)';
  ctx.fillRect(0, floorY, w, 2);
  ctx.save();
  ctx.translate(w * 0.6, floorY + 34);
  ctx.scale(1, 0.16);
  ctx.beginPath();
  ctx.arc(0, 0, 230, 0, Math.PI * 2);
  ctx.fillStyle = '#241a2c';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.setLineDash([26, 18]);
  ctx.strokeStyle = 'rgba(255, 106, 77, 0.22)';
  ctx.beginPath();
  ctx.arc(0, 0, 196, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // Two faint frames on the wall behind the copy.
  ctx.strokeStyle = 'rgba(240, 233, 223, 0.08)';
  ctx.lineWidth = 2;
  [0.66, 0.74].forEach((fy, i) => {
    const fw = 120 - i * 36;
    ctx.strokeRect(w * 0.72 + i * 40, h * fy - fw * 0.6, fw, fw * 0.78);
  });
}

function drawCat(t) {
  const chase = cat.state === 'chase';
  const sp = Math.hypot(cat.vx, cat.vy);
  const speedN = Math.min(1, sp / MAX_SPEED);
  const depth = (cat.y - (floorY - 30)) / 44;
  const s = 0.92 + depth * 0.16;
  const air = cat.state === 'leap';
  const pin = cat.state === 'pin';
  const crouch = cat.state === 'crouch';
  const tilt = air ? Math.atan2(cat.leap.vy, cat.leap.vx) * 0.45 * cat.face : Math.sin(t * 1.4) * 0.02;

  // Shadow on the floor, shrinking with height.
  const height = Math.max(0, floorY + 8 - cat.y);
  const shrink = Math.max(0.35, 1 - height / 420);
  ctx.save();
  ctx.translate(cat.x, floorY + 10);
  ctx.scale(1, 0.22);
  ctx.beginPath();
  ctx.arc(0, 0, 52 * s * shrink, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(8, 5, 10, ${0.5 * shrink})`;
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(cat.x, cat.y);
  ctx.scale(s * cat.face, s);
  ctx.rotate(tilt * cat.face);
  const bodyY = air ? -10 : crouch ? -20 : -26 + Math.sin(t * 2.1) * 0.8;
  const wiggle = crouch ? Math.sin(t * 42) * 2.4 : 0;

  // Tail: an S-curve whose wag speeds up with excitement.
  const wag = chase ? Math.sin(t * 11) * 12 : Math.sin(t * 2.6) * 7;
  ctx.strokeStyle = '#e08a3c';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-40, bodyY + 6);
  ctx.bezierCurveTo(-64, bodyY - 6 + wag, -80, bodyY + 14 - wag, -70 + wag * 0.3, bodyY + 34);
  ctx.stroke();

  // Legs.
  ctx.strokeStyle = '#d07e30';
  ctx.lineWidth = 7;
  const legY = air ? -34 : 0;
  [-28, -12, 14, 30].forEach((hx, i) => {
    let fx = 0;
    if (air) fx = i < 2 ? -16 : 16;
    else if (speedN > 0.08) fx = Math.sin(cat.gallop + i * 1.7) * 7 * speedN;
    ctx.beginPath();
    ctx.moveTo(hx + wiggle * 0.4, bodyY + 14);
    ctx.lineTo(hx + fx, legY);
    ctx.stroke();
  });

  // Body.
  ctx.fillStyle = '#e08a3c';
  ctx.beginPath();
  ctx.ellipse(wiggle * 0.5, bodyY, crouch ? 52 : 45, crouch ? 15 : 19, 0, 0, Math.PI * 2);
  ctx.fill();
  // Chest fluff.
  ctx.fillStyle = '#f3e2c2';
  ctx.beginPath();
  ctx.ellipse(30, bodyY + 10, 15, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tabby stripes.
  ctx.strokeStyle = '#b06424';
  ctx.lineWidth = 4;
  [-18, -4, 10].forEach((sx) => {
    ctx.beginPath();
    ctx.arc(sx + wiggle * 0.5, bodyY - 14, 12, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  });

  // Head.
  const hx = 44 + wiggle * 0.6;
  const hy = bodyY - 16;
  ctx.fillStyle = '#e8913f';
  ctx.beginPath();
  ctx.moveTo(hx - 12, hy - 8);
  ctx.lineTo(hx - 6, hy - 26);
  ctx.lineTo(hx + 2, hy - 12);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx + 4, hy - 12);
  ctx.lineTo(hx + 12, hy - 25);
  ctx.lineTo(hx + 14, hy - 7);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(hx, hy, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2b8a0';
  ctx.beginPath();
  ctx.moveTo(hx - 8, hy - 10);
  ctx.lineTo(hx - 5, hy - 19);
  ctx.lineTo(hx - 1, hy - 10);
  ctx.closePath();
  ctx.fill();

  // Eyes: slits that blink; happy arcs while pinning the dot.
  const blinking = !pin && cat.blink < 0;
  if (pin) {
    ctx.strokeStyle = '#3a2a18';
    ctx.lineWidth = 2.4;
    [-6, 6].forEach((ex) => {
      ctx.beginPath();
      ctx.arc(hx + ex, hy + 1, 4.5, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    });
  } else if (blinking) {
    ctx.strokeStyle = '#3a2a18';
    ctx.lineWidth = 2.2;
    [-6, 6].forEach((ex) => {
      ctx.beginPath();
      ctx.moveTo(hx + ex - 4, hy);
      ctx.lineTo(hx + ex + 4, hy);
      ctx.stroke();
    });
  } else {
    [-6, 6].forEach((ex) => {
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.ellipse(hx + ex, hy, 4.6, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2a1c0e';
      ctx.beginPath();
      ctx.ellipse(hx + ex, hy, 1.4, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  // Nose.
  ctx.fillStyle = '#c9584f';
  ctx.beginPath();
  ctx.moveTo(hx + 13, hy + 4);
  ctx.lineTo(hx + 18, hy + 6);
  ctx.lineTo(hx + 13, hy + 8);
  ctx.closePath();
  ctx.fill();
  // Whiskers.
  ctx.strokeStyle = 'rgba(243, 226, 194, 0.55)';
  ctx.lineWidth = 1.2;
  [0, 1, 2].forEach((wi) => {
    ctx.beginPath();
    ctx.moveTo(hx + 12, hy + 6 + wi * 3);
    ctx.lineTo(hx + 30 + wi * 2, hy + 2 + wi * 5);
    ctx.stroke();
  });

  // Pinning paws dabbing the dot.
  if (pin) {
    const lift = Math.abs(Math.sin(cat.stateT * 11));
    ctx.fillStyle = '#e8913f';
    ctx.beginPath();
    ctx.ellipse(8, -lift * 7, 6.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(24, -((1 - lift) * 7), 6.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawLaser(t) {
  const idle = laser.seen && t - laser.lastMove > IDLE_TIME;
  const jx = idle ? Math.sin(t * 13) * 1.4 + Math.sin(t * 7.3) : 0;
  const jy = idle ? Math.cos(t * 11.7) * 1.4 : 0;
  const x = laser.x + jx;
  const y = laser.y + jy;
  const pinned = cat.state === 'pin';
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const g = ctx.createRadialGradient(x, y, 0, x, y, 26);
  g.addColorStop(0, pinned ? 'rgba(255, 59, 44, 0.5)' : 'rgba(255, 59, 44, 0.85)');
  g.addColorStop(0.35, 'rgba(255, 59, 44, 0.28)');
  g.addColorStop(1, 'rgba(255, 59, 44, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - 26, y - 26, 52, 52);
  ctx.fillStyle = '#ff4534';
  ctx.beginPath();
  ctx.arc(x, y, pinned ? 3.6 : 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

let last = performance.now();
function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  const t = now / 1000;
  const steps = Math.max(1, Math.ceil(dt / 0.016));
  const sub = dt / steps;
  for (let i = 0; i < steps; i++) update(sub, t - dt + i * sub);
  ctx.clearRect(0, 0, w, h);
  drawRoom(t);
  drawCat(t);
  drawLaser(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
