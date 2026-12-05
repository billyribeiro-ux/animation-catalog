/**
 * Paper plane glide. The plane is a tiny aircraft model: it always flies forward along its
 * heading, and the only controls are a capped turn rate toward the pointer and a cruise
 * speed that eases down when it gets close. Inside the orbit radius the target angle blends
 * into the tangent, so instead of stopping on the pointer it circles it, banking into the
 * turn the way a paper plane does.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TURN_RATE = 2.7; // rad/s, how hard the plane can bank into a turn
const CRUISE = 350; // px/s, straight-line airspeed
const PLANE_SCALE = 1.7; // the sheet is drawn at this multiple of its base 56px span
const ORBIT = 150; // px, inside this radius the plane starts circling the pointer
const ORBIT_DIR = 1; // 1 circles clockwise, -1 counter-clockwise
const TRAIL_POINTS = 30; // length of the dashed contrail
const MARGIN = 70; // px, plane is steered back inside this frame
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const speedOut = document.querySelector('[data-speed]');
const bankOut = document.querySelector('[data-bank]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1;
let h = 1;
function resize() {
  w = Math.max(1, stage.clientWidth);
  h = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(resize).observe(stage);
resize();

const pointer = { x: w * 0.5, y: h * 0.5, inside: false };
stage.addEventListener('pointermove', (e) => {
  const r = stage.getBoundingClientRect();
  pointer.x = e.clientX - r.left;
  pointer.y = e.clientY - r.top;
  pointer.inside = true;
});
stage.addEventListener('pointerleave', () => {
  pointer.inside = false;
});

const plane = { x: w * 0.76, y: h * 0.38, heading: Math.PI * 0.92, speed: CRUISE * 0.8, bank: 0 };
const trail = [];
const WINDS = [
  { u: 0.14, v: 0.22, r: 110, s: -0.6 },
  { u: 0.62, v: 0.13, r: 150, s: 0.4 },
  { u: 0.84, v: 0.6, r: 130, s: -0.5 },
  { u: 0.3, v: 0.78, r: 170, s: 0.55 },
  { u: 0.56, v: 0.9, r: 120, s: -0.35 },
];

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function update(dt, t) {
  const dx = pointer.x - plane.x;
  const dy = pointer.y - plane.y;
  const dist = Math.hypot(dx, dy);
  let desired = Math.atan2(dy, dx);
  // Blend toward the tangent so the plane wheels around the pointer instead of landing on it.
  if (dist < ORBIT) desired += (Math.PI / 2) * ORBIT_DIR * (0.35 + (1 - dist / ORBIT));
  desired += Math.sin(t * 0.9) * 0.14 + Math.sin(t * 2.3) * 0.06; // aerodynamic drift
  if (plane.x < MARGIN || plane.x > w - MARGIN || plane.y < MARGIN || plane.y > h - MARGIN) {
    desired = Math.atan2(h / 2 - plane.y, w / 2 - plane.x);
  }
  const diff = wrapAngle(desired - plane.heading);
  const strength = 0.3 + 0.7 * Math.min(1, Math.abs(diff) / 0.7);
  const turn = Math.max(-TURN_RATE * dt, Math.min(TURN_RATE * dt, diff * strength));
  plane.heading = wrapAngle(plane.heading + turn);
  const cruise = dist < ORBIT ? CRUISE * 0.74 : CRUISE;
  plane.speed += (cruise - plane.speed) * Math.min(1, dt * 1.8);
  plane.x += Math.cos(plane.heading) * plane.speed * dt;
  plane.y += Math.sin(plane.heading) * plane.speed * dt;
  plane.x = Math.max(24, Math.min(w - 24, plane.x));
  plane.y = Math.max(24, Math.min(h - 24, plane.y));
  const bankTarget = Math.max(-1, Math.min(1, (turn / Math.max(dt, 1e-4)) / TURN_RATE));
  plane.bank += (bankTarget - plane.bank) * Math.min(1, dt * 6);
  trail.push({ x: plane.x, y: plane.y });
  if (trail.length > TRAIL_POINTS) trail.shift();
}

function planeShape(color) {
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = color || '#4a3d26';
  ctx.fillStyle = color || '#fffdf6';
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.lineTo(-26, -17);
  ctx.lineTo(-9, -4);
  ctx.closePath();
  ctx.fill();
  if (!color) ctx.stroke();
  ctx.fillStyle = color || '#f1e9d6';
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.lineTo(-26, 17);
  ctx.lineTo(-9, 4);
  ctx.closePath();
  ctx.fill();
  if (!color) ctx.stroke();
  ctx.fillStyle = color || '#c05a2e';
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.lineTo(-16, 11);
  ctx.lineTo(-16, 0);
  ctx.closePath();
  ctx.fill();
  if (!color) {
    ctx.strokeStyle = 'rgba(60, 50, 32, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(30, 0);
    ctx.lineTo(-9, 0);
    ctx.stroke();
  }
}

function draw(t) {
  ctx.clearRect(0, 0, w, h);
  // Slow drift of high-altitude wind arcs.
  ctx.save();
  ctx.setLineDash([2, 11]);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(34, 28, 17, 0.14)';
  WINDS.forEach((wind, i) => {
    const x = wind.u * w + Math.sin(t * 0.05 * wind.s + i * 2) * 26;
    const y = wind.v * h + Math.cos(t * 0.04 * wind.s + i) * 12;
    ctx.beginPath();
    ctx.arc(x, y, wind.r, Math.PI * 1.05 + t * 0.02 * wind.s, Math.PI * 1.6 + t * 0.02 * wind.s);
    ctx.stroke();
  });
  ctx.restore();

  // Dashed contrail, oldest end fading out.
  ctx.save();
  ctx.setLineDash([6, 8]);
  ctx.lineWidth = 1.7;
  ctx.strokeStyle = '#8a6b3d';
  for (let i = 1; i < trail.length; i++) {
    ctx.globalAlpha = (i / trail.length) * 0.55;
    ctx.beginPath();
    ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
    ctx.lineTo(trail[i].x, trail[i].y);
    ctx.stroke();
  }
  ctx.restore();

  // Ground shadow, offset opposite the bank so the bank reads as roll.
  ctx.save();
  ctx.translate(plane.x + 12 + plane.bank * 10, plane.y + 20);
  ctx.rotate(plane.heading);
  ctx.scale(PLANE_SCALE, PLANE_SCALE * (1 - Math.abs(plane.bank) * 0.26));
  ctx.globalAlpha = 0.17;
  planeShape('#241f14');
  ctx.restore();

  // The plane: vertical squash inside the turn is the roll.
  ctx.save();
  ctx.translate(plane.x, plane.y);
  ctx.rotate(plane.heading);
  ctx.scale(PLANE_SCALE, PLANE_SCALE * (1 - Math.abs(plane.bank) * 0.3));
  planeShape(null);
  ctx.restore();
}

let last = performance.now();
let readoutAt = 0;
function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  const t = now / 1000;
  const steps = Math.max(1, Math.ceil(dt / 0.016));
  const sub = dt / steps;
  for (let i = 0; i < steps; i++) update(sub, t - dt + i * sub);
  draw(t);
  if (now - readoutAt > 120) {
    readoutAt = now;
    speedOut.textContent = (plane.speed / 85).toFixed(1) + ' m/s';
    bankOut.textContent = String(Math.round(plane.bank * 42)) + '°';
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
