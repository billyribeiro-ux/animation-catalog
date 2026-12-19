/**
 * Oobleck — shear-thickening cornstarch and water, driven by the pointer.
 *
 * The tray obeys shear rate: a slow press sinks in and ripples like a
 * liquid, a quick punch snaps the surface into a solid crust — a fist-shaped
 * crater heaves up, white cracks spider out from the rim — and after a
 * moment the crust re-liquifies: the crater fills, the cracks fade and
 * concentric ripples heal the pool flat. Click to punch, hold to sink.
 * Every frame is a pure function of the clock since each impact.
 */

// --- Tunables ------------------------------------------------------------------------
const POOL = { x: 0.078, y: 0.305, w: 0.844, h: 0.604 }; // pool area, fractions
const SQUASH = 0.87;        // vertical squash of the seen-from-above surface
const CRATER_RX = 0.105;    // crater radius, fraction of width
const PUNCH_IN = 0.09;      // s to full depth
const HOLD_END = 0.95;      // s the crust holds before healing
const HEAL_END = 2.1;       // s the surface is level again
const CRACK_GROW = 0.22;    // s cracks spend spidering out
const CRACK_HOLD = 0.95;    // s cracks stay full white before closing back
const CRACK_SHUT = 1.75;    // s the cracks are closed back to the rim
const CRACK_FADE = 0.3;     // s the closing cracks spend going pale
const RIPPLE_K = 0.55;      // ripple decay rate
const TAP_MAX = 0.28;       // s: a press shorter than this is a punch
const SINK_RATE = 0.45;     // depth per second while held slow
const AUTO = { at: 0.35, sinkEnd: 0.85, liftEnd: 1.8, depth: 0.65 }; // opening slow press
// --------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const tray = document.querySelector('[data-tray]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateOut = document.querySelector('[data-state]');
const shearOut = document.querySelector('[data-shear]');

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeOutQuad = (t) => 1 - (1 - t) * (1 - t);
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

let W = 1;
let H = 1;
let DPR = 1;
let trayBg = null;
let poolTex = null;

