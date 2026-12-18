/**
 * ui.cat-flap-spring-swing.
 *
 * One click on the flap plays the whole passage as a pure function of the time since the
 * press: the rubber flap springs from the nose-push, a silhouetted cat squeezes through
 * with the flap riding her back, the flap claps shut on its magnets, and she trots away
 * through the evening garden seen through the door's glazed panel. Every frame is computed
 * from the press time, so the captured stops always land on the stage they plan for.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TIMING = {
  trotIn: 0.1, // s: she enters from the left
  push: 0.3, // s: the nose-push springs the flap
  peak: 0.55, // s: deepest squeeze, flap riding her back
  holdEnd: 1.05, // s: the held mid-flap pose ends
  through: 1.18, // s: she is through, the flap starts to clap
  landed: 1.34, // s: magnets caught, flap still
  tripAt: 1.1, // s: the trip counter turns over
  walkEnd: 1.95, // s: she reaches her spot in the garden
  seated: 2.15, // s: she sits, scene at rest
};
const SPRING_TO = 56; // deg the flap springs to on the push
const RIDE_AT = 56; // deg while the flap rides her back
const CLAP_TIME = 1.15; // s: the flap lets go and claps shut
const OPENING = { cx: 0.67, cy: 0.608, w: 0.25, h: 0.235 }; // flap cut-out, share of frame
const PANE = { x0: 0.45, y0: 0.055, x1: 0.92, y1: 0.3 }; // glazed panel of the door
const DOOR = { x0: 0.4, x1: 0.965 };
const FLOOR_Y = 0.87; // skirting line, share of frame height
const INK = '#0e0b07';
const AMBER = '#ffb168';
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const hit = document.querySelector('.flap-hit');
const tripsEl = document.querySelector('[data-trips]');
const flapEl = document.querySelector('[data-flap]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 2;
let height = 2;
let clickAt = null;
let lastTrips = '';
let lastFlap = '';

// Scene geometry in px, recomputed on resize.
const g = { ox: 0, oy: 0, ow: 0, oh: 0, floorY: 0, pane: { x: 0, y: 0, w: 0, h: 0 } };

function layout() {
  width = Math.max(2, stage.clientWidth);
  height = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.ow = OPENING.w * width;
  g.oh = OPENING.h * height;
  g.ox = OPENING.cx * width - g.ow / 2;
  g.oy = OPENING.cy * height - g.oh / 2;
  g.floorY = FLOOR_Y * height;
  g.pane.x = PANE.x0 * width;
  g.pane.y = PANE.y0 * height;
  g.pane.w = (PANE.x1 - PANE.x0) * width;
  g.pane.h = (PANE.y1 - PANE.y0) * height;
  // The invisible press target sits exactly over the flap.
  hit.style.left = `${g.ox - 6}px`;
  hit.style.top = `${g.oy - 6}px`;
  hit.style.width = `${g.ow + 12}px`;
  hit.style.height = `${g.oh + 12}px`;
}

const smooth = (u) => {
  const v = Math.max(0, Math.min(1, u));
  return v * v * (3 - 2 * v);
};
const lerp = (a, b, t) => a + (b - a) * t;

// Flap angle in degrees, a pure function of the time since the press.
function flapAngle(dt) {
  if (dt == null || dt < TIMING.push) return 0;
  if (dt < TIMING.push + 0.12) {
    const u = (dt - TIMING.push) / 0.12;
    return SPRING_TO * smooth(u) + 8 * Math.sin(u * Math.PI);
  }
  if (dt < TIMING.peak) return SPRING_TO + (RIDE_AT - SPRING_TO) * smooth((dt - TIMING.push - 0.12) / (TIMING.peak - TIMING.push - 0.12));
  if (dt < CLAP_TIME) return RIDE_AT;
  if (dt < TIMING.through) {
    const u = (dt - CLAP_TIME) / (TIMING.through - CLAP_TIME);
    return RIDE_AT * (1 - u) ** 1.7;
  }
  const b = dt - TIMING.through;
  return 12 * Math.exp(-16 * b) * Math.abs(Math.sin(26 * b));
}

function lampLevel(dt, t) {
  const base = 0.32 + 0.05 * Math.sin(t * 6.3); // faint mains flicker, sub-threshold
  if (dt == null) return base;
  return lerp(base, 1, smooth((dt - 1.2) / 0.35));
}

// --- Garden (shared by the glazed panel and the flap cut-out) ---------------------------------
function drawGarden(x, y, w, h, lampB, t) {
  const sky = ctx.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, '#f3a257');
  sky.addColorStop(0.55, '#d97b3f');
  sky.addColorStop(1, '#9c4a26');
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);

  const sun = ctx.createRadialGradient(x + 0.7 * w, y + 0.62 * h, 0, x + 0.7 * w, y + 0.62 * h, h * 0.6);
  sun.addColorStop(0, 'rgba(255, 216, 150, 0.6)');
  sun.addColorStop(1, 'rgba(255, 216, 150, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(x, y, w, h);

  // Far treeline and near hedge.
  ctx.fillStyle = '#3a2314';
  ctx.beginPath();
  ctx.moveTo(x, y + 0.72 * h);
  for (let i = 0; i <= 6; i++) {
    const bx = x + (i / 6) * w;
    ctx.quadraticCurveTo(bx + (w / 12), y + (0.62 + 0.06 * Math.sin(i * 2.4)) * h, bx + w / 6, y + 0.72 * h);
  }
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.fill();
  ctx.fillStyle = '#241507';
  ctx.fillRect(x, y + 0.78 * h, w, 0.22 * h);

  // Tree, left third.
  const tx = x + 0.16 * w;
  ctx.fillStyle = '#1d1006';
  ctx.fillRect(tx - 0.008 * w, y + 0.34 * h, 0.016 * w, 0.44 * h);
  ctx.beginPath();
  ctx.ellipse(tx, y + 0.28 * h, 0.11 * w, 0.17 * h, 0, 0, Math.PI * 2);
  ctx.ellipse(tx + 0.09 * w, y + 0.36 * h, 0.08 * w, 0.11 * h, 0, 0, Math.PI * 2);
  ctx.ellipse(tx - 0.08 * w, y + 0.38 * h, 0.07 * w, 0.1 * h, 0, 0, Math.PI * 2);
  ctx.fill();

  // Garden lamp that warms up once she is out.
  const lx = x + 0.82 * w;
  const ltop = y + 0.42 * h;
  ctx.strokeStyle = '#170d05';
  ctx.lineWidth = Math.max(1.5, 0.012 * h);
  ctx.beginPath();
  ctx.moveTo(lx, ltop);
  ctx.lineTo(lx, y + 0.8 * h);
  ctx.stroke();
  const halo = ctx.createRadialGradient(lx, ltop, 0, lx, ltop, 0.22 * h);
  halo.addColorStop(0, `rgba(255, 217, 160, ${0.62 * lampB})`);
  halo.addColorStop(1, 'rgba(255, 217, 160, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(lx - 0.22 * h, ltop - 0.22 * h, 0.44 * h, 0.44 * h);
  ctx.fillStyle = `rgba(255, 226, 170, ${0.35 + 0.65 * lampB})`;
  ctx.beginPath();
  ctx.arc(lx, ltop, Math.max(2, 0.02 * h), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(255, 200, 130, ${0.22 * lampB})`;
  ctx.beginPath();
  ctx.ellipse(lx, y + 0.82 * h, 0.1 * w, 0.03 * h, 0, 0, Math.PI * 2);
  ctx.fill();

  // Fireflies: three slow drifting specks.
  for (let i = 0; i < 3; i++) {
    const fx = x + (0.2 + 0.22 * i) * w + Math.sin(t * 0.7 + i * 2.1) * 9;
    const fy = y + (0.4 + 0.12 * i) * h + Math.cos(t * 0.9 + i * 1.7) * 7;
    ctx.fillStyle = `rgba(255, 226, 150, ${0.35 + 0.3 * Math.sin(t * 2 + i)})`;
    ctx.beginPath();
    ctx.arc(fx, fy, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- Cat poses --------------------------------------------------------------------------------
function drawCatTrot(px, groundY, k, phase, alpha) {
  const u = height * k; // scale unit
  ctx.globalAlpha = alpha;
  ctx.fillStyle = INK;
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  // body
  ctx.beginPath();
  ctx.ellipse(px, groundY - 0.055 * u, 0.06 * u, 0.034 * u, -0.06, 0, Math.PI * 2);
  ctx.fill();
  // head + ears
  const hx = px + 0.062 * u;
  const hy = groundY - 0.09 * u;
  ctx.beginPath();
  ctx.arc(hx, hy, 0.024 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx - 0.012 * u, hy - 0.016 * u);
  ctx.lineTo(hx - 0.02 * u, hy - 0.045 * u);
  ctx.lineTo(hx + 0.002 * u, hy - 0.026 * u);
  ctx.moveTo(hx + 0.008 * u, hy - 0.02 * u);
  ctx.lineTo(hx + 0.016 * u, hy - 0.046 * u);
  ctx.lineTo(hx + 0.024 * u, hy - 0.018 * u);
  ctx.fill();
  // legs with a trot gait
  ctx.lineWidth = 0.012 * u;
  for (let i = 0; i < 4; i++) {
    const swing = Math.sin(phase + i * 1.7) * 0.02 * u;
    const lx = px + (-0.038 + i * 0.026) * u;
    ctx.beginPath();
    ctx.moveTo(lx, groundY - 0.05 * u);
    ctx.lineTo(lx + swing, groundY);
    ctx.stroke();
  }
  // tail up
  ctx.lineWidth = 0.013 * u;
  ctx.beginPath();
  ctx.moveTo(px - 0.052 * u, groundY - 0.06 * u);
  ctx.quadraticCurveTo(px - 0.105 * u, groundY - 0.13 * u, px - 0.085 * u, groundY - 0.18 * u);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawCatSit(px, groundY, k, alpha) {
  const u = height * k;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = INK;
  // upright body
  ctx.beginPath();
  ctx.ellipse(px, groundY - 0.05 * u, 0.03 * u, 0.052 * u, 0.12, 0, Math.PI * 2);
  ctx.fill();
  // head + ears
  const hx = px + 0.012 * u;
  const hy = groundY - 0.115 * u;
  ctx.beginPath();
  ctx.arc(hx, hy, 0.022 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx - 0.014 * u, hy - 0.012 * u);
  ctx.lineTo(hx - 0.022 * u, hy - 0.04 * u);
  ctx.lineTo(hx - 0.002 * u, hy - 0.024 * u);
  ctx.moveTo(hx + 0.01 * u, hy - 0.018 * u);
  ctx.lineTo(hx + 0.02 * u, hy - 0.042 * u);
  ctx.lineTo(hx + 0.026 * u, hy - 0.016 * u);
  ctx.fill();
  // front legs
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.012 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(px - 0.006 * u, groundY - 0.04 * u);
  ctx.lineTo(px - 0.008 * u, groundY);
  ctx.moveTo(px + 0.014 * u, groundY - 0.04 * u);
  ctx.lineTo(px + 0.012 * u, groundY);
  ctx.stroke();
  // tail curled round the front
  ctx.lineWidth = 0.013 * u;
  ctx.beginPath();
  ctx.moveTo(px + 0.024 * u, groundY - 0.02 * u);
  ctx.quadraticCurveTo(px + 0.06 * u, groundY - 0.005 * u, px + 0.02 * u, groundY);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// The squeeze: morph from a crouch beside the flap to the peak dive, then pull through.
function drawCatDive(s, pull, alpha) {
  const { ox, oy, ow, oh } = g;
  const u = height;
  const e = smooth(s);
  const p = smooth(pull);

  const lerp2 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  const crouch = {
    hip: [ox - 0.16 * ow, g.floorY - 0.06 * u],
    apex: [ox - 0.08 * ow, oy - 0.02 * u],
    shoulder: [ox + 0.1 * ow, oy + 0.14 * oh],
    head: [ox + 0.2 * ow, oy + 0.24 * oh],
  };
  const peak = {
    hip: [ox + 0.06 * ow, oy + 0.16 * oh],
    apex: [ox - 0.05 * ow, oy - 0.14 * u],
    shoulder: [ox + 0.28 * ow, oy + 0.18 * oh],
    head: [ox + 0.4 * ow, oy + 0.3 * oh],
  };
  const hip = lerp2(crouch.hip, peak.hip, e);
  const apex = lerp2(crouch.apex, peak.apex, e);
  const shoulder = lerp2(crouch.shoulder, peak.shoulder, e);
  const head = lerp2(crouch.head, peak.head, e);
  // On the pull-through the hip follows the spine into the cut-out.
  const hipIn = [lerp(hip[0], shoulder[0], 0.78 * p), lerp(hip[1], shoulder[1], 0.7 * p)];
  const apexIn = [lerp(apex[0], shoulder[0], 0.5 * p), lerp(apex[1], shoulder[1], 0.55 * p)];
  const hipR = 0.05 * u * (1 - 0.35 * p);
  const headR = 0.026 * u;

  ctx.globalAlpha = alpha * (1 - 0.9 * p);
  ctx.fillStyle = INK;
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // rear legs, lifting off the floor as she pulls through
  ctx.lineWidth = 0.02 * u;
  const rearY = lerp(g.floorY, hipIn[1] + 0.1 * u, p);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(hip[0] + side * 0.012 * u, hip[1]);
    ctx.lineTo(hip[0] + side * 0.05 * u - 0.05 * u * p, rearY);
    ctx.stroke();
  }

  // tail, whipping up on the pull
  const tipX = lerp(ox - 0.2 * ow, hipIn[0] - 0.06 * ow, p);
  const tipY = lerp(oy - 0.02 * u, hipIn[1] - 0.12 * u, p);
  ctx.lineWidth = 0.014 * u;
  ctx.beginPath();
  ctx.moveTo(hip[0], hip[1]);
  ctx.quadraticCurveTo(hip[0] - 0.12 * ow, lerp(hip[1], tipY, 0.4), tipX, tipY);
  ctx.stroke();

  // spine: hip over the arched back, down through the shoulder to the head
  ctx.lineWidth = 0.05 * u;
  ctx.beginPath();
  ctx.moveTo(hipIn[0], hipIn[1]);
  ctx.quadraticCurveTo(apexIn[0], apexIn[1], shoulder[0], shoulder[1]);
  ctx.quadraticCurveTo(shoulder[0] + 0.04 * ow, shoulder[1] + 0.08 * oh, head[0], head[1]);
  ctx.stroke();

  // rump, chest, head
  ctx.beginPath();
  ctx.arc(hipIn[0], hipIn[1], hipR, 0, Math.PI * 2);
  ctx.arc(shoulder[0], shoulder[1], hipR * 0.62, 0, Math.PI * 2);
  ctx.arc(head[0], head[1], headR, 0, Math.PI * 2);
  ctx.fill();

  // ears
  const ea = 0.02 * u;
  ctx.beginPath();
  ctx.moveTo(head[0] - ea, head[1] - ea * 0.8);
  ctx.lineTo(head[0] - ea * 1.5, head[1] - ea * 2.2);
  ctx.lineTo(head[0] + ea * 0.1, head[1] - ea * 1.4);
  ctx.moveTo(head[0] + ea * 0.5, head[1] - ea * 1.2);
  ctx.lineTo(head[0] + ea * 1.4, head[1] - ea * 2);
  ctx.lineTo(head[0] + ea * 1.2, head[1] - ea * 0.6);
  ctx.fill();

  // front legs reaching down inside the cut-out
  ctx.lineWidth = 0.018 * u;
  ctx.beginPath();
  ctx.moveTo(shoulder[0], shoulder[1]);
  ctx.lineTo(shoulder[0] + 0.03 * ow, oy + 0.74 * oh);
  ctx.moveTo(shoulder[0] + 0.05 * ow, shoulder[1] + 0.03 * oh);
  ctx.lineTo(shoulder[0] + 0.14 * ow, oy + 0.62 * oh);
  ctx.stroke();

  // a catch of garden light on the arched back, and the eye shine
  if (apexIn[1] < oy) {
    ctx.strokeStyle = 'rgba(255, 177, 104, 0.4)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(hipIn[0] - 0.04 * ow, hipIn[1] - 0.02 * u);
    ctx.quadraticCurveTo(apexIn[0], apexIn[1] - 0.012 * u, lerp(apexIn[0], shoulder[0], 0.6), lerp(apexIn[1], shoulder[1], 0.6));
    ctx.stroke();
  }
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.arc(head[0] + headR * 0.4, head[1] - headR * 0.1, Math.max(1.6, 0.0035 * u), 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

// --- Door, wall, flap -------------------------------------------------------------------------
function drawRoom(t) {
  // interior wall with a warm pool from an off-frame lamp
  ctx.fillStyle = '#261e15';
  ctx.fillRect(0, 0, width, height);
  const pool = ctx.createRadialGradient(0.18 * width, 0.16 * height, 0, 0.18 * width, 0.16 * height, 0.55 * width);
  pool.addColorStop(0, 'rgba(255, 180, 110, 0.12)');
  pool.addColorStop(1, 'rgba(255, 180, 110, 0)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, width, height);

  // floor and skirting
  ctx.fillStyle = '#171008';
  ctx.fillRect(0, 0.845 * height, width, 0.025 * height);
  ctx.fillStyle = '#1a1109';
  ctx.fillRect(0, g.floorY, width, height - g.floorY);
  ctx.strokeStyle = 'rgba(255, 200, 140, 0.05)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const fy = g.floorY + ((height - g.floorY) * i) / 4;
    ctx.beginPath();
    ctx.moveTo(0, fy);
    ctx.lineTo(width, fy);
    ctx.stroke();
  }
  // doormat under the flap
  ctx.fillStyle = '#120d07';
  ctx.beginPath();
  ctx.roundRect(g.ox - 0.1 * g.ow, 0.885 * height, g.ow * 1.2, 0.06 * height, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 170, 90, 0.1)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // timber door slab, cropped by the top edge
  const dx0 = DOOR.x0 * width;
  const dx1 = DOOR.x1 * width;
  const slab = ctx.createLinearGradient(dx0, 0, dx1, 0);
  slab.addColorStop(0, '#6f4f2f');
  slab.addColorStop(0.5, '#644626');
  slab.addColorStop(1, '#553a1e');
  ctx.fillStyle = slab;
  ctx.fillRect(dx0, 0, dx1 - dx0, g.floorY - 0.5);
  ctx.strokeStyle = 'rgba(20, 10, 4, 0.35)';
  ctx.lineWidth = 2;
  for (let px = dx0 + 0.05 * width; px < dx1; px += 0.058 * width) {
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, g.floorY);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 200, 140, 0.05)';
    ctx.beginPath();
    ctx.moveTo(px + 2, 0);
    ctx.lineTo(px + 2, g.floorY);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(20, 10, 4, 0.35)';
  }
  // rails of the lower panel that carries the flap
  ctx.strokeStyle = 'rgba(30, 16, 6, 0.4)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(dx0 + 8, g.oy - 0.16 * g.oh);
  ctx.lineTo(dx1 - 8, g.oy - 0.16 * g.oh);
  ctx.moveTo(dx0 + 8, g.oy + g.oh + 0.22 * g.oh);
  ctx.lineTo(dx1 - 8, g.oy + g.oh + 0.22 * g.oh);
  ctx.stroke();

  // casing
  ctx.fillStyle = '#7d5a33';
  ctx.fillRect(dx0 - 0.016 * width, 0, 0.016 * width, g.floorY);
  ctx.fillRect(dx1, 0, 0.016 * width, g.floorY);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.fillRect(dx0 - 3, 0, 3, g.floorY);
  ctx.fillRect(dx1, 0, 3, g.floorY);

  // glazed panel: evening garden, the cat once she is through, then muntins
  const p = g.pane;
  ctx.save();
  ctx.beginPath();
  ctx.rect(p.x, p.y, p.w, p.h);
  ctx.clip();
  drawGarden(p.x, p.y, p.w, p.h, renderLamp, t);
  if (paneCat.u > 0) {
    const px = lerp(p.x + 0.1 * p.w, p.x + 0.68 * p.w, smooth(paneCat.u));
    const py = p.y + 0.66 * p.h;
    if (paneCat.sit < 1) drawCatTrot(px, py, 0.58, paneCat.u * 18, Math.min(1, paneCat.a) * (1 - paneCat.sit));
    if (paneCat.sit > 0) drawCatSit(px, py, 0.58, paneCat.a * paneCat.sit);
  }
  ctx.restore();
  ctx.strokeStyle = '#3a2a18';
  ctx.lineWidth = 10;
  ctx.strokeRect(p.x, p.y, p.w, p.h);
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(p.x + p.w / 2, p.y);
  ctx.lineTo(p.x + p.w / 2, p.y + p.h);
  ctx.moveTo(p.x, p.y + p.h / 2);
  ctx.lineTo(p.x + p.w, p.y + p.h / 2);
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.rect(p.x, p.y, p.w, p.h);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255, 240, 220, 0.07)';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(p.x + 0.2 * p.w, p.y + p.h);
  ctx.lineTo(p.x + 0.45 * p.w, p.y);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#55381d';
  ctx.fillRect(p.x - 10, p.y + p.h + 5, p.w + 20, 10);
}

function drawOpening(lampB, t) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(g.ox, g.oy, g.ow, g.oh, 14);
  ctx.clip();
  drawGarden(g.ox, g.oy - 0.12 * g.oh, g.ow, g.oh * 1.16, lampB, t);
  ctx.restore();
  // door thickness
  ctx.strokeStyle = 'rgba(8, 4, 2, 0.6)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(g.ox - 1, g.oy - 1, g.ow + 2, g.oh + 2, 14);
  ctx.stroke();
  // hinge bar
  ctx.fillStyle = '#6b4a26';
  ctx.fillRect(g.ox + 0.16 * g.ow, g.oy - 7, 0.68 * g.ow, 7);
}

function drawFlap(theta) {
  const hx = g.ox + g.ow / 2;
  ctx.save();
  ctx.translate(hx, g.oy);
  ctx.rotate((theta * Math.PI) / 180);
  const warm = Math.min(1, theta / 40);
  const rubber = ctx.createLinearGradient(0, 0, 0, g.oh);
  rubber.addColorStop(0, `rgb(${28 + 30 * warm}, ${26 + 22 * warm}, ${18 + 12 * warm})`);
  rubber.addColorStop(1, '#14150e');
  ctx.fillStyle = rubber;
  ctx.beginPath();
  ctx.roundRect(-g.ow / 2, -2, g.ow, g.oh + 2, 13);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 235, 200, 0.1)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (warm > 0.02) {
    ctx.strokeStyle = `rgba(255, 170, 90, ${0.28 * warm})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-g.ow / 2 + 3, -1, g.ow - 6, g.oh - 3, 11);
    ctx.stroke();
  }
  // magnets in the bottom corners
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#9aa3a8';
    ctx.fillRect(side * 0.3 * g.ow - 13, g.oh - 16, 26, 11);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(side * 0.3 * g.ow - 13, g.oh - 16, 26, 3);
  }
  // corner screws
  ctx.fillStyle = '#5d666b';
  for (const sx of [-1, 1]) {
    for (const sy of [6, g.oh - 24]) {
      ctx.beginPath();
      ctx.arc(sx * (g.ow / 2 - 14), sy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// --- Frame ------------------------------------------------------------------------------------
const paneCat = { u: 0, sit: 0, a: 0 };
let renderLamp = 0.3;

function render(nowMs) {
  const t = nowMs / 1000;
  const dt = clickAt == null ? null : (nowMs - clickAt) / 1000;
  const lampB = lampLevel(dt, t);
  renderLamp = lampB;

  const theta = flapAngle(dt);
  const trips = dt != null && dt >= TIMING.tripAt ? '08' : '07';
  const flapState = theta > 2 ? (dt != null && dt < CLAP_TIME ? 'OPEN' : 'CLOSING') : 'SHUT';
  if (trips !== lastTrips) {
    tripsEl.textContent = trips;
    lastTrips = trips;
  }
  if (flapState !== lastFlap) {
    flapEl.textContent = flapState;
    lastFlap = flapState;
  }

  // cat state for this frame
  paneCat.u = 0;
  paneCat.sit = 0;
  paneCat.a = 0;
  let diveS = 0;
  let divePull = 0;
  let diveAlpha = 0;
  let trot = null;
  if (dt != null) {
    if (dt >= TIMING.trotIn && dt < TIMING.push) {
      trot = [lerp(-0.07 * width, g.ox - 0.1 * g.ow, smooth((dt - TIMING.trotIn) / (TIMING.push - TIMING.trotIn))), dt * 12];
    } else if (dt >= TIMING.push && dt < TIMING.holdEnd) {
      diveS = dt < TIMING.peak ? (dt - TIMING.push) / (TIMING.peak - TIMING.push) : 1;
      diveAlpha = 1;
    } else if (dt >= TIMING.holdEnd && dt < TIMING.through + 0.12) {
      diveS = 1;
      divePull = (dt - TIMING.holdEnd) / (TIMING.through - TIMING.holdEnd);
      diveAlpha = 1;
    }
    if (dt >= 1.12) {
      paneCat.a = smooth((dt - 1.12) / 0.2);
      paneCat.u = (dt - 1.12) / (TIMING.walkEnd - 1.12);
      paneCat.sit = smooth((dt - TIMING.walkEnd) / (TIMING.seated - TIMING.walkEnd));
    }
  }

  drawRoom(t);
  drawOpening(lampB, t);
  drawFlap(theta);
  if (trot) drawCatTrot(trot[0], g.floorY, 1, trot[1], 1);
  if (diveAlpha > 0) drawCatDive(diveS, divePull, diveAlpha);
}

hit.addEventListener('click', () => {
  if (clickAt == null) clickAt = performance.now();
});

window.addEventListener('resize', layout);
layout();

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
