/**
 * Darts precision throw.
 *
 * Press and drag down to draw the dart at the oche: a dashed aim arc with a shake, a landing
 * reticle and a DRAW gauge track the projected hit live on the tournament board. At
 * FIRE_DRAW of full draw the dart lets fly on its own, flies a sagging arc, thunks home and
 * quivers on damping while the hit bed lights and the chalk board tallies the mark. A
 * release below the fire point still throws, with the landing read from the same aim maths.
 * Every clock is in seconds: the rAF timestamp is divided by 1000 once, here.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DRAW_RANGE = 185;     // px of downward drag for a full draw
const FIRE_DRAW = 0.76;     // draw fraction at which the dart lets fly on its own
const FLIGHT = 1.2;      // seconds from release to thunk: long enough to be airborne at the gate's first capture
const QUIVER_TAU = 3.0;     // 1/s damping of the stuck-dart quiver
const SAG = 90;             // px of arc sag at zero draw
const AIM_X_GAIN = 0.25;    // pointer x offset (from centre) mapped onto the board, px
const DART_LEN = 150;       // px length of a dart at 720p
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const lastEl = document.querySelector('[data-last]');
const marksEl = document.querySelector('[data-marks]');
const throwsEl = document.querySelector('[data-throws]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let u = 1;
let BX = 0;
let BY = 0;
let R = 250;
let boardC = null;

const NUMS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const TRI_IN = 142;
const TRI_OUT = 162;
const DBL_IN = 222;
const DBL_OUT = 242;

function segAt(x, y) {
  const dx = x - BX;
  const dy = y - BY;
  const r = Math.hypot(dx, dy) / u;
  if (r <= 13) return { label: 'BULL', value: 50 };
  if (r <= 33) return { label: '25', value: 25 };
  if (r > DBL_OUT + 4) return { label: null, value: 0 };
  const a = (Math.atan2(dy, dx) + TAU / 4 + TAU) % TAU;
  const n = NUMS[Math.round(a / (TAU / 20)) % 20];
  if (r <= TRI_IN || (r > TRI_OUT && r <= DBL_IN)) return { label: `S${n}`, value: n };
  if (r <= TRI_OUT) return { label: `T${n}`, value: n * 3 };
  return { label: `D${n}`, value: n * 2 };
}

function buildBoard() {
  boardC = document.createElement('canvas');
  boardC.width = Math.round(W * DPR);
  boardC.height = Math.round(H * DPR);
  const b = boardC.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Wall panels.
  b.fillStyle = '#131316';
  b.fillRect(0, 0, W, H);
  b.fillStyle = 'rgba(255, 255, 255, 0.025)';
  for (let i = 0; i < 8; i++) b.fillRect((i * 160 + 20) * u, 0, 3 * u, H);
  // Lamp pool above the board.
  const lamp = b.createRadialGradient(BX, BY - 160 * u, 20, BX, BY - 100 * u, 460 * u);
  lamp.addColorStop(0, 'rgba(255, 217, 160, 0.14)');
  lamp.addColorStop(1, 'rgba(255, 217, 160, 0)');
  b.fillStyle = lamp;
  b.fillRect(BX - 460 * u, BY - 560 * u, 920 * u, 860 * u);
  // Floor.
  const floor = b.createLinearGradient(0, 600 * u, 0, H);
  floor.addColorStop(0, '#2a1d12');
  floor.addColorStop(1, '#14100b');
  b.fillStyle = floor;
  b.fillRect(0, 600 * u, W, H - 600 * u);
  b.fillStyle = 'rgba(210, 170, 110, 0.22)';
  b.fillRect(0, 600 * u, W, 2 * u);

  // Surround and playing area.
  b.beginPath();
  b.arc(BX, BY, (R + 42) * u, 0, TAU);
  b.fillStyle = '#0e0e11';
  b.fill();
  b.strokeStyle = '#26262c';
  b.lineWidth = 4 * u;
  b.stroke();
  const wedge = (r0, r1, i, color) => {
    const a0 = -TAU / 4 + (i - 0.5) * (TAU / 20);
    const a1 = -TAU / 4 + (i + 0.5) * (TAU / 20);
    b.beginPath();
    b.arc(BX, BY, r0 * u, a0, a1);
    b.arc(BX, BY, r1 * u, a1, a0, true);
    b.closePath();
    b.fillStyle = color;
    b.fill();
  };
  for (let i = 0; i < 20; i++) {
    const base = i % 2 === 0 ? '#191a1c' : '#e6dbc4';
    const ring = i % 2 === 0 ? '#c8352e' : '#1e7a4c';
    wedge(33, TRI_IN, i, base);
    wedge(TRI_OUT, DBL_IN, i, base);
    wedge(TRI_IN, TRI_OUT, i, ring);
    wedge(DBL_IN, DBL_OUT, i, ring);
  }
  b.beginPath();
  b.arc(BX, BY, 33 * u, 0, TAU);
  b.fillStyle = '#1e7a4c';
  b.fill();
  b.beginPath();
  b.arc(BX, BY, 13 * u, 0, TAU);
  b.fillStyle = '#c8352e';
  b.fill();

  // Spider wires.
  b.strokeStyle = 'rgba(213, 216, 218, 0.85)';
  b.lineWidth = 1.2 * u;
  for (const r of [13, 33, TRI_IN, TRI_OUT, DBL_IN, DBL_OUT, R]) {
    b.beginPath();
    b.arc(BX, BY, r * u, 0, TAU);
    b.stroke();
  }
  for (let i = 0; i < 20; i++) {
    const a = -TAU / 4 + (i + 0.5) * (TAU / 20);
    b.beginPath();
    b.moveTo(BX + Math.cos(a) * 13 * u, BY + Math.sin(a) * 13 * u);
    b.lineTo(BX + Math.cos(a) * DBL_OUT * u, BY + Math.sin(a) * DBL_OUT * u);
    b.stroke();
  }

  // Numbers on the surround.
  b.fillStyle = '#e8e8ea';
  b.font = `600 ${Math.round(17 * u)}px Inter, system-ui, sans-serif`;
  b.textAlign = 'center';
  b.textBaseline = 'middle';
  for (let i = 0; i < 20; i++) {
    const a = -TAU / 4 + i * (TAU / 20);
    b.fillText(String(NUMS[i]), BX + Math.cos(a) * (R + 24) * u, BY + Math.sin(a) * (R + 24) * u);
  }
  b.textAlign = 'left';
  b.textBaseline = 'alphabetic';

  // The dart from the previous throw, already in the T19 bed.
  const a19 = -TAU / 4 + 11 * (TAU / 20);
  drawDartOn(b, BX + Math.cos(a19) * 152 * u, BY + Math.sin(a19) * 152 * u, -0.28, { flight: '#c9a06a', knurl: '#3c4046' });

  // Oche strip on the floor.
  b.fillStyle = '#0a0a0c';
  b.beginPath();
  b.roundRect(556 * u, 662 * u, 234 * u, 14 * u, 5 * u);
  b.fill();
  b.fillStyle = 'rgba(190, 160, 110, 0.4)';
  b.fillRect(556 * u, 662 * u, 234 * u, 2 * u);
  b.fillStyle = 'rgba(230, 220, 200, 0.45)';
  b.font = `500 ${Math.round(10 * u)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  b.fillText('TOE LINE', 624 * u, 700 * u);

  // Vignette.
  const vig = b.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(0, 0, 0, 0.38)');
  b.fillStyle = vig;
  b.fillRect(0, 0, W, H);
}

// A dart drawn tip-first: tip at (x, y), body extending opposite the angle.
function drawDartOn(g, x, y, ang, opts = {}) {
  const flight = opts.flight || '#ff5a36';
  const wobble = opts.wobble || 0;
  const s = (DART_LEN / 116) * u;
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  // Needle point.
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(-26 * s, 0);
  g.strokeStyle = '#d9dee2';
  g.lineWidth = 2.5 * s;
  g.stroke();
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(-8 * s, -2.6 * s);
  g.lineTo(-8 * s, 2.6 * s);
  g.closePath();
  g.fillStyle = '#eef2f5';
  g.fill();
  // Tungsten barrel with knurling.
  g.fillStyle = opts.barrel || '#4c5157';
  g.beginPath();
  g.roundRect(-64 * s, -4.8 * s, 38 * s, 9.6 * s, 4 * s);
  g.fill();
  g.strokeStyle = opts.knurl || '#33373b';
  g.lineWidth = 1 * s;
  for (let i = 0; i < 5; i++) {
    const kx = (-30 - i * 7) * s;
    g.beginPath();
    g.moveTo(kx, -4.8 * s);
    g.lineTo(kx, 4.8 * s);
    g.stroke();
  }
  // Collar and shaft.
  g.fillStyle = '#8b9298';
  g.fillRect(-68 * s, -5.4 * s, 4 * s, 10.8 * s);
  g.strokeStyle = '#17181b';
  g.lineWidth = 4 * s;
  g.beginPath();
  g.moveTo(-68 * s, 0);
  g.lineTo(-90 * s, 0);
  g.stroke();
  // Flights.
  g.save();
  g.translate(-90 * s, 0);
  g.rotate(wobble);
  g.fillStyle = flight;
  g.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  g.lineWidth = 1 * s;
  for (const side of [-1, 1]) {
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(-10 * s, side * 20 * s);
    g.lineTo(-30 * s, side * 16 * s);
    g.lineTo(-23 * s, 0);
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(-28 * s, 0);
  g.stroke();
  g.restore();
  g.restore();
}

// The landing reticle with the segment it predicts.
function drawReticle(x, y) {
  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.arc(x, y, 15 * u, 0, TAU);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 19 * u, y + Math.sin(a) * 19 * u);
    ctx.lineTo(x + Math.cos(a) * 26 * u, y + Math.sin(a) * 26 * u);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(x, y, 2.5 * u, 0, TAU);
  ctx.fill();
  const seg = segAt(x, y);
  if (seg.label) {
    ctx.fillStyle = 'rgba(255, 217, 160, 0.85)';
    ctx.font = `500 ${Math.round(11 * u)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textAlign = 'center';
    if (y + 40 < H - 8) ctx.fillText(seg.label, x, y + 34 * u);
    ctx.textAlign = 'left';
  }
}

function resize() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = H / 720;
  BX = Math.round(W * 0.6875);
  BY = Math.round(H * 0.417);
  R = 250 * u;
  buildBoard();
}
window.addEventListener('resize', resize);
resize();

// --- State ---------------------------------------------------------------------------------------
// mode: 'oche' (resting at the toe line) | 'held' | 'fly' | 'stuck'
const dart = { mode: 'oche', draw: 0, fired: false, flight: null, stuck: null };
let holding = false;
let startX = 0;
let startY = 0;
let bedLight = 0;
let bedAge = 0;
const pointer = { x: null, y: null };
let marks = 120;
let throws = 2;

function fire(t) {
  const tail = { x: pointer.x + 18 * u, y: pointer.y + 10 * u };
  const ax = BX + clamp((pointer.x - W / 2) * AIM_X_GAIN, -70 * u, 70 * u);
  const ay = BY - 18 * u - dart.draw * 172 * u;
  const from = tail;
  const to = { x: ax, y: ay };
  const sag = (1 - dart.draw) * SAG * u + 18 * u;
  const ctrl = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 + sag };
  dart.flight = { t0: t, from, ctrl, to };
  dart.fired = true;
  dart.mode = 'fly';
}

function land(t) {
  const f = dart.flight;
  const ang = Math.atan2(f.to.y - f.from.y, f.to.x - f.from.x);
  dart.stuck = { t0: t, ang, to: f.to };
  dart.mode = 'stuck';
  bedAge = 0;
  const seg = segAt(f.to.x, f.to.y);
  if (seg.label && seg.value > 0) {
    lastEl.textContent = `${seg.label} · ${seg.value}`;
    marks += seg.value;
    throws++;
    marksEl.textContent = String(marks);
    throwsEl.textContent = String(throws).padStart(2, '0');
  }
}

stage.addEventListener('pointerdown', (e) => {
  holding = true;
  startX = e.clientX;
  startY = e.clientY;
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  dart.draw = 0;
  dart.fired = false;
  dart.mode = 'held';
  dart.flight = null;
  dart.stuck = null;
  try {
    stage.setPointerCapture(e.pointerId);
  } catch (err) {
    /* pointer capture is a convenience, not a requirement */
  }
});
stage.addEventListener('pointermove', (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
});
window.addEventListener('pointerup', () => {
  if (holding && dart.mode === 'held' && !dart.fired) fire(lastClock);
  holding = false;
});