function resize() {
  W = Math.max(320, stage.clientWidth);
  H = Math.max(240, stage.clientHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  trayBg = buildTray();
  poolTex = buildPool();
}

function poolRect() {
  return {
    x: POOL.x * W,
    y: POOL.y * H,
    w: POOL.w * W,
    h: POOL.h * H,
  };
}

/* Slate tray with a rim, drawn once. */
function buildTray() {
  const c = document.createElement('canvas');
  c.width = Math.round(W * DPR);
  c.height = Math.round(H * DPR);
  const g = c.getContext('2d');
  g.scale(DPR, DPR);

  const x0 = 0.055 * W;
  const y0 = 0.26 * H;
  const x1 = 0.945 * W;
  const y1 = 0.945 * H;
  const r = 26 * (H / 720);

  g.save();
  g.shadowColor = 'rgba(40,48,44,0.35)';
  g.shadowBlur = 30;
  g.shadowOffsetY = 10;
  g.beginPath();
  g.roundRect(x0, y0, x1 - x0, y1 - y0, Math.max(0, r));
  let tray = g.createLinearGradient(0, y0, 0, y1);
  tray.addColorStop(0, '#71848f');
  tray.addColorStop(1, '#55656f');
  g.fillStyle = tray;
  g.fill();
  g.restore();

  g.beginPath();
  g.roundRect(x0 + 3, y0 + 3, x1 - x0 - 6, y1 - y0 - 6, Math.max(0, r - 3));
  g.strokeStyle = 'rgba(255,255,255,0.3)';
  g.lineWidth = 2;
  g.stroke();

  g.beginPath();
  g.roundRect(x0 + 24, y0 + 24, x1 - x0 - 48, y1 - y0 - 48, Math.max(0, r - 10));
  g.strokeStyle = 'rgba(22,30,34,0.4)';
  g.lineWidth = 16;
  g.stroke();
  return c;
}

/* Pale cornstarch pool: base, speckle, swirls and sheen, drawn once. */
function buildPool() {
  const c = document.createElement('canvas');
  c.width = Math.round(W * DPR);
  c.height = Math.round(H * DPR);
  const g = c.getContext('2d');
  g.scale(DPR, DPR);
  const P = poolRect();
  const r = 18 * (H / 720);

  g.beginPath();
  g.roundRect(P.x, P.y, P.w, P.h, Math.max(0, r));
  g.save();
  g.clip();
  g.fillStyle = '#ebdfcb';
  g.fillRect(P.x, P.y, P.w, P.h);

  for (let i = 0; i < 3600; i++) {
    const px = P.x + Math.random() * P.w;
    const py = P.y + Math.random() * P.h;
    const pr = 0.6 + Math.random() * 1.1;
    g.fillStyle = Math.random() < 0.5
      ? 'rgba(255,252,246,' + (0.05 + Math.random() * 0.09) + ')'
      : 'rgba(192,172,144,' + (0.05 + Math.random() * 0.09) + ')';
    g.beginPath();
    g.arc(px, py, pr, 0, Math.PI * 2);
    g.fill();
  }

  for (let i = 0; i < 10; i++) {
    const px = P.x + Math.random() * P.w;
    const py = P.y + Math.random() * P.h;
    const pr = 60 + Math.random() * 160;
    g.strokeStyle = 'rgba(255,250,240,0.06)';
    g.lineWidth = 10 + Math.random() * 16;
    g.beginPath();
    g.arc(px, py, pr, Math.random() * Math.PI * 2, Math.random() * Math.PI * 2 + 1.2);
    g.stroke();
  }

  let sheen = g.createRadialGradient(P.x + P.w * 0.35, P.y + P.h * 0.28, 10, P.x + P.w * 0.35, P.y + P.h * 0.28, P.w * 0.5);
  sheen.addColorStop(0, 'rgba(255,253,246,0.12)');
  sheen.addColorStop(1, 'rgba(255,253,246,0)');
  g.fillStyle = sheen;
  g.fillRect(P.x, P.y, P.w, P.h);

  let low = g.createRadialGradient(P.x + P.w * 0.75, P.y + P.h * 0.82, 10, P.x + P.w * 0.75, P.y + P.h * 0.82, P.w * 0.45);
  low.addColorStop(0, 'rgba(150,120,90,0.1)');
  low.addColorStop(1, 'rgba(150,120,90,0)');
  g.fillStyle = low;
  g.fillRect(P.x, P.y, P.w, P.h);

  g.strokeStyle = 'rgba(120,96,72,0.22)';
  g.lineWidth = 10;
  g.beginPath();
  g.roundRect(P.x + 3, P.y + 3, P.w - 6, P.h - 6, Math.max(0, r - 3));
  g.stroke();
  g.restore();
  return c;
}

/* --- Impacts --- */

function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const punches = [];

function makeCracks(x, y, rx) {
  const rand = mulberry32((x * 73856093) ^ (y * 19349663) ^ punches.length);
  const u = W / 1280;
  const cracks = [];
  for (let i = 0; i < 8; i++) {
    let ang = (i * Math.PI * 2) / 8 + (rand() - 0.5) * 0.45;
    let px = x + Math.cos(ang) * rx * 0.9;
    let py = y + Math.sin(ang) * rx * 0.9;
    const segs = 5 + Math.floor(rand() * 3);
    const pts = [{ x: px, y: py }];
    const ws = [];
    for (let s = 0; s < segs; s++) {
      const step = (20 + rand() * 10) * u;
      ang += (rand() - 0.5) * 0.55;
      px += Math.cos(ang) * step;
      py += Math.sin(ang) * step * SQUASH;
      pts.push({ x: px, y: py });
      ws.push(4.5 * (1 - s / segs) + 1.2);
    }
    let branch = null;
    if (rand() < 0.45) {
      const bi = 2;
      const bpts = [pts[bi]];
      let bang = ang + (rand() < 0.5 ? 0.9 : -0.9);
      let bx = pts[bi].x;
      let by = pts[bi].y;
      for (let s = 0; s < 2 + Math.floor(rand() * 2); s++) {
        bang += (rand() - 0.5) * 0.5;
        bx += Math.cos(bang) * 16 * u;
        by += Math.sin(bang) * 16 * u * SQUASH;
        bpts.push({ x: bx, y: by });
      }
      branch = bpts;
    }
    cracks.push({ pts, ws, branch });
  }
  return cracks;
}

function punch(x, y, t) {
  const P = poolRect();
  const rx = CRATER_RX * W;
  const cx = clamp(x, P.x + rx * 1.5, P.x + P.w - rx * 1.5);
  const cy = clamp(y, P.y + rx * 1.1 * SQUASH, P.y + P.h - rx * 1.1 * SQUASH);
  punches.push({ t0: t, x: cx, y: cy, cracks: makeCracks(cx, cy, rx) });
  if (punches.length > 4) punches.shift();
}

/* --- Pointer: quick tap punches, a held press sinks --- */

const press = { down: false, t0: 0, x: 0, y: 0, tx: 0, ty: 0, dx: 0, dy: 0, depth: 0, moved: 0 };
const fades = []; // released sinks, healing back

tray.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  const t = performance.now() / 1000;
  press.down = true;
  press.t0 = t;
  press.x = e.clientX;
  press.y = e.clientY;
  press.tx = e.clientX;
  press.ty = e.clientY;
  press.dx = e.clientX;
  press.dy = e.clientY;
  press.depth = 0;
  press.moved = 0;
});
window.addEventListener('pointermove', (e) => {
  if (!press.down) return;
  press.moved += Math.hypot(e.clientX - press.tx, e.clientY - press.ty);
  press.tx = e.clientX;
  press.ty = e.clientY;
});
window.addEventListener('pointerup', (e) => {
  if (!press.down) return;
  press.down = false;
  const t = performance.now() / 1000;
  if (t - press.t0 < TAP_MAX && press.moved < 14) {
    punch(press.x, press.y, t);
  } else if (press.depth > 0.03) {
    fades.push({ t0: t, x: press.dx, y: press.dy, depth: press.depth });
    if (fades.length > 3) fades.shift();
  }
  press.depth = 0;
});

