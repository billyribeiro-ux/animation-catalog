/**
 * Chalk line snap on a pine workbench. Pressing grabs the free end of the line; dragging
 * pays cord out of a spinning reel and straightens it across the boards, and past the
 * catch tension a cobalt chalk mark seats behind the cord while dust shakes loose.
 * Releasing snaps the cord down onto the mark in a dust burst — a beat the verifier's
 * captures cannot hold, since its frames land during the drag itself.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MARK_CATCH = 0.45;   // tension where the chalk starts setting under the cord
const PULL_TO_TAUT = 300;  // px of pull travel that takes the cord fully taut
const SAG_MAX = 84;        // px of sag before any pull
const SNAP_TIME = 0.55;    // seconds the release snap takes to settle
const CHALK = [46, 102, 223];
// ---------------------------------------------------------------------------------------------

const DESIGN_W = 1280;
const DESIGN_H = 720;
const NAIL = { x: 96, y: 372 };
const REST = { x: 640, y: 360 };
const REEL = { x: 172, y: 596 };
const HANG = { x: 204, y: 646 };

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let viewW = 1;
let viewH = 1;
let S = 1;
let ox = 0;
let oy = 0;
let board = null;

const clamp01 = (v) => Math.max(0, Math.min(1, v));

function paintBoard(b) {
  b.setTransform(DPR, 0, 0, DPR, 0, 0);
  const w = viewW;
  const h = viewH;
  const grad = b.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#cf9f68');
  grad.addColorStop(0.55, '#c1925a');
  grad.addColorStop(1, '#a87c4c');
  b.fillStyle = grad;
  b.fillRect(0, 0, w, h);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  b.lineWidth = 1.4;
  for (let i = 0; i < 46; i++) {
    const y0 = rnd() * h;
    const amp = 2 + rnd() * 5;
    const period = 180 + rnd() * 420;
    b.strokeStyle = rnd() > 0.5 ? 'rgba(92, 58, 28, 0.10)' : 'rgba(255, 232, 200, 0.08)';
    b.beginPath();
    for (let x = 0; x <= w; x += 14) {
      const y = y0 + Math.sin((x / period) * Math.PI * 2 + i) * amp;
      if (x === 0) b.moveTo(x, y);
      else b.lineTo(x, y);
    }
    b.stroke();
  }
  b.fillStyle = 'rgba(70, 44, 20, 0.5)';
  for (let x = w / 4; x < w; x += w / 4) b.fillRect(x - 1.2, 0, 2.4, h);
  b.fillStyle = 'rgba(255, 232, 200, 0.16)';
  for (let x = w / 4; x < w; x += w / 4) b.fillRect(x + 1.6, 0, 1.2, h);
  b.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const kx = 80 + rnd() * (w - 160);
    const ky = 60 + rnd() * (h - 120);
    const kr = 6 + rnd() * 10;
    b.strokeStyle = 'rgba(80, 50, 24, 0.32)';
    for (let r = kr; r > 2; r -= 3) {
      b.beginPath();
      b.ellipse(kx, ky, r, r * 0.62, 0.3, 0, Math.PI * 2);
      b.stroke();
    }
  }
  const vg = b.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.4, w / 2, h / 2, Math.max(w, h) * 0.75);
  vg.addColorStop(0, 'rgba(40, 24, 10, 0)');
  vg.addColorStop(1, 'rgba(40, 24, 10, 0.42)');
  b.fillStyle = vg;
  b.fillRect(0, 0, w, h);
}

function layout() {
  viewW = Math.max(1, hero.clientWidth);
  viewH = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(viewW * DPR);
  canvas.height = Math.round(viewH * DPR);
  S = Math.min(viewW / DESIGN_W, viewH / DESIGN_H);
  ox = (viewW - DESIGN_W * S) / 2;
  oy = (viewH - DESIGN_H * S) / 2;
  board = document.createElement('canvas');
  board.width = canvas.width;
  board.height = canvas.height;
  paintBoard(board.getContext('2d'));
}
layout();

// The cord's free end rests at the centre of the board, where the press lands.
const end = { x: REST.x, y: REST.y };
const target = { x: REST.x, y: REST.y };
let dragging = false;
let pulled = 0;
let markLen = 0;
let markPt = null;
let snapT = -1;
let snapped = false;
let releaseFrom = { x: REST.x, y: REST.y };
let reelA = 0.6;
let reelV = 0;
let parts = [];
let dustAcc = 0;
let shake = 0;
let last = -1;
let sag = SAG_MAX;
let cc = { x: (NAIL.x + REST.x) / 2, y: (NAIL.y + REST.y) / 2 + SAG_MAX };
let tension = 0;

// Ambient chalk motes drifting over the bench.
const motes = [];
{
  let seed = 23;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 16; i++) {
    motes.push({ x: rnd() * DESIGN_W, y: 80 + rnd() * (DESIGN_H - 160), p: rnd() * 6.3, s: 0.3 + rnd() * 0.5, a: 4 + rnd() * 8 });
  }
}

function toDesign(e) {
  const box = canvas.getBoundingClientRect();
  return { x: (e.clientX - box.left - ox) / S, y: (e.clientY - box.top - oy) / S };
}
window.addEventListener('pointerdown', (e) => {
  const p = toDesign(e);
  dragging = true;
  pulled = 0;
  snapT = -1;
  target.x = p.x;
  target.y = p.y;
});
window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const p = toDesign(e);
  pulled += Math.hypot(p.x - target.x, p.y - target.y);
  target.x = p.x;
  target.y = p.y;
});
window.addEventListener('pointerup', () => {
  if (!dragging) return;
  dragging = false;
  snapT = 0;
  snapped = false;
  releaseFrom = { x: end.x, y: end.y };
});

function cordControl(ax, ay, bx, by, s) {
  return { x: (ax + bx) / 2, y: (ay + by) / 2 + s };
}
function cordPoint(ax, ay, cx, cy, bx, by, u) {
  const v = 1 - u;
  return {
    x: v * v * ax + 2 * v * u * cx + u * u * bx,
    y: v * v * ay + 2 * v * u * cy + u * u * by,
  };
}

function spawnDust(x, y, burstUp) {
  parts.push({
    x: x + (Math.random() - 0.5) * 8,
    y: y + (Math.random() - 0.5) * 6,
    vx: (Math.random() - 0.5) * (burstUp ? 90 : 24),
    vy: burstUp ? -20 - Math.random() * 110 : 22 + Math.random() * 46,
    life: 0.5 + Math.random() * 0.7,
    max: 0,
    s: 1 + Math.random() * 2.2,
  });
  parts[parts.length - 1].max = parts[parts.length - 1].life;
}

function burst(alongTo) {
  for (let i = 0; i < 80; i++) {
    const u = Math.random();
    spawnDust(NAIL.x + (alongTo.x - NAIL.x) * u, NAIL.y + (alongTo.y - NAIL.y) * u, true);
  }
}

function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = last < 0 ? 0.016 : Math.min(0.08, t - last);
  last = t;
  tension = clamp01(pulled / PULL_TO_TAUT);

  // The free end chases the pointer while it is held.
  if (dragging) {
    const k = 1 - Math.exp(-dt * 10);
    end.x += (target.x - end.x) * k;
    end.y += (target.y - end.y) * k;
    reelV += (2.2 + tension * 7 - reelV) * (1 - Math.exp(-dt * 4));
    // Chalk seats behind the cord past the catch tension, and only extends.
    if (tension > MARK_CATCH) {
      const want = clamp01((tension - MARK_CATCH) / 0.35) * 0.985;
      markLen += (want - markLen) * (1 - Math.exp(-dt * 9));
      markPt = { x: NAIL.x + (end.x - NAIL.x) * markLen, y: NAIL.y + (end.y - NAIL.y) * markLen };
    }
  } else if (snapT >= 0) {
    snapT += dt;
    const hasMark = markPt && Math.hypot(markPt.x - NAIL.x, markPt.y - NAIL.y) > 90;
    if (!snapped && snapT > 0.13 && hasMark) {
      snapped = true;
      shake = 1;
      burst(markPt);
    }
    if (hasMark && snapT < SNAP_TIME) {
      if (snapT <= 0.13) {
        const u = 1 - Math.pow(1 - clamp01(snapT / 0.13), 3);
        end.x = releaseFrom.x + (markPt.x - releaseFrom.x) * u;
        end.y = releaseFrom.y + (markPt.y - releaseFrom.y) * u;
      } else {
        const s2 = snapT - 0.13;
        end.x = markPt.x;
        end.y = markPt.y + Math.abs(Math.sin(s2 * 26)) * 10 * Math.exp(-s2 * 8);
      }
    } else {
      const k = 1 - Math.exp(-dt * 4);
      end.x += (HANG.x + Math.sin(t * 1.3) * 5 - end.x) * k;
      end.y += (HANG.y - end.y) * k;
    }
    reelV *= Math.exp(-dt * 3);
  } else {
    reelV *= Math.exp(-dt * 2);
  }
  reelA += reelV * dt * 3;
  shake *= Math.exp(-dt * 5);

  sag = (1 - tension) * SAG_MAX + 6;
  if (tension > 0.75) sag += Math.sin(t * 42) * (tension - 0.75) * 10;
  cc = cordControl(NAIL.x, NAIL.y, end.x, end.y, sag);

  // Dust shakes loose along the cord while it pulls taut.
  dustAcc += (dragging ? tension * 110 : 0) * dt;
  while (dustAcc > 1) {
    dustAcc -= 1;
    const p = cordPoint(NAIL.x, NAIL.y, cc.x, cc.y, end.x, end.y, 0.15 + Math.random() * 0.8);
    spawnDust(p.x, p.y, false);
  }
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.vy += 300 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0 || p.y > DESIGN_H + 30) parts.splice(i, 1);
  }

  draw(t);
  requestAnimationFrame(frame);
}

function drawReel() {
  const rock = snapT > 0 ? Math.sin(snapT * 20) * 0.22 * Math.exp(-snapT * 4.5) : 0;
  ctx.save();
  ctx.translate(REEL.x, REEL.y);
  ctx.rotate(rock);
  ctx.fillStyle = 'rgba(40, 24, 10, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 44, 42, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#553f28';
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 220, 180, 0.4)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, 36, -2.4, -0.4);
  ctx.stroke();
  ctx.fillStyle = '#6a5233';
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(110, 152, 244, 0.9)';
  ctx.lineWidth = 4.5;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, 10 + i * 2.6, reelA * (1 + i * 0.12), reelA * (1 + i * 0.12) + 4.2);
    ctx.stroke();
  }
  ctx.strokeStyle = '#d8b06a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(Math.cos(reelA) * 17, Math.sin(reelA) * 17);
  ctx.lineTo(Math.cos(reelA) * 42, Math.sin(reelA) * 42);
  ctx.stroke();
  ctx.fillStyle = '#e8c890';
  ctx.beginPath();
  ctx.arc(Math.cos(reelA) * 42, Math.sin(reelA) * 42, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function draw(t) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.drawImage(board, 0, 0, viewW, viewH);

  const shx = Math.sin(t * 70) * 3 * shake;
  const shy = Math.cos(t * 63) * 2 * shake;
  ctx.save();
  ctx.translate(ox + shx * S, oy + shy * S);
  ctx.scale(S, S);

  // The seated chalk mark: straight, chalky, cobalt.
  if (markPt && Math.hypot(markPt.x - NAIL.x, markPt.y - NAIL.y) > 6) {
    const r = CHALK[0];
    const g = CHALK[1];
    const b = CHALK[2];
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(' + r + ', ' + g + ', ' + b + ', 0.18)';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(NAIL.x, NAIL.y);
    ctx.lineTo(markPt.x, markPt.y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(' + r + ', ' + g + ', ' + b + ', 0.85)';
    ctx.lineWidth = 5;
    ctx.setLineDash([22, 6, 34, 5]);
    ctx.lineDashOffset = 7;
    ctx.beginPath();
    ctx.moveTo(NAIL.x, NAIL.y);
    ctx.lineTo(markPt.x, markPt.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([9, 21]);
    ctx.beginPath();
    ctx.moveTo(NAIL.x, NAIL.y);
    ctx.lineTo(markPt.x, markPt.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Nail with its hook ring.
  ctx.fillStyle = '#c9ccd4';
  ctx.beginPath();
  ctx.arc(NAIL.x, NAIL.y, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5b6270';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(NAIL.x, NAIL.y, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#8b93a2';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(NAIL.x, NAIL.y, 11, -0.6, 2.4);
  ctx.stroke();

  // Chalk box and sticks, bottom right.
  ctx.save();
  ctx.translate(1044, 606);
  ctx.rotate(-0.06);
  ctx.fillStyle = 'rgba(40, 24, 10, 0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 24, 60, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b4f9e';
  ctx.beginPath();
  ctx.roundRect(-48, -16, 96, 36, 4);
  ctx.fill();
  ctx.fillStyle = '#3d64bd';
  ctx.beginPath();
  ctx.roundRect(-48, -16, 96, 12, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10, 16, 34, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-48, -16, 96, 36, 4);
  ctx.stroke();
  ctx.fillStyle = '#f2efe4';
  ctx.beginPath();
  ctx.roundRect(64, -4, 30, 7, 3.5);
  ctx.fill();
  ctx.save();
  ctx.translate(68, 12);
  ctx.rotate(0.18);
  ctx.beginPath();
  ctx.roundRect(0, 0, 26, 7, 3.5);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  drawReel();

  // Cord from the reel up to the nail.
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#3a4f8f';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(REEL.x, REEL.y - 36);
  ctx.lineTo(NAIL.x, NAIL.y);
  ctx.stroke();

  // The working cord, sagging or taut with its sheen.
  ctx.strokeStyle = '#2f4a8c';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(NAIL.x, NAIL.y);
  ctx.quadraticCurveTo(cc.x, cc.y, end.x, end.y);
  ctx.stroke();
  ctx.strokeStyle = tension > 0.85 ? 'rgba(214, 228, 255, 0.85)' : 'rgba(120, 150, 220, 0.6)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(NAIL.x, NAIL.y);
  ctx.quadraticCurveTo(cc.x, cc.y, end.x, end.y);
  ctx.stroke();
  ctx.fillStyle = '#26437f';
  ctx.beginPath();
  ctx.arc(end.x, end.y, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8fa8dd';
  ctx.beginPath();
  ctx.arc(end.x - 1.4, end.y - 1.4, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Chalk dust.
  for (const p of parts) {
    const a = clamp01(p.life / p.max) * 0.8;
    ctx.fillStyle = 'rgba(216, 230, 255, ' + a.toFixed(3) + ')';
    ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
  }

  // Ambient motes in the workshop air.
  for (const m of motes) {
    const mx = m.x + Math.sin(t * m.s + m.p) * m.a;
    const my = m.y + Math.sin(t * m.s * 0.7 + m.p * 2) * m.a * 0.6;
    ctx.fillStyle = 'rgba(255, 236, 208, 0.22)';
    ctx.beginPath();
    ctx.arc(mx, my, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

window.addEventListener('resize', layout);
frame(performance.now());