// --- Frame ----------------------------------------------------------------------------------------
let lastClock = 0;
let last = null;
function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = last == null ? 0.016 : clamp(t - last, 0, 0.05);
  last = t;
  lastClock = t;

  if (holding && pointer.x != null && dart.mode === 'held') {
    dart.draw = clamp((pointer.y - startY) / (DRAW_RANGE * u), 0, 1);
    if (dart.draw >= FIRE_DRAW && !dart.fired) fire(t);
  }
  if (dart.mode === 'fly' && t - dart.flight.t0 >= FLIGHT) land(t);
  if (dart.mode === 'stuck') bedAge += dt;
  bedLight = dart.mode === 'stuck' ? 0.62 + 0.38 * Math.exp(-bedAge * 2.2) : 0;

  // Wall, floor, board.
  ctx.drawImage(boardC, 0, 0, W, H);

  // Lit bed: the triple-twenty wedge glows after the hit and settles to a steady light.
  if (bedLight > 0) {
    const a0 = -TAU / 4 - TAU / 40;
    const a1 = -TAU / 4 + TAU / 40;
    ctx.beginPath();
    ctx.arc(BX, BY, (TRI_IN - 7) * u, a0, a1);
    ctx.arc(BX, BY, (TRI_OUT + 8) * u, a1, a0, true);
    ctx.closePath();
    ctx.fillStyle = `rgba(255, 179, 71, ${(0.5 * bedLight).toFixed(3)})`;
    ctx.fill();
  }

  // Impact ring right after the thunk.
  if (dart.mode === 'stuck') {
    const age = t - dart.stuck.t0;
    if (age < 0.5) {
      const k = age / 0.5;
      ctx.beginPath();
      ctx.arc(dart.stuck.to.x, dart.stuck.to.y, (10 + 50 * k) * u, 0, TAU);
      ctx.strokeStyle = `rgba(255, 217, 160, ${(0.5 * (1 - k)).toFixed(3)})`;
      ctx.lineWidth = 2 * u;
      ctx.stroke();
    }
  }

  // Dart in its current mode.
  if (dart.mode === 'oche') {
    ctx.beginPath();
    ctx.ellipse(596 * u, 682 * u, 84 * u, 8 * u, 0, 0, TAU);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fill();
    drawDartOn(ctx, 680 * u, 650 * u, -0.28, {});
  } else if (dart.mode === 'held' && pointer.x != null) {
    const draw = dart.draw;
    const ax = BX + clamp((pointer.x - W / 2) * AIM_X_GAIN, -70 * u, 70 * u);
    const ay = BY - 18 * u - draw * 172 * u;
    const tail = { x: pointer.x + 18 * u, y: pointer.y + 10 * u + Math.sin(t * 2) * 2 * u };
    const dirX = ax - tail.x;
    const dirY = ay - tail.y;
    const len = Math.hypot(dirX, dirY) || 1;
    const tipX = tail.x + (dirX / len) * DART_LEN * u;
    const tipY = tail.y + (dirY / len) * DART_LEN * u;

    // Shaking aim arc from tip to projected hit.
    const sag = (1 - draw) * SAG * u + 18 * u;
    const shake = Math.sin(t * 13) * 5 * u * Math.max(0, 1.15 - draw);
    const cx = (tipX + ax) / 2;
    const cy = (tipY + ay) / 2 + sag + shake;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo(cx, cy, ax, ay);
    ctx.setLineDash([9 * u, 7 * u]);
    ctx.strokeStyle = 'rgba(255, 217, 160, 0.9)';
    ctx.lineWidth = 2.5 * u;
    ctx.stroke();
    ctx.setLineDash([]);

    // Landing reticle with the segment it predicts.
    drawReticle(ax, ay);

    // Dart, wobbling on its flights, with the draw gauge at the tail.
    const wob = Math.sin(t * 9) * 0.09 * (0.3 + draw);
    const ang = Math.atan2(dirY, dirX);
    drawDartOn(ctx, tipX, tipY, ang, { wobble: wob });
    ctx.fillStyle = 'rgba(255, 233, 200, 0.8)';
    ctx.font = `500 ${Math.round(11 * u)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    const gx = Math.min(tail.x + 16 * u, W - 90);
    const gy = Math.min(tail.y + 26 * u, H - 12);
    ctx.fillText(`DRAW ${Math.round(draw * 100)}%`, gx, gy);
  } else if (dart.mode === 'fly') {
    const k = clamp((t - dart.flight.t0) / FLIGHT, 0, 1);
    const e = k * k;
    const f = dart.flight;
    const q = (a, b, c, s) => (1 - s) * (1 - s) * a + 2 * (1 - s) * s * b + s * s * c;
    const px = q(f.from.x, f.ctrl.x, f.to.x, e);
    const py = q(f.from.y, f.ctrl.y, f.to.y, e);
    const qx = q(f.from.x, f.ctrl.x, f.to.x, Math.min(1, e + 0.02));
    const qy = q(f.from.y, f.ctrl.y, f.to.y, Math.min(1, e + 0.02));
    const ang = Math.atan2(qy - py, qx - px);

    // Flight path: the run ahead faint, the run behind the dart a shaking dashed trail.
    ctx.beginPath();
    ctx.moveTo(f.from.x, f.from.y);
    ctx.quadraticCurveTo(f.ctrl.x, f.ctrl.y, f.to.x, f.to.y);
    ctx.setLineDash([9 * u, 7 * u]);
    ctx.strokeStyle = 'rgba(255, 217, 160, 0.25)';
    ctx.lineWidth = 2 * u;
    ctx.stroke();
    const tx = f.to.x - f.from.x;
    const ty = f.to.y - f.from.y;
    const tl = Math.hypot(tx, ty) || 1;
    ctx.beginPath();
    for (let i = 0; i <= 16; i++) {
      const s = (i / 16) * e;
      const w = Math.sin(t * 13 + s * 24) * 3 * u * (1 - k * 0.5);
      const sx = q(f.from.x, f.ctrl.x, f.to.x, s) + (-ty / tl) * w;
      const sy = q(f.from.y, f.ctrl.y, f.to.y, s) + (tx / tl) * w;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.strokeStyle = 'rgba(255, 217, 160, 0.9)';
    ctx.lineWidth = 2.5 * u;
    ctx.stroke();
    ctx.setLineDash([]);

    // The reticle holds on the projected hit until the thunk.
    drawReticle(f.to.x, f.to.y);

    const wob = Math.sin(t * 30) * 0.06 * (1 - k * 0.7);
    drawDartOn(ctx, px, py, ang, { wobble: wob });
    // A dark chip under the label: pale type alone washes out over the board's light segments.
    ctx.font = `600 ${Math.round(12 * u)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    const lw = ctx.measureText('IN FLIGHT').width;
    ctx.fillStyle = 'rgba(16, 13, 11, 0.86)';
    ctx.beginPath();
    ctx.roundRect(px + 10 * u, py + 13 * u, lw + 14 * u, 20 * u, 5 * u);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 236, 205, 0.96)';
    ctx.fillText('IN FLIGHT', px + 17 * u, py + 27 * u);
  } else if (dart.mode === 'stuck') {
    const age = t - dart.stuck.t0;
    // The dart keeps trembling for a while after the thunk (a slow decay, so the gate's last
    // capture still catches it), and a still can show a shake only through its marks.
    const tremor = Math.exp(-age / 1.5);
    const quiver = Math.sin(age * 30) * 0.07 * tremor;
    const ang = dart.stuck.ang + 0.1 * Math.min(1, age / 0.6) + quiver;
    ctx.beginPath();
    ctx.ellipse(dart.stuck.to.x + 6 * u, dart.stuck.to.y + 10 * u, 10 * u, 4 * u, 0, 0, TAU);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.fill();
    drawDartOn(ctx, dart.stuck.to.x, dart.stuck.to.y, ang, {});
    if (tremor > 0.05) {
      // Flutter arcs fanning off both faces of the flights.
      const fx = dart.stuck.to.x - Math.cos(ang) * DART_LEN * 0.86 * u;
      const fy = dart.stuck.to.y - Math.sin(ang) * DART_LEN * 0.86 * u;
      ctx.lineCap = 'round';
      ctx.lineWidth = 2.5 * u;
      ctx.strokeStyle = `rgba(255, 228, 180, ${Math.min(1, 1.5 * tremor)})`;
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const at = ang + side * (1.55 + i * 0.3);
          ctx.beginPath();
          ctx.arc(fx, fy, (36 + i * 11) * u, at - 0.16, at + 0.16);
          ctx.stroke();
        }
      }
    }
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