/* --- Depth profiles --- */

function punchDepth(a) {
  if (a < 0) return 0;
  if (a < PUNCH_IN) return easeOutQuad(a / PUNCH_IN);
  if (a < HOLD_END) return 1;
  if (a < HEAL_END) return 1 - easeInOutCubic((a - HOLD_END) / (HEAL_END - HOLD_END));
  return 0;
}

/* Length of the cracks: spider out, hold, then close back toward the rim. */
function crackProg(a) {
  if (a < 0.05) return 0;
  if (a < 0.05 + CRACK_GROW) return (a - 0.05) / CRACK_GROW;
  if (a < CRACK_HOLD) return 1;
  if (a < CRACK_SHUT) return 1 - easeInOutCubic((a - CRACK_HOLD) / (CRACK_SHUT - CRACK_HOLD));
  return 0;
}

function crackAlpha(a) {
  if (a < 0 || a < PUNCH_IN * 0.5) return 0;
  if (a < CRACK_SHUT) return 1;
  return Math.max(0, 1 - (a - CRACK_SHUT) / CRACK_FADE);
}

function autoDepth(t) {
  if (t < AUTO.at) return 0;
  if (t < AUTO.sinkEnd) return easeInOutCubic((t - AUTO.at) / (AUTO.sinkEnd - AUTO.at)) * AUTO.depth;
  if (t < AUTO.liftEnd) return AUTO.depth * (1 - easeInOutCubic((t - AUTO.sinkEnd) / (AUTO.liftEnd - AUTO.sinkEnd)));
  return 0;
}

/* --- Drawing --- */

