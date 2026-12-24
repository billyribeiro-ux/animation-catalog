/**
 * Log flume timber run. A timber channel rushes water downhill on trestles toward a
 * mill pond; cut logs enter at the head, ride the current in single file around two
 * bends, and go over the lip one after another into splash rings. The whole scene is
 * drawn under one magnifying transform so the frame holds the bend, the level run,
 * the lip and the pond close up, with a log a large object in the trough. Every log's
 * state is a pure function of the clock, so the run loops and seeks without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PTS = [
  [-70, 402],
  [95, 490],
  [400, 520],
  [620, 590],
]; // flume centreline: steep drop, level run, drop to the pond
const SPEEDS = [0.3, 0.42, 0.52]; // log speed per segment, px per ms at 720p
const LOG_LEN = 120; // log length at 720p
const LOG_R = 24; // log radius at 720p: a heavy timber, 48 px through
const CH_W = 56; // full timber trough width at 720p
const WATER_W = 42; // water band width at 720p; the near wall holds the log
const VIEW_SCALE = 1.9; // the whole scene is magnified so a log is a large object on the frame
const VIEW_FX = 45; // scene x held at the frame's left edge (720p)
const VIEW_FY = 264; // scene y held at the frame's top edge (720p)
const ENTER1 = 1395; // sim time the first log enters
const NEXT_GAPS = [885, 520, 231, 315, 338]; // head start of logs 2..6 after the first
const FALL_MS = 520; // time a log takes to go over the lip and settle afloat
const SPLASH_DELAY = 120; // ms after the lip before the splash bursts
const GROUND_Y = 612;
const POND_LEFT = 570;
const POND_TOP = 614;
const POND_BOT = 700;
const LOOP_MS = 7800;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const delEl = document.querySelector('[data-delivered]');
const runEl = document.querySelector('[data-running]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const DEG = Math.PI / 180;

let W = 1;
let H = 1;
let u = 1;
let ptsU = [];
let lensU = [];
let segStartU = [];
let totalU = 0;
let channelPath = null;
let channelClip = null;
let nearWallPath = null;
let waterlinePath = null;
let ticks = [];
let trestles = [];
let sprays = [];
let ripples = [];
let logGrad = null;
let skyGrad = null;
let mouth = { x: 0, y: 0 };
let lipA = 0;
const DROPS = [];
const ENTRIES = [ENTER1];
for (let i = 0; i < NEXT_GAPS.length; i++) {
  ENTRIES.push(ENTRIES[ENTRIES.length - 1] + NEXT_GAPS[i]);
}

function rng(seed) {
  let s = seed >>> 0 || 1;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function pathPoint(s) {
  const sc = Math.max(0, Math.min(totalU, s));
  let i = 2;
  while (i > 0 && sc < segStartU[i]) i--;
  const local = (sc - segStartU[i]) / Math.max(1, lensU[i]);
  return {
    x: ptsU[i][0] + (ptsU[i + 1][0] - ptsU[i][0]) * local,
    y: ptsU[i][1] + (ptsU[i + 1][1] - ptsU[i][1]) * local,
  };
}

function pathAngle(s) {
  const a = pathPoint(s - 3);
  const b = pathPoint(s + 3);
  return Math.atan2(b.y - a.y, b.x - a.x);
}

// Sample the centreline and push each point along its up-channel normal.
// Positive off = toward the far (upper) side, negative = toward the near wall.
function offsetTrace(off) {
  const out = [];
  const step = 9 * u;
  for (let s = 0; ; s += step) {
    const ss = Math.min(s, totalU);
    const p = pathPoint(ss);
    const a = pathAngle(ss);
    out.push([p.x + Math.sin(a) * off, p.y - Math.cos(a) * off]);
    if (ss >= totalU) break;
  }
  return out;
}

function tracePath(tr) {
  const p = new Path2D();
  p.moveTo(tr[0][0], tr[0][1]);
  for (let k = 1; k < tr.length; k++) p.lineTo(tr[k][0], tr[k][1]);
  return p;
}

function layout() {
  W = Math.max(320, hero.clientWidth);
  H = Math.max(240, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.62, Math.min(1.35, Math.min(W / 1280, H / 720)));

  ptsU = PTS.map((p) => [p[0] * u, p[1] * u]);
  lensU = [];
  for (let i = 0; i < 3; i++) {
    const dx = ptsU[i + 1][0] - ptsU[i][0];
    const dy = ptsU[i + 1][1] - ptsU[i][1];
    lensU.push(Math.max(1, Math.hypot(dx, dy)));
  }
  segStartU = [0, lensU[0], lensU[0] + lensU[1]];
  totalU = lensU[0] + lensU[1] + lensU[2];
  mouth = { x: ptsU[3][0] + 18 * u, y: POND_TOP * u + 4 };
  lipA = pathAngle(totalU);

  channelPath = new Path2D();
  channelPath.moveTo(ptsU[0][0], ptsU[0][1]);
  for (let i = 1; i < 4; i++) channelPath.lineTo(ptsU[i][0], ptsU[i][1]);

  // Offset traces: the clip band that holds the logs inside the trough, the
  // near wall strip drawn back over each log's lower part, and its waterline.
  const halfW = (CH_W / 2) * u;
  const halfWat = (WATER_W / 2) * u;
  const farTrace = offsetTrace(halfW);
  const waterTrace = offsetTrace(-halfWat);
  const nearTrace = offsetTrace(-(halfWat + (halfW - halfWat) / 2));
  nearWallPath = tracePath(nearTrace);
  waterlinePath = tracePath(waterTrace);
  channelClip = tracePath(farTrace);
  for (let k = nearTrace.length - 1; k >= 0; k--) {
    channelClip.lineTo(nearTrace[k][0], nearTrace[k][1]);
  }
  channelClip.closePath();

  // Plank ticks across the outer rail.
  ticks = [];
  for (let s = 14 * u; s < totalU - 10 * u; s += 26 * u) {
    const p = pathPoint(s);
    const a = pathAngle(s);
    const nx = Math.sin(a);
    const ny = -Math.cos(a);
    ticks.push([p.x + nx * 20.5 * u, p.y + ny * 20.5 * u, p.x + nx * 25 * u, p.y + ny * 25 * u]);
  }

  // Trestles down to the ground line.
  trestles = [];
  for (let s = 100 * u; s < totalU - 40 * u; s += 115 * u) {
    const p = pathPoint(s);
    if (p.x > POND_LEFT - 50 * u) break;
    if (p.y > GROUND_Y * u - 30 * u) continue;
    // Keep trestles out of the readout column at the close framing.
    if ((p.x - VIEW_FX * u) * VIEW_SCALE < 380) continue;
    trestles.push({ x: p.x, y: p.y });
  }

  // Persistent spray fans at the two bends.
  sprays = [];
  for (let b = 0; b < 2; b++) {
    const bx = ptsU[b + 1][0];
    const by = ptsU[b + 1][1];
    const a = Math.atan2(ptsU[b + 2][1] - ptsU[b][1], ptsU[b + 2][0] - ptsU[b][0]);
    const tx = Math.cos(a);
    const ty = Math.sin(a);
    const nx = ty;
    const ny = -tx;
    const items = [];
    for (let k = 0; k < 12; k++) {
      items.push({
        x: bx + tx * (k - 5.5) * 3.4 * u + nx * (10 + 8 * (k % 3)) * u,
        y: by + ty * (k - 5.5) * 3.4 * u + ny * (10 + 8 * (k % 3)) * u,
        r: (3 + 2.6 * (((k * 7) % 5) / 5)) * u,
        ph: k * 1.1,
      });
    }
    sprays.push({ items: items, x: bx, y: by, nx: nx, ny: ny, tx: tx, ty: ty });
  }

  ripples = [];
  for (let k = 0; k < 3; k++) ripples.push({ x: (598 + k * 34) * u, y: (626 + (k % 2) * 12) * u, ph: k * 0.9 });

  logGrad = ctx.createLinearGradient(0, -LOG_R * u, 0, LOG_R * u);
  logGrad.addColorStop(0, '#8a5530');
  logGrad.addColorStop(0.55, '#6d3f20');
  logGrad.addColorStop(1, '#4e2c15');

  skyGrad = ctx.createLinearGradient(0, 0, 0, 604 * u);
  skyGrad.addColorStop(0, '#dfe9e2');
  skyGrad.addColorStop(1, '#f2ead2');

  DROPS.length = 0;
  const r = rng(11);
  for (let i = 0; i < 26; i++) {
    DROPS.push({
      vx: (r() * 0.22 - 0.06) * u,
      vy: -(0.18 + 0.2 * r()) * u,
      r: (1.8 + 2.6 * r()) * u,
    });
  }
}

function drawLog(x, y, ang, submerged) {
  const L = LOG_LEN * u;
  const r = LOG_R * u;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = logGrad;
  ctx.beginPath();
  ctx.roundRect(-L / 2, -r, L, 2 * r, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(46,26,12,0.45)';
  ctx.lineWidth = 1.6;
  for (let k = 0; k < 3; k++) {
    const yy = -r * 0.45 + k * r * 0.45;
    ctx.beginPath();
    ctx.moveTo(-L / 2 + 10, yy);
    ctx.lineTo(L / 2 - 14, yy + (k - 1) * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,226,190,0.3)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-L / 2 + 8, -r * 0.62);
  ctx.lineTo(L / 2 - 10, -r * 0.62);
  ctx.stroke();
  // Pale cut face with growth rings at the leading end.
  ctx.fillStyle = '#d9c49c';
  ctx.beginPath();
  ctx.ellipse(L / 2 - 2, 0, 6.5 * u, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8f6c42';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(L / 2 - 2, 0, 6.5 * u, r * 0.92, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(L / 2 - 2, 0, 3.5 * u, r * 0.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#a8835a';
  ctx.beginPath();
  ctx.arc(L / 2 - 2, 0, 1.6 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3c2210';
  ctx.beginPath();
  ctx.ellipse(-L / 2 + 2, 0, 6 * u, r * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
  if (submerged) {
    ctx.fillStyle = 'rgba(36,80,88,0.5)';
    ctx.beginPath();
    ctx.roundRect(-L / 2, r * 0.15, L, r * 0.85, r * 0.5);
    ctx.fill();
  }
  ctx.restore();
}

function drawBowSpray(x, y, ang) {
  const bx = x + Math.cos(ang) * LOG_LEN * 0.5 * u;
  const by = y + Math.sin(ang) * LOG_LEN * 0.5 * u;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(ang);
  // Foam mound hugging the bow, straddling the water line.
  for (let k = 0; k < 6; k++) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc((-8 + k * 4.5) * u, (-4 - (k % 3) * 5) * u, (4.5 + (k % 3) * 2.5) * u, 0, Math.PI * 2);
    ctx.fill();
  }
  // Plume of foam arcing up and forward off the bow.
  for (let k = 0; k < 7; k++) {
    const f = k / 6;
    const px = (6 + 58 * f) * u;
    const py = (-14 - 46 * f + 30 * f * f) * u;
    const rr = (9 - 5.5 * f) * u;
    ctx.fillStyle = 'rgba(236,247,251,' + (0.75 - 0.35 * f).toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(px, py, rr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,' + (0.5 - 0.3 * f).toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(px + rr * 0.3, py - rr * 0.3, rr * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  // Droplets thrown ahead of the bow.
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let k = 0; k < 5; k++) {
    ctx.beginPath();
    ctx.arc((34 + k * 10) * u, (-34 + (k % 3) * 12) * u, (1.6 + (k % 2) * 1.2) * u, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSplash(x, y, age) {
  if (age < 0 || age > 1500) return;
  // Foam mound at the entry point.
  const foamA = 0.75 * (1 - age / 900);
  if (foamA > 0) {
    ctx.fillStyle = 'rgba(255,255,255,' + foamA.toFixed(3) + ')';
    for (let k = 0; k < 9; k++) {
      const rr = (5 + ((k * 13) % 11)) * u;
      ctx.beginPath();
      ctx.arc(x + (k - 4) * 7 * u, y - 3 * u - (k % 3) * 3 * u, rr * (1 - age / 1800), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Expanding rings on the pond surface.
  for (let k = 0; k < 3; k++) {
    const ra = age - k * 160;
    if (ra > 0 && ra < 1100) {
      const rr = (ra / 1000) * 110 * u;
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.6 * (1 - ra / 1100)).toFixed(3) + ')';
      ctx.lineWidth = 2.5 * u;
      ctx.beginPath();
      ctx.ellipse(x + 20 * u * k, y, rr, rr * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Droplets on closed-form ballistic arcs.
  for (let k = 0; k < DROPS.length; k++) {
    const d = DROPS[k];
    const px = x + d.vx * age;
    const py = y + d.vy * age + 0.5 * 0.00085 * u * age * age;
    if (py > y + 44 * u) continue;
    ctx.fillStyle = 'rgba(255,255,255,' + (0.85 * (1 - age / 1400)).toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(px, py, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function render(now) {
  const t = t0 == null ? 0 : Math.max(0, now - t0);
  const tt = t % LOOP_MS;

  ctx.save();
  // Close framing: the whole scene is drawn under one magnifying transform about
  // the bend, the level run, the lip and the pond, so a log is a large object.
  ctx.scale(VIEW_SCALE, VIEW_SCALE);
  ctx.translate(-VIEW_FX * u, -VIEW_FY * u);

  // Sky and ground
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-320 * u, -620 * u, (W + 960) * u, 1224 * u);
  ctx.fillStyle = '#5a6a40';
  ctx.fillRect(-320 * u, 596 * u, (W + 960) * u, 32 * u);
  ctx.fillStyle = '#48562f';
  ctx.fillRect(-320 * u, 628 * u, (W + 960) * u, (H + 900) * u);

  // Mill shed on the far bank
  const shedX = 555 * u;
  const shedW = 205 * u;
  const shedB = 540 * u;
  ctx.fillStyle = '#6d4e33';
  ctx.fillRect(shedX, 448 * u, shedW, shedB - 448 * u);
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 1;
  for (let y = 458 * u; y < shedB; y += 12 * u) {
    ctx.beginPath();
    ctx.moveTo(shedX, y);
    ctx.lineTo(shedX + shedW, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#3e2b1a';
  ctx.beginPath();
  ctx.moveTo(shedX - 10 * u, 448 * u);
  ctx.lineTo(shedX + shedW / 2, 408 * u);
  ctx.lineTo(shedX + shedW + 10 * u, 448 * u);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#392a1b';
  ctx.fillRect(shedX + 82 * u, 486 * u, 42 * u, shedB - 486 * u);
  ctx.strokeStyle = '#241a10';
  ctx.strokeRect(shedX + 82 * u, 486 * u, 42 * u, shedB - 486 * u);
  ctx.fillStyle = '#2e2115';
  ctx.fillRect(shedX + 26 * u, 470 * u, 26 * u, 20 * u);

  // Far bank and pond
  ctx.fillStyle = '#5c6a3f';
  ctx.fillRect(POND_LEFT * u, 540 * u, (W - POND_LEFT + 960) * u, (POND_TOP - 540) * u);
  ctx.fillStyle = '#2b5a72';
  ctx.fillRect(POND_LEFT * u, POND_TOP * u, (W - POND_LEFT + 960) * u, POND_BOT * u - POND_TOP * u);
  ctx.fillStyle = '#234c62';
  ctx.fillRect(POND_LEFT * u, (POND_BOT - 26) * u, (W - POND_LEFT + 960) * u, 26 * u);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(POND_LEFT * u, POND_TOP * u, (W - POND_LEFT + 960) * u, 1.5);
  for (let k = 0; k < ripples.length; k++) {
    const rp = ripples[k];
    const ph = (tt / 2400 + rp.ph) % 1;
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.16 * (1 - ph)).toFixed(3) + ')';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(rp.x, rp.y, 8 * u + ph * 34 * u, (2 + ph * 8) * u, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Trestles
  ctx.strokeStyle = '#463018';
  ctx.lineCap = 'round';
  for (let i = 0; i < trestles.length; i++) {
    const tr = trestles[i];
    ctx.lineWidth = 6 * u;
    ctx.beginPath();
    ctx.moveTo(tr.x - 16 * u, tr.y);
    ctx.lineTo(tr.x - 30 * u, GROUND_Y * u);
    ctx.moveTo(tr.x + 16 * u, tr.y);
    ctx.lineTo(tr.x + 30 * u, GROUND_Y * u);
    ctx.stroke();
    const yb = tr.y + (GROUND_Y * u - tr.y) * 0.55;
    ctx.lineWidth = 4 * u;
    ctx.beginPath();
    ctx.moveTo(tr.x - 28 * u, yb);
    ctx.lineTo(tr.x + 28 * u, yb);
    ctx.stroke();
  }

  // Channel: timber trough, then water
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#7c5433';
  ctx.lineWidth = CH_W * u;
  ctx.stroke(channelPath);
  ctx.strokeStyle = 'rgba(52,32,14,0.5)';
  ctx.lineWidth = 2 * u;
  for (let i = 0; i < ticks.length; i++) {
    ctx.beginPath();
    ctx.moveTo(ticks[i][0], ticks[i][1]);
    ctx.lineTo(ticks[i][2], ticks[i][3]);
    ctx.stroke();
  }
  ctx.strokeStyle = '#27565f';
  ctx.lineWidth = WATER_W * u;
  ctx.stroke(channelPath);

  // Lip plank at the mouth
  ctx.save();
  ctx.translate(ptsU[3][0], ptsU[3][1]);
  ctx.rotate(lipA);
  ctx.fillStyle = '#5e3f22';
  ctx.fillRect(-6 * u, -(CH_W / 2) * u, 12 * u, CH_W * u);
  ctx.restore();

  // Work out every log's state first, then paint in depth order.
  let delivered = 0;
  let running = 0;
  let afloatCount = 0;
  const riders = []; // in the channel: {x, y, a}
  const leaving = []; // hanging on the lip or falling: {hang, drop, age}
  const floaters = []; // settled afloat on the pond
  for (let i = 0; i < ENTRIES.length; i++) {
    const dt = tt - ENTRIES[i];
    if (dt < 0) continue;
    let rem = dt;
    let seg = 0;
    while (seg < 3 && rem > lensU[seg] / (SPEEDS[seg] * u)) {
      rem -= lensU[seg] / (SPEEDS[seg] * u);
      seg++;
    }
    if (seg < 3) {
      running++;
      const s = segStartU[seg] + rem * SPEEDS[seg] * u;
      const sc = Math.max(0, s - (LOG_LEN / 2) * u);
      const p = pathPoint(sc);
      const a = pathAngle(sc);
      riders.push({ x: p.x, y: p.y, a: a });
    } else if (rem < SPLASH_DELAY) {
      // Hanging over the lip, about to go.
      leaving.push({ hang: true, drop: 0, age: 0 });
    } else if (rem < FALL_MS) {
      delivered++;
      leaving.push({ hang: false, drop: (rem - SPLASH_DELAY) / (FALL_MS - SPLASH_DELAY), age: rem - SPLASH_DELAY });
    } else {
      delivered++;
      const k = afloatCount++;
      const fx = (640 + 46 * k) * u; // on the open water, clear of the bank
      const fy = (618 + (k % 2) * 10) * u + 3 * u * Math.sin((tt - ENTRIES[i]) / 260 + k);
      floaters.push({ fx: fx, fy: fy, rot: 0.06 * Math.sin((tt - ENTRIES[i]) / 500 + k) });
    }
  }

  // Foam streaks advancing with the current, drawn first so they pass under every log
  ctx.setLineDash([16 * u, 22 * u]);
  ctx.lineDashOffset = -((tt * 0.032 * u) % (38 * u));
  ctx.strokeStyle = 'rgba(214,240,244,0.7)';
  ctx.lineWidth = 5.5 * u;
  ctx.stroke(channelPath);
  ctx.setLineDash([9 * u, 30 * u]);
  ctx.lineDashOffset = -((tt * 0.033 * u) % (39 * u));
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 3.8 * u;
  ctx.stroke(channelPath);
  ctx.setLineDash([]);

  // Riding logs, centred on the water line and clipped to the trough so no log
  // bridges a wall or the angle of a bend.
  ctx.save();
  ctx.clip(channelClip);
  for (let i = 0; i < riders.length; i++) drawLog(riders[i].x, riders[i].y, riders[i].a, true);
  ctx.restore();

  // Near wall drawn back in front of each log's lower part, so a log sits in
  // the water with only its top showing above the wall.
  ctx.strokeStyle = '#7c5433';
  ctx.lineWidth = (CH_W / 2 - WATER_W / 2) * u;
  ctx.stroke(nearWallPath);
  ctx.strokeStyle = 'rgba(52,32,14,0.4)';
  ctx.lineWidth = 1.6 * u;
  ctx.stroke(waterlinePath);

  // Bow spray leaps from each riding log, clear of the wall.
  for (let i = 0; i < riders.length; i++) drawBowSpray(riders[i].x, riders[i].y, riders[i].a);

  // Logs leaving the flume: hanging, falling to the pond, then afloat.
  const pEnd = pathPoint(totalU);
  for (let i = 0; i < leaving.length; i++) {
    const lv = leaving[i];
    if (lv.hang) {
      drawLog(pEnd.x + 8 * u, pEnd.y + 10 * u, lipA + 0.25, false);
    } else {
      drawSplash(mouth.x, mouth.y, lv.age);
      drawLog(pEnd.x + 26 * u * lv.drop, pEnd.y + 40 * u * lv.drop, lipA + 0.25 + lv.drop * 0.35, false);
    }
  }
  for (let i = 0; i < floaters.length; i++) {
    const fl = floaters[i];
    drawLog(fl.fx, fl.fy, fl.rot, true);
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(fl.fx, fl.fy + 16 * u, 70 * u, 12 * u, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Persistent sprays at the bends: a plume arcing off the lip, plus droplet sparkle
  for (let i = 0; i < sprays.length; i++) {
    const sp = sprays[i];
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.ellipse(sp.x, sp.y, 26 * u, 11 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let k = 0; k < 14; k++) {
      const f = k / 13;
      const lift = 10 + 96 * f - 44 * f * f;
      const spread = 6 + 40 * f;
      const wig = 7 * Math.sin(k * 2.1) * (0.4 + 0.6 * f);
      const px = sp.x + sp.tx * spread * u + sp.nx * (lift + wig) * u;
      const py = sp.y + sp.ty * spread * u + sp.ny * (lift + wig) * u;
      const rr = (11 - 6 * f) * u;
      const a = 0.55 - 0.2 * f;
      ctx.fillStyle = 'rgba(150,182,198,' + a.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(px, py, rr * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(236,247,251,' + (a * 0.9).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(px, py, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let k = 0; k < sp.items.length; k++) {
      const it = sp.items[k];
      const a = 0.55 + 0.35 * Math.sin(tt / 150 + it.ph);
      ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'butt';
  ctx.restore();

  delEl.textContent = String(delivered);
  runEl.textContent = String(running);
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

let t0 = null;
document.fonts.ready.then(() => {
  if (t0 == null) t0 = performance.now();
});

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
