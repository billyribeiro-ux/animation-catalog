/**
 * Compass needle settle. The dial and needle are integrated as two underdamped springs: the
 * housing kicks through a short schedule of twitch targets when clicked, each twitch couples
 * into the needle as an impulse, and the needle swings wide, overshoots and damps back to
 * true north. Between clicks the needle breathes on a tiny ambient sway so the instrument
 * never looks dead.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPRING_K = 26; // needle spring stiffness toward north
const SPRING_C = 3.1; // needle damping; low enough to overshoot twice
const HOUSING_K = 160; // housing spring stiffness toward its rest angle
const HOUSING_C = 17; // housing damping
const TWITCHES = 4; // twitches in a click's jitter schedule
const TWITCH_GAP = [0.08, 0.22]; // min/max seconds between twitches
const TWITCH_ANGLE = 0.26; // max housing twitch, radians
const IMPULSE = 3.2; // rad/s of needle kick on click
const AMBIENT = 0.012; // ambient sway torque while idle
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const bearingEl = document.querySelector('[data-bearing]');
const stateEl = document.querySelector('[data-state]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let cx = 0;
let cy = 0;
let R = 0;
let feltGrad = null;
let bezelGrad = null;
let dialGrad = null;
let streak = null;

let needle = 0.55; // needle angle relative to north, radians
let nv = 0;
let housing = 0;
let hv = 0;
let housingTarget = 0;
let plan = [];
let planEnd = 0;
let lastBearing = -1;
let lastState = '';

function sprite(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w));
  c.height = Math.max(2, Math.round(h));
  draw(c.getContext('2d'), c.width, c.height);
  return c;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.55, Math.min(1.35, Math.min(width / 1280, height / 720)));
  cx = width * 0.62;
  cy = height * 0.52;
  R = Math.min(width * 0.21, height * 0.3);
  feltGrad = ctx.createRadialGradient(cx, cy, R * 0.4, cx, cy, Math.max(width, height) * 0.8);
  feltGrad.addColorStop(0, '#1c2c22');
  feltGrad.addColorStop(1, '#0e1611');
  bezelGrad = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.35, R * 0.1, cx, cy, R * 1.02);
  bezelGrad.addColorStop(0, '#d8b268');
  bezelGrad.addColorStop(0.55, '#a9854a');
  bezelGrad.addColorStop(0.85, '#7c5f34');
  bezelGrad.addColorStop(1, '#5c4526');
  dialGrad = ctx.createRadialGradient(cx, cy - R * 0.2, R * 0.1, cx, cy, R * 0.88);
  dialGrad.addColorStop(0, '#f4edda');
  dialGrad.addColorStop(0.8, '#e9dfc6');
  dialGrad.addColorStop(1, '#d3c6a6');
  streak = sprite(256, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0, 'rgba(255, 255, 255, 0)');
    g.addColorStop(0.5, 'rgba(255, 255, 255, 0.55)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  });
}

function physics(dt, t) {
  while (plan.length && t >= plan[0].at) housingTarget = plan.shift().v;
  if (t >= planEnd) housingTarget = 0;
  const steps = 4;
  const h = dt / steps;
  for (let s = 0; s < steps; s++) {
    const accN = -SPRING_K * needle - SPRING_C * nv + AMBIENT * (Math.sin(t * 0.8) + 0.7 * Math.sin(t * 1.7 + 1));
    nv += accN * h;
    needle += nv * h;
    const accH = -HOUSING_K * (housing - housingTarget) - HOUSING_C * hv;
    hv += accH * h;
    const before = housing;
    housing += hv * h;
    nv += (housing - before) * 6;
  }
}

function jostle() {
  const t = performance.now() / 1000;
  nv += (Math.random() < 0.5 ? -1 : 1) * (IMPULSE * 0.75 + Math.random() * IMPULSE * 0.5);
  plan = [];
  let at = t;
  for (let i = 0; i < TWITCHES; i++) {
    plan.push({ at, v: (Math.random() - 0.5) * 2 * TWITCH_ANGLE });
    at += TWITCH_GAP[0] + Math.random() * (TWITCH_GAP[1] - TWITCH_GAP[0]);
  }
  planEnd = at + 0.45;
}

function polar(a, r) {
  return [cx + Math.sin(a) * r, cy - Math.cos(a) * r];
}

function drawDial() {
  const u = unit;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(housing);
  ctx.fillStyle = dialGrad;
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.84, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 40, 20, 0.55)';
  ctx.lineWidth = 1.6 * u;
  ctx.stroke();
  // tick ring
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const major = i % 18 === 0;
    const mid = i % 6 === 0 && !major;
    const r1 = R * 0.84 - (major ? 16 : mid ? 11 : 6) * u;
    ctx.strokeStyle = major ? '#2a2018' : 'rgba(42, 32, 24, 0.7)';
    ctx.lineWidth = (major ? 2.4 : mid ? 1.6 : 1) * u;
    ctx.beginPath();
    ctx.moveTo(Math.sin(a) * r1, -Math.cos(a) * r1);
    ctx.lineTo(Math.sin(a) * (R * 0.84 - 2 * u), -Math.cos(a) * (R * 0.84 - 2 * u));
    ctx.stroke();
  }
  // degree numerals every 30 degrees
  ctx.fillStyle = 'rgba(42, 32, 24, 0.75)';
  ctx.font = '500 ' + Math.round(10 * u) + 'px "Inter Var"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let deg = 0; deg < 360; deg += 30) {
    if (deg % 90 === 0) continue;
    const a = (deg * Math.PI) / 180;
    ctx.fillText(String(deg), Math.sin(a) * R * 0.64, -Math.cos(a) * R * 0.64);
  }
  // cardinal letters
  ctx.font = '600 ' + Math.round(26 * u) + 'px "Lora Var"';
  const cards = [['N', 0, '#a83226'], ['E', 90, '#2a2018'], ['S', 180, '#2a2018'], ['W', 270, '#2a2018']];
  for (const [ch, deg, color] of cards) {
    const a = (deg * Math.PI) / 180;
    ctx.fillStyle = color;
    ctx.fillText(ch, Math.sin(a) * R * 0.47, -Math.cos(a) * R * 0.47);
  }
  // compass rose
  ctx.save();
  ctx.rotate(Math.PI / 4);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#31404f' : '#3a2c20';
    ctx.beginPath();
    ctx.moveTo(0, -R * 0.3);
    ctx.lineTo(5 * u, -R * 0.08);
    ctx.lineTo(0, 0);
    ctx.lineTo(-5 * u, -R * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.rotate(Math.PI / 2);
  }
  ctx.restore();
  ctx.fillStyle = '#a83226';
  ctx.beginPath();
  ctx.moveTo(0, -R * 0.36);
  ctx.lineTo(6 * u, -R * 0.06);
  ctx.lineTo(0, 0);
  ctx.lineTo(-6 * u, -R * 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(42, 32, 24, 0.85)';
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function needleShape(scale, u) {
  // north blade
  ctx.beginPath();
  ctx.moveTo(0, -R * 0.74 * scale);
  ctx.lineTo(8.5 * u, -R * 0.1 * scale);
  ctx.lineTo(0, -R * 0.16 * scale);
  ctx.lineTo(-8.5 * u, -R * 0.1 * scale);
  ctx.closePath();
  // south tail
  ctx.moveTo(0, R * 0.58 * scale);
  ctx.lineTo(8.5 * u, R * 0.08 * scale);
  ctx.lineTo(-8.5 * u, R * 0.08 * scale);
  ctx.closePath();
}

function drawNeedle() {
  const u = unit;
  const a = housing + needle;
  // shadow
  ctx.save();
  ctx.translate(cx + 7 * u, cy + 9 * u);
  ctx.rotate(a);
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = '#000';
  needleShape(1.02, u);
  ctx.fill();
  ctx.restore();
  // needle
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(a);
  ctx.fillStyle = '#a83226';
  ctx.beginPath();
  ctx.moveTo(0, -R * 0.74);
  ctx.lineTo(8.5 * u, -R * 0.1);
  ctx.lineTo(0, -R * 0.16);
  ctx.lineTo(-8.5 * u, -R * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 12, 8, 0.6)';
  ctx.lineWidth = 1.2 * u;
  ctx.stroke();
  ctx.fillStyle = '#ece4d2';
  ctx.beginPath();
  ctx.moveTo(0, R * 0.58);
  ctx.lineTo(8.5 * u, R * 0.08);
  ctx.lineTo(0, R * 0.16);
  ctx.lineTo(-8.5 * u, R * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // hub cap
  ctx.fillStyle = '#a9854a';
  ctx.beginPath();
  ctx.arc(cx, cy, 9 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d8b268';
  ctx.beginPath();
  ctx.arc(cx - 2 * u, cy - 2 * u, 3.4 * u, 0, Math.PI * 2);
  ctx.fill();
}

function drawCase() {
  const u = unit;
  // bail ring
  ctx.strokeStyle = '#8a6a38';
  ctx.lineWidth = 5 * u;
  ctx.beginPath();
  ctx.arc(cx, cy - R * 1.12, R * 0.14, Math.PI * 0.15, Math.PI * 0.85, false);
  ctx.stroke();
  // drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(cx + 10 * u, cy + 14 * u, R * 1.02, R * 1.02, 0, 0, Math.PI * 2);
  ctx.fill();
  // bezel
  ctx.fillStyle = bezelGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();
  // knurled rim
  ctx.fillStyle = 'rgba(50, 34, 16, 0.5)';
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx + Math.sin(a) * R * 0.97, cy - Math.cos(a) * R * 0.97);
    ctx.rotate(a);
    ctx.fillRect(-1.1 * u, -3 * u, 2.2 * u, 6 * u);
    ctx.restore();
  }
  // inner edge
  ctx.strokeStyle = 'rgba(40, 26, 12, 0.8)';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.88, 0, Math.PI * 2);
  ctx.stroke();
}

function drawGlass(t) {
  const u = unit;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.86, 0, Math.PI * 2);
  ctx.clip();
  const bandW = R * 0.5;
  const travel = ((t * R * 0.06) % (R * 2.6)) - R * 1.3;
  ctx.globalAlpha = 0.1;
  ctx.save();
  ctx.translate(cx + travel, cy);
  ctx.rotate(-0.5);
  ctx.drawImage(streak, -bandW / 2, -R, bandW, R * 2);
  ctx.restore();
  ctx.globalAlpha = 0.06;
  ctx.save();
  ctx.translate(cx + travel * 0.4, cy);
  ctx.rotate(-0.5);
  ctx.drawImage(streak, -bandW / 4 - R * 0.3, -R, bandW / 2, R * 2);
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.restore();
  // rim highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.985, Math.PI * 1.15, Math.PI * 1.55);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.985, Math.PI * 0.2, Math.PI * 0.45);
  ctx.stroke();
}

function render(t) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = feltGrad;
  ctx.fillRect(0, 0, width, height);
  drawCase();
  drawDial();
  drawNeedle();
  drawGlass(t);

  const total = housing + needle;
  const deg = Math.round((((total * 180) / Math.PI) % 360 + 360) % 360);
  if (deg !== lastBearing) {
    lastBearing = deg;
    bearingEl.textContent = String(deg).padStart(3, '0') + '°';
  }
  const speed = Math.abs(nv);
  const state = speed > 0.5 ? 'swinging' : speed > 0.06 || Math.abs(needle) > 0.02 ? 'settling' : plan.length ? 'shaken' : 'steady north';
  if (state !== lastState) {
    lastState = state;
    stateEl.textContent = state;
  }
}

let last = -1;
function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.033, last < 0 ? 0.016 : t - last);
  last = t;
  physics(dt, t);
  render(t);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
hero.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  jostle();
});
requestAnimationFrame(frame);