function drawDimple(g, x, y, depth, u) {
  if (depth <= 0.01) return;
  const r = 64 * u * (0.7 + depth * 0.6);
  g.save();
  g.translate(x, y);
  g.scale(1, SQUASH);
  let dg = g.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
  dg.addColorStop(0, 'rgba(140,112,86,' + 0.5 * depth + ')');
  dg.addColorStop(0.45, 'rgba(146,120,94,' + 0.28 * depth + ')');
  dg.addColorStop(1, 'rgba(146,120,94,0)');
  g.fillStyle = dg;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(252,247,236,' + 0.62 * depth + ')';
  g.lineWidth = 5 * u;
  g.beginPath();
  g.arc(0, 0, r * 0.98, Math.PI * 1.1, Math.PI * 1.9);
  g.stroke();
  g.restore();
}

function drawRipple(g, x, y, r, alpha, u) {
  if (alpha <= 0.02 || r <= 4) return;
  g.save();
  g.translate(x, y);
  g.scale(1, SQUASH);
  g.strokeStyle = 'rgba(166,138,110,' + 0.55 * alpha + ')';
  g.lineWidth = 5.5 * u;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = 'rgba(253,249,240,' + 0.5 * alpha + ')';
  g.lineWidth = 2.5 * u;
  g.beginPath();
  g.arc(0, 0, Math.max(4, r - 4 * u), 0, Math.PI * 2);
  g.stroke();
  g.restore();
}

function drawCracks(g, crack, prog, alpha, u) {
  if (alpha <= 0.01 || prog <= 0) return;
  const n = crack.pts.length - 1;
  const full = Math.floor(prog * n);
  const frac = prog * n - full;
  const pass = (color, scale, dx, dy) => {
    g.strokeStyle = color;
    g.lineCap = 'round';
    for (let s = 0; s < full; s++) {
      g.lineWidth = crack.ws[s] * scale * u;
      g.beginPath();
      g.moveTo(crack.pts[s].x + dx, crack.pts[s].y + dy);
      g.lineTo(crack.pts[s + 1].x + dx, crack.pts[s + 1].y + dy);
      g.stroke();
    }
    if (full < n && frac > 0) {
      const a = crack.pts[full];
      const b = crack.pts[full + 1];
      g.lineWidth = (crack.ws[Math.min(full, crack.ws.length - 1)] || 2) * scale * u;
      g.beginPath();
      g.moveTo(a.x + dx, a.y + dy);
      g.lineTo(a.x + (b.x - a.x) * frac + dx, a.y + (b.y - a.y) * frac + dy);
      g.stroke();
    }
  };
  pass('rgba(150,122,96,' + 0.5 * alpha + ')', 1.25, 2, 3);
  pass('rgba(252,247,237,' + 0.95 * alpha + ')', 0.6, 0, 0);
  if (crack.branch && prog > 0.45) {
    g.strokeStyle = 'rgba(252,247,237,' + 0.8 * alpha + ')';
    g.lineWidth = 2 * u;
    g.beginPath();
    crack.branch.forEach((pt, i) => (i ? g.lineTo(pt.x, pt.y) : g.moveTo(pt.x, pt.y)));
    g.stroke();
  }
}

/* --- Frame --- */

let lastT = 0;

