/**
 * Sextant star sight. A brass sextant rides the bottom edge of a phosphor night chart.
 * Dragging the pointer left sweeps the index arm; a brass altitude fan fills behind the
 * arm, the light ray from the star to the index mirror swings, and the split-mirror scope
 * shows the reflected star closing on the horizon image. Hold the arm on the star for half
 * a second and the sight locks: the fan turns phosphor green, the altitude readout settles,
 * and a line of position plots back from the star with a fix. Star twinkle keeps the chart
 * alive between sights. Everything is drawn on one canvas from a clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const REST_ANGLE = 3.5; // index-arm altitude at rest, degrees
const ALTITUDE = 23.4; // the star's true altitude — where the sight locks
const DRAG_SPAN = 320; // pixels of leftward drag from rest to full sweep
const MERGE_TOL = 2.2; // degrees at which the two images read as one
const SWEEP_A = -157; // arm direction at rest, canvas degrees
const SWEEP_B = -123; // arm direction at full altitude
const HOLD_LOCK = 0.35; // seconds the arm must hold at the altitude before the clamp engages
const LOCK_PULSE = 0.55; // seconds of the green lock flash
const LOCK_DRAW = 0.18; // seconds to plot the sight line after the lock
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const altEl = document.querySelector('[data-alt]');
const statusEl = document.querySelector('[data-status]');

const rad = (d) => (d * Math.PI) / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));

let W = 0;
let H = 0;
let u = 1;
let stars = [];
let streaks = [];

function resize() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  u = Math.min(W / 1280, H / 720);
  stars = [];
  streaks = [];
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const count = Math.round((52 * W * H) / (1280 * 720));
  for (let i = 0; i < count; i++) {
    stars.push({ x: rnd(), y: rnd() * 0.6, r: 0.5 + rnd() * 1.3, ph: rnd() * 6.28, sp: 0.4 + rnd() * 1.3 });
  }
  for (let i = 0; i < 7; i++) {
    streaks.push({ x: 0.55 + rnd() * 0.4, y: 0.4 + rnd() * 0.55, w: 0.05 + rnd() * 0.14 });
  }
}

const state = {
  dragging: false,
  x0: 0,
  progress: 0,
  angle: REST_ANGLE,
  target: REST_ANGLE,
  locked: false,
  holdStart: 0,
  lockAt: 0,
};

function lock(t) {
  if (state.locked) return;
  state.locked = true;
  state.lockAt = t;
  state.target = ALTITUDE;
  statusEl.textContent = 'locked — fix plotted';
}

stage.addEventListener('pointerdown', (e) => {
  state.dragging = true;
  state.x0 = e.clientX;
  stage.setPointerCapture(e.pointerId);
  e.preventDefault();
});
stage.addEventListener('pointermove', (e) => {
  if (!state.dragging || state.locked) return;
  const p = Math.max(0, Math.min(1, (state.x0 - e.clientX) / DRAG_SPAN));
  state.progress = p;
  state.target = lerp(REST_ANGLE, ALTITUDE, p);
  if (p > 0.02 && statusEl.textContent.indexOf('measuring') !== 0) {
    statusEl.textContent = 'measuring — hold the star on the horizon';
  }
});
const endDrag = () => {
  state.dragging = false;
};
stage.addEventListener('pointerup', endDrag);
stage.addEventListener('pointercancel', endDrag);

let lastT = 0;

function render(t, dt) {
  state.angle += (state.target - state.angle) * Math.min(1, dt * 14);

  // The clamp engages only once the arm has been held on the star for a beat.
  if (!state.locked) {
    if (state.progress >= 1) {
      if (!state.holdStart) state.holdStart = t;
      else if (t - state.holdStart > HOLD_LOCK) lock(t);
    } else {
      state.holdStart = 0;
    }
  }

  const horizonY = H * 0.34;

  // Sky and sea
  let g = ctx.createLinearGradient(0, 0, 0, horizonY);
  g.addColorStop(0, '#040911');
  g.addColorStop(1, '#0b1928');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, horizonY);
  g = ctx.createLinearGradient(0, horizonY, 0, H);
  g.addColorStop(0, '#0e2236');
  g.addColorStop(1, '#050d18');
  ctx.fillStyle = g;
  ctx.fillRect(0, horizonY, W, H - horizonY);

  // Chart graticule
  ctx.strokeStyle = 'rgba(140, 190, 230, 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < 10; i++) {
    const x = (W / 10) * i;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let i = 1; i < 6; i++) {
    const y = (H / 6) * i;
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();

  // Twinkling field stars
  for (const s of stars) {
    const a = 0.3 + 0.55 * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph));
    ctx.fillStyle = `rgba(190, 230, 255, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s.x * W, s.y * H, s.r * u, 0, Math.PI * 2);
    ctx.fill();
  }

  drawCompassRose();
  drawCoast();

  // The sighted star
  const sx = W * 0.64;
  const sy = H * 0.15;
  const pulse = 1 + 0.14 * Math.sin(t * 2.1);
  const glowR = 30 * u * pulse;
  g = ctx.createRadialGradient(sx, sy, 0, sx, sy, glowR);
  g.addColorStop(0, 'rgba(159, 255, 196, 0.95)');
  g.addColorStop(0.25, 'rgba(159, 255, 196, 0.35)');
  g.addColorStop(1, 'rgba(159, 255, 196, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(sx - glowR, sy - glowR, glowR * 2, glowR * 2);
  ctx.strokeStyle = 'rgba(210, 255, 228, 0.8)';
  ctx.lineWidth = 1.2 * u;
  ctx.beginPath();
  ctx.moveTo(sx - 16 * u, sy);
  ctx.lineTo(sx + 16 * u, sy);
  ctx.moveTo(sx, sy - 16 * u);
  ctx.lineTo(sx, sy + 16 * u);
  ctx.stroke();
  ctx.fillStyle = '#eafff3';
  ctx.beginPath();
  ctx.arc(sx, sy, 3.4 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `500 ${11 * u}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(180, 235, 205, 0.75)';
  ctx.fillText('ALTAIR', sx, sy + 30 * u);

  // Horizon
  ctx.strokeStyle = 'rgba(205, 235, 255, 0.55)';
  ctx.lineWidth = 1.5 * u;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.lineTo(W, horizonY);
  ctx.stroke();

  // Sea streaks plus the star's reflection, which grows as the arm climbs
  ctx.strokeStyle = 'rgba(160, 210, 235, 0.07)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const s of streaks) {
    ctx.moveTo(s.x * W, s.y * H);
    ctx.lineTo((s.x + s.w) * W, s.y * H);
  }
  ctx.stroke();
  const refl = (state.angle / ALTITUDE) * 150 * u;
  if (refl > 4) {
    const rg = ctx.createLinearGradient(0, horizonY, 0, horizonY + refl);
    rg.addColorStop(0, 'rgba(159, 255, 196, 0.4)');
    rg.addColorStop(1, 'rgba(159, 255, 196, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(sx - 5 * u, horizonY, 10 * u, refl);
  }

  drawRay();
  drawSextant(t);
  drawScope(t);
  drawBigReadout(t);
  if (state.locked) drawSightLine(t);

  // Green lock flash across the whole frame
  if (state.locked) {
    const age = t - state.lockAt;
    if (age < LOCK_PULSE) {
      ctx.fillStyle = `rgba(215, 255, 228, ${(0.18 * (1 - age / LOCK_PULSE)).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  altEl.textContent = `${state.angle.toFixed(1)}\u00B0`;
  lastT = t;
}

function drawCompassRose() {
  const cx = W * 0.885;
  const cy = H * 0.17;
  const r = 42 * u;
  ctx.strokeStyle = 'rgba(159, 255, 196, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = rad(i * 45);
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(159, 255, 196, 0.35)';
  ctx.font = `600 ${10 * u}px var(--sans)`;
  ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - r - 6 * u);
}

function drawCoast() {
  ctx.beginPath();
  ctx.moveTo(W * 0.52, H);
  ctx.bezierCurveTo(W * 0.68, H * 0.9, W * 0.78, H * 0.8, W * 0.9, H * 0.72);
  ctx.bezierCurveTo(W * 0.96, H * 0.68, W, H * 0.62, W, H * 0.58);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fillStyle = 'rgba(9, 18, 30, 0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(159, 255, 196, 0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function sextantGeo() {
  const px = W * 0.3;
  const py = H * 0.92;
  const R = Math.min(W, H) * 0.47;
  const f = Math.max(0, Math.min(1, (state.angle - REST_ANGLE) / (ALTITUDE - REST_ANGLE)));
  const dirA = rad(SWEEP_A);
  const dirB = rad(SWEEP_B);
  const dir = dirA + (dirB - dirA) * f;
  return { px, py, R, dirA, dirB, dir, tipX: px + Math.cos(dir) * R, tipY: py + Math.sin(dir) * R };
}

function drawRay() {
  const { tipX, tipY } = sextantGeo();
  const sx = W * 0.64;
  const sy = H * 0.15;
  const scx = W * 0.62;
  const scy = H * 0.46;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(scx, scy);
  };
  ctx.strokeStyle = 'rgba(159, 255, 196, 0.3)';
  ctx.lineWidth = 13 * u;
  path();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(224, 255, 238, 0.95)';
  ctx.lineWidth = 2.5 * u;
  path();
  ctx.stroke();
}

function drawSextant(t) {
  const { px, py, R, dirA, dirB, dir, tipX, tipY } = sextantGeo();

  // Altitude fan filling behind the arm
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.arc(px, py, R * 0.985, dirA, dir);
  ctx.closePath();
  ctx.fillStyle = state.locked ? 'rgba(159, 255, 196, 0.26)' : 'rgba(240, 205, 130, 0.42)';
  ctx.fill();

  // Frame limb down to the bottom edge
  ctx.strokeStyle = '#6e5327';
  ctx.lineWidth = 9 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px + 70 * u, H + 10);
  ctx.stroke();
  ctx.strokeStyle = '#c9a15a';
  ctx.lineWidth = 3 * u;
  ctx.stroke();

  // The graduated arc
  ctx.beginPath();
  ctx.arc(px, py, R, dirA - 0.07, dirB + 0.07);
  ctx.strokeStyle = '#8a6a34';
  ctx.lineWidth = 11 * u;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px, py, R, dirA - 0.07, dirB + 0.07);
  ctx.strokeStyle = '#d9b56e';
  ctx.lineWidth = 4 * u;
  ctx.stroke();

  // Ticks and scale labels
  ctx.font = `500 ${10 * u}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillStyle = 'rgba(217, 181, 110, 0.85)';
  ctx.textAlign = 'center';
  for (let i = 0; i <= 6; i++) {
    const a = dirA + ((dirB - dirA) * i) / 6;
    const c = Math.cos(a);
    const s = Math.sin(a);
    ctx.beginPath();
    ctx.moveTo(px + c * (R - 12 * u), py + s * (R - 12 * u));
    ctx.lineTo(px + c * (R + 14 * u), py + s * (R + 14 * u));
    ctx.strokeStyle = 'rgba(217, 181, 110, 0.7)';
    ctx.lineWidth = 1.5 * u;
    ctx.stroke();
    ctx.fillText(String(i * 5), px + c * (R + 30 * u), py + s * (R + 30 * u) + 4 * u);
  }

  // Telescope, fixed, aimed at the horizon
  const ta = rad(-36);
  ctx.strokeStyle = '#3f4c5a';
  ctx.lineWidth = 13 * u;
  ctx.beginPath();
  ctx.moveTo(px + 26 * u, py - 6 * u);
  ctx.lineTo(px + Math.cos(ta) * 170 * u, py + Math.sin(ta) * 170 * u);
  ctx.stroke();
  ctx.strokeStyle = '#93a7ba';
  ctx.lineWidth = 4 * u;
  ctx.stroke();

  // Index arm with counterweight
  ctx.strokeStyle = '#e8c886';
  ctx.lineWidth = 6 * u;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = '#fff3d8';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  const cwA = dir + Math.PI;
  ctx.strokeStyle = '#e8c886';
  ctx.lineWidth = 8 * u;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px + Math.cos(cwA) * 46 * u, py + Math.sin(cwA) * 46 * u);
  ctx.stroke();

  // Index cursor riding the arc
  ctx.save();
  ctx.translate(tipX, tipY);
  ctx.rotate(dir);
  ctx.fillStyle = state.locked ? '#9fffc4' : '#ffe9b8';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-26 * u, -12 * u);
  ctx.lineTo(-26 * u, 12 * u);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Pivot drum and index mirror at the tip
  ctx.fillStyle = '#c9a15a';
  ctx.beginPath();
  ctx.arc(px, py, 12 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6e5327';
  ctx.beginPath();
  ctx.arc(px, py, 5 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(tipX, tipY);
  ctx.rotate(dir + Math.PI / 2);
  ctx.fillStyle = '#dfe8ee';
  ctx.fillRect(-16 * u, -5 * u, 32 * u, 10 * u);
  ctx.strokeStyle = '#8a6a34';
  ctx.lineWidth = 1.5 * u;
  ctx.strokeRect(-16 * u, -5 * u, 32 * u, 10 * u);
  ctx.restore();
  if (state.locked) {
    const age = t - state.lockAt;
    ctx.strokeStyle = `rgba(159, 255, 196, ${Math.max(0, 0.8 - age * 0.8).toFixed(3)})`;
    ctx.lineWidth = 2 * u;
    ctx.beginPath();
    ctx.arc(tipX, tipY, (8 + age * 60) * u, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawScope(t) {
  const cx = W * 0.62;
  const cy = H * 0.46;
  const r = 118 * u;
  const span = r * 0.82;
  const merged = state.locked || Math.abs(ALTITUDE - state.angle) < MERGE_TOL;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#0a1a19';
  ctx.fillRect(cx - r, cy - r, r * 2, r);
  ctx.fillStyle = '#0c1d2e';
  ctx.fillRect(cx - r, cy, r * 2, r);
  ctx.strokeStyle = 'rgba(205, 235, 255, 0.65)';
  ctx.lineWidth = 1.5 * u;
  ctx.beginPath();
  ctx.moveTo(cx - r, cy);
  ctx.lineTo(cx + r, cy);
  ctx.stroke();

  if (!merged) {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx, cy + r);
    ctx.stroke();
    const dy = cy - (ALTITUDE / 30) * span;
    ctx.fillStyle = 'rgba(230, 248, 255, 0.95)';
    ctx.beginPath();
    ctx.arc(cx - r * 0.42, dy, 3.4 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(210, 240, 255, 0.25)';
    ctx.beginPath();
    ctx.arc(cx - r * 0.42, dy, 10 * u, 0, Math.PI * 2);
    ctx.fill();
    const my = cy - (state.angle / 30) * span;
    ctx.fillStyle = '#9fffc4';
    ctx.beginPath();
    ctx.arc(cx + r * 0.42, my, 4.4 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(159, 255, 196, 0.32)';
    ctx.beginPath();
    ctx.arc(cx + r * 0.42, my, 13 * u, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const ky = cy - (ALTITUDE / 30) * span;
    ctx.fillStyle = '#eafff3';
    ctx.beginPath();
    ctx.arc(cx, ky, 4.6 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(210, 255, 228, 0.85)';
    ctx.lineWidth = 1.4 * u;
    ctx.beginPath();
    ctx.moveTo(cx - 16 * u, ky);
    ctx.lineTo(cx + 16 * u, ky);
    ctx.moveTo(cx, ky - 16 * u);
    ctx.lineTo(cx, ky + 16 * u);
    ctx.stroke();
    if (state.locked) {
      const age = t - state.lockAt;
      const ringA = Math.max(0, 1 - age / 0.9);
      if (ringA > 0) {
        ctx.strokeStyle = `rgba(159, 255, 196, ${(ringA * 0.9).toFixed(3)})`;
        ctx.lineWidth = 2 * u;
        ctx.beginPath();
        ctx.arc(cx, ky, (4 + age * 70) * u, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = '#c9a15a';
  ctx.lineWidth = 4 * u;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(70, 52, 24, 0.9)';
  ctx.lineWidth = 1.2 * u;
  ctx.stroke();
  ctx.font = `500 ${10 * u}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(159, 255, 196, 0.6)';
  ctx.fillText('INDEX \u00B7 HORIZON', cx, cy + r + 22 * u);
}

function drawBigReadout(t) {
  const cx = W * 0.8;
  const cy = H * 0.34;
  ctx.textAlign = 'center';
  ctx.font = `500 ${11 * u}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillStyle = 'rgba(159, 255, 196, 0.55)';
  ctx.fillText('INDEX ALTITUDE', cx, cy - 44 * u);
  ctx.font = `600 ${58 * u}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillStyle = state.locked ? '#9fffc4' : '#e8f4ee';
  ctx.fillText(`${state.angle.toFixed(1)}\u00B0`, cx, cy + 14 * u);
  const w = 120 * u;
  ctx.strokeStyle = 'rgba(159, 255, 196, 0.3)';
  ctx.lineWidth = 1.5 * u;
  ctx.beginPath();
  ctx.moveTo(cx - w, cy + 30 * u);
  ctx.lineTo(cx + w, cy + 30 * u);
  ctx.stroke();
}

function drawSightLine(t) {
  const sx = W * 0.64;
  const sy = H * 0.15;
  const fx = W * 0.75;
  const fy = H * 0.585;
  // The sight plots complete the instant the arc locks; the dashes keep travelling.
  const p = 1;
  const ex = lerp(sx, fx, p);
  const ey = lerp(sy, fy, p);
  ctx.setLineDash([6 * u, 8 * u]);
  ctx.lineDashOffset = -t * 26;
  ctx.strokeStyle = 'rgba(190, 255, 218, 0.4)';
  ctx.lineWidth = 7 * u;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(224, 255, 240, 0.95)';
  ctx.lineWidth = 2.5 * u;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.setLineDash([]);
  if (p >= 1) {
    ctx.strokeStyle = '#d4ffe6';
    ctx.lineWidth = 2.4 * u;
    ctx.beginPath();
    ctx.moveTo(fx - 10 * u, fy - 10 * u);
    ctx.lineTo(fx + 10 * u, fy + 10 * u);
    ctx.moveTo(fx + 10 * u, fy - 10 * u);
    ctx.lineTo(fx - 10 * u, fy + 10 * u);
    ctx.stroke();
    ctx.font = `500 ${12 * u}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#d4ffe6';
    ctx.fillText('FIX \u00B7 47\u00B016\u2032N 12\u00B024\u2032W', fx + 18 * u, fy + 4 * u);
  }
}

function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = Math.min(0.1, Math.max(0.001, t - lastT));
  ctx.clearRect(0, 0, W, H);
  render(t, dt);
  requestAnimationFrame(frame);
}

new ResizeObserver(resize).observe(stage);
resize();
requestAnimationFrame(frame);
