/**
 * Ferry loading at the linkspan, worked by scroll.
 *
 * A fixed canvas stage sits behind a tall spacer track; every frame is a pure function of
 * scroll progress, so the gate's 0 / 50 / 100% stops land on three settled states: the
 * linkspan and stern ramp dropping to the quay, cars and a truck rolling aboard between the
 * lane stripes past tie-down chains, and the ramp hoisted as the ferry pulls out in foam.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 600; // scroll track height, in viewport heights
const RAMP_DROP_END = 0.2; // scroll progress where the linkspan seats on the sill
const RAMP_RAISE_START = 0.78; // scroll progress where the linkspan starts hoisting
const DEPART_START = 0.8; // scroll progress where the ferry begins to pull out
const DEPART_SHIFT = 0.05; // how far the ferry pulls out, as a fraction of viewport width
// ----------------------------------------------------------------------------------------------

const YW = 0.635; // waterline, fraction of viewport height
const PIVOT = { x: 0.845, y: 0.445 }; // linkspan pivot, fractions of the viewport
const RAMP_LEN = 0.152; // linkspan length, fraction of viewport width
const PHI_SEATED = 0.402;
const PHI_DROPPING = -0.3;
const PHI_RAISED = -0.62;
const LANE_Y = [0.573, 0.523, 0.468]; // wheel baselines: near, mid, far lane

// Slots are the nose position once parked; every body extends left of it by its own
// length (0.046W car, 0.092W truck), so slots stay >= 0.53 for the truck and >= 0.48
// for cars to keep all four inside the cutaway opening (x 0.42W-0.695W).
const vehicles = [
  { kind: 'car', color: '#4f7fb5', lane: 2, slot: 0.49, wait: 0.875, t0: 0.14, t1: 0.24 },
  { kind: 'car', color: '#e2b23c', lane: 1, slot: 0.6, wait: 0.928, t0: 0.34, t1: 0.52 },
  { kind: 'truck', color: '#d9542f', lane: 0, slot: 0.615, wait: 1.1, t0: 0.44, t1: 0.68 },
  { kind: 'car', color: '#c94f3f', lane: 1, slot: 0.66, wait: 1.1, t0: 0.62, t1: 0.78 },
];

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;

function layout() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(layout).observe(stage);
layout();

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const DEG = Math.PI / 180;

const countEl = document.querySelector('[data-count]');
const rampEl = document.querySelector('[data-ramp]');
const moorEl = document.querySelector('[data-moor]');
const stageRows = [...document.querySelectorAll('[data-stage]')];

const LABEL_FONT = '500 12px "Inter Var", Inter, system-ui, sans-serif';

function readProgress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 1 ? clamp01(window.scrollY / max) : 0;
}

function rampAngle(p) {
  if (p < RAMP_DROP_END) return PHI_DROPPING + (PHI_SEATED - PHI_DROPPING) * smooth(0, RAMP_DROP_END, p);
  if (p < RAMP_RAISE_START) return PHI_SEATED;
  return PHI_SEATED + (PHI_RAISED - PHI_SEATED) * smooth(RAMP_RAISE_START, 1, p);
}

function flapAngle(p) {
  if (p < RAMP_DROP_END) return 52 * DEG - 30 * DEG * smooth(0, RAMP_DROP_END, p);
  if (p < RAMP_RAISE_START) return 22 * DEG;
  return 22 * DEG + 68 * DEG * smooth(RAMP_RAISE_START, 1, p);
}

function callout(text, lx, ly, tx, ty, mode) {
  ctx.font = LABEL_FONT;
  const w = ctx.measureText(text).width;
  ctx.strokeStyle = mode === 'light' ? 'rgba(235, 243, 248, 0.4)' : 'rgba(30, 48, 64, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(lx, ly);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.fillStyle = mode === 'light' ? 'rgba(235, 243, 248, 0.9)' : 'rgba(30, 48, 64, 0.85)';
  ctx.beginPath();
  ctx.arc(tx, ty, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = mode === 'light' ? 'rgba(10, 22, 32, 0.66)' : 'rgba(255, 255, 255, 0.8)';
  ctx.beginPath();
  ctx.roundRect(lx - 8, ly - 11, w + 16, 22, 7);
  ctx.fill();
  ctx.fillStyle = mode === 'light' ? '#e8eff4' : '#22313f';
  ctx.fillText(text, lx, ly + 4);
}

function cloud(x, y, r) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.42, 0, 0, Math.PI * 2);
  ctx.ellipse(x + r * 0.7, y + r * 0.12, r * 0.62, r * 0.3, 0, 0, Math.PI * 2);
  ctx.ellipse(x - r * 0.75, y + r * 0.14, r * 0.5, r * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
}

function bollard(x, y) {
  ctx.fillStyle = '#39424c';
  ctx.beginPath();
  ctx.roundRect(x - 5, y - 18, 10, 18, 2);
  ctx.roundRect(x - 9, y - 24, 18, 8, 3);
  ctx.fill();
}

function vehiclePath(vh, phiNow) {
  const px = PIVOT.x * W;
  const py = PIVOT.y * H;
  const tx = px - Math.cos(phiNow) * RAMP_LEN * W;
  const ty = py + Math.sin(phiNow) * RAMP_LEN * W;
  const pts = [
    [vh.wait * W, H * 0.418],
    [W * 0.862, H * 0.434],
    [tx, ty],
    [W * 0.688, LANE_Y[0] * H],
    [vh.slot * W, LANE_Y[vh.lane] * H],
  ];
  const segs = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    segs.push({ a: pts[i], b: pts[i + 1], d });
    total += d;
  }
  return { segs, total };
}

function pointAt(path, u) {
  let dist = u * path.total;
  for (const seg of path.segs) {
    if (dist <= seg.d) {
      const t = seg.d > 0 ? dist / seg.d : 0;
      return [
        seg.a[0] + (seg.b[0] - seg.a[0]) * t,
        seg.a[1] + (seg.b[1] - seg.a[1]) * t,
        Math.atan2(seg.b[1] - seg.a[1], seg.b[0] - seg.a[0]),
      ];
    }
    dist -= seg.d;
  }
  const last = path.segs[path.segs.length - 1];
  return [last.b[0], last.b[1], 0];
}

function drawVehicle(vh, x, y, ang, v) {
  const sc = [1, 0.94, 0.88][vh.lane];
  const rot = v > 0.001 && v < 0.999 ? ang - Math.PI : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(sc, sc);
  ctx.fillStyle = '#22303c';
  if (vh.kind === 'car') {
    const cw = W * 0.046;
    const ch = H * 0.023;
    ctx.beginPath();
    ctx.arc(-cw * 0.68, -4, 4.5, 0, Math.PI * 2);
    ctx.arc(-cw * 0.2, -4, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = vh.color;
    ctx.beginPath();
    ctx.roundRect(-cw, -ch * 1.6, cw, ch, 4);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-cw * 0.74, -ch * 2.3, cw * 0.5, ch * 0.85, 3);
    ctx.fill();
  } else {
    const tw = W * 0.092;
    ctx.beginPath();
    ctx.arc(-tw * 0.85, -5, 5, 0, Math.PI * 2);
    ctx.arc(-tw * 0.5, -5, 5, 0, Math.PI * 2);
    ctx.arc(-tw * 0.12, -5, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e3ddd0';
    ctx.beginPath();
    ctx.roundRect(-tw + W * 0.026, -H * 0.058, W * 0.064, H * 0.058, 2);
    ctx.fill();
    ctx.fillStyle = vh.color;
    ctx.beginPath();
    ctx.roundRect(-tw, -H * 0.046, W * 0.024, H * 0.046, 3);
    ctx.fill();
    if (v >= 0.999) {
      ctx.strokeStyle = 'rgba(233, 190, 92, 0.95)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-tw + W * 0.036, -H * 0.058);
      ctx.lineTo(-tw + W * 0.046, -2);
      ctx.moveTo(-tw + W * 0.07, -H * 0.058);
      ctx.lineTo(-tw + W * 0.08, -2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function draw(p) {
  const dep = smooth(DEPART_START, 1, p);
  const fx = -dep * DEPART_SHIFT * W;
  const phi = rampAngle(p);
  const flapA = flapAngle(p);
  const px = PIVOT.x * W;
  const py = PIVOT.y * H;
  const len = RAMP_LEN * W;
  const tx = px - Math.cos(phi) * len;
  const ty = py + Math.sin(phi) * len;
  const apronY = H * 0.43;

  // sky, sun, clouds
  const sky = ctx.createLinearGradient(0, 0, 0, YW * H);
  sky.addColorStop(0, '#d8e6ee');
  sky.addColorStop(0.7, '#ecf0ea');
  sky.addColorStop(1, '#f7f1e3');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, YW * H);
  const sun = ctx.createRadialGradient(W * 0.22, H * 0.13, 4, W * 0.22, H * 0.13, W * 0.11);
  sun.addColorStop(0, 'rgba(255, 246, 220, 0.95)');
  sun.addColorStop(0.35, 'rgba(255, 240, 205, 0.45)');
  sun.addColorStop(1, 'rgba(255, 240, 205, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, W * 0.5, H * 0.4);
  cloud(W * 0.6, H * 0.115, W * 0.05);
  cloud(W * 0.79, H * 0.185, W * 0.036);

  // sea
  const sea = ctx.createLinearGradient(0, YW * H, 0, H);
  sea.addColorStop(0, '#3a7f95');
  sea.addColorStop(0.5, '#2a5f76');
  sea.addColorStop(1, '#1c4256');
  ctx.fillStyle = sea;
  ctx.fillRect(0, YW * H, W, H - YW * H);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(0, YW * H, W, 1.5);
  ctx.strokeStyle = 'rgba(214, 236, 242, 0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 26; i++) {
    const wx = (i * 0.047 * W + 0.02 * W) % (W * 1.02);
    const wy = YW * H + (0.03 + (i % 5) * 0.062) * H;
    const wl = W * 0.028;
    ctx.moveTo(wx, wy);
    ctx.quadraticCurveTo(wx + wl * 0.5, wy - 3, wx + wl, wy);
  }
  ctx.stroke();

  // quay, bollards, fenders, pier column
  const qX = W * 0.845;
  ctx.fillStyle = '#b3aa9b';
  ctx.fillRect(qX, apronY, W - qX, H * 0.026);
  ctx.fillStyle = '#a1978a';
  ctx.fillRect(qX, apronY + H * 0.026, W - qX, H * 0.8 - apronY - H * 0.026);
  ctx.strokeStyle = 'rgba(80, 70, 58, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let sx = qX + W * 0.045; sx < W; sx += W * 0.045) {
    ctx.moveTo(sx, apronY + H * 0.026);
    ctx.lineTo(sx, H * 0.8);
  }
  ctx.stroke();
  bollard(W * 0.872, apronY);
  bollard(W * 0.965, apronY);
  ctx.fillStyle = '#2e3a44';
  ctx.beginPath();
  ctx.arc(qX + 5, H * 0.5, 9, 0, Math.PI * 2);
  ctx.arc(qX + 5, H * 0.585, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5f6b76';
  ctx.fillRect(W * 0.838, apronY + H * 0.026, W * 0.014, H * (YW + 0.065) - apronY);

  // mooring line, slack then gone
  const sternX = W * 0.705 + fx;
  if (dep < 0.55) {
    ctx.strokeStyle = `rgba(74, 56, 40, ${0.75 * (1 - dep / 0.55)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(W * 0.872, apronY - 14);
    ctx.quadraticCurveTo((W * 0.872 + sternX) / 2, H * 0.6, sternX, H * 0.5);
    ctx.stroke();
  }

  // linkspan ramp
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(Math.PI - phi);
  ctx.fillStyle = '#8d99a5';
  ctx.beginPath();
  ctx.roundRect(0, -9, len, 18, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 52, 62, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(40, 52, 62, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = 10; gx < len - 6; gx += 14) {
    ctx.moveTo(gx, -9);
    ctx.lineTo(gx, 9);
  }
  ctx.stroke();
  ctx.strokeStyle = '#5b6874';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(4, -16);
  ctx.lineTo(len - 4, -16);
  ctx.moveTo(4, 16);
  ctx.lineTo(len - 4, 16);
  ctx.stroke();
  ctx.fillStyle = '#4a5661';
  ctx.beginPath();
  ctx.arc(len - 6, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // ferry, shifted out by fx at departure
  ctx.save();
  ctx.translate(fx, 0);
  const bowTipX = W * 0.355;
  const bowTipY = H * 0.415;
  const hull = new Path2D();
  hull.moveTo(bowTipX, bowTipY);
  hull.quadraticCurveTo(W * 0.368, H * 0.58, W * 0.415, H * 0.72);
  hull.lineTo(W * 0.682, H * 0.72);
  hull.lineTo(W * 0.705, H * 0.66);
  hull.lineTo(W * 0.705, H * 0.375);
  hull.lineTo(W * 0.425, H * 0.375);
  hull.quadraticCurveTo(W * 0.382, H * 0.382, bowTipX, bowTipY);
  ctx.fillStyle = '#dde3e8';
  ctx.fill(hull);
  ctx.strokeStyle = 'rgba(36, 56, 74, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke(hull);
  ctx.save();
  ctx.clip(hull);
  ctx.fillStyle = '#223a4e';
  ctx.fillRect(W * 0.34, H * 0.615, W * 0.38, H * 0.045);
  ctx.restore();

  // cutaway vehicle deck
  ctx.fillStyle = '#16232e';
  ctx.fillRect(W * 0.42, H * 0.42, W * 0.275, H * 0.155);
  ctx.fillStyle = '#0d161e';
  ctx.fillRect(W * 0.42, H * 0.575, W * 0.275, H * 0.01);
  ctx.strokeStyle = 'rgba(20, 34, 46, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let hx = W * 0.42; hx < W * 0.695; hx += 12) {
    ctx.moveTo(hx, H * 0.42);
    ctx.lineTo(hx + 7, H * 0.42 - 7);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(226, 236, 244, 0.3)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 9]);
  ctx.beginPath();
  ctx.moveTo(W * 0.425, H * 0.475);
  ctx.lineTo(W * 0.69, H * 0.475);
  ctx.moveTo(W * 0.425, H * 0.53);
  ctx.lineTo(W * 0.69, H * 0.53);
  ctx.stroke();
  ctx.setLineDash([]);
  // tie-down chains along the sill and forward bulkhead, lashing straps on the top edge
  ctx.strokeStyle = 'rgba(148, 160, 172, 0.85)';
  ctx.lineWidth = 1.5;
  for (let cx = W * 0.434, i = 0; cx < W * 0.686; cx += W * 0.0115, i++) {
    ctx.beginPath();
    ctx.ellipse(cx, H * 0.58, 4.5, 2.7, i % 2 ? 0.6 : -0.6, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let cy = H * 0.44, j = 0; cy < H * 0.562; cy += 9.5, j++) {
    ctx.beginPath();
    ctx.ellipse(W * 0.428, cy, 2.6, 4.2, j % 2 ? 0.55 : -0.55, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(160, 172, 184, 0.6)';
  ctx.lineWidth = 2.5;
  for (let sx = W * 0.446; sx < W * 0.68; sx += W * 0.033) {
    ctx.beginPath();
    ctx.moveTo(sx, H * 0.424);
    ctx.lineTo(sx + 5, H * 0.443);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx + 7, H * 0.446, 2.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.lineWidth = 1;
  ctx.fillStyle = '#7f8b96';
  ctx.fillRect(W * 0.682, H * 0.545, W * 0.02, H * 0.032);

  // stern ramp flap
  const hingeX = W * 0.705;
  const hingeY = H * 0.44;
  const flapLen = H * 0.115;
  const flapEx = hingeX - Math.sin(flapA) * flapLen;
  const flapEy = hingeY + Math.cos(flapA) * flapLen;
  ctx.strokeStyle = '#93a0ac';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hingeX, hingeY);
  ctx.lineTo(flapEx, flapEy);
  ctx.stroke();
  ctx.lineWidth = 1;

  // vehicles, far lanes painted first; count aboard from where each is drawn, so the
  // readout always agrees with the picture (nose inside the cutaway opening = aboard)
  const ordered = [...vehicles].sort((a, b) => b.lane - a.lane);
  let aboard = 0;
  for (const vh of ordered) {
    const v = smooth(vh.t0, vh.t1, p);
    const [x, y, ang] = pointAt(vehiclePath(vh, phi), v);
    if (x <= W * 0.695) aboard += 1;
    drawVehicle(vh, x, y, ang, v);
  }

  // superstructure, bridge, funnel, mast
  ctx.fillStyle = '#eef1f4';
  ctx.beginPath();
  ctx.roundRect(W * 0.49, H * 0.215, W * 0.2, H * 0.16, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(36, 56, 74, 0.4)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W * 0.49, H * 0.215);
  ctx.lineTo(W * 0.455, H * 0.3);
  ctx.lineTo(W * 0.49, H * 0.3);
  ctx.closePath();
  ctx.fillStyle = '#e2e7ec';
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2c4a66';
  for (let r = 0; r < 2; r++) {
    for (let k = 0; k < 8; k++) {
      ctx.fillRect(W * 0.502 + k * W * 0.023, H * (0.245 + r * 0.05), W * 0.014, H * 0.024);
    }
  }
  ctx.fillStyle = '#c94f2e';
  ctx.beginPath();
  ctx.moveTo(W * 0.585, H * 0.125);
  ctx.lineTo(W * 0.635, H * 0.125);
  ctx.lineTo(W * 0.628, H * 0.215);
  ctx.lineTo(W * 0.592, H * 0.215);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(36, 56, 74, 0.4)';
  ctx.stroke();
  ctx.fillStyle = '#20374c';
  ctx.fillRect(W * 0.585, H * 0.125, W * 0.05, H * 0.018);
  ctx.strokeStyle = '#4a5a68';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W * 0.665, H * 0.215);
  ctx.lineTo(W * 0.665, H * 0.145);
  ctx.lineTo(W * 0.645, H * 0.155);
  ctx.stroke();

  // standing foam at the waterline
  ctx.fillStyle = 'rgba(240, 248, 252, 0.3)';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(bowTipX + 6 + i * 9, YW * H + 3 + (i % 2) * 5, 4 - (i % 2), 0, Math.PI * 2);
    ctx.arc(W * 0.7 + i * 8, YW * H + 4 + (i % 2) * 5, 4 - (i % 2), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // departure foam: bow wave, wake trail, waterline streak
  if (dep > 0.02) {
    ctx.fillStyle = `rgba(240, 248, 252, ${0.75 * dep})`;
    for (let i = 0; i < 16; i++) {
      const t = i / 15;
      const wx = sternX + 8 + t * W * 0.12 + Math.sin(i * 2.2 + dep * 6) * 4;
      const wy = YW * H + 6 + Math.sin(i * 1.7 + dep * 9) * H * 0.012 + t * H * 0.02;
      ctx.beginPath();
      ctx.arc(wx, wy, 5.5 * (1 - t) + 2, 0, Math.PI * 2);
      ctx.fill();
    }
    const bowWX = bowTipX + fx;
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(bowWX - 6 + (i % 3) * 8 - i * 2, YW * H + 2 + (i % 2) * 6, 5 - (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = `rgba(240, 248, 252, ${0.5 * dep})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bowWX + 6, YW * H + 2);
    ctx.lineTo(sternX - 4, YW * H + 2);
    ctx.stroke();
  }

  // labels beside what they measure
  callout('Linkspan', W * 0.775, H * 0.335, (px + tx) / 2, (py + ty) / 2, 'ink');
  callout('Stern ramp', W * 0.775, H * 0.625, sternX, H * 0.5, 'ink');
  callout('Vehicle deck', W * 0.46, H * 0.775, W * 0.48 + fx, H * 0.578, 'light');

  // readouts
  countEl.textContent = `${aboard} / 4`;
  rampEl.textContent = p < RAMP_DROP_END ? 'DROPPING' : p < RAMP_RAISE_START ? 'SEATED' : 'HOISTED';
  moorEl.textContent = dep < 0.3 ? 'FAST' : dep < 0.85 ? 'SLACK' : 'CAST OFF';
  const active = p < 0.3 ? 0 : p < 0.76 ? 1 : 2;
  stageRows.forEach((row, i) => row.classList.toggle('on', i === active));
}

function frame() {
  draw(readProgress());
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
