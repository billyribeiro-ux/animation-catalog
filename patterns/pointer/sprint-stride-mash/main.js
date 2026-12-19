/**
 * Sprint stride mash — a 100 metres you drive with alternating clicks, left foot then
 * right foot. The cadence the clicks set is the speed the runner runs at: the legs turn
 * at that cadence, the clock, the distance and the trackside boards all come from the
 * same race progress, and a side-on blocks shot cuts to a front-run charge at the gun —
 * stride blur, dust and speed streaks flying — until the sprinter lunges through the
 * finish tape. A pacer holds race pace whenever no clicks arrive, so the race always
 * completes; the first click after the finish resets the blocks.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PANEL_FRAC = 0.34;   // width of the programme column, fraction of the frame
const HORIZON = 0.36;      // horizon line, fraction of the frame height
const CAM_H = 1.6;         // camera height above the track, metres
const CAM_F = 2.28;        // focal length, multiples of the frame height
const CAM_KEYS = [         // camera distance ahead of the runner, by race progress
  [0.0, 6.4], [0.16, 7.5], [0.55, 8.4], [0.8, 7.6], [0.93, 6.6], [1.0, 5.9],
];
const POST_DZ = 7.0;       // camera distance once the celebrate holds
const SET_HOLD = 0.12;     // seconds of reaction between the gun and the drive
const RACE_DRIVE = 1.73;   // wall seconds of driving at pace factor 1
const FINAL_TIME = 9.87;   // race clock shown at the tape
const DRIVE_CADENCE = 3.1; // steps per second out of the blocks
const AUTO_CADENCE = 4.9;  // steps per second the pacer holds
const JOG_CADENCE = 2.3;   // steps per second after the line
const CLICK_PUSH = 0.55;   // cadence one alternating click adds
const GLANCE_PUSH = 0.22;  // cadence a same-foot click adds
const CADENCE_MAX = 6.6;   // cadence ceiling
const COAST_Z = 3.6;       // metres the runner drifts past the line
const COAST_TIME = 1.25;   // seconds of that drift
const LANE_W = 1.22;       // lane width, metres
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const g = canvas.getContext('2d');
const statusEl = document.querySelector('[data-status]');
const clockEl = document.querySelector('[data-clock]');
const distEl = document.querySelector('[data-dist]');
const cadEl = document.querySelector('[data-cad]');
const fillEl = document.querySelector('[data-fill]');
const stampEl = document.querySelector('[data-stamp]');

const C = {
  paper: '#f2ead9', skyTop: '#f8f1e0', skyLow: '#f3ead6',
  ink: '#232941', inkSoft: 'rgba(35, 41, 65, 0.85)',
  trackA: '#b65a31', trackB: '#a94f28', trackDark: '#8e3f1f',
  line: '#f2ead9', grass: '#6e6f45',
  stand: '#5d5646', roof: '#33302a',
  crowd: ['#2e3348', '#b6502c', '#8c845f', '#e8dfc8', '#4a5568'],
  kit: '#232941', kitFar: '#1b2035',
  singlet: '#c8451f', singletFar: '#a83a1a',
  skin: '#c98d62', skinFar: '#ab7449', hair: '#33241c',
  shoe: '#e9dfc6', dust: '#ecdcbc',
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const easeOut = (t) => 1 - (1 - t) ** 3;
let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// --- State ------------------------------------------------------------------------------------
let state = 'set';        // set | race | done
let raceT = 0;            // wall seconds since the gun
let doneT = 0;            // wall seconds since the tape
let p = 0;                // race progress 0..1
let coast = 0;            // metres drifted past the line
let cadence = DRIVE_CADENCE;
let stridePhase = 0;      // stride cycles; each cycle is two steps
let lastStep = -1;
let lastPushSide = 0;
let tSec = 0;
let lastNow = performance.now();

let W = 1, H = 1, panelW = 0, rw = 1, cx = 0, hy = 0, F = 1, dzNear = 1;
let crowdPat = null;
const dust = [];
const frags = [];
const patches = [];
const streaks = [];
for (let i = 0; i < 20; i++) {
  streaks.push({ u: rnd(), v: rnd(), ph: rnd(), sp: 0.5 + rnd(), w: 1.6 + rnd() * 3.2, ln: 0.1 + rnd() * 0.16 });
}

function makeCrowd() {
  const tile = document.createElement('canvas');
  tile.width = 96;
  tile.height = 120;
  const c = tile.getContext('2d');
  c.fillStyle = C.stand;
  c.fillRect(0, 0, 96, 120);
  for (let y = 8; y < 116; y += 12) {
    for (let x = (y / 12) % 2 ? 6 : 12; x < 92; x += 12) {
      if (rnd() < 0.08) continue; // empty seats
      c.globalAlpha = 0.75 + rnd() * 0.25;
      c.fillStyle = C.crowd[Math.floor(rnd() * C.crowd.length)];
      c.beginPath();
      c.arc(x + rnd() * 3, y + rnd() * 3, 2.6, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.globalAlpha = 1;
  return tile;
}

function layout() {
  W = Math.max(320, stage.clientWidth);
  H = Math.max(320, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  panelW = W < 760 ? 0 : Math.round(W * PANEL_FRAC);
  rw = Math.max(1, W - panelW);
  cx = panelW + rw / 2;
  hy = Math.round(H * HORIZON);
  F = CAM_F * H;
  dzNear = (F * CAM_H) / Math.max(1, H - hy);
  crowdPat = g.createPattern(makeCrowd(), 'repeat');
  patches.length = 0;
  for (let i = 0; i < 14; i++) {
    patches.push({ x: panelW + rnd() * rw, y: hy + rnd() * (H - hy), rx: 20 + rnd() * 60, ry: 3 + rnd() * 6 });
  }
}

// --- Projection --------------------------------------------------------------------------------
function project(xw, h, zw, camZ) {
  const dz = camZ - zw;
  if (dz < 0.4) return null;
  const s = F / dz;
  return { x: cx + xw * s, y: hy + (CAM_H - h) * s, s, dz };
}

function dzOf(prog) {
  const keys = CAM_KEYS;
  if (prog <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [k0, d0] = keys[i];
    const [k1, d1] = keys[i + 1];
    if (prog <= k1) return lerp(d0, d1, smooth((prog - k0) / (k1 - k0)));
  }
  return keys[keys.length - 1][1];
}

function quadFill(x1, x2, z1, z2, camZ, fill) {
  const a = project(x1, 0, z1, camZ);
  const b = project(x2, 0, z1, camZ);
  const c = project(x2, 0, z2, camZ);
  const d = project(x1, 0, z2, camZ);
  if (!a || !b || !c || !d) return;
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.lineTo(c.x, c.y);
  g.lineTo(d.x, d.y);
  g.closePath();
  g.fill();
}

function postRect(xw, z, h, wM, camZ, fill) {
  const b = project(xw, 0, z, camZ);
  const t = project(xw, h, z, camZ);
  if (!b || !t) return null;
  const w = Math.max(1.5, wM * b.s);
  g.fillStyle = fill;
  g.fillRect(b.x - w / 2, t.y, w, Math.max(1, b.y - t.y));
  return { base: b, top: t, w };
}

// --- Backdrop ----------------------------------------------------------------------------------
function bunting(x1, y1, x2, y2, sag, count) {
  const mx = (x1 + x2) / 2;
  const my = Math.max(y1, y2) + sag;
  g.strokeStyle = 'rgba(35, 41, 65, 0.5)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(x1, y1);
  g.quadraticCurveTo(mx, my, x2, y2);
  g.stroke();
  for (let i = 1; i < count; i++) {
    const t = i / count;
    const inv = 1 - t;
    const px = inv * inv * x1 + 2 * inv * t * mx + t * t * x2;
    const py = inv * inv * y1 + 2 * inv * t * my + t * t * y2;
    const tx = 2 * inv * (mx - x1) + 2 * t * (x2 - mx);
    const ty = 2 * inv * (my - y1) + 2 * t * (y2 - my);
    const ang = Math.atan2(ty, tx) + Math.sin(tSec * 3 + i * 1.7) * 0.07;
    g.save();
    g.translate(px, py + 4);
    g.rotate(ang + Math.PI / 2);
    g.fillStyle = i % 2 ? C.singlet : C.kit;
    g.fillRect(-5, 0, 10, 15);
    g.restore();
  }
}

function drawStandsFront() {
  g.fillStyle = C.skyTop;
  g.fillRect(panelW, 0, rw, hy + 1);
  const grad = g.createLinearGradient(0, 0, 0, hy);
  grad.addColorStop(0, C.skyTop);
  grad.addColorStop(1, C.skyLow);
  g.fillStyle = grad;
  g.fillRect(panelW, 0, rw, hy + 1);
  bunting(panelW + 12, 14, W - 12, 30, 62, 12);
  const bandH = Math.round(H * 0.3);
  const top = hy - bandH;
  g.fillStyle = crowdPat;
  g.fillRect(panelW, top, rw, bandH - Math.round(H * 0.045));
  g.fillStyle = C.roof;
  g.fillRect(panelW, top, rw, 5);
  g.fillStyle = C.grass;
  g.fillRect(panelW, hy - Math.round(H * 0.045), rw, Math.round(H * 0.045));
}

function drawTrackFront(camZ) {
  const zN = Math.max(0.2, camZ - dzNear * 0.97);
  const zF = Math.max(0.2, camZ - 400);
  quadFill(-90, -4.27, zN, zF, camZ, C.grass);
  quadFill(4.27, 90, zN, zF, camZ, C.grass);
  const edges = [];
  for (let i = -4; i <= 3; i++) edges.push(i * LANE_W + LANE_W / 2);
  for (let i = 0; i < 7; i++) {
    const alt = i < 3 ? (i % 2 ? C.trackA : C.trackB) : i > 3 ? (i % 2 ? C.trackB : C.trackA) : C.trackA;
    quadFill(edges[i], edges[i + 1], zN, zF, camZ, alt);
  }
  for (const e of edges) quadFill(e - 0.028, e + 0.028, zN, zF, camZ, C.line);
  if (camZ > 1.4) quadFill(-4.27, 4.27, 0, 0.3, camZ, 'rgba(242, 234, 217, 0.9)');
  if (camZ > 100.5) quadFill(-4.27, 4.27, 99.84, 100.34, camZ, 'rgba(242, 234, 217, 0.92)');
}

function drawArch(camZ) {
  const pl = postRect(-3.4, 0, 5.4, 0.2, camZ, C.kit);
  const pr = postRect(3.4, 0, 5.4, 0.2, camZ, C.kit);
  if (!pl || !pr) return;
  const s = pl.base.s;
  const h = Math.max(4, 0.85 * s);
  g.fillStyle = C.kit;
  g.fillRect(pl.top.x, pl.top.y, pr.top.x - pl.top.x, h);
  const fs = clamp(0.5 * s, 8, 26);
  if (fs >= 9) {
    g.fillStyle = C.line;
    g.font = `700 ${fs}px "Inter Var", Inter, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('START', (pl.top.x + pr.top.x) / 2, pl.top.y + h / 2 + 1);
  }
}

function drawBoards(camZ) {
  for (let z = 10; z <= 90; z += 10) {
    const dzB = camZ - z;
    if (dzB < dzNear * 0.9 || dzB > 300) continue;
    const base = project(2.62, 0, z, camZ);
    const topP = project(2.62, 1.52, z, camZ);
    const mid = project(2.62, 1.16, z, camZ);
    if (!base || !topP || !mid) continue;
    const s = base.s;
    const bw = 0.85 * s;
    let alpha = 1;
    const marg = 26;
    if (base.x + bw / 2 > W - marg) alpha = clamp((W - marg - (base.x - bw / 2)) / bw, 0, 1);
    if (base.x - bw / 2 < panelW + marg) alpha = Math.min(alpha, clamp((base.x + bw / 2 - panelW - marg) / bw, 0, 1));
    if (alpha <= 0.05) continue;
    g.globalAlpha = alpha;
    g.fillStyle = C.kit;
    g.fillRect(base.x - Math.max(1.5, 0.05 * s), topP.y, Math.max(3, 0.1 * s), base.y - topP.y);
    g.fillStyle = C.line;
    g.strokeStyle = C.kit;
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(base.x - bw / 2, mid.y - 0.28 * s, bw, 0.56 * s, Math.max(2, 0.06 * s));
    g.fill();
    g.stroke();
    g.fillStyle = C.kit;
    g.font = `800 ${Math.max(10, 0.38 * s)}px "Inter Var", Inter, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(z), base.x, mid.y + 1);
    g.globalAlpha = 1;
  }
}

function drawBlocks(camZ) {
  const z = 0.35;
  const base = project(0, 0, z, camZ);
  if (!base || base.dz < 1.2) return;
  const s = base.s;
  g.fillStyle = C.kit;
  g.fillRect(base.x - 0.3 * s, base.y - 0.05 * s, 0.95 * s, 0.05 * s);
  for (const [off, hh] of [[-0.22, 0.19], [0.52, 0.16]]) {
    const bx = base.x + off * s;
    g.beginPath();
    g.moveTo(bx, base.y);
    g.lineTo(bx + 0.2 * s, base.y);
    g.lineTo(bx + 0.14 * s, base.y - hh * s);
    g.lineTo(bx + 0.02 * s, base.y - hh * s);
    g.closePath();
    g.fillStyle = C.kit;
    g.fill();
    g.strokeStyle = C.line;
    g.lineWidth = Math.max(1, 0.015 * s);
    g.beginPath();
    g.moveTo(bx + 0.02 * s, base.y - hh * s);
    g.lineTo(bx + 0.14 * s, base.y - hh * s);
    g.stroke();
  }
}

// --- Tape --------------------------------------------------------------------------------------
function drawTape(camZ, broken) {
  const dzT = camZ - 100;
  if (dzT < 0.9 || dzT > 70) return;
  const pl = postRect(-0.85, 100, 1.5, 0.09, camZ, C.kit);
  const pr = postRect(0.85, 100, 1.5, 0.09, camZ, C.kit);
  if (!pl || !pr) return;
  const tl = project(-0.85, 1.34, 100, camZ);
  const tr = project(0.85, 1.34, 100, camZ);
  if (!tl || !tr) return;
  const s = tl.s;
  const stroke = (path) => {
    g.strokeStyle = C.line;
    g.lineWidth = Math.max(2.5, 0.06 * s);
    g.stroke(path);
    g.save();
    g.setLineDash([Math.max(4, 0.2 * s), Math.max(3, 0.14 * s)]);
    g.strokeStyle = C.singlet;
    g.lineWidth = Math.max(1.5, 0.024 * s);
    g.stroke(path);
    g.restore();
  };
  const ribbon = new Path2D();
  if (!broken) {
    const midY = Math.max(tl.y, tr.y) + 0.1 * s;
    ribbon.moveTo(tl.x, tl.y);
    ribbon.quadraticCurveTo((tl.x + tr.x) / 2, midY, tr.x, tr.y);
  } else {
    const f = Math.exp(-doneT * 1.6);
    for (const [pt, inward] of [[tl, 1], [tr, -1]]) {
      const ex = pt.x + inward * (0.55 + 0.3 * f) * s + Math.sin(tSec * 9 + inward) * 9 * f;
      const ey = pt.y + (0.85 + 0.25 * Math.sin(tSec * 5.5 * inward + 1) * f) * s;
      ribbon.moveTo(pt.x, pt.y);
      ribbon.quadraticCurveTo(pt.x + inward * 0.1 * s, pt.y + 0.45 * s, ex, ey);
      ribbon.moveTo(pt.x + Math.cos(tSec * 2) * 2, pt.y);
      ribbon.lineTo(pt.x - inward * 0.16 * s, pt.y + 0.1 * s);
    }
  }
  stroke(ribbon);
}

// --- Runner ------------------------------------------------------------------------------------
function capsule(x1, y1, x2, y2, wM, S, gx, gy, fill) {
  const ax = gx + x1 * S;
  const ay = gy - y1 * S;
  const bx = gx + x2 * S;
  const by = gy - y2 * S;
  const r = Math.max(1.2, (wM * S) / 2);
  const ang = Math.atan2(by - ay, bx - ax);
  g.fillStyle = fill;
  g.beginPath();
  g.arc(ax, ay, r, ang + Math.PI / 2, ang - Math.PI / 2);
  g.arc(bx, by, r, ang - Math.PI / 2, ang + Math.PI / 2);
  g.closePath();
  g.fill();
  if (r > 6) {
    g.strokeStyle = 'rgba(35, 41, 65, 0.4)';
    g.lineWidth = Math.max(1.2, 0.006 * S);
    g.stroke();
  }
}

function knee2(ax, ay, bx, by, l1, l2, bend) {
  let dx = bx - ax;
  let dy = by - ay;
  let d = Math.hypot(dx, dy);
  const maxD = l1 + l2 - 0.002;
  if (d > maxD) {
    const sc = maxD / (d || 1);
    dx *= sc;
    dy *= sc;
    d = maxD;
  }
  if (d < Math.abs(l1 - l2) + 0.002) d = Math.abs(l1 - l2) + 0.002;
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const mx = ax + (dx * a) / d;
  const my = ay + (dy * a) / d;
  return [mx + ((bend * -dy) / d) * h, my + ((bend * dx) / d) * h];
}

function gaitFoot(lp) {
  if (lp < 0.36) {
    const k = lp / 0.36;
    return [0.18 - 0.38 * k, 0.015 * (1 - 0.5 * k)];
  }
  if (lp < 0.5) {
    const k = (lp - 0.36) / 0.14;
    return [-0.2 - 0.06 * k, 0.02 + 0.46 * k];
  }
  if (lp < 0.72) {
    const k = (lp - 0.5) / 0.22;
    return [-0.26 + 0.18 * k, 0.48 + 0.37 * Math.sin(k * Math.PI * 0.9)];
  }
  if (lp < 0.88) {
    const k = (lp - 0.72) / 0.16;
    return [-0.08 + 0.18 * k, 0.85 - 0.41 * k];
  }
  const k = (lp - 0.88) / 0.12;
  return [0.1 + 0.1 * k, 0.44 - 0.42 * k];
}

function drawLeg(S, gx, gy, side, hipX, hipY, footX, footY, kit, skin, shoe, alpha) {
  if (alpha !== undefined) g.globalAlpha = alpha;
  const kx = knee2(hipX, hipY, footX, Math.max(0.02, footY), 0.46, 0.45, side * 0.3);
  capsule(hipX, hipY, hipX * 0.5 + kx[0] * 0.5, hipY * 0.5 + kx[1] * 0.5, 0.17, S, gx, gy, kit);
  capsule(hipX * 0.5 + kx[0] * 0.5, hipY * 0.5 + kx[1] * 0.5, kx[0], kx[1], 0.13, S, gx, gy, skin);
  capsule(kx[0], kx[1], footX, Math.max(0.02, footY), 0.09, S, gx, gy, skin);
  const tilt = footY > 0.3 && footX < -0.05 ? -0.9 * side : footY > 0.3 ? 0.4 : -0.12;
  const tx = footX + Math.cos(tilt) * 0.13;
  const ty = Math.max(0.03, footY + Math.sin(tilt) * 0.13);
  capsule(footX, Math.max(0.035, footY), tx, ty, 0.1, S, gx, gy, shoe);
  if (alpha !== undefined) g.globalAlpha = 1;
  return kx;
}

function drawRunnerFront(camZ, zR) {
  const dzR = Math.max(0.8, camZ - zR);
  const S = F / dzR;
  const gx = cx;
  const gy = hy + S * CAM_H;

  const lunge = state === 'done' ? Math.max(0, 0.9 - doneT * 3) : clamp((p - 0.9) / 0.1, 0, 1);
  const celeb = state === 'done' ? clamp(doneT / 0.42, 0, 1) : 0;
  const drive = clamp((0.24 - p) / 0.24, 0, 1);
  const lean = 0.14 + drive * 0.3 + lunge * 0.42 - celeb * 0.12;
  const bob = Math.sin(stridePhase * Math.PI * 4) * 0.035 * (1 - lunge * 0.7);

  // shadow
  g.globalAlpha = 0.16;
  g.fillStyle = C.ink;
  g.beginPath();
  g.ellipse(gx, gy + 0.02 * S, 0.52 * S, 0.1 * S, 0, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;

  const hipY = 0.96 - bob - lean * 0.1 - lunge * 0.14;
  const shY = hipY + 0.5 - lean * 0.16;
  const sw = 0.22 + lunge * 0.05 + drive * 0.03;
  const headY = shY + 0.24 - lunge * 0.08;
  const sprintBlur = cadence > 4.3 && state === 'race';

  for (const side of [-1, 1]) {
    const far = side === -1;
    const kit = far ? C.kitFar : C.kit;
    const skin = far ? C.skinFar : C.skin;
    const shoe = far ? '#cfc4a5' : C.shoe;
    // far arm behind everything of its side
    const ap = (stridePhase + 0.5 + (side > 0 ? 0 : 0.5)) % 1;
    const swg = Math.sin(ap * Math.PI * 2) * 0.5 + 0.5;
    let hx = side * lerp(0.05, 0.17, swg);
    let hyv = lerp(0.88, 1.22, swg);
    hx = lerp(hx, side * 0.3, lunge * (side > 0 ? 0.9 : 0.7));
    hyv = lerp(hyv, 0.74, lunge);
    if (celeb > 0) {
      hx = lerp(hx, side * 0.36, celeb);
      hyv = lerp(hyv, 1.82 + Math.sin(tSec * 6.5) * 0.06, celeb);
    }
    const shx = side * sw * 0.92;
    const el = knee2(shx, shY - 0.02, hx, hyv, 0.3, 0.28, side * 0.5);
    const arm = (fillA, fillB) => {
      capsule(shx, shY - 0.02, el[0], el[1], 0.11, S, gx, gy, fillA);
      capsule(el[0], el[1], hx, hyv, 0.075, S, gx, gy, fillB);
      g.fillStyle = fillB;
      g.beginPath();
      g.arc(gx + hx * S, gy - hyv * S, Math.max(1.5, 0.05 * S), 0, Math.PI * 2);
      g.fill();
    };
    const leg = (fillK, fillS, fillSh, a) => {
      const lp = (stridePhase + (side > 0 ? 0 : 0.5)) % 1;
      let [fx0, fy0] = gaitFoot(lp);
      let fxs = side * (0.04 + fx0 * 0.55);
      if (lunge > 0) {
        const tx = side > 0 ? 0.22 : -0.24;
        const ty = side > 0 ? 0.03 : 0.38;
        fxs = lerp(fxs, tx, lunge);
        fy0 = lerp(fy0, ty, lunge);
      }
      return drawLeg(S, gx, gy, side, side * 0.1, hipY, fxs, fy0, fillK, fillS, fillSh, a);
    };

    if (far) {
      if (sprintBlur) legGhost(S, gx, gy, side, hipY, 0.5);
      arm(C.kitFar, C.skinFar);
      leg(C.kitFar, C.skinFar, '#cfc4a5');
    } else {
      // torso, bib, head before the near limbs
      capsule(-0.11, hipY + 0.02, 0.11, hipY + 0.02, 0.26, S, gx, gy, C.kit); // shorts
      capsule(0, hipY + 0.06, 0, shY - 0.06, 0.32, S, gx, gy, C.singlet); // torso
      g.save();
      g.translate(gx, gy - ((hipY + shY) / 2 + 0.06) * S);
      g.rotate(lean * 0.45);
      g.fillStyle = C.line;
      g.strokeStyle = C.ink;
      g.lineWidth = Math.max(1.2, 0.006 * S);
      g.beginPath();
      g.roundRect(-0.105 * S, -0.08 * S, 0.21 * S, 0.16 * S, 0.02 * S);
      g.fill();
      g.stroke();
      g.fillStyle = C.ink;
      g.font = `800 ${Math.max(9, 0.115 * S)}px "Inter Var", Inter, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('4', 0, 0.01 * S);
      g.restore();
      capsule(0, shY - 0.04, 0, shY + 0.08, 0.1, S, gx, gy, C.skin); // neck
      g.fillStyle = C.hair;
      g.beginPath();
      g.arc(gx - 0.012 * S, gy - (headY + 0.012) * S, Math.max(2, 0.137 * S), 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(35, 41, 65, 0.4)';
      g.lineWidth = Math.max(1.2, 0.006 * S);
      g.stroke();
      g.fillStyle = C.skin;
      g.beginPath();
      g.arc(gx + 0.014 * S, gy - (headY - 0.008) * S, Math.max(2, 0.13 * S), 0, Math.PI * 2);
      g.fill();
      g.stroke();
      if (sprintBlur) legGhost(S, gx, gy, side, hipY, 0);
      leg(C.kit, C.skin, C.shoe);
      arm(C.kit, C.skin);
    }
  }
}

function legGhost(S, gx, gy, side, hipY, phaseOff) {
  // motion smear of the swinging shin and shoe only, kept off the torso and arms
  const lp = (stridePhase + phaseOff + (side > 0 ? 0 : 0.5)) % 1;
  for (const [off, al] of [[0.05, 0.18], [0.1, 0.1]]) {
    const lp2 = (lp - off + 1) % 1;
    const [fx0, fy0] = gaitFoot(lp2);
    const footX = side * (0.04 + fx0 * 0.55);
    const knee = knee2(side * 0.1, hipY, footX, Math.max(0.02, fy0), 0.46, 0.45, side * 0.3);
    g.globalAlpha = al;
    capsule(knee[0], knee[1], footX, Math.max(0.02, fy0), 0.09, S, gx, gy, C.ink);
    capsule(footX, Math.max(0.035, fy0), footX + 0.12, Math.max(0.05, fy0 - 0.02), 0.1, S, gx, gy, C.ink);
    g.globalAlpha = 1;
  }
}

function drawRunnerSide() {
  const S = H * 0.6;
  const gy = Math.round(H * 0.855);
  const gx = panelW + rw * 0.42;
  const br = Math.sin(tSec * 2.2) * 0.014;

  g.globalAlpha = 0.16;
  g.fillStyle = C.ink;
  g.beginPath();
  g.ellipse(gx + 0.1 * S, gy + 5, 0.62 * S, 0.075 * S, 0, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;

  // blocks behind the start line, under the feet
  g.fillStyle = C.kit;
  g.fillRect(gx - 0.55 * S, gy - 0.045 * S, 0.95 * S, 0.045 * S);
  for (const [off, hh] of [[-0.46, 0.17], [0.16, 0.15]]) {
    g.beginPath();
    g.moveTo(gx + off * S, gy);
    g.lineTo(gx + (off + 0.2) * S, gy);
    g.lineTo(gx + (off + 0.14) * S, gy - hh * S);
    g.lineTo(gx + (off + 0.02) * S, gy - hh * S);
    g.closePath();
    g.fillStyle = C.kit;
    g.fill();
    g.strokeStyle = C.line;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(gx + (off + 0.02) * S, gy - hh * S);
    g.lineTo(gx + (off + 0.14) * S, gy - hh * S);
    g.stroke();
  }

  const P = (x, y) => [gx + x * S, gy - y * S];
  const limb = (a, b, w, fill) => capsule(a[0], a[1], b[0], b[1], w, S, gx, gy, fill);
  const pt = (x, y) => [x, y];

  const shoulder = pt(0.3, 0.58 + br);
  const hip = pt(0, 0.44);
  const head = pt(0.47, 0.67 + br);

  // far arm and far leg, shaded
  limb(shoulder, pt(0.43, 0.3), 0.1, C.kitFar);
  limb(pt(0.43, 0.3), pt(0.48, 0.015), 0.07, C.skinFar);
  limb(hip, pt(-0.08, 0.13), 0.16, C.kitFar);
  limb(pt(-0.08, 0.13), pt(-0.32, 0.17), 0.1, C.skinFar);
  capsule(-0.32, 0.17, -0.17, 0.175, 0.1, S, gx, gy, '#cfc4a5');

  // torso, shorts, front leg
  limb(hip, pt(-0.04, 0.42), 0.3, C.kit); // shorts
  limb(hip, shoulder, 0.24, C.singlet); // torso, a rounded back
  limb(hip, pt(0.14, 0.26), 0.16, C.skin);
  limb(pt(0.14, 0.26), pt(0.24, 0.15), 0.095, C.skin);
  capsule(0.24, 0.15, 0.39, 0.162, 0.1, S, gx, gy, C.shoe);

  // head, tucked low and clearly clear of the shoulders
  const hx0 = gx + (head[0] - 0.022) * S;
  const hy0 = gy - (head[1] + 0.01) * S;
  const hx1 = gx + (head[0] + 0.012) * S;
  const hy1 = gy - (head[1] - 0.012) * S;
  g.fillStyle = C.hair;
  g.beginPath();
  g.arc(hx0, hy0, 0.128 * S, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = C.skin;
  g.beginPath();
  g.arc(hx1, hy1, 0.118 * S, 0, Math.PI * 2);
  g.fill();

  // near arm to the ground
  limb(shoulder, pt(0.43, 0.3), 0.1, C.kit);
  limb(pt(0.43, 0.3), pt(0.49, 0.01), 0.07, C.skin);
}

// --- Particles ---------------------------------------------------------------------------------
function puff(x, y, n, spread) {
  for (let i = 0; i < n; i++) {
    dust.push({
      x: x + (rnd() - 0.5) * 14,
      y: y - rnd() * 6,
      vx: (rnd() - 0.5) * 2 * spread,
      vy: -(15 + rnd() * 65),
      r: 4 + rnd() * 8,
      age: 0,
      life: 0.5 + rnd() * 0.2,
    });
  }
}

function drawDust() {
  for (const d of dust) {
    const k = 1 - d.age / d.life;
    g.globalAlpha = 0.7 * k;
    g.fillStyle = C.dust;
    g.beginPath();
    g.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 0.85 * k;
    g.beginPath();
    g.arc(d.x, d.y, d.r * 0.45, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
}

function drawFrags() {
  for (const f of frags) {
    const k = 1 - f.age / f.life;
    g.save();
    g.translate(f.x, f.y);
    g.rotate(f.rot);
    g.globalAlpha = 0.9 * k;
    g.strokeStyle = C.line;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(-f.len / 2, 0);
    g.quadraticCurveTo(0, -5, f.len / 2, 0);
    g.stroke();
    g.restore();
  }
  g.globalAlpha = 1;
}

// distance from a point inside the box to its edge along (ux, uy)
function boxExit(px, py, ux, uy, b) {
  let t = Infinity;
  if (ux !== 0) t = Math.min(t, ((ux > 0 ? b.x1 : b.x0) - px) / ux);
  if (uy !== 0) t = Math.min(t, ((uy > 0 ? b.y1 : b.y0) - py) / uy);
  return Math.max(0, t);
}

function drawStreaks(intensity, runBox) {
  if (intensity <= 0.03) return;
  const spd = clamp(cadence / AUTO_CADENCE, 0.6, 1.5);
  for (const s of streaks) {
    const x0 = panelW + s.u * rw;
    const y0 = s.v * H;
    if (runBox && x0 > runBox.x0 && x0 < runBox.x1 && y0 > runBox.y0 && y0 < runBox.y1) continue;
    const dx = cx - x0;
    const dy = hy - y0;
    const d = Math.hypot(dx, dy) || 1;
    const prog = (s.ph + tSec * s.sp * spd * 0.55) % 1;
    let r0 = (0.1 + prog * 0.9) * d;
    let r1 = Math.min(d * 1.05, r0 + s.ln * d * (0.4 + prog));
    if (runBox) {
      // a streak never reaches the runner: its far end stops where its line would enter his box
      const limit = d - boxExit(cx, hy, -dx / d, -dy / d, runBox) - 8;
      if (limit <= 0) continue;
      r1 = Math.min(r1, limit);
      r0 = Math.min(r0, Math.max(0, r1 - s.ln * d * 0.6));
    }
    g.strokeStyle = y0 < hy ? `rgba(35, 41, 65, ${0.3 * intensity})` : `rgba(96, 38, 16, ${0.42 * intensity})`;
    g.lineWidth = s.w;
    g.beginPath();
    g.moveTo(x0 + (dx / d) * r0, y0 + (dy / d) * r0);
    g.lineTo(x0 + (dx / d) * r1, y0 + (dy / d) * r1);
    g.stroke();
  }
}

// --- Scene draws -------------------------------------------------------------------------------
function drawSide() {
  const gy = Math.round(H * 0.855);
  g.fillStyle = C.skyLow;
  g.fillRect(panelW, 0, rw, H);
  const grad = g.createLinearGradient(0, 0, 0, gy * 0.6);
  grad.addColorStop(0, C.skyTop);
  grad.addColorStop(1, C.skyLow);
  g.fillStyle = grad;
  g.fillRect(panelW, 0, rw, gy * 0.6);
  bunting(panelW + 16, 18, W - 16, 26, 70, 13);

  const standTop = gy - Math.round(H * 0.33);
  g.fillStyle = crowdPat;
  g.fillRect(panelW, standTop, rw, gy - standTop - Math.round(H * 0.014));
  g.fillStyle = C.roof;
  g.fillRect(panelW, standTop, rw, 5);
  g.fillStyle = C.grass;
  g.fillRect(panelW, gy - Math.round(H * 0.014), rw, Math.round(H * 0.014));

  g.fillStyle = C.trackA;
  g.fillRect(panelW, gy, rw, H - gy);
  g.fillStyle = 'rgba(142, 63, 31, 0.5)';
  g.fillRect(panelW, H - Math.round(H * 0.03), rw, Math.round(H * 0.03));
  g.globalAlpha = 0.5;
  for (const pa of patches) {
    if (pa.y < gy) continue;
    g.fillStyle = C.trackDark;
    g.beginPath();
    g.ellipse(pa.x, pa.y, pa.rx, pa.ry, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  g.strokeStyle = 'rgba(242, 234, 217, 0.75)';
  g.lineWidth = 3;
  for (const ly of [gy + 24, gy + 64]) {
    g.beginPath();
    g.moveTo(panelW, ly);
    g.lineTo(W, ly);
    g.stroke();
  }

  const gx = panelW + rw * 0.42;
  const S = H * 0.6;
  // painted start line, under the hands
  g.fillStyle = 'rgba(242, 234, 217, 0.92)';
  g.fillRect(gx + 0.47 * S - 4, gy, 8, H - gy);
  g.font = `800 ${Math.round(H * 0.047)}px "Inter Var", Inter, sans-serif`;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.fillStyle = 'rgba(242, 234, 217, 0.85)';
  g.fillText('LANE 4', gx + 0.62 * S, gy + (H - gy) * 0.52);

  // distant finish with its tape, still unbroken
  const fx2 = W - 46;
  const fx1 = W - 122;
  g.fillStyle = C.kit;
  g.fillRect(fx1, gy - 58, 7, 58);
  g.fillRect(fx2, gy - 58, 7, 58);
  g.strokeStyle = C.line;
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(fx1 + 3, gy - 54);
  g.quadraticCurveTo((fx1 + fx2) / 2, gy - 46, fx2 + 3, gy - 54);
  g.stroke();
  g.save();
  g.translate(fx1 + 3, gy - 58);
  g.rotate(Math.sin(tSec * 2.6) * 0.12);
  g.fillStyle = C.singlet;
  g.fillRect(-2, -16, 11, 16);
  g.restore();

  drawRunnerSide();

  if (state === 'race' && raceT < 0.09) {
    g.fillStyle = `rgba(255, 252, 244, ${0.5 * (1 - raceT / 0.09)})`;
    g.fillRect(panelW, 0, rw, H);
  }
}

function drawFront() {
  const dzr = state === 'done' ? lerp(CAM_KEYS[CAM_KEYS.length - 1][1], POST_DZ, easeOut(clamp(doneT / 0.5, 0, 1))) : dzOf(p);
  const zR = 100 * Math.min(p, 1) + coast;
  const camZ = zR + dzr;
  const broken = state === 'done';

  drawStandsFront();
  drawTrackFront(camZ);
  drawArch(camZ);
  drawBoards(camZ);
  drawBlocks(camZ);
  if (broken) drawTape(camZ, broken); // after the break the runner is in front of the posts
  drawRunnerFront(camZ, zR);
  if (!broken) drawTape(camZ, broken); // before it the ribbon is between the lens and him
  drawDust();
  drawFrags();

  const intensity = state === 'race' ? clamp((p - 0.08) / 0.12, 0, 1) * clamp((0.99 - p) / 0.06 + 0.35, 0.35, 1) : state === 'done' ? clamp(0.6 - doneT * 0.8, 0, 0.6) : 0;
  const dzBox = Math.max(0.8, camZ - zR);
  const sBox = F / dzBox;
  const gyBox = hy + sBox * CAM_H;
  drawStreaks(intensity, { x0: cx - 0.72 * sBox, x1: cx + 0.72 * sBox, y0: gyBox - 2.05 * sBox, y1: gyBox + 0.12 * sBox });

  if (state === 'race' && raceT < 0.09) {
    g.fillStyle = `rgba(255, 252, 244, ${0.5 * (1 - raceT / 0.09)})`;
    g.fillRect(panelW, 0, rw, H);
  }
}

// --- Update ------------------------------------------------------------------------------------
function onContact() {
  if (state !== 'race' || p > 0.985) return;
  const dzr = dzOf(p);
  const S = F / dzr;
  const gy = hy + S * CAM_H;
  puff(cx + (lastStep % 2 === 0 ? 0.18 : -0.16) * S, gy, 4, 60);
}

function finish() {
  doneT = 0;
  coast = 0;
  stampEl.classList.add('on');
  const dzr = CAM_KEYS[CAM_KEYS.length - 1][1];
  const S = F / dzr;
  const ty = hy + (CAM_H - 1.34) * S;
  for (let i = 0; i < 6; i++) {
    frags.push({
      x: cx + (rnd() - 0.5) * 0.7 * S,
      y: ty + (rnd() - 0.5) * 20,
      vx: (rnd() - 0.5) * 280,
      vy: -50 - rnd() * 130,
      rot: rnd() * 6.3,
      vr: (rnd() - 0.5) * 11,
      len: 16 + rnd() * 26,
      age: 0,
      life: 0.75 + rnd() * 0.15,
    });
  }
  puff(cx, ty + 0.4 * S, 6, 120);
}

function update(dt) {
  if (state === 'race') {
    raceT += dt;
    const ramp = clamp(raceT / SET_HOLD, 0, 1);
    const auto = lerp(DRIVE_CADENCE, AUTO_CADENCE, smooth(clamp(p / 0.5, 0, 1)));
    cadence += (auto - cadence) * (1 - Math.exp(-dt / 0.5));
    cadence = clamp(cadence, 2, CADENCE_MAX);
    const rate = cadence / Math.max(2, auto);
    p += ((dt * rate * ramp) / RACE_DRIVE);
    stridePhase += ((cadence / 2) * dt * ramp);
    const step = Math.floor(stridePhase * 2);
    if (step !== lastStep) {
      lastStep = step;
      onContact();
    }
    if (p >= 1) {
      p = 1;
      state = 'done';
      finish();
    }
  } else if (state === 'done') {
    doneT += dt;
    cadence += (JOG_CADENCE - cadence) * (1 - Math.exp(-dt / 0.35));
    stridePhase += (cadence / 2) * dt;
    coast = COAST_Z * easeOut(clamp(doneT / COAST_TIME, 0, 1));
  }
  for (let i = dust.length - 1; i >= 0; i--) {
    const d = dust[i];
    d.age += dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vy += 50 * dt;
    d.r += 9 * dt;
    if (d.age >= d.life) dust.splice(i, 1);
  }
  for (let i = frags.length - 1; i >= 0; i--) {
    const f = frags[i];
    f.age += dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.vy += 340 * dt;
    f.rot += f.vr * dt;
    if (f.age >= f.life) frags.splice(i, 1);
  }
}

// --- Readouts ----------------------------------------------------------------------------------
let ro = { st: '', ck: '', di: '', ca: '' };
function readouts() {
  const pp = Math.min(p, 1);
  let st, ck, di, ca;
  if (state === 'set') {
    st = 'Set · lane 4';
    ck = '0.00';
    di = '0';
    ca = '—';
  } else if (state === 'race') {
    st = 'Run';
    ck = (pp * FINAL_TIME).toFixed(2);
    di = String(Math.round(pp * 100));
    ca = cadence.toFixed(1);
  } else {
    st = 'First';
    ck = FINAL_TIME.toFixed(2);
    di = '100';
    ca = cadence.toFixed(1);
  }
  if (st !== ro.st) { ro.st = st; statusEl.textContent = st; }
  if (ck !== ro.ck) { ro.ck = ck; clockEl.firstChild.nodeValue = ck; }
  if (di !== ro.di) { ro.di = di; distEl.firstChild.nodeValue = di; }
  if (ca !== ro.ca) { ro.ca = ca; cadEl.textContent = ca; }
  fillEl.style.transform = `scaleX(${pp})`;
}

// --- Drive -------------------------------------------------------------------------------------
function gun() {
  state = 'race';
  raceT = 0;
  p = 0;
  cadence = DRIVE_CADENCE;
  stridePhase = 0;
  lastStep = -1;
  coast = 0;
}

function reset() {
  state = 'set';
  p = 0;
  raceT = 0;
  doneT = 0;
  coast = 0;
  cadence = DRIVE_CADENCE;
  stridePhase = 0;
  lastStep = -1;
  lastPushSide = 0;
  dust.length = 0;
  frags.length = 0;
  stampEl.classList.remove('on');
}

function push(side) {
  cadence += side !== lastPushSide ? CLICK_PUSH : GLANCE_PUSH;
  lastPushSide = side;
  cadence = clamp(cadence, 2, CADENCE_MAX);
  const dzr = dzOf(p);
  const S = F / dzr;
  puff(cx + side * 0.18 * S, hy + S * CAM_H, 3, 50);
}

stage.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (state === 'set') gun();
  else if (state === 'race') push(e.clientX < window.innerWidth / 2 ? -1 : 1);
  else reset();
});
window.addEventListener('keydown', (e) => {
  if (e.repeat || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
  if (state === 'set') gun();
  else if (state === 'race') push(e.key === 'ArrowLeft' ? -1 : 1);
  else reset();
});

function frame(nowMs) {
  const dt = clamp((nowMs - lastNow) / 1000, 0.001, 0.05);
  lastNow = nowMs;
  tSec = nowMs / 1000;
  update(dt);
  if (state === 'set') drawSide();
  else drawFront();
  readouts();
  requestAnimationFrame(frame);
}

layout();
window.addEventListener('resize', layout);
document.fonts.ready.then(layout);
requestAnimationFrame(frame);
