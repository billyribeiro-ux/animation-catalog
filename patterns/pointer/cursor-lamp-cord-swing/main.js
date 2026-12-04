/**
 * Pendulum lamp: the cord hangs from a ceiling mount and reels in or out toward the
 * pointer's height, while the swing angle is a damped pendulum pulled toward the pointer's
 * bearing — so the lamp chases the cursor, overshoots and settles. The light cone, floor
 * pool and the props below are lit from the lamp's live position.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRAV = 1500; // pendulum gravity term, px per second squared
const SWING_STIFF = 15; // pull toward the pointer's bearing
const SWING_DAMP = 2.8; // swing damping; lower swings longer
const REEL = 4; // how fast the cord length chases the pointer, per second
const CORD_MIN = 0.24; // shortest cord, share of stage height
const CORD_MAX = 0.84; // longest cord, share of stage height
const POOL_W = 340; // floor pool width in px
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const tiltEl = document.querySelector('[data-tilt]');
const cordEl = document.querySelector('[data-cord]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let floorY = 0;
const pointer = { x: 0, y: 0, seen: false };
const lamp = { x: 0, y: 0, len: 0, theta: 0, omega: 0, tilt: 999, cord: -1 };

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  floorY = height - 64;
  if (!pointer.seen) {
    pointer.x = width * 0.5;
    pointer.y = height * 0.55;
  }
  if (!lamp.len) lamp.len = height * 0.55;
}
new ResizeObserver(resize).observe(stage);
resize();

const toLocal = (event) => {
  const box = stage.getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
};
window.addEventListener('pointermove', (event) => {
  const p = toLocal(event);
  pointer.x = p.x;
  pointer.y = p.y;
  pointer.seen = true;
});

function update(dt, t) {
  const anchorX = width / 2;
  const targetLen = Math.max(height * CORD_MIN, Math.min(height * CORD_MAX, pointer.y));
  lamp.len += (targetLen - lamp.len) * Math.min(1, dt * REEL);
  const targetTheta =
    Math.atan2(pointer.x - anchorX, Math.max(40, pointer.y)) + Math.sin(t * 0.5) * 0.012;
  lamp.omega +=
    (-(GRAV / lamp.len) * Math.sin(lamp.theta) +
      SWING_STIFF * (targetTheta - lamp.theta) -
      SWING_DAMP * lamp.omega) *
    dt;
  lamp.omega = Math.max(-6, Math.min(6, lamp.omega));
  lamp.theta += lamp.omega * dt;
  lamp.x = anchorX + Math.sin(lamp.theta) * lamp.len;
  lamp.y = Math.cos(lamp.theta) * lamp.len;
}

function drawRoom(t) {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#181209');
  bg.addColorStop(1, '#0a0705');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#241a0e';
  ctx.fillRect(0, 0, width, 12);
  ctx.fillStyle = 'rgba(255, 220, 160, 0.12)';
  ctx.fillRect(0, 12, width, 1);
  ctx.fillStyle = '#3a2a16';
  ctx.beginPath();
  ctx.moveTo(width / 2 - 16, 12);
  ctx.lineTo(width / 2 + 16, 12);
  ctx.lineTo(width / 2 + 8, 2);
  ctx.lineTo(width / 2 - 8, 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#141009';
  ctx.fillRect(0, floorY, width, height - floorY);
  ctx.strokeStyle = 'rgba(255, 205, 140, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, floorY);
  ctx.lineTo(width, floorY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
  for (let x = 90; x < width; x += 180) {
    ctx.beginPath();
    ctx.moveTo(x, floorY + 4);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
}

function drawProps(lit) {
  const pot = lit ? '#6b4a26' : '#1c1208';
  const leaf = lit ? '#7d6034' : '#221708';
  const wood = lit ? '#5d4223' : '#191007';
  const px = width * 0.14;
  ctx.fillStyle = pot;
  ctx.beginPath();
  ctx.moveTo(px - 22, floorY - 30);
  ctx.lineTo(px + 22, floorY - 30);
  ctx.lineTo(px + 15, floorY);
  ctx.lineTo(px - 15, floorY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = leaf;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const [dx, dy] of [[-14, -52], [0, -62], [14, -50]]) {
    ctx.beginPath();
    ctx.moveTo(px, floorY - 30);
    ctx.quadraticCurveTo(px + dx * 1.6, floorY - 30 + dy * 0.5, px + dx * 2, floorY - 30 + dy);
    ctx.stroke();
  }
  const tx = width * 0.86;
  ctx.fillStyle = wood;
  ctx.fillRect(tx - 34, floorY - 44, 68, 5);
  ctx.fillRect(tx - 28, floorY - 39, 5, 39);
  ctx.fillRect(tx + 23, floorY - 39, 5, 39);
  ctx.beginPath();
  ctx.ellipse(tx, floorY - 54, 10, 12, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawLamp(t, flicker) {
  const shade = { x: lamp.x, y: lamp.y };
  ctx.strokeStyle = '#3d2d18';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(width / 2, 12);
  ctx.lineTo(shade.x, shade.y - 16);
  ctx.stroke();
  ctx.strokeStyle = '#57432a';
  ctx.beginPath();
  ctx.arc(shade.x, shade.y - 16, 3.4, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#1e3b2c';
  ctx.beginPath();
  ctx.moveTo(shade.x - 36, shade.y + 8);
  ctx.quadraticCurveTo(shade.x, shade.y - 32, shade.x + 36, shade.y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#152b20';
  ctx.beginPath();
  ctx.ellipse(shade.x, shade.y + 8, 36, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 200, 120, ' + (0.55 + 0.35 * flicker).toFixed(3) + ')';
  ctx.beginPath();
  ctx.ellipse(shade.x, shade.y + 10, 29, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffedbe';
  ctx.beginPath();
  ctx.arc(shade.x, shade.y + 16, 7, 0, Math.PI * 2);
  ctx.fill();
}

function drawLight(t, flicker) {
  const bulbX = lamp.x;
  const bulbY = lamp.y + 18;
  const poolW = POOL_W * (0.92 + 0.08 * flicker);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(bulbX - 12, bulbY);
  ctx.lineTo(bulbX + 12, bulbY);
  ctx.lineTo(bulbX + poolW / 2, floorY);
  ctx.lineTo(bulbX - poolW / 2, floorY);
  ctx.closePath();
  ctx.clip();
  const cone = ctx.createLinearGradient(0, bulbY, 0, floorY);
  cone.addColorStop(0, 'rgba(255, 196, 110, ' + (0.3 * flicker).toFixed(3) + ')');
  cone.addColorStop(1, 'rgba(255, 150, 60, 0.04)');
  ctx.fillStyle = cone;
  ctx.fillRect(0, bulbY, width, floorY - bulbY);
  drawProps(true);
  ctx.restore();

  ctx.save();
  ctx.translate(bulbX, floorY + 6);
  ctx.scale(1, 0.16);
  const pool = ctx.createRadialGradient(0, 0, 8, 0, 0, poolW * 0.55);
  pool.addColorStop(0, 'rgba(255, 170, 80, ' + (0.3 * flicker).toFixed(3) + ')');
  pool.addColorStop(1, 'rgba(255, 170, 80, 0)');
  ctx.fillStyle = pool;
  ctx.fillRect(-poolW * 0.55, -poolW * 0.55, poolW * 1.1, poolW * 1.1);
  ctx.restore();

  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(bulbX, bulbY, 4, bulbX, bulbY, 90);
  glow.addColorStop(0, 'rgba(255, 180, 90, ' + (0.4 * flicker).toFixed(3) + ')');
  glow.addColorStop(1, 'rgba(255, 180, 90, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(bulbX - 90, bulbY - 90, 180, 180);
  ctx.globalCompositeOperation = 'source-over';
}

function updateReadout() {
  const deg = Math.round((lamp.theta * 180) / Math.PI);
  if (deg !== lamp.tilt) {
    lamp.tilt = deg;
    tiltEl.textContent = (deg >= 0 ? '+' : '\u2212') + String(Math.abs(deg)).padStart(3, '0') + '\u00B0';
  }
  const cord = Math.round(lamp.len);
  if (cord !== lamp.cord) {
    lamp.cord = cord;
    cordEl.textContent = String(cord).padStart(3, '0');
  }
}

let last = performance.now();
function frame(now) {
  const t = now / 1000;
  let dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  const steps = Math.max(1, Math.ceil(dt / (1 / 60)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) update(h, t);

  const flicker = 1 + 0.05 * Math.sin(t * 11) + 0.03 * Math.sin(t * 27.3);
  ctx.clearRect(0, 0, width, height);
  drawRoom(t);
  drawProps(false);
  drawLight(t, flicker);
  drawLamp(t, flicker);
  updateReadout();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
