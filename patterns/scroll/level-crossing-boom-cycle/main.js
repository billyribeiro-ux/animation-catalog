/**
 * Level crossing boom cycle — a night crossing run by the scroll.
 *
 * The scene is a fixed canvas redrawn every frame as a pure function of scroll progress
 * (plus a wall-clock phase for the alternating red lamps). The booms stand up while the
 * lamps start flashing and cars queue at the line; the striped barriers lower and a
 * freight train strobes diagonally down through the road; the booms lift again and the
 * waiting traffic breathes out across the crossing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 700; // height of the scroll track, in viewports (set in CSS too)
const BOOM_DOWN = [0.14, 0.44]; // progress window in which the booms lower
const BOOM_UP = [0.8, 0.97]; // progress window in which the booms rise again
const CAR_RELEASE = 0.84; // the queue starts moving
const FLASH_PERIOD = 0.7; // seconds per lamp alternation
const TRAIN_KEYS = [[0.38, -0.3], [0.5, 0.8], [0.66, 1.9], [0.74, 2.75]]; // loco nose x, fraction of W
const RAIL_P0 = { x: -0.05, y: 0.36 }; // rail line start, fractions
const RAIL_P1 = { x: 1.05, y: 0.95 }; // rail line end
const ROAD = { top: 0.7, bottom: 0.835 }; // road band, fractions of the height
const CROSSING = { left: 0.56, right: 0.87 }; // crossing panels, fractions of the width
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');
const chapters = [...document.querySelectorAll('[data-caption]')];
const statusEl = document.querySelector('[data-status]');
const readout = document.querySelector('[data-readout]');

let W = 2;
let H = 2;
let DPR = 1;

function resize() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
}
window.addEventListener('resize', resize);
resize();

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const frac = (x) => x - Math.floor(x);

const RAIL_DX = (RAIL_P1.x - RAIL_P0.x) * W;
const RAIL_DY = (RAIL_P1.y - RAIL_P0.y) * H;
const RAIL_LEN = Math.hypot(RAIL_DX, RAIL_DY) || 1;
const RAIL_NX = -RAIL_DY / RAIL_LEN;
const RAIL_NY = RAIL_DX / RAIL_LEN;
const RAIL_ANG = Math.atan2(RAIL_DY, RAIL_DX);

function lineY(x) {
  return RAIL_P0.y * H + ((x + RAIL_P0.x * W) / RAIL_DX) * RAIL_DY;
}
function xAtY(y) {
  return RAIL_P0.x * W + ((y - RAIL_P0.y * H) / RAIL_DY) * RAIL_DX;
}

function trainHead(p) {
  if (p <= TRAIN_KEYS[0][0]) return TRAIN_KEYS[0][1] * W;
  for (let i = 0; i < TRAIN_KEYS.length - 1; i++) {
    const pa = TRAIN_KEYS[i][0];
    const pb = TRAIN_KEYS[i + 1][0];
    if (p <= pb) {
      const va = TRAIN_KEYS[i][1];
      const vb = TRAIN_KEYS[i + 1][1];
      return (va + ((p - pa) / (pb - pa)) * (vb - va)) * W;
    }
  }
  return TRAIN_KEYS[TRAIN_KEYS.length - 1][1] * W;
}

function glow(x, y, r, rgb, alpha) {
  if (alpha <= 0.02) return;
  const g = ctx.createRadialGradient(x, y, 1, x, y, r);
  g.addColorStop(0, 'rgba(' + rgb + ',' + alpha.toFixed(3) + ')');
  g.addColorStop(1, 'rgba(' + rgb + ',0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function drawSky(u) {
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.42);
  sky.addColorStop(0, '#0b1124');
  sky.addColorStop(0.7, '#1d2a4d');
  sky.addColorStop(1, '#33395e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H * 0.42);
  // stars
  for (let i = 0; i < 70; i++) {
    const sx = frac(i * 0.61803) * W;
    const sy = frac(i * 0.38197) * H * 0.3;
    ctx.beginPath();
    ctx.arc(sx, sy, 1 * u, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(220,228,250,' + (0.25 + frac(i * 0.77) * 0.4).toFixed(2) + ')';
    ctx.fill();
  }
  // moon
  const mx = W * 0.8;
  const my = H * 0.14;
  glow(mx, my, 90 * u, '228,226,214', 0.22);
  ctx.beginPath();
  ctx.arc(mx, my, 24 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#e4e0d2';
  ctx.fill();
  ctx.fillStyle = 'rgba(160,155,140,0.5)';
  ctx.beginPath();
  ctx.arc(mx - 8 * u, my - 4 * u, 5 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(mx + 6 * u, my + 7 * u, 3.5 * u, 0, Math.PI * 2);
  ctx.fill();
}

function drawLand(u) {
  // ground
  const ground = ctx.createLinearGradient(0, H * 0.4, 0, H * 0.7);
  ground.addColorStop(0, '#182240');
  ground.addColorStop(1, '#0e1428');
  ctx.fillStyle = ground;
  ctx.fillRect(0, H * 0.4, W, H * 0.3);
  // hills on the horizon
  ctx.fillStyle = '#121a36';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.4);
  for (let x = 0; x <= W + 16; x += 16) {
    const y = H * 0.33 + H * 0.035 * Math.sin((x / W) * Math.PI * 3.3 + 1.4);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H * 0.4);
  ctx.closePath();
  ctx.fill();
  // signal box on the ground, upper left of the line
  const hx = W * 0.33;
  const hb = H * 0.44;
  const hw = W * 0.085;
  const hh = H * 0.085;
  ctx.fillStyle = '#141b38';
  ctx.fillRect(hx - hw / 2, hb - hh, hw, hh);
  ctx.fillStyle = '#0e142c';
  ctx.beginPath();
  ctx.moveTo(hx - hw / 2 - 6 * u, hb - hh);
  ctx.lineTo(hx, hb - hh - 16 * u);
  ctx.lineTo(hx + hw / 2 + 6 * u, hb - hh);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,214,140,0.9)';
  ctx.fillRect(hx - hw / 2 + 10 * u, hb - hh + 14 * u, 20 * u, 16 * u);
  ctx.fillRect(hx + hw / 2 - 34 * u, hb - hh + 14 * u, 20 * u, 16 * u);
  ctx.fillStyle = '#0e142c';
  ctx.fillRect(hx + hw / 2 - 8 * u, hb - hh - 30 * u, 8 * u, 16 * u);
}

function drawRoad(u) {
  const top = H * ROAD.top;
  const bot = H * ROAD.bottom;
  const grd = ctx.createLinearGradient(0, top, 0, bot);
  grd.addColorStop(0, '#262d4a');
  grd.addColorStop(1, '#1e2440');
  ctx.fillStyle = grd;
  ctx.fillRect(0, top, W, bot - top);
  ctx.fillStyle = 'rgba(160,170,205,0.35)';
  ctx.fillRect(0, top, W, 2 * u);
  ctx.fillRect(0, bot - 2 * u, W, 2 * u);
  // centre dashes, broken across the crossing
  ctx.fillStyle = 'rgba(235,238,250,0.3)';
  for (let x = 10; x < W; x += 60 * u) {
    if (x > W * CROSSING.left - 40 * u && x < W * CROSSING.right + 20 * u) continue;
    ctx.fillRect(x, (top + bot) / 2 - 1.5 * u, 30 * u, 3 * u);
  }
  // crossing panels
  const cx0 = W * CROSSING.left;
  const cx1 = W * CROSSING.right;
  ctx.fillStyle = '#2e3654';
  ctx.fillRect(cx0, top, cx1 - cx0, bot - top);
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx0, top, cx1 - cx0, bot - top);
  ctx.clip();
  ctx.strokeStyle = 'rgba(220,228,250,0.28)';
  ctx.lineWidth = 3 * u;
  for (let x = cx0 - (bot - top); x < cx1; x += 22 * u) {
    ctx.beginPath();
    ctx.moveTo(x, bot);
    ctx.lineTo(x + (bot - top), top);
    ctx.stroke();
  }
  ctx.restore();
  // stop line for the queue
  ctx.fillStyle = 'rgba(235,238,250,0.55)';
  ctx.fillRect(W * 0.535, top + 2 * u, 5 * u, bot - top - 4 * u);
  // verge
  ctx.fillStyle = '#0b1124';
  ctx.fillRect(0, bot, W, H - bot);
  ctx.strokeStyle = 'rgba(30,42,74,0.9)';
  ctx.lineWidth = 1.6;
  for (let x = 20; x < W; x += 38 * u) {
    ctx.beginPath();
    ctx.moveTo(x, H * 0.98);
    ctx.quadraticCurveTo(x + 4 * u, H * 0.94, x + 9 * u, H * 0.955);
    ctx.stroke();
  }
}

function drawRail(u) {
  const top = H * ROAD.top;
  const bot = H * ROAD.bottom;
  const p0x = RAIL_P0.x * W;
  const p0y = RAIL_P0.y * H;
  const p1x = RAIL_P1.x * W;
  const p1y = RAIL_P1.y * H;
  const xr0 = xAtY(top);
  const xr1 = xAtY(bot);
  const off = 5.5 * u;
  // ballast off the road
  ctx.strokeStyle = '#171e36';
  ctx.lineWidth = 15 * u;
  ctx.beginPath();
  ctx.moveTo(p0x, p0y);
  ctx.lineTo(xr0, top);
  ctx.moveTo(xr1, bot);
  ctx.lineTo(p1x, p1y);
  ctx.stroke();
  // sleepers off the road
  ctx.strokeStyle = '#0e1430';
  ctx.lineWidth = 3.5 * u;
  for (let t = 0.02; t < 1; t += 0.03) {
    const sx = p0x + RAIL_DX * t;
    const sy = p0y + RAIL_DY * t;
    if (sy > top - 6 * u && sy < bot + 6 * u) continue;
    ctx.beginPath();
    ctx.moveTo(sx - RAIL_NX * 10 * u, sy - RAIL_NY * 10 * u);
    ctx.lineTo(sx + RAIL_NX * 10 * u, sy + RAIL_NY * 10 * u);
    ctx.stroke();
  }
  // dark base then the two moonlit rails, full length
  ctx.strokeStyle = 'rgba(8,12,26,0.6)';
  ctx.lineWidth = 6 * u;
  ctx.beginPath();
  ctx.moveTo(p0x, p0y);
  ctx.lineTo(p1x, p1y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(185,200,232,0.85)';
  ctx.lineWidth = 2.2 * u;
  [-off, off].forEach((o) => {
    ctx.beginPath();
    ctx.moveTo(p0x + RAIL_NX * o, p0y + RAIL_NY * o);
    ctx.lineTo(p1x + RAIL_NX * o, p1y + RAIL_NY * o);
    ctx.stroke();
  });
}

function drawStreetLamp(u) {
  const px = W * 0.5;
  const baseY = H * ROAD.top + 2 * u;
  const topY = H * 0.52;
  ctx.fillStyle = '#0d1226';
  ctx.fillRect(px - 2 * u, topY, 4 * u, baseY - topY);
  ctx.fillRect(px, topY, 22 * u, 4 * u);
  const hx = px + 22 * u;
  const hy = topY + 6 * u;
  ctx.beginPath();
  ctx.arc(hx, hy, 6 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd9a0';
  ctx.fill();
  glow(hx, hy, 26 * u, '255,214,140', 0.5);
  // light cone down to the road and a pool on the surface
  const bot = H * ROAD.bottom;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(hx - 46 * u, bot);
  ctx.lineTo(hx + 74 * u, bot);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,214,140,0.07)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(hx + 12 * u, H * 0.772, 62 * u, 10 * u, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,214,140,0.1)';
  ctx.fill();
}

function drawBoomArm(px, py, ang, u) {
  const L = W * 0.135;
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  const nx = -dy;
  const ny = dx;
  // counterweight behind the pivot
  ctx.beginPath();
  ctx.arc(px - dx * 24 * u, py - dy * 24 * u, 9 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#20283f';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // striped arm
  const segs = 7;
  for (let s = 0; s < segs; s++) {
    const t0 = s / segs;
    const t1 = (s + 1) / segs;
    const w = 5 * u;
    ctx.beginPath();
    ctx.moveTo(px + dx * L * t0 + nx * w, py + dy * L * t0 + ny * w);
    ctx.lineTo(px + dx * L * t1 + nx * w, py + dy * L * t1 + ny * w);
    ctx.lineTo(px + dx * L * t1 - nx * w, py + dy * L * t1 - ny * w);
    ctx.lineTo(px + dx * L * t0 - nx * w, py + dy * L * t0 - ny * w);
    ctx.closePath();
    ctx.fillStyle = s % 2 ? '#f2eee2' : '#d4453a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(10,10,18,0.5)';
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(px + dx * L, py + dy * L, 5.5 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#f2eee2';
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,10,18,0.5)';
  ctx.stroke();
  // pivot
  ctx.beginPath();
  ctx.arc(px, py, 7 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#39415c';
  ctx.fill();
}

function drawBoomPost(px, pivotY, baseY, side, phase, bs, u) {
  ctx.fillStyle = '#10162c';
  ctx.fillRect(px - 5 * u, pivotY, 10 * u, baseY - pivotY);
  const bandTop = baseY - 42 * u;
  for (let k = 0; k < 5; k++) {
    ctx.fillStyle = k % 2 ? '#10162c' : '#e8b45a';
    ctx.fillRect(px - 5 * u, bandTop + k * 8.4 * u, 10 * u, 8.4 * u);
  }
  ctx.beginPath();
  ctx.roundRect(px - 11 * u, baseY - 14 * u, 22 * u, 16 * u, 3 * u);
  ctx.fillStyle = '#0c1122';
  ctx.fill();
  // lamp housing with the alternating reds
  ctx.beginPath();
  ctx.roundRect(px - 16 * u, pivotY - 26 * u, 32 * u, 18 * u, 5 * u);
  ctx.fillStyle = '#10162c';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const aLit = side === 0 ? phase === 0 : phase === 1;
  const bLit = !aLit;
  drawLamp(px - 8 * u, pivotY - 17 * u, aLit, u);
  drawLamp(px + 8 * u, pivotY - 17 * u, bLit, u);
  const ang = side === 0 ? -(1 - bs) * (80 * Math.PI / 180) : (180 + (1 - bs) * 70) * (Math.PI / 180);
  drawBoomArm(px, pivotY, ang, u);
}

function drawLamp(x, y, lit, u) {
  ctx.beginPath();
  ctx.arc(x, y, 6 * u, 0, Math.PI * 2);
  ctx.fillStyle = lit ? '#ff5348' : '#48201d';
  ctx.fill();
  if (lit) glow(x, y, 55 * u, '255,72,58', 0.42);
}

function wagon(i, wl, u, nowS) {
  const wh = H * 0.075;
  // motion streaks trailing back up the line
  for (let k = 0; k < 3; k++) {
    const len = (36 + ((i * 31 + k * 17) % 50)) * u;
    const sx = -wl / 2 - 12 * u - k * 16 * u;
    const sy = -wh * (0.3 + k * 0.28);
    ctx.fillStyle = 'rgba(210,220,245,0.1)';
    ctx.fillRect(sx - len, sy, len, 2 * u);
  }
  const kind = i % 3;
  if (kind === 0) {
    ctx.beginPath();
    ctx.roundRect(-wl / 2, -wh, wl, wh - 2 * u, 4 * u);
    ctx.fillStyle = i % 2 ? '#1c2440' : '#232c50';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let r = 1; r < 6; r++) {
      const rx = -wl / 2 + (wl * r) / 6;
      ctx.beginPath();
      ctx.moveTo(rx, -wh + 3 * u);
      ctx.lineTo(rx, -2 * u);
      ctx.stroke();
    }
  } else if (kind === 1) {
    ctx.fillStyle = '#141a30';
    ctx.fillRect(-wl / 2, -wh * 0.22, wl, wh * 0.18);
    ctx.beginPath();
    ctx.roundRect(-wl / 2, -wh * 0.74, wl, wh * 0.6, wh * 0.3);
    ctx.fillStyle = '#26304f';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -wh * 0.74, wh * 0.14, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = '#1c2440';
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(-wl / 2, -wh);
    ctx.lineTo(wl / 2, -wh);
    ctx.lineTo(wl / 2 - 8 * u, -2 * u);
    ctx.lineTo(-wl / 2 + 8 * u, -2 * u);
    ctx.closePath();
    ctx.fillStyle = '#1a2238';
    ctx.fill();
    ctx.fillStyle = '#11182c';
    for (let b = 0; b < 4; b++) {
      ctx.beginPath();
      ctx.arc(-wl / 2 + wl * (0.16 + b * 0.22), -wh, 7 * u, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
    }
  }
  // strobing shimmer
  const a = 0.05 + 0.05 * Math.sin(nowS * 14 + i * 2.1);
  ctx.fillStyle = 'rgba(190,205,255,' + a.toFixed(3) + ')';
  ctx.fillRect(-wl / 2, -wh, wl, wh - 2 * u);
  // wheels on the rail
  [-0.36, 0.36].forEach((fxr) => {
    ctx.beginPath();
    ctx.arc(wl * fxr, 0, 8 * u, 0, Math.PI * 2);
    ctx.fillStyle = '#0a0e1a';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(wl * fxr, 0, 2.5 * u, 0, Math.PI * 2);
    ctx.fillStyle = '#39415c';
    ctx.fill();
  });
}

function loco(LL, u) {
  const wh = H * 0.085;
  // headlight beam down the line
  ctx.beginPath();
  ctx.moveTo(LL / 2, -wh * 0.35);
  ctx.lineTo(LL / 2 + W * 0.16, -wh * 0.75);
  ctx.lineTo(LL / 2 + W * 0.16, -wh * 0.02);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,220,150,0.15)';
  ctx.fill();
  // body
  ctx.beginPath();
  ctx.roundRect(-LL / 2, -wh, LL, wh - 2 * u, 5 * u);
  ctx.fillStyle = '#28314f';
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,14,28,0.7)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // nose grille
  ctx.strokeStyle = 'rgba(12,16,30,0.8)';
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.moveTo(LL / 2 - 16 * u, -wh * 0.8 + k * 7 * u);
    ctx.lineTo(LL / 2 - 4 * u, -wh * 0.8 + k * 7 * u);
    ctx.stroke();
  }
  // cab band with lit windows
  ctx.fillStyle = '#1e2640';
  ctx.fillRect(-LL * 0.18, -wh - 8 * u, LL * 0.34, 10 * u);
  ctx.fillStyle = 'rgba(255,216,150,0.9)';
  ctx.fillRect(-LL * 0.14, -wh - 6 * u, LL * 0.09, 6 * u);
  ctx.fillRect(LL * 0.02, -wh - 6 * u, LL * 0.09, 6 * u);
  ctx.fillStyle = 'rgba(255,216,150,0.75)';
  ctx.fillRect(LL * 0.16, -wh * 0.72, LL * 0.1, wh * 0.3);
  // wheels
  [-0.32, 0, 0.32].forEach((fxr) => {
    ctx.beginPath();
    ctx.arc(LL * fxr, 0, 9 * u, 0, Math.PI * 2);
    ctx.fillStyle = '#0a0e1a';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(LL * fxr, 0, 3 * u, 0, Math.PI * 2);
    ctx.fillStyle = '#4a3d22';
    ctx.fill();
  });
  // headlight and buffers
  ctx.beginPath();
  ctx.arc(LL / 2 - 4 * u, -wh * 0.35, 4.5 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#ffe9c0';
  ctx.fill();
  glow(LL / 2, -wh * 0.35, 22 * u, '255,224,160', 0.5);
  ctx.fillStyle = '#ff5040';
  ctx.beginPath();
  ctx.arc(-LL / 2 + 4 * u, -wh * 0.3, 2.5 * u, 0, Math.PI * 2);
  ctx.fill();
}

function drawTrain(p, u, nowS) {
  const head = trainHead(p);
  const LL = W * 0.2;
  const g = W * 0.012;
  const wp = W * 0.157;
  const wl = W * 0.145;
  for (let i = 7; i >= 0; i--) {
    const front = head - LL - g - i * wp;
    const cx = front - wl / 2;
    if (cx < -W * 0.35 || cx > W * 1.35) continue;
    const cy = lineY(cx);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(RAIL_ANG);
    wagon(i, wl, u, nowS);
    ctx.restore();
  }
  const lcx = head - LL / 2;
  if (lcx > -W * 0.35 && lcx < W * 1.35) {
    const cy = lineY(lcx);
    ctx.save();
    ctx.translate(lcx, cy);
    ctx.rotate(RAIL_ANG);
    loco(LL, u);
    ctx.restore();
  }
}

const CAR_COLORS = [
  ['#7a4a3a', '#5e382c'],
  ['#3d5a68', '#2c4550'],
  ['#555f7a', '#404a62'],
];

function drawCar(frontX, colors, release, u) {
  const L = W * 0.135;
  const x0 = frontX - L;
  const bodyY = H * 0.715;
  const bodyH = H * 0.052;
  const beamY = bodyY + bodyH * 0.55;
  if (release > 0.02) {
    for (let k = 0; k < 2; k++) {
      const len = (46 + k * 30) * u;
      const sy = bodyY + 8 * u + k * 16 * u;
      ctx.fillStyle = 'rgba(210,220,245,' + (0.09 * release).toFixed(3) + ')';
      ctx.fillRect(x0 - 8 * u - len, sy, len, 2 * u);
    }
  }
  // headlight beam
  ctx.beginPath();
  ctx.moveTo(frontX - 2, beamY);
  ctx.lineTo(frontX + W * 0.11, beamY - 14 * u);
  ctx.lineTo(frontX + W * 0.11, beamY + 16 * u);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,220,150,0.11)';
  ctx.fill();
  // body and cabin
  ctx.beginPath();
  ctx.roundRect(x0, bodyY, L, bodyH, 7 * u);
  ctx.fillStyle = colors[0];
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(x0 + L * 0.18, bodyY - H * 0.028, L * 0.5, H * 0.034, 5 * u);
  ctx.fillStyle = colors[1];
  ctx.fill();
  ctx.fillStyle = 'rgba(230,240,255,0.5)';
  ctx.fillRect(x0 + L * 0.42, bodyY - H * 0.024, 3 * u, H * 0.028);
  // wheels
  [0.28, 0.75].forEach((fxr) => {
    ctx.beginPath();
    ctx.arc(x0 + L * fxr, bodyY + bodyH + 4 * u, 9.5 * u, 0, Math.PI * 2);
    ctx.fillStyle = '#0a0e1c';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x0 + L * fxr, bodyY + bodyH + 4 * u, 3.5 * u, 0, Math.PI * 2);
    ctx.fillStyle = '#2c3350';
    ctx.fill();
  });
  // lights
  ctx.beginPath();
  ctx.arc(frontX - 3 * u, beamY, 3 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#ffe2ae';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x0 + 2 * u, beamY, 2.5 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#ff5040';
  ctx.fill();
}

function draw(p, nowS) {
  const u = Math.min(W / 1280, H / 720);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);

  drawSky(u);
  drawLand(u);
  drawRoad(u);
  drawRail(u);
  drawStreetLamp(u);

  const phase = Math.floor(nowS / FLASH_PERIOD) % 2;
  const bs = smooth(BOOM_DOWN[0], BOOM_DOWN[1], p) * (1 - smooth(BOOM_UP[0], BOOM_UP[1], p));
  // far-side boom first, then the train, then the near-side boom over it
  drawBoomPost(W * 0.545, H * 0.72, H * 0.87, 0, phase, bs, u);
  drawTrain(p, u, nowS);
  drawBoomPost(W * 0.915, H * 0.755, H * 0.885, 1, phase, bs, u);

  const release = smooth(CAR_RELEASE, 1, p);
  const fronts = [0.52, 0.38, 0.24].map((f, i) => lerp(f, [0.88, 0.7, 0.48][i], release));
  fronts.forEach((f, i) => drawCar(f * W, CAR_COLORS[i], release, u));
}

function updateDom(p) {
  const alphas = [
    1 - smooth(0.26, 0.36, p),
    smooth(0.36, 0.46, p) * (1 - smooth(0.7, 0.8, p)),
    smooth(0.78, 0.88, p),
  ];
  chapters.forEach((el, i) => {
    el.style.opacity = alphas[i].toFixed(3);
    el.style.visibility = alphas[i] > 0.02 ? 'visible' : 'hidden';
  });
  const name =
    p < 0.14 ? 'BOOMS UP · WARNING' :
    p < 0.44 ? 'BOOMS LOWERING' :
    p < 0.78 ? 'TRAIN ON CROSSING' :
    p < 0.97 ? 'BOOMS RISING' : 'LINE CLEAR';
  if (statusEl.textContent !== name) statusEl.textContent = name;
  const pct = String(Math.round(p * 100)).padStart(3, '0');
  if (readout.textContent !== pct) readout.textContent = pct;
}

function frame(now) {
  const doc = document.documentElement;
  const max = doc.scrollHeight - window.innerHeight;
  const p = max > 0 ? clamp01(window.scrollY / max) : 0;
  draw(p, now / 1000);
  updateDom(p);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
