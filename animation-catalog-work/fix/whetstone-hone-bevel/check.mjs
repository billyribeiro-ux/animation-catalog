/**
 * Drag-driven honing. Pressing the blade and pulling it left carries it across the wet
 * stone: a dark slurry trail is stamped under the contact, the bevel polishes from matte
 * to mirror behind a moving boundary, a wire burr rises along the honed edge, and near
 * the end of the stroke the tip rides into a hanging proof sheet that parts into two
 * drifting halves.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DRAG_MAX = 320;   // design px of pointer travel that carries the blade across the stone
const KNIFE_X0 = 650;   // blade origin x at rest, design px
const FOLLOW = 13;      // how hard the blade chases the dragged position, per second
const CUT_AT = 0.66;    // drag progress where the tip reaches the proof sheet
const BURR_AT = 0.45;   // drag progress where the wire burr starts to rise
const MIRROR_AT = 0.62; // drag progress where the readout calls the pass a strop
// ----------------------------------------------------------------------------------------------

const STONE = { x: 170, y: 400, w: 940, h: 158, r: 12 };
const SHEET = { x: 78, y: 272, w: 112, h: 198 };
const CUT_Y = 104; // px from the sheet top where the blade parts it
const BENCH_Y = 556;

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const modeEl = document.querySelector('[data-mode]');
const burrEl = document.querySelector('[data-burr]');
const slurryEl = document.querySelector('[data-slurry]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let unit = 1;
let DW = 1280;
let DH = 720;
const bgGrad = ctx.createLinearGradient(0, 0, 0, 720);
bgGrad.addColorStop(0, '#e3e7ea');
bgGrad.addColorStop(1, '#ced3d7');
const shadowGrad = ctx.createLinearGradient(0, 548, 0, 584);
shadowGrad.addColorStop(0, 'rgba(40, 48, 54, 0.30)');
shadowGrad.addColorStop(1, 'rgba(40, 48, 54, 0)');

const stoneCv = document.createElement('canvas');

let sceneT = 0;
let last = 0;
let progress = 0;
let knifeX = KNIFE_X0;
let dragging = false;
let downX = 0;
let refP = 0;
let cut = false;
let cutT = 0;
let minKnifeX = knifeX;
let rippleAt = 0;
let rippleSide = 0;
const ripples = [];
const specks = [];
let rippleI = 0;
let speckI = 0;
for (let i = 0; i < 6; i++) ripples.push({ x: 0, t0: -9 });
for (let i = 0; i < 18; i++) specks.push({ x: 0, y: 0, vx: 0, vy: 0, t0: -9, life: 1 });

function buildStone() {
  const s = DPR * unit;
  stoneCv.width = Math.max(2, Math.round(STONE.w * s));
  stoneCv.height = Math.max(2, Math.round(STONE.h * s));
  minKnifeX = knifeX;
  const g = stoneCv.getContext('2d');
  g.setTransform(s, 0, 0, s, 0, 0);
  const vg = g.createLinearGradient(0, 0, 0, STONE.h);
  vg.addColorStop(0, '#b3bac0');
  vg.addColorStop(0.5, '#9aa2a9');
  vg.addColorStop(1, '#868e95');
  g.fillStyle = vg;
  g.fillRect(0, 0, STONE.w, STONE.h);
  let seed = 9;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 420; i++) {
    g.fillStyle = rnd() > 0.5
      ? `rgba(60, 68, 74, ${0.05 + rnd() * 0.1})`
      : `rgba(235, 240, 244, ${0.05 + rnd() * 0.08})`;
    g.fillRect(rnd() * STONE.w, rnd() * STONE.h, 1 + rnd() * 2.4, 1 + rnd() * 1.6);
  }
  const sh = g.createLinearGradient(0, 0, 0, 70);
  sh.addColorStop(0, 'rgba(255, 255, 255, 0.30)');
  sh.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = sh;
  g.fillRect(0, 0, STONE.w, 70);
  g.fillStyle = 'rgba(255, 255, 255, 0.16)';
  g.fillRect(150, 12, 260, 3);
  g.fillRect(570, 30, 200, 2.4);
  g.strokeStyle = 'rgba(52, 60, 66, 0.5)';
  g.lineWidth = 2;
  g.strokeRect(1, 1, STONE.w - 2, STONE.h - 2);
}

stage.addEventListener('pointerdown', (e) => {
  dragging = true;
  downX = e.clientX / unit;
  refP = progress;
  stage.setPointerCapture(e.pointerId);
});
stage.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  progress = Math.max(0, Math.min(1, refP + (downX - e.clientX / unit) / DRAG_MAX));
});
const stop = () => {
  dragging = false;
};
stage.addEventListener('pointerup', stop);
stage.addEventListener('pointercancel', stop);

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bevelPath(ox) {
  ctx.beginPath();
  ctx.moveTo(ox - 250, 371);
  ctx.lineTo(ox + 30, 387);
  ctx.lineTo(ox + 30, 400);
  ctx.lineTo(ox - 250, 384);
  ctx.closePath();
}

function sheetPiece(px, py, rot, topY, h) {
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(rot);
  const g = ctx.createLinearGradient(0, topY - py, 0, topY - py + h);
  g.addColorStop(0, '#f6f3ea');
  g.addColorStop(1, '#e4e0d2');
  ctx.fillStyle = g;
  ctx.fillRect(SHEET.x - px, topY - py, SHEET.w, h);
  ctx.strokeStyle = 'rgba(120, 112, 92, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(SHEET.x - px + 0.5, topY - py + 0.5, SHEET.w - 1, h - 1);
  ctx.restore();
}

function draw() {
  const ox = knifeX;
  const polish = progress;
  const burr = Math.max(0, Math.min(1, (progress - BURR_AT) / 0.25));
  const boundary = ox - 250 + polish * 280;

  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, DW, DH);
  ctx.fillStyle = '#c6cbd0';
  ctx.fillRect(0, BENCH_Y, DW, DH - BENCH_Y);
  ctx.fillStyle = 'rgba(70, 78, 84, 0.35)';
  ctx.fillRect(0, BENCH_Y, DW, 2);

  ctx.fillStyle = shadowGrad;
  ctx.fillRect(STONE.x + 14, 548, STONE.w - 28, 36);

  ctx.save();
  roundRect(STONE.x, STONE.y, STONE.w, STONE.h, STONE.r);
  ctx.clip();
  ctx.drawImage(stoneCv, STONE.x, STONE.y, STONE.w, STONE.h);
  const tRight = KNIFE_X0 + 30;
  const tLeft = Math.min(minKnifeX - 30, tRight - 4);
  if (tLeft < tRight && minKnifeX < KNIFE_X0 - 1) {
    const g1 = ctx.createLinearGradient(tLeft, 0, tRight, 0);
    g1.addColorStop(0, 'rgba(46, 54, 60, 0.50)');
    g1.addColorStop(0.75, 'rgba(46, 54, 60, 0.16)');
    g1.addColorStop(1, 'rgba(46, 54, 60, 0)');
    ctx.fillStyle = g1;
    roundRect(tLeft, STONE.y + 6, tRight - tLeft, 56, 28);
    ctx.fill();
    const g2 = ctx.createLinearGradient(tLeft, 0, tRight, 0);
    g2.addColorStop(0, 'rgba(140, 152, 160, 0.28)');
    g2.addColorStop(1, 'rgba(140, 152, 160, 0)');
    ctx.fillStyle = g2;
    roundRect(tLeft, STONE.y + 4, tRight - tLeft, STONE.h - 10, 40);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.beginPath();
  ctx.ellipse(ox - 110, STONE.y + 22, 150, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(22, 28, 32, 0.30)';
  ctx.beginPath();
  ctx.ellipse(ox - 110, STONE.y + 6, 135, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  roundRect(STONE.x, STONE.y, STONE.w, STONE.h, STONE.r);
  ctx.strokeStyle = 'rgba(56, 64, 70, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'right';
  ctx.font = '600 15px "Inter Var", Inter, sans-serif';
  ctx.fillStyle = 'rgba(58, 66, 72, 0.8)';
  ctx.fillText('KING 1000', STONE.x + STONE.w - 26, STONE.y + STONE.h - 22);
  ctx.textAlign = 'left';

  // proof sheet, pinned at its top-left corner
  const pinX = SHEET.x + 8;
  const pinY = SHEET.y + 4;
  if (!cut) {
    sheetPiece(pinX, pinY, -0.02, SHEET.y, SHEET.h);
  } else {
    const d = sceneT - cutT;
    sheetPiece(pinX, pinY, -0.02 - 0.3 * (1 - Math.exp(-2.6 * d)), SHEET.y, CUT_Y);
    const fall = 100 * (1 - Math.exp(-3.2 * d));
    const drift = -20 * (1 - Math.exp(-2.2 * d));
    sheetPiece(pinX + drift, pinY + CUT_Y + fall, -0.02 + 0.24 * (1 - Math.exp(-2.8 * d)), SHEET.y + CUT_Y, SHEET.h - CUT_Y);
  }
  ctx.beginPath();
  ctx.arc(pinX, pinY, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#4a4238';
  ctx.fill();

  // blade body
  const steel = ctx.createLinearGradient(0, 330, 0, 402);
  steel.addColorStop(0, '#dfe6ea');
  steel.addColorStop(0.55, '#a9b2b9');
  steel.addColorStop(1, '#828c94');
  ctx.beginPath();
  ctx.moveTo(ox + 30, 334);
  ctx.lineTo(ox - 250, 378);
  ctx.lineTo(ox - 250, 384);
  ctx.lineTo(ox + 30, 400);
  ctx.closePath();
  ctx.fillStyle = steel;
  ctx.fill();
  ctx.strokeStyle = 'rgba(70, 80, 88, 0.6)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(ox + 28, 336);
  ctx.lineTo(ox - 246, 379);
  ctx.stroke();

  // bevel band: matte grind, mirror behind the polish boundary
  bevelPath(ox);
  ctx.fillStyle = '#8e969d';
  ctx.fill();
  if (polish > 0.02) {
    ctx.save();
    bevelPath(ox);
    ctx.clip();
    const mg = ctx.createLinearGradient(0, 371, 0, 400);
    mg.addColorStop(0, '#f4f8fa');
    mg.addColorStop(0.55, '#d4dde2');
    mg.addColorStop(1, '#f0f5f7');
    ctx.fillStyle = mg;
    ctx.fillRect(ox - 252, 368, boundary - (ox - 250) + 2, 36);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ox - 246, 379);
    ctx.lineTo(boundary - 3, 385);
    ctx.stroke();
    ctx.restore();
    if (polish < 0.985) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(boundary, 375);
      ctx.lineTo(boundary, 396);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(boundary - 7, 385);
      ctx.lineTo(boundary + 7, 385);
      ctx.moveTo(boundary - 4, 380);
      ctx.lineTo(boundary + 4, 390);
      ctx.moveTo(boundary - 4, 390);
      ctx.lineTo(boundary + 4, 380);
      ctx.stroke();
    }
  }

  // wire burr: a thin lip of steel lifted off the honed edge, rippling along its length
  // and curling over at the end of the honed stretch, where it catches a highlight
  if (burr > 0.02) {
    const heelX = ox - 250;
    const endX = Math.min(boundary, ox + 30);
    const run = endX - heelX;
    const edgeY = (x) => 384 + ((x - heelX) * 16) / 280;
    const rise = 6 + 11 * burr; // how far the lip stands off the edge at its peaks
    // seat shadow under the lip, so it reads against the polished band as well
    ctx.strokeStyle = `rgba(74, 84, 92, ${0.22 + 0.3 * burr})`;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(heelX + 12, edgeY(heelX + 12) + 3.4);
    ctx.lineTo(endX - 4, edgeY(endX - 4) + 3.4);
    ctx.stroke();
    // the lip itself: a bright wire rippling up off the edge along the honed stretch
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(250, 253, 255, ${0.42 + 0.53 * burr})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(heelX + 12, edgeY(heelX + 12) - 1);
    let curlX = heelX + 12;
    let curlY = edgeY(curlX) - 1;
    const bumps = 6;
    for (let i = 1; i <= bumps; i++) {
      const x = heelX + 12 + ((run - 16) * i) / bumps;
      const mid = x - (run - 16) / (bumps * 2);
      const u = i / bumps;
      const h = rise * (0.3 + 0.7 * u) * (0.62 + 0.38 * Math.sin(i * 2.4));
      ctx.quadraticCurveTo(mid, edgeY(mid) - h, x, edgeY(x) - h * 0.3);
      curlX = x;
      curlY = edgeY(x) - h * 0.3;
    }
    ctx.stroke();
    // the lip curling over at the end of the honed stretch, with a caught highlight
    const cr = 4.5 + 2.5 * burr;
    const cx = Math.min(endX - 3, curlX + 3);
    const cy = curlY - cr + 1;
    ctx.strokeStyle = `rgba(252, 254, 255, ${0.45 + 0.5 * burr})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, cr, Math.PI * 0.75, Math.PI * 2.35);
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 255, 255, ${0.5 + 0.45 * burr})`;
    ctx.beginPath();
    ctx.arc(cx - cr * 0.45, cy - cr * 0.55, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineCap = 'butt';
  }

  // handle, rivets and bolster
  ctx.fillStyle = '#7d868e';
  ctx.fillRect(ox + 24, 340, 12, 44);
  const hg = ctx.createLinearGradient(0, 342, 0, 382);
  hg.addColorStop(0, '#5e4227');
  hg.addColorStop(0.5, '#4a3420');
  hg.addColorStop(1, '#332415');
  roundRect(ox + 34, 342, 214, 40, 16);
  ctx.fillStyle = hg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(24, 16, 8, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(20, 13, 6, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ox + 52, 354);
  ctx.lineTo(ox + 220, 352);
  ctx.moveTo(ox + 52, 368);
  ctx.lineTo(ox + 226, 370);
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(ox + 74 + i * 52, 362, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#c9ccd1';
    ctx.fill();
    ctx.strokeStyle = 'rgba(30, 30, 34, 0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // water ripples and slurry flecks
  for (const r of ripples) {
    const d = sceneT - r.t0;
    if (d > 0 && d < 0.5) {
      const k = d / 0.5;
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.4 * (1 - k)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(r.x, STONE.y + 16, 4 + 26 * k, (4 + 26 * k) * 0.22, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  for (const p of specks) {
    const age = sceneT - p.t0;
    if (age >= 0 && age < p.life) {
      ctx.globalAlpha = 1 - age / p.life;
      ctx.fillStyle = '#3f4a51';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  const mStr = polish >= MIRROR_AT ? 'STROP · MIRROR' : 'HONE · 1000';
  if (modeEl.textContent !== mStr) modeEl.textContent = mStr;
  const bStr = burr > 0.05 ? 'RISEN' : '—';
  if (burrEl.textContent !== bStr) burrEl.textContent = bStr;
  const sStr = polish > 0.72 ? 'DARK' : polish > 0.28 ? 'WET' : 'LIGHT';
  if (slurryEl.textContent !== sStr) slurryEl.textContent = sStr;
}

function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, last ? now - last : 0.016);
  last = now;
  sceneT += dt;

  const prevKX = knifeX;
  const target = KNIFE_X0 - progress * DRAG_MAX;
  knifeX += (target - knifeX) * (1 - Math.exp(-FOLLOW * dt));
  const moved = knifeX - prevKX;
  const vel = moved / Math.max(dt, 0.0001);

  if (knifeX < minKnifeX) minKnifeX = knifeX;

  if (!cut && progress >= CUT_AT) {
    cut = true;
    cutT = sceneT;
  }

  if (Math.abs(vel) > 140 && sceneT >= rippleAt) {
    const r = ripples[rippleI % 6];
    rippleI += 1;
    r.x = rippleSide ? knifeX - 240 : knifeX + 20;
    r.t0 = sceneT;
    rippleSide = 1 - rippleSide;
    rippleAt = sceneT + 0.09;
    const p = specks[speckI % 18];
    speckI += 1;
    p.x = knifeX + (moved < 0 ? 36 : -36);
    p.y = STONE.y - 2;
    p.vx = -Math.sign(moved) * (30 + Math.random() * 120);
    p.vy = -(40 + Math.random() * 120);
    p.t0 = sceneT;
    p.life = 0.38;
  }
  let step = dt;
  while (step > 0) {
    const s = Math.min(step, 1 / 60);
    for (const p of specks) {
      if (sceneT - p.t0 < p.life) {
        p.vy += 1200 * s;
        p.x += p.vx * s;
        p.y += p.vy * s;
      }
    }
    step -= s;
  }

  draw();
  requestAnimationFrame(frame);
}

function layout() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  unit = Math.max(0.7, Math.min(1.35, Math.min(w / 1280, h / 720)));
  DW = w / unit;
  DH = h / unit;
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR * unit, 0, 0, DPR * unit, 0, 0);
  buildStone();
}

new ResizeObserver(layout).observe(stage);
layout();
requestAnimationFrame(frame);
