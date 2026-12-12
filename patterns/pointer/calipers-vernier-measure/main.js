/**
 * Vernier caliper measure. The calipers rest bracketed on the last measured part; when
 * the pointer takes a new part the jaws retract, the instrument glides over, the vernier
 * scrolls along the beam and the reading resolves on the instrument chip. Each finished
 * measure etches a red dimension line that stays on the sheet like a draftsman's redline.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PX_PER_MM = 4.7; // sheet pixels per engraved millimetre on the beam
const SNAP_T = 0.5; // seconds the calipers take to glide onto a new part
const ETCH_T = 0.4; // seconds a red dimension line takes to etch in
const GRID_STEP = 44; // vellum grid spacing
const COPY_SAFE = { x: 40, y: 36, w: 496, h: 300 }; // grid and rules keep out of the copy block
// ---------------------------------------------------------------------------------------------

const PAPER = '#f3efe6';
const INK = '#2c3540';
const REDLINE = '#b3492f';

const PARTS = [
  { id: 'P-1', kind: 'flange', cx: 760, cy: 415, w: 260, h: 180, label: 'P-1 · FLANGE PLATE', lx: 760, ly: 496, align: 'center' },
  { id: 'P-2', kind: 'bracket', cx: 384, cy: 560, w: 230, h: 160, label: 'P-2 · GUSSET BRACKET', lx: 295, ly: 622, align: 'left' },
  { id: 'P-3', kind: 'shaft', cx: 1000, cy: 170, w: 240, h: 84, label: 'P-3 · STEPPED SHAFT', lx: 864, ly: 174, align: 'right' },
  { id: 'P-4', kind: 'shim', cx: 1080, cy: 515, w: 180, h: 70, label: 'P-4 · SHIM', lx: 1080, ly: 522, align: 'center' },
];

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const staticCanvas = document.createElement('canvas');
const sctx = staticCanvas.getContext('2d');

let W = 1;
let H = 1;
let DPR = 1;
let pointer = null;
let active = 3;
let anim = null; // { fromBox, fromVal, to, start }
let etched = new Set([3]);
let etchings = [{ part: 3, at: -10, val: 0 }];
let clock0 = performance.now();
const now = () => (performance.now() - clock0) / 1000;

const reading = (p) => Math.round((p.w / PX_PER_MM) * 20) / 20;
const boxOf = (p) => ({ x: p.cx - p.w / 2, y: p.cy - p.h / 2, w: p.w, h: p.h });
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;
etchings[0].val = reading(PARTS[3]);

function currentBox() {
  const p = PARTS[active];
  const box = boxOf(p);
  if (!anim) return { box, val: reading(p) };
  const t = Math.min(1, (now() - anim.start) / SNAP_T);
  const k = ease(t);
  const b = anim.fromBox;
  return {
    box: { x: lerp(b.x, box.x, k), y: lerp(b.y, box.y, k), w: lerp(b.w, box.w, k), h: lerp(b.h, box.h, k) },
    val: lerp(anim.fromVal, reading(p), k),
  };
}

function computeTarget() {
  if (!pointer) return;
  let pick = -1;
  for (let i = 0; i < PARTS.length; i++) {
    const b = boxOf(PARTS[i]);
    if (pointer.x >= b.x && pointer.x <= b.x + b.w && pointer.y >= b.y && pointer.y <= b.y + b.h) {
      pick = i;
      break;
    }
  }
  if (pick >= 0 && pick !== active) {
    const cur = currentBox();
    anim = { fromBox: cur.box, fromVal: cur.val, to: pick, start: now() };
    active = pick;
  }
}

function drawPart(c, p) {
  const b = boxOf(p);
  c.save();
  c.fillStyle = '#e7ebee';
  c.strokeStyle = INK;
  c.lineWidth = 2;
  c.beginPath();
  if (p.kind === 'flange') {
    c.roundRect(b.x, b.y, b.w, b.h, 10);
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(p.cx, p.cy, 28, 0, Math.PI * 2);
    c.fillStyle = PAPER;
    c.fill();
    c.lineWidth = 1.5;
    c.stroke();
    for (const [dx, dy] of [[0.3, -0.28], [-0.3, -0.28], [0.3, 0.28], [-0.3, 0.28]]) {
      c.beginPath();
      c.arc(p.cx + b.w * dx, p.cy + b.h * dy, 9, 0, Math.PI * 2);
      c.stroke();
    }
    c.setLineDash([14, 6, 3, 6]);
    c.strokeStyle = 'rgba(44,53,64,0.5)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(b.x - 24, p.cy);
    c.lineTo(b.x + b.w + 24, p.cy);
    c.moveTo(p.cx, b.y - 16);
    c.lineTo(p.cx, b.y + b.h + 16);
    c.stroke();
    c.setLineDash([]);
  } else if (p.kind === 'bracket') {
    c.moveTo(b.x, b.y + b.h);
    c.lineTo(b.x, b.y + 34);
    c.lineTo(b.x + 70, b.y);
    c.lineTo(b.x + b.w, b.y);
    c.lineTo(b.x + b.w, b.y + b.h * 0.55);
    c.lineTo(b.x + b.w - 60, b.y + b.h);
    c.closePath();
    c.fill();
    c.stroke();
    c.save();
    c.clip();
    c.strokeStyle = 'rgba(44,53,64,0.14)';
    c.lineWidth = 1;
    c.beginPath();
    for (let x = b.x - b.h; x < b.x + b.w; x += 9) {
      c.moveTo(x, b.y + b.h);
      c.lineTo(x + b.h, b.y);
    }
    c.stroke();
    c.restore();
    c.fillStyle = PAPER;
    c.lineWidth = 1.5;
    c.beginPath();
    c.roundRect(b.x + 26, b.y + 52, 26, 64, 13);
    c.fill();
    c.stroke();
  } else if (p.kind === 'shim') {
    c.roundRect(b.x, b.y, b.w, b.h, 8);
    c.fill();
    c.stroke();
    c.lineWidth = 1.5;
    for (const sx of [b.x + 18, b.x + b.w - 30]) {
      c.beginPath();
      c.roundRect(sx, p.cy - 11, 12, 22, 6);
      c.stroke();
    }
    c.setLineDash([14, 6, 3, 6]);
    c.strokeStyle = 'rgba(44,53,64,0.5)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(b.x - 18, p.cy);
    c.lineTo(b.x + b.w + 18, p.cy);
    c.stroke();
    c.setLineDash([]);
  } else {
    c.moveTo(b.x, b.y + 10);
    c.lineTo(b.x + 26, b.y);
    c.lineTo(b.x + b.w - 26, b.y);
    c.lineTo(b.x + b.w, b.y + 10);
    c.lineTo(b.x + b.w, b.y + b.h - 10);
    c.lineTo(b.x + b.w - 26, b.y + b.h);
    c.lineTo(b.x + 26, b.y + b.h);
    c.lineTo(b.x, b.y + b.h - 10);
    c.closePath();
    c.fill();
    c.stroke();
    c.strokeStyle = 'rgba(44,53,64,0.45)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(b.x + 74, b.y + 2);
    c.lineTo(b.x + 74, b.y + b.h - 2);
    c.moveTo(b.x + b.w - 74, b.y + 2);
    c.lineTo(b.x + b.w - 74, b.y + b.h - 2);
    c.stroke();
    c.setLineDash([14, 6, 3, 6]);
    c.beginPath();
    c.moveTo(b.x - 20, p.cy);
    c.lineTo(b.x + b.w + 20, p.cy);
    c.stroke();
    c.setLineDash([]);
  }
  c.restore();
  c.fillStyle = 'rgba(44,53,64,0.78)';
  c.font = '600 12px "Inter Var"';
  c.textAlign = p.align;
  c.fillText(p.label, p.lx, p.ly);
  c.textAlign = 'left';
}

function drawTitleBlock(c) {
  const x = W - 294;
  const y = H - 92;
  const w = 266;
  const h = 64;
  c.fillStyle = 'rgba(255,255,255,0.45)';
  c.fillRect(x, y, w, h);
  c.strokeStyle = 'rgba(44,53,64,0.55)';
  c.lineWidth = 1.2;
  c.strokeRect(x + 0.5, y + 0.5, w, h);
  c.beginPath();
  c.moveTo(x, y + 22.5);
  c.lineTo(x + w, y + 22.5);
  c.moveTo(x, y + 43.5);
  c.lineTo(x + w, y + 43.5);
  c.stroke();
  c.textAlign = 'left';
  c.fillStyle = 'rgba(44,53,64,0.85)';
  c.font = '600 12px "Inter Var"';
  c.fillText('TOOLROOM — SHEET №04', x + 12, y + 15);
  c.font = '400 11px "Inter Var"';
  c.fillStyle = 'rgba(44,53,64,0.7)';
  c.fillText('SCALE 1:1 · TOL ±0.05 MM', x + 12, y + 36);
  c.fillStyle = REDLINE;
  c.fillText('MEASURES INKED LIVE', x + 12, y + 57);
}

function buildStatic() {
  staticCanvas.width = Math.round(W * DPR);
  staticCanvas.height = Math.round(H * DPR);
  const c = sctx;
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.fillStyle = PAPER;
  c.fillRect(0, 0, W, H);
  const tint = c.createLinearGradient(0, 0, W, H);
  tint.addColorStop(0, 'rgba(255,255,255,0.5)');
  tint.addColorStop(1, 'rgba(203,192,168,0.35)');
  c.fillStyle = tint;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(44,53,64,0.35)';
  c.lineWidth = 1.2;
  c.strokeRect(28.5, 28.5, W - 57, H - 57);
  c.strokeStyle = 'rgba(44,53,64,0.16)';
  c.lineWidth = 1;
  c.strokeRect(34.5, 34.5, W - 69, H - 69);
  c.save();
  c.beginPath();
  c.rect(28, 28, W - 56, H - 56);
  c.rect(COPY_SAFE.x, COPY_SAFE.y, COPY_SAFE.w, COPY_SAFE.h);
  c.clip('evenodd');
  c.strokeStyle = 'rgba(44,53,64,0.10)';
  c.lineWidth = 1;
  c.beginPath();
  for (let x = GRID_STEP; x < W; x += GRID_STEP) {
    c.moveTo(x + 0.5, 28);
    c.lineTo(x + 0.5, H - 28);
  }
  for (let y = GRID_STEP; y < H; y += GRID_STEP) {
    c.moveTo(28, y + 0.5);
    c.lineTo(W - 28, y + 0.5);
  }
  c.stroke();
  c.restore();
  for (const p of PARTS) drawPart(c, p);
  drawTitleBlock(c);
}

function drawEtch(e, t) {
  const b = boxOf(PARTS[e.part]);
  const prog = Math.max(0, Math.min(1, (t - e.at) / ETCH_T));
  const y = b.y + b.h + 36;
  const x0 = b.x;
  const x1 = b.x + b.w;
  ctx.strokeStyle = REDLINE;
  ctx.fillStyle = REDLINE;
  ctx.lineWidth = 1.4;
  ctx.globalAlpha = Math.min(1, prog * 3);
  ctx.beginPath();
  ctx.moveTo(x0 + 0.5, b.y + b.h + 4);
  ctx.lineTo(x0 + 0.5, y + 5);
  ctx.moveTo(x1 - 0.5, b.y + b.h + 4);
  ctx.lineTo(x1 - 0.5, y + 5);
  const xe = x0 + (x1 - x0) * prog;
  ctx.moveTo(x0, y + 0.5);
  ctx.lineTo(xe, y + 0.5);
  ctx.stroke();
  const arrow = (x, dir) => {
    ctx.beginPath();
    ctx.moveTo(x, y + 0.5);
    ctx.lineTo(x + dir * 9, y - 4);
    ctx.lineTo(x + dir * 9, y + 5);
    ctx.closePath();
    ctx.fill();
  };
  if (prog > 0.1) arrow(x0, 1);
  if (prog > 0.9) arrow(x1, -1);
  const la = Math.max(0, Math.min(1, (prog - 0.55) / 0.35));
  if (la > 0) {
    ctx.globalAlpha = la;
    ctx.font = '600 15px "Inter Var"';
    ctx.textAlign = 'center';
    ctx.fillText(`${e.val.toFixed(2)} mm`, (x0 + x1) / 2, y + 24);
    ctx.textAlign = 'left';
  }
  ctx.globalAlpha = 1;
}

function drawCalipers(box, val, k, t) {
  const bob = Math.sin(t * 1.1) * 3;
  ctx.save();
  ctx.translate(0, bob);
  const beamY = box.y - 46;
  const beamH = 26;
  const x0 = box.x - 88;
  const x1 = box.x + box.w + 60;
  const jawBotFull = box.y + box.h + 24;
  const jawBot = lerp(beamY + 60, jawBotFull, 1 - Math.sin(k * Math.PI));
  const sx = box.x + box.w + 3;
  const steel = ctx.createLinearGradient(0, beamY - 8, 0, beamY + beamH);
  steel.addColorStop(0, '#e3e8ed');
  steel.addColorStop(0.45, '#aeb6bf');
  steel.addColorStop(0.75, '#8f98a2');
  steel.addColorStop(1, '#ccd3d9');

  ctx.fillStyle = '#7d868f';
  ctx.fillRect(sx + 36, beamY + 3, Math.max(0, x1 - sx - 44), 5);

  ctx.fillStyle = steel;
  ctx.strokeStyle = '#6a727c';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x0, beamY, x1 - x0, beamH, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(45,52,62,0.62)';
  ctx.font = '500 9px "Inter Var"';
  ctx.textAlign = 'right';
  ctx.fillText('MASSAUD', x1 - 10, beamY + 11);
  ctx.textAlign = 'center';
  for (let mm = 0; mm * PX_PER_MM <= box.w + 52; mm++) {
    const x = box.x + mm * PX_PER_MM;
    if (x > x1 - 8) break;
    const major = mm % 5 === 0;
    ctx.strokeStyle = 'rgba(45,52,62,0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 0.5, beamY + beamH - (major ? 12 : 6));
    ctx.lineTo(x + 0.5, beamY + beamH - 1);
    ctx.stroke();
    if (mm % 10 === 0) {
      ctx.fillStyle = 'rgba(45,52,62,0.8)';
      ctx.font = '500 9px "Inter Var"';
      ctx.fillText(String(mm), x, beamY + 11);
    }
  }
  ctx.textAlign = 'left';

  ctx.fillStyle = steel;
  ctx.strokeStyle = '#6a727c';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(box.x - 23, beamY + beamH - 4, 20, jawBot - (beamY + beamH - 4), 3);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.moveTo(box.x - 5.5, beamY + beamH);
  ctx.lineTo(box.x - 5.5, jawBot - 4);
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(sx, beamY + beamH - 4, 20, jawBot - (beamY + beamH - 4), 3);
  ctx.fillStyle = steel;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(sx - 2, beamY - 8, 38, beamH + 10, 4);
  ctx.fill();
  ctx.strokeStyle = '#5f6771';
  ctx.stroke();
  ctx.fillStyle = 'rgba(35,42,50,0.85)';
  ctx.beginPath();
  ctx.roundRect(sx + 24, beamY + 2, 10, beamH - 6, 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(235,240,245,0.5)';
  ctx.lineWidth = 0.8;
  for (let j = 0; j < 4; j++) {
    const y = beamY + 4 + j * 5;
    ctx.beginPath();
    ctx.moveTo(sx + 25, y);
    ctx.lineTo(sx + 33, y);
    ctx.stroke();
  }
  ctx.strokeStyle = REDLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(sx + 0.5, beamY - 6);
  ctx.lineTo(sx + 0.5, beamY + beamH + 4);
  ctx.stroke();
  const br = ctx.createLinearGradient(0, beamY - 22, 0, beamY - 6);
  br.addColorStop(0, '#e0b45c');
  br.addColorStop(1, '#8a6420');
  ctx.fillStyle = br;
  ctx.beginPath();
  ctx.arc(sx + 17, beamY - 14, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5c431a';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.save();
  ctx.translate(sx + 17, beamY - 14);
  ctx.rotate(t * 0.9);
  ctx.strokeStyle = 'rgba(92,67,26,0.7)';
  for (let j = 0; j < 3; j++) {
    ctx.beginPath();
    ctx.moveTo(Math.cos(j * 2.1) * 3, Math.sin(j * 2.1) * 3);
    ctx.lineTo(Math.cos(j * 2.1) * 7, Math.sin(j * 2.1) * 7);
    ctx.stroke();
  }
  ctx.restore();

  const cx0 = Math.max(120, Math.min(box.x + box.w / 2 - 82, W - 200));
  const cy0 = beamY - 62;
  ctx.globalAlpha = 1 - 0.85 * Math.sin(k * Math.PI);
  ctx.fillStyle = '#20262d';
  ctx.beginPath();
  ctx.roundRect(cx0, cy0, 164, 44, 7);
  ctx.fill();
  ctx.fillStyle = REDLINE;
  ctx.fillRect(cx0, cy0 + 9, 4, 26);
  ctx.fillStyle = '#8f99a4';
  ctx.font = '500 9px "Inter Var"';
  ctx.fillText('VERNIER READING', cx0 + 16, cy0 + 15);
  ctx.fillStyle = '#f2ead8';
  ctx.font = '600 20px "Inter Var"';
  ctx.fillText(`${val.toFixed(2)} mm`, cx0 + 16, cy0 + 36);
  ctx.globalAlpha = 1;
  ctx.restore();
}

function frame() {
  const t = now();
  if (anim && t - anim.start >= SNAP_T) {
    anim = null;
    if (!etched.has(active)) {
      etched.add(active);
      etchings.push({ part: active, at: t, val: reading(PARTS[active]) });
    }
  }
  const kRaw = anim ? Math.min(1, (t - anim.start) / SNAP_T) : 1;
  const cur = currentBox();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(staticCanvas, 0, 0, W, H);
  for (const e of etchings) drawEtch(e, t);
  drawCalipers(cur.box, cur.val, ease(kRaw), t);
  requestAnimationFrame(frame);
}

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  buildStatic();
}

window.addEventListener('pointermove', (e) => {
  pointer = { x: e.clientX, y: e.clientY };
  computeTarget();
});
window.addEventListener('resize', layout);
layout();
document.fonts.ready.then(buildStatic);
requestAnimationFrame(frame);
