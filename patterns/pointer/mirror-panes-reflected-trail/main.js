/**
 * Mirror panes. The gesture — a lagging cursor ring, a tapering luminous trail, drifting
 * specks and the display word — is composed once into an offscreen scene the size of one
 * pane. Pointer coordinates are folded at the seams, then the scene is blitted into four
 * panes, each flipped on its own axis, so every reflection of the cursor stays symmetric
 * about the seams like a kaleidoscope.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'MIRROR';
const SUB = 'REFLECTION STUDY · 02';
const TRAIL_LIFE = 1.6; // seconds a trail point survives
const CURSOR_LAG = 10; // 1/s ease of the ring toward the pointer
const SPECKS = 34;
const GUTTER = 4; // px seam between the panes
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.25);

const PANES = [
  { ix: 0, iy: 0, fx: 1, fy: 1, tint: null },
  { ix: 1, iy: 0, fx: -1, fy: 1, tint: 'rgba(255, 138, 74, 0.05)' },
  { ix: 0, iy: 1, fx: 1, fy: -1, tint: 'rgba(96, 176, 255, 0.05)' },
  { ix: 1, iy: 1, fx: -1, fy: -1, tint: 'rgba(160, 255, 196, 0.04)' },
];

const master = document.createElement('canvas');
const mctx = master.getContext('2d');

let W = 1;
let H = 1;
let pw = 1;
let ph = 1;
let tx = 0;
let ty = 0;
let cx = 0;
let cy = 0;
let rawX = 0;
let rawY = 0;
const points = [];
const specks = [];

function fold(x, y) {
  return {
    x: x <= pw ? x : W - x,
    y: y <= ph ? y : H - y,
    sx: x <= pw ? 1 : -1,
    sy: y <= ph ? 1 : -1,
  };
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  pw = Math.ceil(W / 2);
  ph = Math.ceil(H / 2);
  master.width = Math.round(pw * DPR);
  master.height = Math.round(ph * DPR);
  mctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  specks.length = 0;
  for (let i = 0; i < SPECKS; i++) {
    specks.push({
      x: Math.random() * pw,
      y: Math.random() * ph,
      vx: (Math.random() - 0.5) * 12,
      vy: (Math.random() - 0.5) * 8,
    });
  }
  if (tx === 0) {
    tx = pw / 2;
    ty = ph / 2;
    cx = tx;
    cy = ty;
  }
}

stage.addEventListener('pointermove', (e) => {
  const r = stage.getBoundingClientRect();
  rawX = e.clientX - r.left;
  rawY = e.clientY - r.top;
  const f = fold(rawX, rawY);
  tx = f.x;
  ty = f.y;
  points.push({ x: f.x, y: f.y, sx: f.sx, sy: f.sy, t: performance.now() });
  if (points.length > 90) points.shift();
});

window.addEventListener('resize', layout);
layout();

function drawScene(now) {
  mctx.clearRect(0, 0, pw, ph);

  for (const s of specks) {
    s.x += s.vx * 0.016;
    s.y += s.vy * 0.016;
    if (s.x < 0) s.x += pw;
    if (s.x > pw) s.x -= pw;
    if (s.y < 0) s.y += ph;
    if (s.y > ph) s.y -= ph;
    mctx.fillStyle = 'rgba(210, 220, 235, 0.32)';
    mctx.fillRect(s.x, s.y, 1.4, 1.4);
  }

  mctx.textAlign = 'center';
  mctx.fillStyle = 'rgba(230, 235, 244, 0.92)';
  mctx.font = `700 ${Math.min(pw * 0.155, 150)}px "Mona Sans Var", "Inter Var", sans-serif`;
  mctx.fillText(WORD, pw / 2, ph * 0.46);
  mctx.fillStyle = 'rgba(214, 222, 232, 0.42)';
  mctx.font = '500 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  mctx.fillText(SUB, pw / 2, ph * 0.46 + 34);

  // the trail: a tapered two-pass ribbon, older points thinner and fainter
  const n = points.length;
  for (let i = 1; i < n; i++) {
    const p0 = points[i - 1];
    const p1 = points[i];
    if (p0.sx !== p1.sx || p0.sy !== p1.sy) continue;
    const age = (now - p1.t) / 1000;
    const a = Math.max(0, 1 - age / TRAIL_LIFE);
    if (a <= 0) continue;
    const w = 1 + 9 * (i / n);
    mctx.lineCap = 'round';
    mctx.globalCompositeOperation = 'lighter';
    mctx.strokeStyle = `rgba(110, 205, 255, ${0.28 * a})`;
    mctx.lineWidth = w * 2.6;
    mctx.beginPath();
    mctx.moveTo(p0.x, p0.y);
    mctx.lineTo(p1.x, p1.y);
    mctx.stroke();
    mctx.strokeStyle = `rgba(240, 250, 255, ${0.85 * a})`;
    mctx.lineWidth = w;
    mctx.beginPath();
    mctx.moveTo(p0.x, p0.y);
    mctx.lineTo(p1.x, p1.y);
    mctx.stroke();
    mctx.globalCompositeOperation = 'source-over';
  }

  // the lagging cursor ring, ticks and a live coordinate readout
  mctx.strokeStyle = 'rgba(240, 248, 255, 0.9)';
  mctx.lineWidth = 1.5;
  mctx.beginPath();
  mctx.arc(cx, cy, 17, 0, Math.PI * 2);
  mctx.stroke();
  mctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    mctx.moveTo(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22);
    mctx.lineTo(cx + Math.cos(a) * 28, cy + Math.sin(a) * 28);
  }
  mctx.stroke();
  mctx.fillStyle = '#8fdcff';
  mctx.beginPath();
  mctx.arc(cx, cy, 3, 0, Math.PI * 2);
  mctx.fill();
  mctx.fillStyle = 'rgba(214, 222, 232, 0.55)';
  mctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  mctx.textAlign = 'left';
  const lx = Math.min(pw - 120, cx + 24);
  const ly = Math.max(24, cy - 16);
  mctx.fillText(`x ${String(Math.round(rawX)).padStart(4, '0')} · y ${String(Math.round(rawY)).padStart(4, '0')}`, lx, ly);
}

function compose() {
  ctx.fillStyle = '#0a0b0e';
  ctx.fillRect(0, 0, W, H);
  for (const p of PANES) {
    const bx = p.ix * pw;
    const by = p.iy * ph;
    ctx.save();
    ctx.beginPath();
    ctx.rect(bx + 1, by + 1, pw - 2, ph - 2);
    ctx.clip();
    ctx.translate(bx + pw / 2, by + ph / 2);
    ctx.scale(p.fx, p.fy);
    ctx.drawImage(master, -pw / 2, -ph / 2, pw, ph);
    ctx.restore();
    if (p.tint) {
      ctx.fillStyle = p.tint;
      ctx.fillRect(bx + 1, by + 1, pw - 2, ph - 2);
    }
    ctx.strokeStyle = 'rgba(232, 236, 242, 0.14)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 1.5, by + 1.5, pw - 3, ph - 3);
  }
  ctx.fillStyle = 'rgba(232, 236, 242, 0.3)';
  ctx.fillRect(W / 2 - 2, H / 2 - 2, 4, 4);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const k = 1 - Math.exp(-CURSOR_LAG * dt);
  cx += (tx - cx) * k;
  cy += (ty - cy) * k;
  while (points.length && now - points[0].t > TRAIL_LIFE * 1000 + 200) points.shift();
  drawScene(now);
  compose();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
