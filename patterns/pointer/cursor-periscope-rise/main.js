/**
 * Periscope watch station: the scope rises out of the water when the page opens, the
 * housing tracks the pointer's height, and the head swivels on an underdamped spring so the
 * lens keeps aiming at the cursor while a bearing readout ticks along.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RISE_TIME = 1.5; // seconds for the tube to break the surface
const AIM_STIFF = 26; // spring stiffness of the swivel
const AIM_DAMP = 7.5; // spring damping; lower overshoots more
const HEAD_TRACK = 0.6; // share of the pointer's height the housing follows
const SEA_LEVEL = 0.62; // horizon, as a share of the stage height
const TUBE_W = 30; // tube width in px
const SCOPE_X = 0.6; // horizontal anchor of the tube, share of width
const AMBER = '#ffd166';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const bearingEl = document.querySelector('[data-bearing]');
const mastEl = document.querySelector('[data-mast]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let seaY = 0;
let scopeX = 0;
let stars = [];
const pointer = { x: 0, y: 0, seen: false };
const scope = { rise: 0, headY: 0, aim: 0, aimV: 0, bearing: -1, mast: -1 };

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  seaY = height * SEA_LEVEL;
  scopeX = width * SCOPE_X;
  stars = [];
  let seed = 11;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 70; i++) {
    stars.push({ x: rand() * width, y: rand() * seaY * 0.72, r: 0.6 + rand() * 1.2, p: rand() * 6.28 });
  }
  if (!pointer.seen) {
    pointer.x = width * 0.5;
    pointer.y = height * 0.42;
  }
}
new ResizeObserver(resize).observe(stage);
resize();
scope.headY = height + 60;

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

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function update(dt) {
  scope.rise = Math.min(1, scope.rise + dt / RISE_TIME);
  const eased = 1 - Math.pow(1 - scope.rise, 3);
  const top = Math.min(height * 0.2, seaY - 120);
  const bottom = seaY - 34;
  const targetY = top + (bottom - top) * Math.max(0, Math.min(1, (pointer.y / height - 0.08) / 0.8));
  const risenY = height + 60 + (targetY - (height + 60)) * eased;
  scope.headY += (risenY - scope.headY) * Math.min(1, dt * 10);

  const targetAim = Math.atan2(pointer.y - scope.headY, pointer.x - scopeX);
  const diff = wrapAngle(targetAim - scope.aim);
  scope.aimV += (diff * AIM_STIFF - scope.aimV * AIM_DAMP) * dt;
  scope.aim += scope.aimV * dt;
}

function drawSky(t) {
  const sky = ctx.createLinearGradient(0, 0, 0, seaY);
  sky.addColorStop(0, '#07222c');
  sky.addColorStop(1, '#0d3947');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, seaY);
  for (const star of stars) {
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(t * 1.4 + star.p);
    ctx.fillStyle = '#cfe8ea';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const moonX = width * 0.8;
  const moonY = height * 0.15;
  const halo = ctx.createRadialGradient(moonX, moonY, 4, moonX, moonY, 90);
  halo.addColorStop(0, 'rgba(214, 236, 240, 0.35)');
  halo.addColorStop(1, 'rgba(214, 236, 240, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(moonX - 90, moonY - 90, 180, 180);
  ctx.fillStyle = '#d8ecef';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 17, 0, Math.PI * 2);
  ctx.fill();
}

function drawTube() {
  const top = scope.headY + 8;
  const metal = ctx.createLinearGradient(scopeX - TUBE_W / 2, 0, scopeX + TUBE_W / 2, 0);
  metal.addColorStop(0, '#12262d');
  metal.addColorStop(0.45, '#41626c');
  metal.addColorStop(1, '#0e1d23');
  ctx.fillStyle = metal;
  ctx.fillRect(scopeX - TUBE_W / 2, top, TUBE_W, height - top + 40);
  for (let y = top + 30; y < height; y += 46) {
    ctx.fillStyle = '#102126';
    ctx.fillRect(scopeX - TUBE_W / 2 + 1, y, TUBE_W - 2, 7);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.fillRect(scopeX - TUBE_W / 2 + 1, y, TUBE_W - 2, 1.5);
  }
}

function drawSea(t) {
  const water = ctx.createLinearGradient(0, seaY, 0, height);
  water.addColorStop(0, '#0a2f3a');
  water.addColorStop(1, '#04141b');
  ctx.fillStyle = water;
  ctx.fillRect(0, seaY, width, height - seaY);
  ctx.strokeStyle = 'rgba(190, 227, 231, 0.24)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 3; i++) {
    const y = seaY + 9 + i * 17;
    ctx.beginPath();
    for (let x = 0; x <= width; x += 24) {
      const wave = Math.sin(x * 0.02 + t * (1.2 - i * 0.3) + i * 2) * (3 - i * 0.8);
      if (x === 0) ctx.moveTo(x, y + wave);
      else ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }
  const haze = ctx.createLinearGradient(0, seaY - 46, 0, seaY + 6);
  haze.addColorStop(0, 'rgba(13, 57, 71, 0)');
  haze.addColorStop(1, 'rgba(140, 190, 196, 0.22)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, seaY - 46, width, 52);
}

function drawHead() {
  ctx.save();
  ctx.translate(scopeX, scope.headY);
  ctx.rotate(scope.aim);
  ctx.fillStyle = '#1d333b';
  ctx.beginPath();
  ctx.roundRect(-30, -15, 46, 30, 10);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  for (let i = 0; i < 3; i++) ctx.fillRect(-26 + i * 8, -4, 4, 8);
  ctx.fillStyle = '#2c4a54';
  ctx.beginPath();
  ctx.arc(18, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  const glass = ctx.createLinearGradient(9, -8, 27, 8);
  glass.addColorStop(0, '#bfe6ef');
  glass.addColorStop(1, '#275b6b');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.arc(18, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(6, 24, 30, 0.8)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(24, 0);
  ctx.moveTo(18, -6);
  ctx.lineTo(18, 6);
  ctx.stroke();
  ctx.restore();
}

function drawSight(t) {
  const lensX = scopeX + Math.cos(scope.aim) * 24;
  const lensY = scope.headY + Math.sin(scope.aim) * 24;
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([3, 7]);
  ctx.beginPath();
  ctx.moveTo(lensX, lensY);
  ctx.lineTo(pointer.x, pointer.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(pointer.x, pointer.y, 12, 0, Math.PI * 2);
  ctx.stroke();
  for (let k = 0; k < 4; k++) {
    const a = t * 0.8 + (k * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(pointer.x + Math.cos(a) * 8, pointer.y + Math.sin(a) * 8);
    ctx.lineTo(pointer.x + Math.cos(a) * 14, pointer.y + Math.sin(a) * 14);
    ctx.stroke();
  }
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.arc(pointer.x, pointer.y, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawFoam() {
  const emerge = Math.max(0, 1 - scope.headY / seaY);
  ctx.fillStyle = 'rgba(214, 240, 242, ' + (0.1 + emerge * 0.22) + ')';
  ctx.beginPath();
  ctx.ellipse(scopeX, seaY + 3, 26 + emerge * 12, 6, 0, 0, Math.PI * 2);
  ctx.fill();
}

function updateReadout() {
  const deg = Math.round((((-scope.aim * 180) / Math.PI) % 360 + 360) % 360);
  if (deg !== scope.bearing) {
    scope.bearing = deg;
    bearingEl.textContent = String(deg).padStart(3, '0') + '\u00B0';
  }
  const m = Math.max(0, Math.round(seaY - scope.headY - 12));
  if (m !== scope.mast) {
    scope.mast = m;
    mastEl.textContent = String(m).padStart(3, '0');
  }
}

let last = performance.now();
function frame(now) {
  const t = now / 1000;
  let dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  const steps = Math.max(1, Math.ceil(dt / (1 / 60)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) update(h);

  ctx.clearRect(0, 0, width, height);
  drawSky(t);
  drawTube();
  drawSea(t);
  drawFoam();
  drawHead();
  drawSight(t);
  updateReadout();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
