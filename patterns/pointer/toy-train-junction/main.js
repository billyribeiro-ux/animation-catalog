/**
 * Tin train junction. A litho-printed loop carries a tin train; clicking the junction lever
 * throws the switch — the blade swings across, the branch line joins the loop, and the
 * train, once departed from Ferndale, runs the new branch through Moss Halt while its
 * smoke trail bends round the curve behind it.
 *
 * The train's motion is integrated in wall-clock sub-steps, so its position at a given
 * moment is the same whatever the frame rate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const VMAX = 900;           // top speed, design px per second
const ACC = 540;            // acceleration leaving the depot
const BRAKE = 560;          // deceleration into a stop
const LEVER_TIME = 1.8;     // seconds the switch takes to swing fully
const SMOKE_EVERY = 0.34;   // seconds between puffs while running
const IDLE_EVERY = 1.2;     // seconds between puffs at rest
const PUFF_LIFE = 2.4;      // seconds a puff lingers
const HALT_OFFSET = 480;    // distance along the branch where Moss Halt stands
const DWELL = 1.6;          // seconds the train waits at Moss Halt
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const leverEl = document.querySelector('[data-lever]');
const swEl = document.querySelector('[data-sw]');
const twEl = document.querySelector('[data-tw]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let W = 1, H = 1, U = 1, OX = 0, OY = 0;
let sceneC = null, last = null, nowS = 0;

// Track geometry, counter-clockwise from the depot point S=(700,580).
const SEGS = [
  { t: 'L', ax: 700, ay: 580, bx: 1040, by: 580 },
  { t: 'A', cx: 1040, cy: 500, r: 80, a0: Math.PI / 2, a1: 0 },
  { t: 'L', ax: 1120, ay: 500, bx: 1120, by: 430 },
  { t: 'A', cx: 1040, cy: 430, r: 80, a0: 0, a1: -Math.PI / 2 },
  { t: 'L', ax: 1040, ay: 350, bx: 270, by: 350 },
  { t: 'A', cx: 270, cy: 430, r: 80, a0: -Math.PI / 2, a1: -Math.PI },
  { t: 'L', ax: 190, ay: 430, bx: 190, by: 500 },
  { t: 'A', cx: 270, cy: 500, r: 80, a0: Math.PI, a1: Math.PI / 2 },
  { t: 'L', ax: 270, ay: 580, bx: 700, by: 580 },
];
const J1_OFFSET = 35; // distance along seg 2 from its start to the junction (1120,465)
const ROUTE_MAIN = [
  { t: 'L', ax: 1120, ay: 465, bx: 1120, by: 430 },
  SEGS[3], SEGS[4], SEGS[5],
  { t: 'L', ax: 190, ay: 430, bx: 190, by: 500 },
  SEGS[7], SEGS[8],
];
const ROUTE_BRANCH = [
  { t: 'L', ax: 1120, ay: 465, bx: 190, by: 465 },
  { t: 'L', ax: 190, ay: 465, bx: 190, by: 500 },
  SEGS[7], SEGS[8],
];

function segLen(s) {
  if (s.t === 'L') return Math.hypot(s.bx - s.ax, s.by - s.ay);
  return s.r * Math.abs(s.a1 - s.a0);
}
function listLen(list) {
  return list.reduce((a, s) => a + segLen(s), 0);
}
const LOOP_LEN = listLen(SEGS);
const ROUTE_MAIN_LEN = listLen(ROUTE_MAIN);
const ROUTE_BRANCH_LEN = listLen(ROUTE_BRANCH);
const SJ1 = segLen(SEGS[0]) + segLen(SEGS[1]) + J1_OFFSET;

function segPoint(s, d, out) {
  const len = segLen(s);
  const f = clamp(d / len, 0, 1);
  if (s.t === 'L') {
    out.x = s.ax + (s.bx - s.ax) * f;
    out.y = s.ay + (s.by - s.ay) * f;
    out.a = Math.atan2(s.by - s.ay, s.bx - s.ax);
  } else {
    const a = s.a0 + (s.a1 - s.a0) * f;
    out.x = s.cx + Math.cos(a) * s.r;
    out.y = s.cy + Math.sin(a) * s.r;
    out.a = s.a1 < s.a0 ? a - Math.PI / 2 : a + Math.PI / 2;
  }
}
function listPoint(list, s, out) {
  let rest = clamp(s, 0, listLen(list));
  for (let i = 0; i < list.length; i++) {
    const len = segLen(list[i]);
    if (rest <= len || i === list.length - 1) {
      segPoint(list[i], rest, out);
      return;
    }
    rest -= len;
  }
}
function trainPoint(s, out) {
  if (s <= SJ1 || !route) {
    listPoint(SEGS, clamp(s, 0, LOOP_LEN), out);
    return out;
  }
  listPoint(route === 'branch' ? ROUTE_BRANCH : ROUTE_MAIN, s - SJ1, out);
  return out;
}

// --- State ------------------------------------------------------------------------------------
const train = { s: 0, v: 0, mode: 'depot', sStop: 0, sEnd: 0, haltAt: 0, departAt: -1 };
let route = null;
let leverFrom = 0, leverTo = 0, throwStart = -1;
let puffs = [], emitTimer = 0.6;
let lastSw = '', lastTw = '';

function leverProgress() {
  if (throwStart < 0) return 0;
  const t = clamp((nowS - throwStart) / LEVER_TIME, 0, 1);
  const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  return leverFrom + (leverTo - leverFrom) * e;
}

leverEl.addEventListener('click', () => {
  if (train.mode !== 'depot') return;
  leverFrom = leverProgress();
  leverTo = leverTo ? 0 : 1;
  throwStart = nowS;
  route = leverTo ? 'branch' : 'main';
  train.departAt = nowS + 0.15;
  train.mode = 'arming';
});

function update(dt) {
  if (train.mode === 'arming' && nowS >= train.departAt) {
    train.mode = 'run';
    train.s = 0;
    train.v = 0;
    train.sEnd = SJ1 + (route === 'branch' ? ROUTE_BRANCH_LEN : ROUTE_MAIN_LEN);
    train.sStop = route === 'branch' && !train.stoppedAtHalt ? SJ1 + HALT_OFFSET : train.sEnd;
  }
  if (train.mode === 'run') {
    let rem = dt;
    while (rem > 0 && train.mode === 'run') {
      const h = Math.min(0.03, rem);
      rem -= h;
      const remaining = train.sStop - train.s;
      const brakeDist = (train.v * train.v) / (2 * BRAKE);
      if (brakeDist >= remaining - 1) train.v = Math.max(0, train.v - BRAKE * h);
      else train.v = Math.min(VMAX, train.v + ACC * h);
      train.s += train.v * h;
      if (train.s >= train.sStop && train.v <= 2) {
        train.s = train.sStop;
        train.v = 0;
        if (train.sStop < train.sEnd - 1) {
          train.mode = 'halt';
          train.haltAt = nowS;
          train.stoppedAtHalt = true;
        } else {
          train.mode = 'depot';
          train.s = 0;
          route = null;
        }
        break;
      }
    }
  } else if (train.mode === 'halt' && nowS - train.haltAt > DWELL) {
    train.mode = 'run';
    train.sStop = train.sEnd;
  }
  // smoke
  const running = train.mode === 'run' && train.v > 40;
  emitTimer -= dt;
  if (emitTimer <= 0) {
    emitTimer = running ? SMOKE_EVERY : IDLE_EVERY;
    const nose = trainPoint(train.s, { x: 0, y: 0, a: 0 });
    const ca = Math.cos(nose.a), sa = Math.sin(nose.a);
    const flip = Math.cos(nose.a) < -0.15;
    const ly = flip ? 76 : -76;
    puffs.push({
      x: nose.x + ca * -32 - sa * ly,
      y: nose.y + sa * -32 + ca * ly,
      r0: running ? rand(8, 10) : rand(5, 7),
      age: 0,
    });
  }
  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i];
    p.age += dt;
    p.y -= 22 * dt;
    p.x -= 7 * dt;
    if (p.age > PUFF_LIFE) puffs.splice(i, 1);
  }
}

function wheelAt(x, wx, r, roll) {
  x.fillStyle = '#1c2330';
  x.beginPath();
  x.arc(wx, 0, r, 0, Math.PI * 2);
  x.fill();
  x.strokeStyle = '#0b0e14';
  x.lineWidth = 2;
  x.stroke();
  x.save();
  x.translate(wx, 0);
  x.rotate(roll / r);
  x.strokeStyle = '#454f63';
  x.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(Math.cos((i * Math.PI) / 3) * (r - 2), Math.sin((i * Math.PI) / 3) * (r - 2));
    x.stroke();
  }
  x.fillStyle = '#e0b46a';
  x.beginPath();
  x.arc(0, 0, 2.4, 0, Math.PI * 2);
  x.fill();
  x.restore();
}

function drawTrain(px, py, ang, roll) {
  // A side-view train on a plan-view mat: it turns with the track, but when it would run
  // upside-down (heading leftward) it is mirrored instead so it stays upright.
  const flip = Math.cos(ang) < -0.15;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(ang);
  if (flip) ctx.scale(1, -1);
  ctx.strokeStyle = '#232c3e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-190, -6);
  ctx.lineTo(-182, -6);
  ctx.moveTo(-128, -6);
  ctx.lineTo(-120, -6);
  ctx.stroke();
  // coach
  ctx.fillStyle = '#f2e6cf';
  ctx.beginPath();
  ctx.roundRect(-304, -48, 114, 44, 6);
  ctx.fill();
  ctx.strokeStyle = '#2c3550';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#2c3550';
  [-288, -256, -224].forEach((wx) => ctx.fillRect(wx, -40, 20, 15));
  ctx.fillStyle = '#c23b2e';
  ctx.fillRect(-304, -16, 114, 7);
  wheelAt(ctx, -274, 10, roll);
  wheelAt(ctx, -220, 10, roll);
  // tender
  ctx.fillStyle = '#232c3e';
  ctx.beginPath();
  ctx.roundRect(-186, -46, 60, 42, 5);
  ctx.fill();
  ctx.strokeStyle = '#10141c';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#10141c';
  ctx.beginPath();
  ctx.roundRect(-182, -46, 52, 12, 4);
  ctx.fill();
  ctx.fillStyle = '#f2e6cf';
  ctx.font = '700 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('7', -156, -14);
  wheelAt(ctx, -168, 9, roll);
  wheelAt(ctx, -142, 9, roll);
  // locomotive
  ctx.fillStyle = '#232c3e';
  ctx.beginPath();
  ctx.roundRect(-120, -18, 120, 16, 4);
  ctx.fill();
  ctx.fillStyle = '#c23b2e';
  ctx.beginPath();
  ctx.roundRect(-62, -52, 62, 38, 9);
  ctx.fill();
  ctx.fillStyle = '#8e2820';
  ctx.beginPath();
  ctx.roundRect(-16, -54, 18, 42, 6);
  ctx.fill();
  ctx.strokeStyle = '#e0b46a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-7, -33, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#e0b46a';
  ctx.fillRect(-52, -52, 5, 38);
  ctx.fillRect(-28, -52, 5, 38);
  ctx.fillStyle = '#c23b2e';
  ctx.beginPath();
  ctx.roundRect(-120, -64, 56, 58, 6);
  ctx.fill();
  ctx.strokeStyle = '#7e2119';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f2e6cf';
  ctx.beginPath();
  ctx.roundRect(-110, -56, 26, 18, 3);
  ctx.fill();
  ctx.fillStyle = '#232c3e';
  ctx.beginPath();
  ctx.roundRect(-40, -72, 15, 22, 3);
  ctx.fill();
  ctx.fillRect(-44, -76, 23, 6);
  ctx.fillStyle = '#e0b46a';
  ctx.beginPath();
  ctx.arc(-64, -52, 7, Math.PI, 0);
  ctx.fill();
  wheelAt(ctx, -92, 12, roll);
  wheelAt(ctx, -52, 12, roll);
  wheelAt(ctx, -14, 12, roll);
  ctx.textAlign = 'left';
  ctx.restore();
}

function railPath(seg, off) {
  const p = new Path2D();
  if (seg.t === 'L') {
    const dx = seg.bx - seg.ax, dy = seg.by - seg.ay;
    const len = Math.hypot(dx, dy);
    const nx = (-dy / len) * off;
    const ny = (dx / len) * off;
    p.moveTo(seg.ax + nx, seg.ay + ny);
    p.lineTo(seg.bx + nx, seg.by + ny);
  } else {
    p.arc(seg.cx, seg.cy, seg.r + off, seg.a0, seg.a1, seg.a1 < seg.a0);
  }
  return p;
}

function buildScene() {
  if (!sceneC) {
    sceneC = document.createElement('canvas');
    sceneC.width = canvas.width;
    sceneC.height = canvas.height;
  }
  const x = sceneC.getContext('2d');
  x.setTransform(DPR, 0, 0, DPR, 0, 0);
  x.clearRect(0, 0, W, H);
  x.save();
  x.translate(OX, OY);
  x.scale(U, U);
  // printed sun and clouds
  x.fillStyle = '#e8b45a';
  x.strokeStyle = '#2c3550';
  x.lineWidth = 2;
  x.beginPath();
  x.arc(1180, 86, 24, 0, Math.PI * 2);
  x.fill();
  x.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    x.beginPath();
    x.moveTo(1180 + Math.cos(a) * 30, 86 + Math.sin(a) * 30);
    x.lineTo(1180 + Math.cos(a) * 40, 86 + Math.sin(a) * 40);
    x.stroke();
  }
  [[760, 118, 1], [950, 178, 0.75]].forEach(([cx0, cy0, sc]) => {
    x.save();
    x.translate(cx0, cy0);
    x.scale(sc, sc);
    x.fillStyle = '#faf3e1';
    x.beginPath();
    x.arc(-30, 8, 18, 0, Math.PI * 2);
    x.arc(0, -4, 24, 0, Math.PI * 2);
    x.arc(32, 8, 17, 0, Math.PI * 2);
    x.fill();
    x.stroke();
    x.restore();
  });
  // litho hills
  const hills = [
    {
      draw() {
        x.beginPath();
        x.moveTo(-20, 720);
        x.lineTo(-20, 640);
        x.quadraticCurveTo(220, 552, 430, 598);
        x.quadraticCurveTo(640, 642, 830, 592);
        x.quadraticCurveTo(1010, 552, 1120, 598);
        x.quadraticCurveTo(1210, 634, 1300, 614);
        x.lineTo(1300, 720);
        x.closePath();
      },
      fill: '#d9a441',
      dot: 'rgba(44,53,80,0.16)',
    },
    {
      draw() {
        x.beginPath();
        x.moveTo(-20, 720);
        x.lineTo(-20, 672);
        x.quadraticCurveTo(300, 606, 560, 650);
        x.quadraticCurveTo(860, 692, 1300, 646);
        x.lineTo(1300, 720);
        x.closePath();
      },
      fill: '#8a8a4a',
      dot: 'rgba(30,36,20,0.22)',
    },
  ];
  hills.forEach((h) => {
    h.draw();
    x.fillStyle = h.fill;
    x.fill();
    x.strokeStyle = '#2c3550';
    x.lineWidth = 2.5;
    x.stroke();
    x.save();
    h.draw();
    x.clip();
    x.fillStyle = h.dot;
    for (let ry = 560; ry < 720; ry += 9) {
      for (let rx = ((ry / 9) % 2) * 4.5; rx < 1300; rx += 9) {
        x.beginPath();
        x.arc(rx, ry, 1.8, 0, Math.PI * 2);
        x.fill();
      }
    }
    x.restore();
  });
  // trees
  [[250, 648], [640, 668], [1010, 650]].forEach(([tx, ty]) => {
    x.fillStyle = '#5a3a1e';
    x.fillRect(tx - 3, ty - 18, 6, 18);
    x.fillStyle = '#5f7a3a';
    x.strokeStyle = '#2c3550';
    x.lineWidth = 2;
    x.beginPath();
    x.arc(tx, ty - 30, 16, 0, Math.PI * 2);
    x.fill();
    x.stroke();
  });
  // bushes inside the loop
  [[420, 412, 26, 15], [880, 418, 21, 13], [480, 532, 19, 12]].forEach(([bx0, by0, rx, ry]) => {
    x.fillStyle = '#6d7a40';
    x.strokeStyle = '#2c3550';
    x.lineWidth = 2;
    x.beginPath();
    x.ellipse(bx0, by0, rx, ry, 0, 0, Math.PI * 2);
    x.fill();
    x.stroke();
  });
  // rails and ties
  const drawTrack = (list) => {
    x.strokeStyle = '#2c3550';
    x.lineWidth = 2.4;
    [-5, 5].forEach((off) => {
      list.forEach((s) => x.stroke(railPath(s, off)));
    });
    x.strokeStyle = 'rgba(44,53,80,0.5)';
    x.lineWidth = 2;
    list.forEach((s) => {
      const len = segLen(s);
      for (let d = 10; d < len; d += 24) {
        const o = { x: 0, y: 0, a: 0 };
        segPoint(s, d, o);
        const px = Math.cos(o.a + Math.PI / 2);
        const py = Math.sin(o.a + Math.PI / 2);
        x.beginPath();
        x.moveTo(o.x - px * 10, o.y - py * 10);
        x.lineTo(o.x + px * 10, o.y + py * 10);
        x.stroke();
      }
    });
  };
  drawTrack(SEGS);
  drawTrack(ROUTE_BRANCH.slice(0, 1));
  // platforms and nameboards
  x.fillStyle = '#ecdcb4';
  x.strokeStyle = '#2c3550';
  x.lineWidth = 2;
  x.beginPath();
  x.roundRect(400, 586, 320, 22, 4);
  x.fill();
  x.stroke();
  x.beginPath();
  x.roundRect(560, 471, 200, 22, 4);
  x.fill();
  x.stroke();
  const sign = (sx0, sy0, sw, text, size) => {
    x.fillStyle = '#f7f0df';
    x.beginPath();
    x.roundRect(sx0, sy0, sw, 26, 3);
    x.fill();
    x.stroke();
    x.fillStyle = '#2c3550';
    x.font = `700 ${size}px Inter, system-ui, sans-serif`;
    x.textAlign = 'center';
    x.fillText(text, sx0 + sw / 2, sy0 + 18);
    x.textAlign = 'left';
  };
  sign(430, 614, 130, 'FERNDALE', 14);
  sign(588, 499, 110, 'MOSS HALT', 12);
  x.restore();
}

function draw() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (sceneC) ctx.drawImage(sceneC, 0, 0, W, H);
  ctx.save();
  ctx.translate(OX, OY);
  ctx.scale(U, U);
  // branch-line highlight, tied to how far the blade has swung
  const lp = leverProgress();
  const ha = clamp((lp - 0.5) * 2, 0, 1) * 0.55;
  if (ha > 0.01) {
    ctx.strokeStyle = `rgba(178,58,42,${ha})`;
    ctx.lineWidth = 2.5;
    [-5, 5].forEach((off) => {
      ctx.beginPath();
      ctx.moveTo(1120, 465 + off);
      ctx.lineTo(190, 465 + off);
      ctx.stroke();
    });
  }
  // switch blade and lever
  const blade = -Math.PI / 2 - (Math.PI / 2) * lp;
  ctx.strokeStyle = '#2c3550';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(1120, 465);
  ctx.lineTo(1120 + Math.cos(blade) * 30, 465 + Math.sin(blade) * 30);
  ctx.stroke();
  ctx.fillStyle = '#c23b2e';
  ctx.beginPath();
  ctx.arc(1120, 465, 4, 0, Math.PI * 2);
  ctx.fill();
  const arm = -0.5 - (Math.PI - 1) * lp;
  ctx.strokeStyle = 'rgba(44,53,80,0.3)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.arc(1166, 465, 38, -0.5 - (Math.PI - 1), -0.5);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#2c3550';
  ctx.beginPath();
  ctx.arc(1166, 465, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2c3550';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(1166, 465);
  ctx.lineTo(1166 + Math.cos(arm) * 36, 465 + Math.sin(arm) * 36);
  ctx.stroke();
  ctx.fillStyle = '#c23b2e';
  ctx.strokeStyle = '#2c3550';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(1166 + Math.cos(arm) * 36, 465 + Math.sin(arm) * 36, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // the train
  const p = trainPoint(train.s, { x: 0, y: 0, a: 0 });
  drawTrain(p.x, p.y, p.a, train.s);
  // smoke, printed above everything
  puffs.forEach((pf) => {
    const fade = pf.age > PUFF_LIFE * 0.8 ? 1 - (pf.age - PUFF_LIFE * 0.8) / (PUFF_LIFE * 0.2) : 1;
    const r = Math.min(pf.r0 + pf.age * 7, 22);
    ctx.fillStyle = `rgba(252,246,232,${0.92 * fade})`;
    ctx.beginPath();
    ctx.arc(pf.x, pf.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(44,53,80,${0.85 * fade})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  });
  ctx.restore();
}

function chips() {
  const lp = leverProgress();
  const sw = throwStart >= 0 && lp < 1 ? 'throwing' : leverTo ? 'set branch' : 'set main';
  let tw;
  if (train.mode === 'depot') tw = 'at ferndale';
  else if (train.mode === 'halt') tw = 'at moss halt';
  else if (route === 'branch' && train.s > SJ1 + HALT_OFFSET - 60) tw = 'at moss halt';
  else tw = 'running';
  if (sw !== lastSw) {
    lastSw = sw;
    swEl.textContent = sw;
  }
  if (tw !== lastTw) {
    lastTw = tw;
    twEl.textContent = tw;
  }
}

function frame(ts) {
  requestAnimationFrame(frame);
  const t = ts / 1000;
  const dt = last === null ? 0.016 : Math.min(0.25, Math.max(0.001, t - last));
  last = t;
  nowS = t;
  update(dt);
  draw();
  chips();
}

function layout() {
  W = Math.max(320, stage.clientWidth);
  H = Math.max(320, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = clamp(Math.min(W / 1280, H / 720), 0.55, 1.5);
  OX = (W - 1280 * U) / 2;
  OY = (H - 720 * U) / 2;
  sceneC = null;
  buildScene();
  leverEl.style.left = `${OX + (1166 - 34) * U}px`;
  leverEl.style.top = `${OY + (465 - 34) * U}px`;
  leverEl.style.width = `${68 * U}px`;
  leverEl.style.height = `${68 * U}px`;
}

new ResizeObserver(layout).observe(stage);
layout();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(buildScene);
requestAnimationFrame(frame);