function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = Math.min(0.05, Math.max(0.004, t - lastT));
  lastT = t;
  const u = W / 1280;
  const P = poolRect();

  // slow sink while held
  if (press.down && t - press.t0 > TAP_MAX) {
    press.depth = Math.min(0.55, (t - press.t0 - TAP_MAX) * SINK_RATE);
    const k = Math.min(1, dt * 6);
    press.dx += (press.tx - press.dx) * k;
    press.dy += (press.ty - press.dy) * k;
  }

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(trayBg, 0, 0, W, H);
  ctx.drawImage(poolTex, 0, 0, W, H);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(P.x, P.y, P.w, P.h, 18 * (H / 720));
  ctx.clip();

  const aDepth = autoDepth(t);
  drawDimple(ctx, 0.38 * W, 0.6 * H, aDepth, u);
  drawDimple(ctx, press.dx, press.dy, press.depth, u);
  for (const f of fades) {
    const k = clamp((t - f.t0) / 0.7, 0, 1);
    drawDimple(ctx, f.x, f.y, f.depth * (1 - easeOutQuad(k)), u);
    drawRipple(ctx, f.x, f.y, 30 * u + (t - f.t0) * 120 * u, 0.4 * (1 - k), u);
  }

  for (const pk of punches) {
    const a = t - pk.t0;
    const d = punchDepth(a);
    const rx = CRATER_RX * W;
    if (d > 0.01) {
      ctx.save();
      ctx.translate(pk.x, pk.y);
      ctx.scale(1, SQUASH);
      let dg = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
      dg.addColorStop(0, 'rgba(118,94,70,' + 0.6 * d + ')');
      dg.addColorStop(0.55, 'rgba(148,122,96,' + 0.28 * d + ')');
      dg.addColorStop(1, 'rgba(148,122,96,0)');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(94,74,54,' + 0.34 * d + ')';
      for (const ka of [0.45, 1.15, 1.85, 2.55]) {
        ctx.beginPath();
        ctx.arc(Math.cos(ka) * rx * 0.52, Math.sin(ka) * rx * 0.52, rx * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(247,239,224,' + 0.55 * d + ')';
      ctx.lineWidth = 14 * u;
      ctx.beginPath();
      ctx.arc(0, 0, rx * 1.04, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(118,94,70,' + 0.3 * d + ')';
      ctx.lineWidth = 8 * u;
      ctx.beginPath();
      ctx.arc(0, 0, rx * 0.96, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      ctx.restore();
    }
    const ca = crackAlpha(a);
    const prog = crackProg(a);
    for (const cr of pk.cracks) drawCracks(ctx, cr, prog, ca, u);
    if (a > 0.12) {
      const amp = Math.exp(-(a - 0.12) * RIPPLE_K) * clamp((HEAL_END + 0.3 - a) / 0.3, 0, 1);
      drawRipple(ctx, pk.x, pk.y, (a - 0.12) * 330 * u, 0.8 * amp, u);
      drawRipple(ctx, pk.x, pk.y, (a - 0.12) * 240 * u, 0.6 * amp, u);
    }
  }

  if (t > AUTO.at && t - AUTO.at < 1.2) {
    const aa = t - AUTO.at;
    const tail = clamp(1 - (aa - 0.7) / 0.5, 0, 1); // rings die as the knuckle surfaces
    drawRipple(ctx, 0.38 * W, 0.6 * H, aa * 190 * u, 0.45 * Math.exp(-aa * 1.3) * tail, u);
    drawRipple(ctx, 0.38 * W, 0.6 * H, aa * 130 * u, 0.3 * Math.exp(-aa * 1.3) * tail, u);
  }

  ctx.restore();

  const punching = punches.some((pk) => t - pk.t0 < HOLD_END);
  const healing = punches.some((pk) => t - pk.t0 < HEAL_END + 0.3) || press.depth > 0.04 || aDepth > 0.02 || fades.length > 0;
  const lastPk = punches[punches.length - 1];
  const pa = lastPk ? t - lastPk.t0 : -1;
  const share = pa > HOLD_END && pa < HEAL_END
    ? clamp(Math.round(((pa - HOLD_END) / (HEAL_END - HOLD_END)) * 100), 0, 100)
    : null;
  stateOut.textContent = punching
    ? 'SOLID — CRACKED'
    : healing
      ? (press.depth > 0.04 || aDepth > 0.02
          ? 'LIQUID — SINKING'
          : share !== null ? 'FLOWING BACK · ' + share + '%' : 'FLOWING BACK')
      : 'LIQUID — SETTLED';
  shearOut.textContent = punching ? 'HIGH' : press.depth > 0.04 || aDepth > 0.02 ? 'LOW' : '—';

  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
