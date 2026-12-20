/**
 * Fire lookout climb, scrubbed by scroll. Progress is the climb: the near canopy and the
 * tower base slide down and away, the forest opens into a sea that reaches the horizon, the
 * binoculars swing across the ridgeline onto a grey smoke thread, and a red ring marks the
 * plume once the glasses lock on. Every frame is a pure function of scroll progress.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DROP = 1.18; // viewport heights the near canopy falls over the climb
const SMOKE_IN = [0.52, 0.86]; // scroll range over which the plume thickens in
const RING_IN = [0.8, 0.95]; // scroll range over which the red ring marks the plume
const SIGHT_IN = [0.58, 0.8]; // scroll range over which the dashed sight line fades in
const SWING_ARC = 1.35; // radians the binoculars travel from rest to the locked bearing
const CLIMB_M = 176; // metres gained between the first and last frame
const ELEV_BASE = 1240; // starting elevation in metres
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const elevOut = document.querySelector('[data-elev]');

let W = 1;
let H = 1;
let unit = 1;

function resize() {
  W = Math.max(1, canvas.parentElement.clientWidth);
  H = Math.max(1, canvas.parentElement.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  unit = Math.max(0.72, Math.min(1.25, Math.min(W / 1280, H / 720)));
}

function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  if (max <= 0) return 0;
  return Math.min(1, Math.max(0, window.scrollY / max));
}

function smooth(e0, e1, x) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

let seed = 23;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Near canopy crowns. The tall "near" pines flank the tower and drop away a touch faster.
const CROWNS = [];
for (let i = 0; i < 11; i++) {
  CROWNS.push({ x: 0.03 + i * 0.092 + rnd() * 0.03, y: 0.4 + rnd() * 0.2, s: 0.85 + rnd() * 0.5, tone: rnd(), near: false });
}
CROWNS.push({ x: 0.14, y: 0.3, s: 1.5, tone: 0.2, near: true });
CROWNS.push({ x: 0.66, y: 0.33, s: 1.35, tone: 0.6, near: true });
CROWNS.push({ x: 0.93, y: 0.42, s: 1.6, tone: 0.4, near: true });

function drawCrown(c, drop) {
  const x = c.x * W;
  const topY = c.y * H + drop * (c.near ? 1.08 : 1);
  const bw = 110 * c.s * unit;
  const fill = c.near ? '#1f4530' : c.tone > 0.5 ? '#2c5a3a' : '#336746';
  const blobs = [
    [x, topY + bw * 0.5, bw * 0.55],
    [x - bw * 0.55, topY + bw * 0.85, bw * 0.5],
    [x + bw * 0.5, topY + bw * 0.8, bw * 0.52],
    [x + bw * 0.12, topY + bw * 0.18, bw * 0.42],
  ];
  ctx.fillStyle = fill;
  blobs.forEach(([bx, by, r]) => {
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = 'rgba(150, 205, 152, 0.2)';
  blobs.forEach(([bx, by, r]) => {
    ctx.beginPath();
    ctx.arc(bx - r * 0.22, by - r * 0.28, r * 0.6, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawRidges(horizon) {
  ctx.fillStyle = '#b9c8cd';
  ctx.beginPath();
  ctx.moveTo(0, horizon + 4);
  for (let x = 0; x <= W + 80; x += 80) ctx.lineTo(x, horizon - (8 + Math.abs(Math.sin(x * 0.006 + 0.8)) * 30) * unit);
  ctx.lineTo(W, horizon + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#9db3a6';
  ctx.beginPath();
  ctx.moveTo(0, horizon + 4);
  for (let x = 0; x <= W + 90; x += 90) ctx.lineTo(x, horizon - (4 + Math.abs(Math.sin(x * 0.0045 + 2.1)) * 44) * unit);
  ctx.lineTo(W, horizon + 4);
  ctx.closePath();
  ctx.fill();
}

function drawSea(horizon) {
  const g = ctx.createLinearGradient(0, horizon, 0, H);
  g.addColorStop(0, '#7fa08a');
  g.addColorStop(0.45, '#4a7a52');
  g.addColorStop(1, '#2b5638');
  ctx.fillStyle = g;
  ctx.fillRect(0, horizon, W, H - horizon);
  const rows = 9;
  for (let r = 0; r < rows; r++) {
    const t = r / (rows - 1);
    const y = horizon + Math.pow(t, 1.6) * (H - horizon);
    const rad = (7 + t * 40) * unit;
    ctx.fillStyle = r < 3 ? 'rgba(122, 156, 128, 0.9)' : r < 6 ? 'rgba(74, 122, 82, 0.95)' : 'rgba(43, 86, 56, 0.95)';
    const step = rad * 2.1;
    for (let x = ((r % 2) * step) / 2; x < W + step; x += step) {
      ctx.beginPath();
      ctx.arc(x, y + rad * 0.4, rad, Math.PI, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawTower(drop) {
  const x = W * 0.46;
  const u = unit;
  const cabC = H * 0.42;
  const legTop = cabC + 46 * u;
  const baseY = H * 0.94 + drop;

  // Legs and cross braces, running down toward a base that drops away with the climb.
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#503f2e';
  ctx.lineWidth = 9 * u;
  ctx.beginPath();
  ctx.moveTo(x - 58 * u, legTop);
  ctx.lineTo(x - 84 * u, baseY);
  ctx.moveTo(x + 58 * u, legTop);
  ctx.lineTo(x + 84 * u, baseY);
  ctx.stroke();
  ctx.lineWidth = 4.5 * u;
  ctx.strokeStyle = 'rgba(80, 63, 46, 0.85)';
  for (let yy = legTop + 30 * u; yy + 86 * u < baseY + 10 * u; yy += 86 * u) {
    const t = (yy - legTop) / Math.max(1, baseY - legTop);
    const xa = x - (58 + 26 * t) * u;
    const xb = x + (58 + 26 * t) * u;
    ctx.beginPath();
    ctx.moveTo(xa, yy);
    ctx.lineTo(xb, yy + 86 * u);
    ctx.moveTo(xb, yy);
    ctx.lineTo(xa, yy + 86 * u);
    ctx.stroke();
  }
  if (baseY < H + 20) {
    ctx.fillStyle = '#8d8a82';
    ctx.fillRect(x - 100 * u, baseY - 4 * u, 200 * u, 14 * u);
  }

  // Cab: skirt, wall, window band, catwalk, railing, roof, antenna with a red pennant.
  const cw = 170 * u;
  const ch = 88 * u;
  const cx0 = x - cw / 2;
  const cy0 = cabC - ch / 2 + 8 * u;
  ctx.fillStyle = '#4a3a2c';
  ctx.fillRect(x - 40 * u, cy0 + ch - 2 * u, 80 * u, Math.max(0, legTop - cy0 - ch + 4 * u));
  ctx.fillStyle = '#5c4832';
  ctx.fillRect(cx0, cy0, cw, ch);
  ctx.fillStyle = '#e8dcc4';
  ctx.fillRect(cx0 + 8 * u, cy0 + 16 * u, cw - 16 * u, 40 * u);
  ctx.fillStyle = '#28352f';
  const panes = 5;
  for (let i = 0; i < panes; i++) ctx.fillRect(cx0 + 12 * u + i * ((cw - 24 * u) / panes) + 3 * u, cy0 + 19 * u, (cw - 24 * u) / panes - 6 * u, 34 * u);
  ctx.fillStyle = '#3d3126';
  ctx.fillRect(cx0 - 14 * u, cy0 + ch, cw + 28 * u, 10 * u);
  ctx.strokeStyle = '#d9cdb4';
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.moveTo(cx0 - 14 * u, cy0 + ch - 16 * u);
  ctx.lineTo(cx0 + cw + 14 * u, cy0 + ch - 16 * u);
  ctx.stroke();
  for (let px = cx0 - 10 * u; px <= cx0 + cw + 10 * u; px += 34 * u) {
    ctx.beginPath();
    ctx.moveTo(px, cy0 + ch - 16 * u);
    ctx.lineTo(px, cy0 + ch);
    ctx.stroke();
  }
  ctx.fillStyle = '#332e29';
  ctx.beginPath();
  ctx.moveTo(cx0 - 22 * u, cy0 + 2 * u);
  ctx.lineTo(x, cy0 - 34 * u);
  ctx.lineTo(cx0 + cw + 22 * u, cy0 + 2 * u);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a6a48';
  ctx.fillRect(cx0 - 24 * u, cy0, cw + 48 * u, 6 * u);
  ctx.strokeStyle = '#2c2824';
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.moveTo(x, cy0 - 34 * u);
  ctx.lineTo(x, cy0 - 78 * u);
  ctx.stroke();
  ctx.fillStyle = '#d8402a';
  ctx.beginPath();
  ctx.moveTo(x, cy0 - 78 * u);
  ctx.lineTo(x + 20 * u, cy0 - 72 * u);
  ctx.lineTo(x, cy0 - 66 * u);
  ctx.closePath();
  ctx.fill();
}

function drawGlasses(p, horizon) {
  const px = W * 0.82;
  const py = H * 0.78;
  const smokeX = W * 0.72 + 6 * unit;
  const ringY = horizon - 52 * unit;
  const locked = Math.atan2(ringY - py, smokeX - px);
  const ang = locked - SWING_ARC + SWING_ARC * smooth(0, 1, p);

  // Dashed sight line, ending on the red ring itself.
  const s = smooth(SIGHT_IN[0], SIGHT_IN[1], p);
  if (s > 0.01) {
    const tipX = px + Math.cos(ang) * 200 * unit;
    const tipY = py + Math.sin(ang) * 200 * unit;
    const dx = smokeX - tipX;
    const dy = ringY - tipY;
    const len = Math.max(1, Math.hypot(dx, dy));
    const ex = smokeX - (dx / len) * 58 * unit;
    const ey = ringY - (dy / len) * 58 * unit;
    ctx.setLineDash([7 * unit, 8 * unit]);
    ctx.strokeStyle = `rgba(216, 64, 42, ${0.8 * s})`;
    ctx.lineWidth = 2 * unit;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Catwalk rail in the foreground the glasses rest on.
  ctx.strokeStyle = '#6b5844';
  ctx.lineWidth = 7 * unit;
  ctx.beginPath();
  ctx.moveTo(px - 84 * unit, py + 40 * unit);
  ctx.lineTo(px + 84 * unit, py + 40 * unit);
  ctx.moveTo(px - 70 * unit, py + 40 * unit);
  ctx.lineTo(px - 70 * unit, py + 68 * unit);
  ctx.moveTo(px, py + 40 * unit);
  ctx.lineTo(px, py + 68 * unit);
  ctx.moveTo(px + 70 * unit, py + 40 * unit);
  ctx.lineTo(px + 70 * unit, py + 68 * unit);
  ctx.stroke();

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(ang);
  const khaki = '#cfc6b0';
  const edge = '#8f8672';
  ctx.lineWidth = 2;
  ctx.fillStyle = '#a89f8b';
  ctx.beginPath();
  ctx.roundRect(-20 * unit, -34 * unit, 30 * unit, 68 * unit, 6 * unit);
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.stroke();
  ctx.fillStyle = khaki;
  ctx.strokeStyle = edge;
  for (const oy of [-34, 2]) {
    ctx.beginPath();
    ctx.roundRect(8 * unit, oy * unit, 168 * unit, 30 * unit, 13 * unit);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  for (const oy of [-31, 5]) {
    ctx.beginPath();
    ctx.roundRect(13 * unit, oy * unit, 158 * unit, 8 * unit, 4 * unit);
    ctx.fill();
  }
  ctx.fillStyle = '#6e675a';
  for (const oy of [-36, 0]) {
    ctx.beginPath();
    ctx.roundRect(172 * unit, oy * unit, 13 * unit, 34 * unit, 4 * unit);
    ctx.fill();
  }
  ctx.fillStyle = '#4a443a';
  for (const oy of [-30, 9]) {
    ctx.beginPath();
    ctx.roundRect(-36 * unit, oy * unit, 17 * unit, 21 * unit, 4 * unit);
    ctx.fill();
  }
  ctx.restore();
}

function draw() {
  const p = progress();
  const drop = p * DROP * H;
  const horizon = H * 0.3;

  ctx.clearRect(0, 0, W, H);

  // Morning sky and a pale sun high right.
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#aecde0');
  sky.addColorStop(1, '#f3ead2');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizon + 2);
  ctx.fillStyle = 'rgba(255, 242, 207, 0.45)';
  ctx.beginPath();
  ctx.arc(W * 0.87, H * 0.12, 100 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff6df';
  ctx.beginPath();
  ctx.arc(W * 0.87, H * 0.12, 38 * unit, 0, Math.PI * 2);
  ctx.fill();

  drawRidges(horizon);
  drawSea(horizon);

  // Thin mist along the treetop horizon.
  const mist = ctx.createLinearGradient(0, horizon, 0, horizon + 26 * unit);
  mist.addColorStop(0, 'rgba(240, 244, 238, 0.5)');
  mist.addColorStop(1, 'rgba(240, 244, 238, 0)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, horizon, W, 26 * unit);

  // The smoke thread, standing on the horizon once the cab is high enough to see it.
  const smokeX = W * 0.72;
  const v = smooth(SMOKE_IN[0], SMOKE_IN[1], p);
  if (v > 0.01) {
    const baseY = horizon - 4;
    const lift = (46 + 130 * v) * unit;
    ctx.lineCap = 'round';
    for (const [lw, col] of [[10 * unit, `rgba(148, 155, 160, ${0.32 * v})`], [3.4 * unit, `rgba(138, 146, 152, ${0.95 * v})`]]) {
      ctx.lineWidth = lw;
      ctx.strokeStyle = col;
      ctx.beginPath();
      ctx.moveTo(smokeX, baseY);
      for (let i = 1; i <= 12; i++) {
        const t = i / 12;
        ctx.lineTo(smokeX + Math.sin(t * 6.5 + 1.4) * (3 + 9 * t) * unit + t * 12 * unit, baseY - t * lift);
      }
      ctx.stroke();
    }
  }

  // Red ring marking the plume, with its tag on clear sky beside it.
  const ringA = smooth(RING_IN[0], RING_IN[1], p);
  if (ringA > 0.01) {
    const ringY = horizon - 66 * unit;
    ctx.setLineDash([9 * unit, 7 * unit]);
    ctx.strokeStyle = `rgba(216, 64, 42, ${0.95 * ringA})`;
    ctx.lineWidth = 3.5 * unit;
    ctx.beginPath();
    ctx.arc(smokeX + 6 * unit, ringY, 54 * unit, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = `700 ${Math.round(12 * unit)}px Inter, sans-serif`;
    ctx.fillStyle = `rgba(196, 58, 38, ${ringA})`;
    ctx.fillText('SMOKE', smokeX + 68 * unit, ringY + 4 * unit);
  }

  drawTower(drop);
  CROWNS.forEach((c) => drawCrown(c, drop));
  drawGlasses(p, horizon);

  elevOut.textContent = `${(ELEV_BASE + Math.round(p * CLIMB_M)).toLocaleString('en-US')} M`;
}

function frame() {
  draw();
  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
resize();
frame();
