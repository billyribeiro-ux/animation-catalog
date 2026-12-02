/**
 * Circuit Trace.
 *
 * Procedurally routes orthogonal and 45-degree chamfered PCB traces radiating from a silicon
 * processor die, caches the static copper board offscreen, and energizes traces and via pads
 * in staggered clock waves driven by wall-clock time.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_SECONDS = 3.0; // full sequential cascade period
const TRACE_COUNT = 44; // total routed PCB traces fanning from the die
const PULSE_TAIL = 0.42; // fraction of trace length lit behind a travelling pulse head
const WARMUP = 0.55; // initial clock offset so wave 1 is already mid-flight on load
const COLORS = {
  bg: '#060d0b',
  grid: 'rgba(54, 118, 94, 0.11)',
  copper: '#153228',
  copperHi: '#1f493b',
  gold: '#d4a853',
  mint: '#4effb8',
  amber: '#ffd166',
  dieFill: '#0b1915',
  dieStroke: '#2a5f4c',
};
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let traces = [];
let dieBox = { x: 0, y: 0, w: 0, h: 0 };
let boardCache = null;

let seed = 2026;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

// Pre-render soft circular glow sprites once to avoid per-frame gradient creation.
function makeGlowSprite(rgb) {
  const off = document.createElement('canvas');
  off.width = 64;
  off.height = 64;
  const sctx = off.getContext('2d');
  const g = sctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  g.addColorStop(0, `rgba(255, 255, 255, 0.95)`);
  g.addColorStop(0.22, `rgba(${rgb}, 0.85)`);
  g.addColorStop(0.55, `rgba(${rgb}, 0.22)`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  sctx.fillStyle = g;
  sctx.fillRect(0, 0, 64, 64);
  return off;
}

const GLOW_MINT = makeGlowSprite('78, 255, 184');
const GLOW_AMBER = makeGlowSprite('255, 209, 102');

function measurePolyline(pts) {
  const cum = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    cum.push(total);
  }
  return { cum, total };
}

function pointAt(trace, dist) {
  const { pts, cum } = trace;
  const clamped = Math.max(0, Math.min(trace.total, dist));
  for (let i = 1; i < pts.length; i++) {
    if (clamped <= cum[i] || i === pts.length - 1) {
      const segLen = Math.max(0.001, cum[i] - cum[i - 1]);
      const t = (clamped - cum[i - 1]) / segLen;
      return {
        x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t,
        y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t,
      };
    }
  }
  return pts[pts.length - 1];
}

function strokeSubPath(trace, d0, d1) {
  if (d1 <= d0) return;
  const { pts, cum } = trace;
  const start = pointAt(trace, d0);
  const end = pointAt(trace, d1);
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  for (let i = 1; i < pts.length - 1; i++) {
    if (cum[i] > d0 && cum[i] < d1) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
  }
  ctx.lineTo(end.x, end.y);
  ctx.stroke();
}

function buildBoard() {
  seed = 2026;
  const cx = Math.round(width * 0.67);
  const cy = Math.round(height * 0.5);
  const dieSize = Math.round(Math.min(width, height) * 0.2);
  dieBox = { x: cx - dieSize / 2, y: cy - dieSize / 2, w: dieSize, h: dieSize };

  traces = [];
  const perSide = Math.ceil(TRACE_COUNT / 4);
  const sides = [0, 1, 2, 3]; // 0: top, 1: right, 2: bottom, 3: left

  for (let s = 0; s < sides.length; s++) {
    for (let i = 0; i < perSide; i++) {
      if (traces.length >= TRACE_COUNT) break;
      const frac = (i + 0.5) / perSide;
      const centered = frac - 0.5;
      const spread = (i - (perSide - 1) / 2) * 18;
      const pts = [];

      let x0, y0, dx, dy;
      if (s === 0) {
        x0 = dieBox.x + dieBox.w * (0.12 + frac * 0.76);
        y0 = dieBox.y;
        dx = 0;
        dy = -1;
      } else if (s === 1) {
        x0 = dieBox.x + dieBox.w;
        y0 = dieBox.y + dieBox.h * (0.12 + frac * 0.76);
        dx = 1;
        dy = 0;
      } else if (s === 2) {
        x0 = dieBox.x + dieBox.w * (0.12 + frac * 0.76);
        y0 = dieBox.y + dieBox.h;
        dx = 0;
        dy = 1;
      } else {
        x0 = dieBox.x;
        y0 = dieBox.y + dieBox.h * (0.12 + frac * 0.76);
        dx = -1;
        dy = 0;
      }

      const stub = 26 + Math.abs(centered) * 65 + (i % 3) * 18;
      const diag = 40 + rand() * 88;
      const run2 = 70 + rand() * (s === 1 || s === 3 ? width * 0.22 : height * 0.22);
      const jog = (rand() > 0.5 ? 1 : -1) * (24 + rand() * 44);
      const tailRun = 32 + rand() * 75;

      const signSpread = spread >= 0 ? 1 : -1;
      const p0 = { x: x0, y: y0 };
      const p1 = { x: x0 + dx * stub, y: y0 + dy * stub };

      let p2, p3, p4, p5;
      if (dx === 0) {
        // Vertical fanout with 45-degree chamfer.
        p2 = { x: p1.x + signSpread * diag, y: p1.y + dy * diag };
        p3 = { x: p2.x + signSpread * run2 * 0.55, y: p2.y };
        p4 = { x: p3.x + signSpread * Math.abs(jog) * 0.7, y: p3.y + dy * Math.abs(jog) * 0.7 };
        p5 = { x: p4.x, y: p4.y + dy * tailRun };
      } else {
        // Horizontal fanout with 45-degree chamfer.
        p2 = { x: p1.x + dx * diag, y: p1.y + signSpread * diag };
        p3 = { x: p2.x + dx * run2, y: p2.y };
        p4 = { x: p3.x + dx * Math.abs(jog), y: p3.y + (jog >= 0 ? 1 : -1) * Math.abs(jog) };
        p5 = { x: p4.x + dx * tailRun, y: p4.y };
      }

      pts.push(p0, p1, p2, p3, p4, p5);
      const { cum, total } = measurePolyline(pts);
      // Group traces into 4 sequential clock waves + slight intra-wave stagger.
      const wave = (s + Math.floor(i / 3)) % 4;
      const delay = wave * 0.22 + (i % 3) * 0.045;
      traces.push({
        pts,
        cum,
        total,
        delay,
        amber: i % 4 === 0,
        thick: i % 3 === 0 ? 2.4 : 1.5,
      });
    }
  }

  // Bake static PCB substrate onto an offscreen canvas.
  boardCache = document.createElement('canvas');
  boardCache.width = Math.round(width * DPR);
  boardCache.height = Math.round(height * DPR);
  const bctx = boardCache.getContext('2d');
  bctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  bctx.fillStyle = COLORS.bg;
  bctx.fillRect(0, 0, width, height);

  // Subtle substrate grid.
  bctx.strokeStyle = COLORS.grid;
  bctx.lineWidth = 1;
  bctx.beginPath();
  for (let x = 0; x < width; x += 36) {
    bctx.moveTo(x + 0.5, 0);
    bctx.lineTo(x + 0.5, height);
  }
  for (let y = 0; y < height; y += 36) {
    bctx.moveTo(0, y + 0.5);
    bctx.lineTo(width, y + 0.5);
  }
  bctx.stroke();

  // Static etched copper traces and terminal via pads.
  bctx.lineCap = 'round';
  bctx.lineJoin = 'round';
  for (let i = 0; i < traces.length; i++) {
    const tr = traces[i];
    bctx.strokeStyle = tr.thick > 2 ? COLORS.copperHi : COLORS.copper;
    bctx.lineWidth = tr.thick;
    bctx.beginPath();
    bctx.moveTo(tr.pts[0].x, tr.pts[0].y);
    for (let k = 1; k < tr.pts.length; k++) {
      bctx.lineTo(tr.pts[k].x, tr.pts[k].y);
    }
    bctx.stroke();

    // Terminal via ring.
    const end = tr.pts[tr.pts.length - 1];
    bctx.fillStyle = COLORS.bg;
    bctx.strokeStyle = COLORS.gold;
    bctx.lineWidth = 1.6;
    bctx.beginPath();
    bctx.arc(end.x, end.y, 4.2, 0, Math.PI * 2);
    bctx.fill();
    bctx.stroke();

    // Pin solder pad at the die edge.
    bctx.fillStyle = COLORS.gold;
    bctx.fillRect(tr.pts[0].x - 2, tr.pts[0].y - 2, 4, 4);
  }

  // Central silicon processor package.
  bctx.fillStyle = COLORS.dieFill;
  bctx.strokeStyle = COLORS.dieStroke;
  bctx.lineWidth = 2;
  bctx.beginPath();
  bctx.roundRect(dieBox.x, dieBox.y, dieBox.w, dieBox.h, 10);
  bctx.fill();
  bctx.stroke();

  const inner = 16;
  bctx.strokeStyle = 'rgba(78, 255, 184, 0.28)';
  bctx.lineWidth = 1;
  bctx.strokeRect(dieBox.x + inner, dieBox.y + inner, dieBox.w - inner * 2, dieBox.h - inner * 2);

  bctx.fillStyle = 'rgba(212, 168, 83, 0.8)';
  bctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  bctx.textAlign = 'center';
  bctx.textBaseline = 'middle';
  bctx.fillText('SL-256 CORE', dieBox.x + dieBox.w * 0.5, dieBox.y + dieBox.h * 0.45);
  bctx.fillStyle = 'rgba(78, 255, 184, 0.55)';
  bctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  bctx.fillText('SYNC BUS', dieBox.x + dieBox.w * 0.5, dieBox.y + dieBox.h * 0.58);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildBoard();
}

function render(now) {
  const phase = ((now + WARMUP) / CYCLE_SECONDS) % 1;
  ctx.clearRect(0, 0, width, height);
  if (boardCache) {
    ctx.drawImage(boardCache, 0, 0, width, height);
  }

  // Subtle breathing highlight around the core die.
  const corePulse = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(phase * Math.PI * 4));
  ctx.strokeStyle = `rgba(78, 255, 184, ${(0.22 + corePulse * 0.35).toFixed(3)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(dieBox.x - 1, dieBox.y - 1, dieBox.w + 2, dieBox.h + 2, 11);
  ctx.stroke();

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 0; i < traces.length; i++) {
    const tr = traces[i];
    // Local progress in [0, 1) wrapped around the cycle for sequential waves.
    const local = ((phase - tr.delay) % 1 + 1) % 1;
    const activeWindow = 0.58;
    if (local > activeWindow + 0.24) continue;

    const color = tr.amber ? COLORS.amber : COLORS.mint;
    const glow = tr.amber ? GLOW_AMBER : GLOW_MINT;

    if (local <= activeWindow) {
      const headFrac = Math.min(1, local / (activeWindow * 0.72));
      const tailFrac = Math.max(0, headFrac - PULSE_TAIL);
      const d0 = tailFrac * tr.total;
      const d1 = headFrac * tr.total;

      // Soft outer halo along lit trace segment.
      ctx.globalAlpha = 0.3;
      ctx.strokeStyle = color;
      ctx.lineWidth = tr.thick + 4.5;
      strokeSubPath(tr, d0, d1);

      // Crisp energized trace core.
      ctx.globalAlpha = 0.95;
      ctx.strokeStyle = color;
      ctx.lineWidth = tr.thick + 0.6;
      strokeSubPath(tr, d0, d1);

      // Travelling bright pulse head.
      const head = pointAt(tr, d1);
      ctx.globalAlpha = 1;
      ctx.drawImage(glow, head.x - 18, head.y - 18, 36, 36);
    }

    // Terminal via flashes and decays right as the pulse lands.
    const landTime = activeWindow * 0.72;
    if (local >= landTime - 0.04 && local <= landTime + 0.3) {
      const end = tr.pts[tr.pts.length - 1];
      const decay = 1 - Math.abs(local - (landTime + 0.05)) / 0.25;
      const intensity = Math.max(0, Math.min(1, decay));
      const size = 26 + intensity * 26;
      ctx.globalAlpha = intensity * 0.95;
      ctx.drawImage(glow, end.x - size * 0.5, end.y - size * 0.5, size, size);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(end.x, end.y, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
