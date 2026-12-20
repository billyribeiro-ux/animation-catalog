/**
 * Green woodturning. A bowl blank spins between centres while a gouge rides the rest,
 * peeling ribbon shavings that curl, drop and heap below; the silhouette morphs from
 * cylinder to bowl back and the wheel coasts to rest on the finished green bowl. The
 * whole scene is a pure function of the loop clock, so it warms up, holds its finished
 * state and loops without kept state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 11.0;        // seconds of the full cycle
const FADE = 0.8;         // seconds of the fade back to the first frame
const APPROACH = 1.35;    // seconds until the gouge touches the blank
const CUT_END = 4.6;      // seconds when the bowl back is fully cut
const PARK_END = 5.4;     // seconds when the gouge sits parked on the rest
const STOP_END = 5.9;     // seconds when the spindle has fully stopped
const RPM = 420;          // spindle speed while cutting
const SPAWN_EVERY = 0.13; // seconds between peeled ribbons
const GROW = 0.85;        // seconds a ribbon stays on the gouge, curling
const FALL = 0.72;        // seconds a free ribbon takes to reach the heap
const PILE_MAX = 24;      // curls kept in the heap under the blank
// ---------------------------------------------------------------------------------------------

const COAST = STOP_END - PARK_END;
const CUT_SPAN = CUT_END - APPROACH;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const srand = (k) => {
  const x = Math.sin(k * 127.1 + 3.7) * 43758.5453;
  return x - Math.floor(x);
};
const ribbonAng0 = (k) => -1.25 + (srand(k * 3.3) - 0.5) * 0.5; // peel angle of ribbon k

function rpmAt(t) {
  if (t <= PARK_END) return RPM;
  if (t >= STOP_END) return 0;
  return (RPM * (1 + Math.cos((Math.PI * (t - PARK_END)) / COAST))) / 2;
}

function revsAt(t) { // exact integral of rpmAt, in revolutions
  if (t <= PARK_END) return (RPM / 60) * t;
  const dt = clamp(t - PARK_END, 0, COAST);
  return (RPM / 60) * (PARK_END + dt / 2 + (COAST / (2 * Math.PI)) * Math.sin((Math.PI * dt) / COAST));
}

function cutProgress(t) {
  const x = clamp((t - APPROACH) / CUT_SPAN, 0, 1);
  return x * x; // eased: the gouge dwells at the rim, then sweeps the bowl's back
}

function bowlRadius(u) { // fair bowl-back curve: foot 0.55, belly 0.78, rim 0.42
  if (u < 0.4) return 0.55 + 0.23 * Math.sin(((u / 0.4) * Math.PI) / 2);
  return 0.78 - 0.36 * Math.pow((u - 0.4) / 0.6, 1.3);
}

const RIBBONS = [];
for (let b = APPROACH + 0.12; b <= CUT_END - 0.06; b += SPAWN_EVERY) RIBBONS.push(b);

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const panel = document.querySelector('.copy');
const rpmEl = document.querySelector('[data-rpm]');
const cutEl = document.querySelector('[data-cut]');

let W = 0;
let H = 0;
const S = { s: 1, cx: 0, cy: 0, bx0: 0, bl: 0, r: 0, bedY: 0, restY: 0, groundY: 0 };

function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(240, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const box = panel.getBoundingClientRect();
  const side = W > 760;
  const fx0 = side ? box.right + 44 : 14;
  const fy0 = side ? 20 : box.bottom + 14;
  const fw = Math.max(120, W - fx0 - 20);
  const fh = Math.max(120, H - fy0 - 18);
  const s = clamp(Math.min(fw / 730, fh / 575), 0.1, 1.15);
  S.s = s;
  S.cx = fx0 + fw / 2;
  S.cy = fy0 + fh * 0.5;
  S.bl = 452 * s;
  S.bx0 = S.cx - 226 * s;
  S.r = 165 * s;
  S.bedY = S.cy + 205 * s;
  S.restY = S.cy + 178 * s;
  S.groundY = S.cy + 285 * s;
}

function radiusAt(u, uf, cutting) { // silhouette radius at fraction u along the blank
  if (!cutting) return uf <= 0.001 ? S.r * bowlRadius(u) : S.r;
  const d = u - uf; // right of the tool is already cut
  if (d > 0.02) return S.r * bowlRadius(u);
  if (d < -0.02) return S.r;
  const f = (d + 0.02) / 0.04;
  return S.r * ((1 - f) + f * bowlRadius(u));
}

function toolPose(t) {
  const p = cutProgress(t);
  const uf = 1 - p;
  const cutting = p > 0.001 && p < 0.999;
  let x = S.bx0 + uf * S.bl;
  let y = S.cy + radiusAt(Math.min(uf, 1), uf, cutting);
  if (t > CUT_END) {
    const q = clamp((t - CUT_END) / (PARK_END - CUT_END), 0, 1);
    const e = q * q * (3 - 2 * q);
    x += (S.cx - 20 * S.s - x) * e;
    y += (S.restY - 8 * S.s - y) * e;
  }
  return { x, y };
}

function roundRect(x, y, w, h, r) {
  const rr = Math.max(1, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(2, w), Math.max(2, h), rr);
  ctx.fill();
  ctx.stroke();
}

function strokePts(pts, width, colour) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.lineWidth = width;
  ctx.strokeStyle = colour;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function spiral(x, y, ang0, len, curl, turn) {
  const pts = [[x, y]];
  let a = ang0;
  let r = curl;
  const n = 24;
  const ds = Math.max(1.5, len / n);
  for (let i = 0; i < n; i++) {
    a += (ds / Math.max(8, r)) * turn;
    r = Math.max(9, r - ds * 0.055);
    x += Math.cos(a) * ds;
    y += Math.sin(a) * ds;
    pts.push([x, y]);
  }
  return pts;
}

function drawLathe(s) {
  ctx.strokeStyle = '#2e2115';
  ctx.lineWidth = 2.5;
  ctx.fillStyle = 'rgba(120, 96, 60, 0.35)';
  ctx.beginPath();
  ctx.ellipse(S.cx, S.groundY + 4 * s, 350 * s, 8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4b3927';
  roundRect(S.cx - 372 * s, S.bedY, 744 * s, 17 * s, 6 * s);
  for (const lx of [-336, 336]) roundRect(S.cx + lx * s - 13 * s, S.bedY + 17 * s, 26 * s, S.groundY - S.bedY - 17 * s, 5 * s);
  ctx.fillStyle = '#5a3d26';
  roundRect(S.cx - 352 * s, S.cy - 250 * s, 100 * s, S.bedY - S.cy + 250 * s, 8 * s);
  ctx.fillStyle = '#8f989f';
  roundRect(S.cx - 252 * s, S.cy - 30 * s, 16 * s, 60 * s, 4 * s);
  ctx.fillStyle = '#565f66';
  roundRect(S.cx - 238 * s, S.cy - 62 * s, 12 * s, 124 * s, 3 * s);
  ctx.fillStyle = '#5a3d26';
  roundRect(S.cx + 272 * s, S.cy - 120 * s, 80 * s, S.bedY - S.cy + 120 * s, 8 * s);
  ctx.fillStyle = '#8f989f';
  roundRect(S.cx + 240 * s, S.cy - 12 * s, 32 * s, 24 * s, 4 * s);
  ctx.fillStyle = '#565f66';
  ctx.beginPath();
  ctx.moveTo(S.cx + 240 * s, S.cy - 7 * s);
  ctx.lineTo(S.cx + 228 * s, S.cy);
  ctx.lineTo(S.cx + 240 * s, S.cy + 7 * s);
  ctx.closePath();
  ctx.fill();
}

function drawBlank(tt, s, uf, cutting, revs, fade) {
  const n = 56;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = S.bx0 + u * S.bl;
    const y = S.cy - radiusAt(u, uf, cutting);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.quadraticCurveTo(S.bx0 + S.bl + 16 * s, S.cy, S.bx0 + S.bl, S.cy + radiusAt(1, uf, cutting));
  for (let i = n; i >= 0; i--) {
    const u = i / n;
    ctx.lineTo(S.bx0 + u * S.bl, S.cy + radiusAt(u, uf, cutting));
  }
  ctx.closePath();
  ctx.fillStyle = '#f1e2ba';
  ctx.fill();
  ctx.strokeStyle = '#6d4a2a';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // rotating surface marks
  for (let m = 0; m < 6; m++) {
    const u = 0.12 + m * 0.15;
    const a = revs * Math.PI * 2 + m * 2.3;
    const c = Math.cos(a);
    if (c < 0.15) continue;
    const near = Math.max(0, Math.sin(a));
    const r = radiusAt(u, uf, cutting) * 0.94;
    const x = S.bx0 + u * S.bl;
    ctx.globalAlpha = fade * (0.1 + 0.26 * near);
    ctx.strokeStyle = '#c9a86a';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 16 * s, S.cy - r * c);
    ctx.lineTo(x + 16 * s, S.cy - r * c);
    ctx.stroke();
  }
  ctx.globalAlpha = fade;
  // spin arcs
  const spin = rpmAt(tt) / RPM;
  if (spin > 0.02) {
    ctx.globalAlpha = fade * 0.5 * spin;
    ctx.strokeStyle = '#a5763c';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 9]);
    for (const u of [0.22, 0.52, 0.82]) {
      const r = radiusAt(u, uf, cutting) + 12 * s;
      const x = S.bx0 + u * S.bl;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(x, S.cy, r, (side * Math.PI) / 2 - 0.34, (side * Math.PI) / 2 + 0.34);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    ctx.globalAlpha = fade;
  }
  // wet sheen along the cut face
  const p = cutProgress(tt);
  if (p > 0.03) {
    ctx.globalAlpha = fade * 0.55;
    ctx.strokeStyle = '#fff6e0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const u = uf + (i / 20) * (1 - uf);
      const x = S.bx0 + u * S.bl;
      const y = S.cy - radiusAt(u, uf, true) + 8 * s;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.globalAlpha = fade;
  }
}

function drawRestAndGouge(tt, s) {
  ctx.strokeStyle = '#3d4348';
  ctx.lineWidth = 2;
  ctx.fillStyle = '#6a7178';
  roundRect(S.cx - 205 * s, S.restY, 455 * s, 13 * s, 6 * s);
  roundRect(S.cx + 148 * s, S.restY + 13 * s, 13 * s, S.bedY - S.restY - 13 * s, 3 * s);
  const pose = toolPose(tt);
  const ang = -0.58;
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  const hx = pose.x + dx * 112 * s;
  const hy = pose.y + dy * 112 * s;
  strokePts([[pose.x, pose.y], [hx, hy]], 14 * s, '#4a525a');
  strokePts([[pose.x, pose.y], [hx, hy]], 9 * s, '#ccd3d8');
  ctx.strokeStyle = '#e6ecef';
  ctx.lineWidth = 3.5 * s;
  ctx.beginPath();
  ctx.arc(pose.x + dx * 6 * s, pose.y + dy * 6 * s, 7 * s, ang + Math.PI - 1.2, ang + Math.PI + 1.2);
  ctx.stroke();
  const px = hx + dx * 8 * s;
  const py = hy + dy * 8 * s;
  strokePts([[px, py], [px + dx * 72 * s, py + dy * 72 * s]], 21 * s, '#5d3c20');
  ctx.fillStyle = '#b9a06a';
  ctx.beginPath();
  ctx.arc(px, py, 10.5 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawRibbon(pts, k, s) {
  const lum = 52 + srand(k * 5.3) * 12;
  strokePts(pts, 9 * s, `hsl(42, 48%, ${lum}%)`);
  ctx.globalAlpha *= 0.85;
  strokePts(pts, 3 * s, 'hsl(46, 70%, 80%)');
  ctx.globalAlpha /= 0.85;
}

function drawShavings(tt, s) {
  const landed = [];
  for (let k = 0; k < RIBBONS.length; k++) {
    const born = RIBBONS[k];
    const age = tt - born;
    if (age < 0) continue;
    if (age < GROW) {
      const e = age / GROW;
      const len = 168 * s * e * (2 - e);
      if (len < 8 * s) continue;
      const curl = (50 - 18 * e) * s * (0.85 + 0.3 * srand(k * 9.1));
      const pose = toolPose(tt);
      drawRibbon(spiral(pose.x, pose.y, ribbonAng0(k), len, curl, 1), k, s);
    } else if (age < GROW + FALL) {
      const tf = age - GROW;
      const pose = toolPose(born + GROW);
      const dx = 30 * tf * s;
      const dy = s * (-70 * tf + 365 * tf * tf);
      drawRibbon(spiral(pose.x + dx, pose.y + dy, ribbonAng0(k) + tf * 2.1, 140 * s, 30 * s, 1), k, s);
    } else {
      landed.push(k);
    }
  }
  const first = Math.max(0, landed.length - PILE_MAX);
  for (let i = first; i < landed.length; i++) {
    const k = landed[i];
    const rx = S.bx0 + S.bl * (0.08 + 0.82 * srand(k * 3.13));
    const row = i % 6;
    const tier = Math.floor(i / 6) % 2;
    const ry = S.groundY - 9 * s - tier * 16 * s - (row % 2) * 4 * s;
    const r0 = 0.6 + srand(k) * 2.2;
    drawRibbon(spiral(rx, ry, r0, 92 * s, (30 + 6 * srand(k * 7.7)) * s, srand(k * 7.7) > 0.5 ? 1 : -1), k, s);
  }
}

function draw(tt) {
  const s = S.s;
  const fade = tt > LOOP - FADE ? clamp(1 - (tt - (LOOP - FADE)) / FADE, 0, 1) : 1;
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#e7d8b8';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#dbc9a4';
  ctx.fillRect(0, S.groundY, W, H - S.groundY);
  ctx.strokeStyle = '#bda77c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W * 0.03, S.groundY + 1);
  ctx.lineTo(W * 0.98, S.groundY + 1);
  ctx.stroke();
  // workshop wall: a deep brown-green shed panel behind headstock, blank and tailstock,
  // so the cream blank reads as a strong silhouette; bed, legs and floor stay as they were
  const wx0 = S.cx - 380 * s;
  const wy0 = S.cy - 292 * s;
  ctx.fillStyle = '#363f2c';
  ctx.strokeStyle = '#262d1d';
  ctx.lineWidth = 3;
  roundRect(wx0, wy0, 760 * s, S.bedY - wy0, 12 * s);
  ctx.strokeStyle = 'rgba(14, 20, 8, 0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let py = wy0 + 46 * s; py < S.bedY - 14 * s; py += 46 * s) {
    ctx.moveTo(wx0 + 10 * s, py);
    ctx.lineTo(wx0 + 750 * s, py);
  }
  ctx.stroke();
  ctx.globalAlpha = fade;
  const p = cutProgress(tt);
  drawLathe(s);
  drawBlank(tt, s, 1 - p, p > 0.001 && p < 0.999, revsAt(tt), fade);
  drawRestAndGouge(tt, s);
  drawShavings(tt, s);
  ctx.globalAlpha = 1;
}

layout();
window.addEventListener('resize', layout);

let startOk = false;
let t0 = null;
document.fonts.ready.then(() => {
  startOk = true;
  layout();
});

function frame(now) {
  if (startOk && t0 === null) t0 = now;
  const t = t0 === null ? 0 : Math.max(0, (now - t0) / 1000);
  const tt = t % LOOP;
  draw(tt);
  if (rpmEl) rpmEl.textContent = `${Math.round(rpmAt(tt))}`;
  if (cutEl) cutEl.textContent = `${Math.round(cutProgress(tt) * 100)}%`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
