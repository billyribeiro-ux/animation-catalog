/**
 * Archerfish spit, drawn as a water-line cutaway. The fish holds station below the surface,
 * a bent sight line shows the refraction it corrects for, a jet of droplets arcs over the
 * surface to knock an insect off a mangrove leaf, and the fish rises to meet the insect at
 * the splash line. Every position is a pure function of the loop clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 9.5;
const SPIT_T = 2.7;       // loop time when the jet begins
const JET_T = 0.9;        // seconds the jet runs
const KNOCK_T = 3.85;     // loop time when the insect leaves the leaf
const CATCH_T = 5.25;     // loop time when the mouth meets the insect at the surface
const HOLD_T = 6.15;      // loop time when the fish lets itself sink
const FLY_IN_T = 7.3;     // loop time when a new fly flies in
const LAND_T = 8.6;       // loop time when it settles back on the leaf
const DROPLETS = 24;
const DROP_SPAN = 0.45;   // seconds over which the droplets leave the mouth
const DROP_FLY = 0.75;    // seconds a droplet is in flight
const FALL_T = 1.4;       // seconds the insect falls
const FISH_LEN = 0.34;    // fish length, as a share of the stage height
const WATER = 0.565;      // water line, as a share of the stage height
// ----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const chip = document.querySelector('[data-chip]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

let W = 1, H = 1, U = 1, waterY = 0, fishLen = 100;
let homeX = 0, homeY = 0, aimAng = 0, mX = 0, mY = 0;
let sX = 0, sY = 0, pX = 0, pY = 0, cX = 0, cY = 0, bendDeg = 0;
let j1x = 0, j1y = 0, acx = 0, acy = 0;
let stemX = 0, stemY = 0;
let catchX = 0, catchY = 0, catchAng = 0;
let skyGrad, waterGrad, sunGrad, fishGrad;
let dots = [], rocks = [], clouds = [];
const fp = { x: 0, y: 0, ang: 0, mouth: 0 };
const fl = { x: 0, y: 0, rot: 0, buzz: 0, fold: false, on: true, scale: 1 };

let seed = 21;
function rnd() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.max(0.6, Math.min(1.2, Math.min(W / 1280, H / 720)));
  waterY = H * WATER;
  fishLen = Math.max(70, H * FISH_LEN);

  homeX = W * 0.345;
  homeY = waterY + H * 0.062;
  sX = W * 0.72;
  sY = waterY;
  pX = W * 0.745;
  pY = H * 0.335;
  stemX = W * 0.8;
  stemY = H * 0.262;
  cX = W * 0.705;
  cY = waterY - 5 * U;
  aimAng = Math.atan2(sY - homeY, sX - homeX);
  mX = homeX + Math.cos(aimAng) * fishLen * 0.46;
  mY = homeY + Math.sin(aimAng) * fishLen * 0.46;
  j1x = (mX + sX) / 2 - 12 * U;
  j1y = (mY + sY) / 2 + 26 * U;
  acx = (sX + pX) / 2 + 14 * U;
  acy = (sY + pY) / 2 + 30 * U;
  const airAng = Math.atan2(pY - sY, pX - sX);
  const watAng = Math.atan2(sY - mY, sX - mX);
  bendDeg = Math.round(Math.abs(airAng - watAng) * 180 / Math.PI);
  catchAng = -0.1;
  catchX = cX - Math.cos(catchAng) * fishLen * 0.46;
  catchY = cY - Math.sin(catchAng) * fishLen * 0.46 + fishLen * 0.16;

  skyGrad = ctx.createLinearGradient(0, 0, 0, waterY);
  skyGrad.addColorStop(0, '#f6f0e0');
  skyGrad.addColorStop(1, '#e9dcba');
  waterGrad = ctx.createLinearGradient(0, waterY, 0, H);
  waterGrad.addColorStop(0, '#8ec6c0');
  waterGrad.addColorStop(1, '#2e6d74');
  sunGrad = ctx.createRadialGradient(W * 0.62, H * 0.12, 0, W * 0.62, H * 0.12, H * 0.3);
  sunGrad.addColorStop(0, 'rgba(255, 242, 200, 0.85)');
  sunGrad.addColorStop(1, 'rgba(255, 242, 200, 0)');
  fishGrad = ctx.createLinearGradient(-fishLen * 0.5, -fishLen * 0.16, fishLen * 0.5, fishLen * 0.16);
  fishGrad.addColorStop(0, '#9fb2c0');
  fishGrad.addColorStop(0.45, '#c9d4db');
  fishGrad.addColorStop(1, '#e8edf1');

  seed = 21;
  dots = [];
  for (let i = 0; i < 60; i++) {
    dots.push({ x: rnd() * W, y: waterY + rnd() * (H - waterY), r: (0.8 + rnd() * 1.6) * U, c: rnd() > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(20,70,80,0.2)' });
  }
  rocks = [];
  for (let i = 0; i < 3; i++) {
    rocks.push({ x: W * (0.2 + i * 0.29), y: H * (0.955 + rnd() * 0.03), r: (18 + rnd() * 14) * U });
  }
  clouds = [];
  for (let i = 0; i < 2; i++) {
    clouds.push({ x: W * (0.17 + i * 0.32), y: H * (0.13 - i * 0.05), rx: (90 - i * 22) * U, ry: (15 - i * 3) * U });
  }
}

function drawLeaf(x0, y0, x1, y1, wd, col) {
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(mx + nx * wd, my + ny * wd, x1, y1);
  ctx.quadraticCurveTo(mx - nx * wd * 0.7, my - ny * wd * 0.7, x0, y0);
  ctx.closePath();
  ctx.fillStyle = col;
  ctx.fill();
  ctx.strokeStyle = 'rgba(52, 84, 50, 0.4)';
  ctx.lineWidth = 1.4 * U;
  ctx.stroke();
}

function drawFlora(wob) {
  ctx.strokeStyle = '#6d5138';
  ctx.lineCap = 'round';
  ctx.lineWidth = 7 * U;
  ctx.beginPath();
  ctx.moveTo(W + 12, H * 0.1);
  ctx.quadraticCurveTo(W * 0.9, H * 0.155, stemX, stemY);
  ctx.stroke();
  ctx.lineWidth = 4.5 * U;
  ctx.beginPath();
  ctx.moveTo(stemX, stemY);
  ctx.lineTo(stemX + 30 * U, stemY - 34 * U);
  ctx.stroke();
  drawLeaf(W * 0.855, H * 0.185, W * 0.925, H * 0.145, 15 * U, '#5d7d4a');
  drawLeaf(W * 0.858, H * 0.33, W * 0.925, H * 0.375, 13 * U, '#6d8d54');
  const cw = Math.cos(wob);
  const sw = Math.sin(wob);
  const tx = stemX + cw * (pX - stemX) - sw * (pY - stemY);
  const ty = stemY + sw * (pX - stemX) + cw * (pY - stemY);
  drawLeaf(stemX, stemY, tx, ty, 20 * U, '#5d7d4a');
  return { x: tx, y: ty };
}

function drawFly(bx, by, rot, buzz, fold, scale) {
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(rot);
  ctx.scale(scale || 1, scale || 1);
  const wa = fold ? 1.15 : 0.55 + Math.sin(buzz) * 0.4;
  for (let s = -1; s <= 1; s += 2) {
    ctx.save();
    ctx.rotate(s * wa - (s > 0 ? 0.2 : 0));
    ctx.beginPath();
    ctx.ellipse(9 * U, -1.5 * U, 8.5 * U, 2.6 * U, 0, 0, TAU);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(90, 96, 110, 0.45)';
    ctx.lineWidth = 1 * U;
    ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.ellipse(0, 0, 7.5 * U, 3.4 * U, 0, 0, TAU);
  ctx.fillStyle = '#3a2b1e';
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 14, 8, 0.6)';
  ctx.lineWidth = 1.2 * U;
  ctx.beginPath();
  ctx.moveTo(-2 * U, -3 * U);
  ctx.lineTo(-2 * U, 3 * U);
  ctx.moveTo(1.5 * U, -3.2 * U);
  ctx.lineTo(1.5 * U, 3.2 * U);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(7.5 * U, -1 * U, 2.8 * U, 0, TAU);
  ctx.fillStyle = '#2c2015';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(8.3 * U, -1.8 * U, 0.9 * U, 0, TAU);
  ctx.fillStyle = '#d94f30';
  ctx.fill();
  ctx.strokeStyle = '#2c2015';
  ctx.lineWidth = 1.1 * U;
  for (let l = 0; l < 3; l++) {
    ctx.beginPath();
    ctx.moveTo(-4 * U + l * 4 * U, 2.5 * U);
    ctx.lineTo(-5 * U + l * 4.6 * U, 6 * U);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFish(x, y, ang, mouth, finPh) {
  const L = fishLen;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  // tail
  ctx.beginPath();
  ctx.moveTo(-L * 0.38, 0);
  ctx.quadraticCurveTo(-L * 0.5, -L * 0.05, -L * 0.62, -L * 0.15);
  ctx.quadraticCurveTo(-L * 0.52, 0, -L * 0.62, L * 0.15);
  ctx.quadraticCurveTo(-L * 0.5, L * 0.05, -L * 0.38, 0);
  ctx.closePath();
  ctx.fillStyle = '#7e93a4';
  ctx.fill();
  // dorsal and anal fins
  ctx.fillStyle = 'rgba(232, 161, 59, 0.85)';
  ctx.beginPath();
  ctx.moveTo(-L * 0.05, -L * 0.13);
  ctx.quadraticCurveTo(-L * 0.14, -L * 0.28, -L * 0.24, -L * 0.24);
  ctx.lineTo(-L * 0.22, -L * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-L * 0.02, L * 0.13);
  ctx.quadraticCurveTo(-L * 0.12, L * 0.24, -L * 0.22, L * 0.2);
  ctx.lineTo(-L * 0.2, L * 0.1);
  ctx.closePath();
  ctx.fill();
  // body
  ctx.beginPath();
  ctx.ellipse(0, 0, L * 0.46, L * 0.16, 0, 0, TAU);
  ctx.fillStyle = fishGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(52, 74, 92, 0.55)';
  ctx.lineWidth = 2 * U;
  ctx.stroke();
  // bars, clipped to the body
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, L * 0.46, L * 0.16, 0, 0, TAU);
  ctx.clip();
  ctx.fillStyle = 'rgba(46, 63, 79, 0.8)';
  ctx.fillRect(L * 0.155, -L * 0.16, L * 0.09, L * 0.32);
  ctx.fillRect(-L * 0.045, -L * 0.16, L * 0.09, L * 0.32);
  ctx.fillRect(-L * 0.245, -L * 0.16, L * 0.09, L * 0.32);
  ctx.fillStyle = 'rgba(52, 74, 92, 0.5)';
  ctx.fillRect(-L * 0.46, -L * 0.16, L * 0.92, L * 0.05);
  ctx.restore();
  // gill
  ctx.strokeStyle = 'rgba(52, 74, 92, 0.4)';
  ctx.lineWidth = 2 * U;
  ctx.beginPath();
  ctx.arc(L * 0.12, 0, L * 0.15, -1.1, 1.1);
  ctx.stroke();
  // pectoral fin
  ctx.save();
  ctx.translate(L * 0.1, L * 0.09);
  ctx.rotate(0.5 + Math.sin(finPh) * 0.35);
  ctx.fillStyle = 'rgba(232, 161, 59, 0.85)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(L * 0.1, L * 0.02, L * 0.16, L * 0.05);
  ctx.quadraticCurveTo(L * 0.06, L * 0.08, 0, L * 0.04);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // eye
  ctx.beginPath();
  ctx.arc(L * 0.3, -L * 0.045, L * 0.038, 0, TAU);
  ctx.fillStyle = '#1c2733';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(L * 0.315, -L * 0.058, L * 0.012, 0, TAU);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  // mouth
  ctx.strokeStyle = '#31414f';
  ctx.lineWidth = Math.max(2, L * 0.02);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(L * 0.46, L * 0.01);
  ctx.lineTo(L * 0.34, -L * 0.01);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(L * 0.46, L * 0.02);
  ctx.lineTo(L * 0.34, L * (0.05 + mouth * 0.09));
  ctx.stroke();
  ctx.restore();
}

function fishPose(t) {
  const bobY = Math.sin(t * 2.1) * 3 * U;
  if (t < 4.4) {
    fp.x = homeX;
    fp.y = homeY + bobY;
    fp.ang = aimAng + Math.sin(t * 1.3) * 0.012;
    if (t > SPIT_T && t < SPIT_T + 0.35) {
      fp.x -= Math.sin(((t - SPIT_T) / 0.35) * Math.PI) * 10 * U;
      fp.mouth = 0.55;
    } else if (t > SPIT_T) {
      fp.mouth = Math.max(0.02, 0.55 - (t - SPIT_T - 0.35) * 0.9);
    } else {
      fp.mouth = 0.02;
    }
  } else if (t < 5.2) {
    const k = (t - 4.4) / 0.8;
    const e = k * k * (3 - 2 * k);
    fp.x = homeX + (catchX - homeX) * e;
    fp.y = homeY + (catchY - homeY) * e + Math.sin(t * 2.1) * 2 * U;
    fp.ang = aimAng + (catchAng - aimAng) * e;
    fp.mouth = 0.12;
  } else if (t < HOLD_T) {
    fp.x = catchX;
    fp.y = catchY + Math.sin(t * 2.1) * 2 * U;
    fp.ang = catchAng;
    fp.mouth = t < 5.42 ? 0.6 : 0.05;
  } else if (t < 7.3) {
    const k = (t - HOLD_T) / (7.3 - HOLD_T);
    const e = k * k * (3 - 2 * k);
    fp.x = catchX + (homeX - catchX) * e;
    fp.y = catchY + (homeY - catchY) * e;
    fp.ang = catchAng + (aimAng - catchAng) * e;
    fp.mouth = 0.03;
  } else {
    fp.x = homeX;
    fp.y = homeY + bobY;
    fp.ang = aimAng + Math.sin(t * 1.3) * 0.012;
    fp.mouth = 0.02;
  }
}

function flyPose(t) {
  fl.on = true;
  fl.fold = false;
  fl.scale = 1;
  if (t < KNOCK_T || t >= LAND_T) {
    const wob = leafWob(t);
    const cw = Math.cos(wob);
    const sw = Math.sin(wob);
    fl.x = stemX + cw * (pX - stemX) - sw * (pY - stemY) + 2 * U;
    fl.y = stemY + sw * (pX - stemX) + cw * (pY - stemY) - 5 * U;
    fl.rot = wob;
    fl.buzz = t * 46;
  } else if (t < CATCH_T) {
    const k = Math.min(1, (t - KNOCK_T) / FALL_T);
    const e = 1 - (1 - k) * (1 - k);
    const mp = mouthPoint(5 * U);
    fl.x = pX + (mp[0] - pX) * e;
    fl.y = pY + (mp[1] - pY) * Math.pow(k, 1.8);
    fl.rot = (t - KNOCK_T) * 6.5;
    fl.fold = true;
    fl.buzz = t * 20;
  } else if (t < HOLD_T) {
    // caught: the prey sits in the mouth, a hair above the snout tip
    const mp = mouthPoint(5 * U);
    fl.x = mp[0] - U;
    fl.y = mp[1];
    fl.rot = fp.ang;
    fl.fold = true;
    fl.buzz = t * 20;
    fl.scale = 1.7; // read at full size beside the snout
  } else if (t < FLY_IN_T) {
    fl.on = false;
  } else {
    const k = (t - FLY_IN_T) / (LAND_T - FLY_IN_T);
    const e = 1 - (1 - k) * (1 - k);
    fl.x = W * 0.3 + (pX - W * 0.3) * e;
    fl.y = H * 0.06 + (pY - H * 0.06) * e + Math.sin(k * 9) * 16 * U;
    fl.rot = Math.sin(k * 9) * 0.35;
    fl.buzz = t * 60;
  }
}

// Mouth tip of the (already posed) fish, lifted a hair above the snout
function mouthPoint(lift) {
  return [fp.x + Math.cos(fp.ang) * fishLen * 0.46,
          fp.y + Math.sin(fp.ang) * fishLen * 0.46 - lift];
}

function leafWob(t) {
  if (t > 3.45 && t < 4.1) return Math.sin((t - 3.45) * 24) * Math.exp(-(t - 3.45) * 2.5) * 0.09;
  return 0;
}

function drawDroplets(t) {
  // the jet column: one band of water from the mouth to the leaf, ~10 px at the foot
  // tapering to ~5 px at the top, white with a pale teal edge against the cream sky
  if (t > SPIT_T && t < SPIT_T + JET_T + 0.15) {
    const a = Math.min(1, (t - SPIT_T) / 0.1) * Math.min(1, (SPIT_T + JET_T + 0.15 - t) / 0.22);
    drawJetBand(a);
  }
  // the droplet train riding the column
  const step = DROP_SPAN / DROPLETS;
  for (let i = 0; i < DROPLETS; i++) {
    const e = SPIT_T + i * step;
    const u = (t - e) / DROP_FLY;
    if (u <= 0 || u >= 1) continue;
    const pt = jetPoint(u);
    ctx.beginPath();
    ctx.arc(pt[0], pt[1], (3.5 - u) * U, 0, TAU);
    ctx.fillStyle = 'rgba(250, 253, 255, 0.98)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(126, 188, 196, 0.85)';
    ctx.lineWidth = 1.2 * U;
    ctx.stroke();
  }
}

// The continuous column: the jet centre line offset by a tapering half-width on each
// side, filled white and edged pale teal so it stands off the cream sky.
function drawJetBand(alpha) {
  const N = 26;
  const u0 = 0.015, u1 = 0.97;
  const pts = [];
  for (let i = 0; i <= N; i++) pts.push(jetPoint(u0 + (i / N) * (u1 - u0)));
  ctx.beginPath();
  for (let side = 0; side < 2; side++) {
    for (let i = 0; i <= N; i++) {
      const j = side === 0 ? i : N - i;
      const prev = pts[Math.max(0, j - 1)];
      const next = pts[Math.min(N, j + 1)];
      let dx = next[0] - prev[0], dy = next[1] - prev[1];
      const len = Math.hypot(dx, dy) || 1;
      dx /= len; dy /= len;
      const u = u0 + (j / N) * (u1 - u0);
      const hw = (5 - 2.5 * u) * U;
      const x = pts[j][0] + (side === 0 ? -dy : dy) * hw;
      const y = pts[j][1] + (side === 0 ? dx : -dx) * hw;
      if (i === 0 && side === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  }
  ctx.closePath();
  ctx.globalAlpha = 0.95 * alpha;
  ctx.fillStyle = '#f7fdff';
  ctx.fill();
  ctx.strokeStyle = 'rgba(126, 188, 196, 0.9)';
  ctx.lineWidth = 1.5 * U;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// Point along the jet: mouth -> surface -> leaf, with a bend at the water line.
function jetPoint(u) {
  let x, y;
  if (u < 0.45) {
    const k = u / 0.45;
    const ik = 1 - k;
    x = ik * ik * mX + 2 * ik * k * j1x + k * k * sX;
    y = ik * ik * mY + 2 * ik * k * j1y + k * k * sY;
  } else {
    const k = (u - 0.45) / 0.55;
    const ik = 1 - k;
    x = ik * ik * sX + 2 * ik * k * acx + k * k * pX;
    y = ik * ik * sY + 2 * ik * k * acy + k * k * pY;
  }
  return [x, y];
}

function drawCrown(t) {
  if (t <= SPIT_T + 0.05 || t >= KNOCK_T + 0.3) return;
  const ph = t - SPIT_T - 0.05;
  const fade = Math.min(1, ph / 0.15) * Math.min(1, (KNOCK_T + 0.3 - t) / 0.3);
  const pulse = 0.5 + 0.5 * Math.sin(ph * 8.5);
  ctx.lineWidth = 1.2 * U;
  ctx.strokeStyle = 'rgba(126, 188, 196, 0.8)';
  // the crown: a fanned spray standing on the splash point
  for (let k = 0; k < 10; k++) {
    const a = Math.PI + (k / 9) * Math.PI;
    const d = (14 + pulse * 22 + (k % 3) * 9) * U;
    const x = sX + Math.cos(a) * d;
    const y = sY + Math.sin(a) * d * 0.72 + Math.sin(ph * 7 + k * 2.1) * 4 * U;
    ctx.globalAlpha = 0.9 * fade;
    ctx.beginPath();
    ctx.arc(x, y, (2.8 + (k % 3)) * U, 0, TAU);
    ctx.fillStyle = '#f7fdff';
    ctx.fill();
    ctx.stroke();
  }
  // a few droplets thrown clear, left and right, on small parabolas
  for (let k = 0; k < 4; k++) {
    const c = ((ph / 0.8) + k * 0.27) % 1;
    const dir = k % 2 === 0 ? -1 : 1;
    const x = sX + dir * (20 + c * (38 + (k >> 1) * 16)) * U;
    const y = sY - (26 + (k >> 1) * 16) * U * Math.sin(c * Math.PI) + c * c * 64 * U;
    ctx.globalAlpha = (1 - c) * 0.85 * fade;
    ctx.beginPath();
    ctx.arc(x, y, (3.6 - (k >> 1)) * U, 0, TAU);
    ctx.fillStyle = '#f7fdff';
    ctx.fill();
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawRingsS(t) {
  if (t <= SPIT_T || t >= KNOCK_T + 0.2) return;
  const rr = (t * 1.7) % 0.6;
  const rad = (6 + rr * 52) * U;
  ctx.globalAlpha = (1 - rr) * 0.55;
  ctx.strokeStyle = '#f2fbfd';
  ctx.lineWidth = 2.2 * U;
  ctx.beginPath();
  ctx.ellipse(sX, sY, rad, rad * 0.24, 0, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawCatch(t) {
  // burst the instant the insect is taken
  if (t > CATCH_T - 0.05 && t < CATCH_T + 0.5) {
    const ph = (t - (CATCH_T - 0.05)) / 0.55;
    ctx.fillStyle = '#eef8fb';
    for (let k = 0; k < 8; k++) {
      const a = Math.PI + (k / 7) * Math.PI;
      const d = ph * 60 * U;
      ctx.globalAlpha = (1 - ph) * 0.9;
      ctx.beginPath();
      ctx.arc(cX + Math.cos(a) * d, cY + Math.sin(a) * d * (1 - ph * 0.4) + ph * ph * 70 * U, 3 * U, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // expanding rings at the splash line
  for (let r = 0; r < 3; r++) {
    const rt = t - CATCH_T - r * 0.15;
    if (rt <= 0 || rt >= 1.3) continue;
    const rad = (8 + rt * 85) * U;
    const a = (1 - rt / 1.3) * 0.6;
    ctx.globalAlpha = a;
    ctx.strokeStyle = '#f2fbfd';
    ctx.lineWidth = 2.5 * U;
    ctx.beginPath();
    ctx.ellipse(cX, waterY, rad, rad * 0.26, 0, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = a * 0.5;
    ctx.strokeStyle = 'rgba(24, 76, 86, 0.9)';
    ctx.beginPath();
    ctx.ellipse(cX, waterY, rad * 0.8, rad * 0.2, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawImpact(t) {
  if (t <= SPIT_T + DROP_FLY - 0.05 || t >= KNOCK_T) return;
  const a = 0.5 + 0.5 * Math.abs(Math.sin(t * 30));
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.globalAlpha = a;
  ctx.lineWidth = 2.4 * U;
  for (let k = 0; k < 4; k++) {
    const an = Math.PI + (k / 3) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(pX + Math.cos(an) * 7 * U, pY + Math.sin(an) * 7 * U);
    ctx.lineTo(pX + Math.cos(an) * 18 * U, pY + Math.sin(an) * 18 * U);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawSightLine(t) {
  let la = 0;
  if (t < SPIT_T) la = 1;
  else if (t < SPIT_T + 0.3) la = 1 - (t - SPIT_T) / 0.3;
  else if (t >= 8.65) la = Math.min(1, (t - 8.65) / 0.35);
  if (la <= 0) return;
  ctx.save();
  ctx.globalAlpha = la;
  ctx.setLineDash([7 * U, 9 * U]);
  ctx.lineWidth = 2 * U;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.beginPath();
  ctx.moveTo(mX, mY);
  ctx.lineTo(sX, sY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(122, 82, 40, 0.7)';
  ctx.beginPath();
  ctx.moveTo(sX, sY);
  ctx.lineTo(pX, pY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(sX, sY, 4 * U, 0, TAU);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(sX, sY, 8 * U, 0, TAU);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 1.5 * U;
  ctx.stroke();
  ctx.restore();
}

let chipCache = '';
function updateChip(t) {
  let s;
  if (t < SPIT_T) s = 'AIM LOCKED · BEND ' + bendDeg + '° AT THE SURFACE';
  else if (t < KNOCK_T) {
    const n = Math.min(DROPLETS, Math.floor(((t - SPIT_T) / DROP_SPAN) * DROPLETS));
    s = 'JET AWAY · DROPLETS ' + n + ' OF ' + DROPLETS;
  } else if (t < CATCH_T) s = 'PREY KNOCKED DOWN · FISH RISING';
  else if (t < HOLD_T) s = 'CAUGHT AT THE SPLASH LINE';
  else if (t < FLY_IN_T) s = 'SWALLOWED · BACK TO STATION';
  else if (t < LAND_T) s = 'NEW FLY INBOUND';
  else s = 'AIM LOCKED · BEND ' + bendDeg + '° AT THE SURFACE';
  if (s !== chipCache) {
    chip.textContent = s;
    chipCache = s;
  }
}

function render(now) {
  const t = now % LOOP;
  ctx.clearRect(0, 0, W, H);
  // sky
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, waterY);
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, W, waterY);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  for (let i = 0; i < clouds.length; i++) {
    ctx.beginPath();
    ctx.ellipse(clouds[i].x, clouds[i].y, clouds[i].rx, clouds[i].ry, 0, 0, TAU);
    ctx.fill();
  }
  // mangrove above the water line
  drawFlora(leafWob(t));
  // water
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, waterY, W, H - waterY);
  // light shafts
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  for (let i = 0; i < 3; i++) {
    const sxp = W * (0.2 + i * 0.27) + Math.sin(t * 0.4 + i * 2) * 14 * U;
    ctx.beginPath();
    ctx.moveTo(sxp - 26 * U, waterY);
    ctx.lineTo(sxp + 26 * U, waterY);
    ctx.lineTo(sxp + 62 * U, H);
    ctx.lineTo(sxp - 62 * U, H);
    ctx.closePath();
    ctx.fill();
  }
  // caustic lines near the surface
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1.6 * U;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    const yb = waterY + (12 + i * 9) * U;
    for (let px = 0; px <= W + 24; px += 24) {
      const yy = yb + Math.sin(px * 0.02 + t * 1.6 + i * 2.2) * 2 * U;
      if (px === 0) ctx.moveTo(px, yy);
      else ctx.lineTo(px, yy);
    }
    ctx.stroke();
  }
  // floor dots, plants, rocks, bubbles
  for (let i = 0; i < dots.length; i++) {
    ctx.fillStyle = dots[i].c;
    ctx.beginPath();
    ctx.arc(dots[i].x, dots[i].y, dots[i].r, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(34, 96, 86, 0.75)';
  ctx.lineCap = 'round';
  ctx.lineWidth = 3.5 * U;
  for (let c = 0; c < 3; c++) {
    const cx = W * (0.13 + c * 0.27);
    for (let j = 0; j < 5; j++) {
      const bx = cx + (j - 2) * 9 * U;
      const hgt = (55 + ((j * 37) % 3) * 14) * U;
      const sway = Math.sin(t * 1.3 + j * 1.7 + c) * 9 * U;
      ctx.beginPath();
      ctx.moveTo(bx, H * 0.99);
      ctx.quadraticCurveTo(bx + sway * 0.5, H * 0.99 - hgt * 0.6, bx + sway, H * 0.99 - hgt);
      ctx.stroke();
    }
  }
  for (let i = 0; i < rocks.length; i++) {
    ctx.beginPath();
    ctx.ellipse(rocks[i].x, rocks[i].y, rocks[i].r, rocks[i].r * 0.55, 0, 0, TAU);
    ctx.fillStyle = '#28505a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 2 * U;
    ctx.beginPath();
    ctx.ellipse(rocks[i].x, rocks[i].y - rocks[i].r * 0.18, rocks[i].r * 0.7, rocks[i].r * 0.3, 0, Math.PI, TAU);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  for (let i = 0; i < 6; i++) {
    const cyc = (t * 0.3 + i * 0.19) % 1;
    const bxp = W * (0.18 + (i % 3) * 0.25) + Math.sin(cyc * 8 + i * 2.4) * 8 * U;
    const byp = H * 0.95 - cyc * (H * 0.95 - waterY - 8 * U);
    const a = Math.sin(cyc * Math.PI) * 0.5;
    ctx.globalAlpha = a;
    ctx.lineWidth = 1.2 * U;
    ctx.beginPath();
    ctx.arc(bxp, byp, (2 + (i % 3)) * U, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // the fish
  fishPose(t);
  drawFish(fp.x, fp.y, fp.ang, fp.mouth, t * 9);
  // the jet and the splash it makes piercing the surface
  drawDroplets(t);
  drawCrown(t);
  drawRingsS(t);
  // surface line
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.lineWidth = 3 * U;
  ctx.beginPath();
  for (let px = 0; px <= W + 24; px += 24) {
    const yy = waterY + Math.sin(px * 0.02 + t * 1.8) * 2.2 * U;
    if (px === 0) ctx.moveTo(px, yy);
    else ctx.lineTo(px, yy);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(24, 76, 86, 0.4)';
  ctx.lineWidth = 2 * U;
  ctx.beginPath();
  for (let px = 0; px <= W + 24; px += 24) {
    const yy = waterY + 4 * U + Math.sin(px * 0.02 + t * 1.8 + 0.6) * 2.2 * U;
    if (px === 0) ctx.moveTo(px, yy);
    else ctx.lineTo(px, yy);
  }
  ctx.stroke();
  // the bent sight line
  drawSightLine(t);
  // the insect
  flyPose(t);
  if (fl.on) drawFly(fl.x, fl.y, fl.rot, fl.buzz, fl.fold, fl.scale);
  // leaf impact ticks, catch burst and rings
  drawImpact(t);
  drawCatch(t);
  updateChip(t);
}

layout();
new ResizeObserver(layout).observe(hero);

let t0 = -1;
function frame(now) {
  if (t0 < 0) t0 = now;
  render((now - t0) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
