/**
 * Corkscrew extract. A waiter's-pull sits poised over the cork of a bordeaux bottle on a
 * cellar-room table. Pressing the lever runs the whole service: the worm augers into the
 * cork with a fall of dust, the lever rises and the cork climbs with resistance, then pops
 * free with a gasp of rings and puffs and a bead of wine that runs down the shoulder and
 * stains the glass. Every frame is a pure function of the seconds since the press, so the
 * page settles into a held end state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TWIST_TIME = 0.5; // seconds of worm augering
const PULL_TIME = 0.95; // seconds of lever pull with resistance
const POP_AT = 1.45; // seconds when the cork breaks free
const WORM_TURNS = 5; // turns of the worm during the twist
const WORM_DEPTH = 46; // px the worm bites into the cork
const LIFT = 34; // px the cork climbs under tension before the pop
const LEVER_REST = 0.34; // lever angle at rest, radians below horizontal
const LEVER_UP = -0.62; // lever angle fully pulled
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const pad = document.querySelector('[data-pull]');
const roState = document.querySelector('[data-ro-state]');
const roCork = document.querySelector('[data-ro-cork]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const setText = (el, v) => {
  if (el && el.__v !== v) {
    el.__v = v;
    el.textContent = v;
  }
};

let W = 2;
let H = 2;
let bg = null;
let stain = null;
let stainCtx = null;
const g = {}; // geometry
const dust = [];
let dustAcc = 0;
let running = false;
let t0 = 0;
let last = performance.now();
let prevQ = [0, 0];
let hasBead = [false, false];

function layout() {
  W = Math.max(2, window.innerWidth);
  H = Math.max(2, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.cx = W * 0.66;
  g.mouthY = H * 0.222;
  g.tableY = H * 0.845;
  g.neckHalf = Math.min(27, W * 0.021);
  g.bodyHalf = Math.min(75, W * 0.058);
  g.shoulderY = g.mouthY + H * 0.195;
  g.bodyY = g.mouthY + H * 0.245;
  g.pivotY = g.mouthY + 16;
  g.leverLen = Math.min(168, W * 0.13);
  g.restTipX = g.cx + Math.cos(LEVER_REST) * g.leverLen;
  g.restTipY = g.pivotY + Math.sin(LEVER_REST) * g.leverLen;
  pad.style.left = `${Math.round(g.restTipX - 33)}px`;
  pad.style.top = `${Math.round(g.restTipY - 33)}px`;
  // the drip path down the glass shoulder
  g.drip = [
    [g.cx + 22, g.mouthY + 6],
    [g.cx + 33, g.mouthY + 54],
    [g.cx + 51, g.mouthY + 118],
    [g.cx + 65, g.mouthY + 190],
    [g.cx + 70, g.mouthY + 268],
    [g.cx + 72, g.tableY - 150],
  ];
  g.dripLen = [0];
  for (let i = 1; i < g.drip.length; i++) {
    const dx = g.drip[i][0] - g.drip[i - 1][0];
    const dy = g.drip[i][1] - g.drip[i - 1][1];
    g.dripLen.push(g.dripLen[i - 1] + Math.hypot(dx, dy));
  }
  stain = document.createElement('canvas');
  stain.width = Math.round(W * DPR);
  stain.height = Math.round(H * DPR);
  stainCtx = stain.getContext('2d');
  stainCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  stainCtx.lineCap = 'round';
}

function buildBg() {
  bg = document.createElement('canvas');
  bg.width = Math.round(W * DPR);
  bg.height = Math.round(H * DPR);
  const b = bg.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);

  b.fillStyle = '#f2e9d8';
  b.fillRect(0, 0, W, H);
  for (let i = 0; i < 80; i++) {
    b.fillStyle = `rgba(150,120,80,${0.02 + Math.random() * 0.03})`;
    b.fillRect(Math.random() * W, Math.random() * H, 60 + Math.random() * 200, 12 + Math.random() * 36);
  }
  const shelf = b.createLinearGradient(0, 0, 0, H * 0.09);
  shelf.addColorStop(0, 'rgba(90,60,30,0.16)');
  shelf.addColorStop(1, 'rgba(90,60,30,0)');
  b.fillStyle = shelf;
  b.fillRect(0, 0, W, H * 0.09);

  // table
  b.fillStyle = '#7b5433';
  b.fillRect(0, g.tableY, W, H - g.tableY);
  b.fillStyle = 'rgba(255,230,190,0.28)';
  b.fillRect(0, g.tableY, W, 2);
  b.fillStyle = 'rgba(40,24,10,0.32)';
  for (let y = g.tableY + 30; y < H; y += 34) b.fillRect(0, y, W, 2);
  b.strokeStyle = 'rgba(40,24,10,0.12)';
  b.lineWidth = 1.4;
  for (let i = 0; i < 12; i++) {
    const y = g.tableY + 10 + Math.random() * (H - g.tableY - 20);
    b.beginPath();
    b.moveTo(0, y);
    b.bezierCurveTo(W * 0.3, y + 6, W * 0.6, y - 6, W, y + 2);
    b.stroke();
  }

  // bottle shadow
  b.fillStyle = 'rgba(42,22,8,0.18)';
  b.beginPath();
  b.ellipse(g.cx + 10, g.tableY + 8, g.bodyHalf * 1.25, 12, 0, 0, Math.PI * 2);
  b.fill();

  // bottle glass
  b.fillStyle = '#20301f';
  b.beginPath();
  b.moveTo(g.cx - g.neckHalf, g.mouthY);
  b.lineTo(g.cx - g.neckHalf, g.shoulderY);
  b.quadraticCurveTo(g.cx - g.neckHalf - 6, g.bodyY - 30, g.cx - g.bodyHalf, g.bodyY);
  b.lineTo(g.cx - g.bodyHalf, g.tableY - 4);
  b.quadraticCurveTo(g.cx - g.bodyHalf + 10, g.tableY + 8, g.cx, g.tableY + 8);
  b.quadraticCurveTo(g.cx + g.bodyHalf - 10, g.tableY + 8, g.cx + g.bodyHalf, g.tableY - 4);
  b.lineTo(g.cx + g.bodyHalf, g.bodyY);
  b.quadraticCurveTo(g.cx + g.neckHalf + 6, g.bodyY - 30, g.cx + g.neckHalf, g.shoulderY);
  b.lineTo(g.cx + g.neckHalf, g.mouthY);
  b.closePath();
  b.fill();
  const hl = b.createLinearGradient(g.cx - 48, 0, g.cx - 30, 0);
  hl.addColorStop(0, 'rgba(255,255,255,0)');
  hl.addColorStop(0.5, 'rgba(255,255,255,0.11)');
  hl.addColorStop(1, 'rgba(255,255,255,0)');
  b.fillStyle = hl;
  b.fillRect(g.cx - 48, g.mouthY + 40, 18, g.tableY - g.mouthY - 60);
  b.fillStyle = 'rgba(255,255,255,0.05)';
  b.fillRect(g.cx + 48, g.mouthY + 60, 8, g.tableY - g.mouthY - 90);

  // label
  b.fillStyle = '#f4ecd9';
  b.strokeStyle = 'rgba(90,60,30,0.4)';
  b.lineWidth = 1.5;
  const lw = g.bodyHalf * 1.95;
  const ly = g.bodyY + 46;
  const lh = Math.min(130, g.tableY - ly - 40);
  b.beginPath();
  b.roundRect(g.cx - lw / 2, ly, lw, lh, 5);
  b.fill();
  b.stroke();
  b.fillStyle = '#2a2118';
  b.textAlign = 'center';
  b.font = '700 17px "Lora Var", Georgia, serif';
  b.fillText('CLOS MARCEAU', g.cx, ly + 34);
  b.strokeStyle = 'rgba(124,36,52,0.6)';
  b.beginPath();
  b.moveTo(g.cx - 44, ly + 44);
  b.lineTo(g.cx + 44, ly + 44);
  b.stroke();
  b.fillStyle = '#6d5b46';
  b.font = '500 10px "Inter Var", Arial, sans-serif';
  b.fillText('G R A N D   V I N   2 0 1 9', g.cx, ly + 62);
  b.font = '500 8px "Inter Var", Arial, sans-serif';
  b.fillText('MIS EN BOUTEILLE AU DOMAINE', g.cx, ly + 78);
  b.textAlign = 'left';

  // cut foil capsule
  b.fillStyle = '#7c2434';
  b.beginPath();
  b.roundRect(g.cx - g.neckHalf - 3, g.mouthY - 2, (g.neckHalf + 3) * 2, 64, 10);
  b.fill();
  b.fillStyle = 'rgba(255,255,255,0.13)';
  b.fillRect(g.cx - g.neckHalf + 3, g.mouthY + 2, 7, 58);
  b.fillStyle = 'rgba(0,0,0,0.28)';
  b.fillRect(g.cx - g.neckHalf - 3, g.mouthY + 18, (g.neckHalf + 3) * 2, 2);
  for (let i = 0; i < 8; i++) {
    const fx = g.cx - g.neckHalf - 3 + i * ((g.neckHalf + 3) * 2 / 8);
    b.fillStyle = '#7c2434';
    b.beginPath();
    b.moveTo(fx, g.mouthY + 62);
    b.lineTo(fx + (g.neckHalf + 3) * 2 / 16, g.mouthY + 70);
    b.lineTo(fx + (g.neckHalf + 3) * 2 / 8, g.mouthY + 62);
    b.closePath();
    b.fill();
  }
}

function drawCork(corkTop, di) {
  ctx.fillStyle = '#c8a675';
  ctx.beginPath();
  ctx.roundRect(g.cx - 20, corkTop, 40, 58, 4);
  ctx.fill();
  ctx.fillStyle = '#dcbe8e';
  ctx.beginPath();
  ctx.ellipse(g.cx, corkTop + 1, 20, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,80,40,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(g.cx - 20, corkTop + 20);
  ctx.lineTo(g.cx + 20, corkTop + 20);
  ctx.moveTo(g.cx - 20, corkTop + 38);
  ctx.lineTo(g.cx + 20, corkTop + 38);
  ctx.stroke();
  // the hole the worm bites into the cork's top, widening as it augers
  if (di > 8) {
    const r = 2.5 + (di / WORM_DEPTH) * 4;
    ctx.fillStyle = 'rgba(64,40,22,0.9)';
    ctx.beginPath();
    ctx.ellipse(g.cx, corkTop + 3, r, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWorm(corkTop, di, phase, popped) {
  const coilTop = popped ? corkTop + 62 : corkTop + di - 44;
  const coilBottom = popped ? g.mouthY - 4 : corkTop + di;
  if (!popped) {
    ctx.strokeStyle = '#6f6a60';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(g.cx, g.mouthY + 8);
    ctx.lineTo(g.cx, Math.max(g.mouthY + 8, coilTop));
    ctx.stroke();
  }
  // helix: front arcs heavy, back arcs light, phase marks the spin
  const step = 7.5;
  for (let y = coilTop; y <= coilBottom; y += step) {
    const back = (y - coilTop) / step;
    const wobble = Math.cos(phase + back * 0.9) * 1.5;
    ctx.strokeStyle = 'rgba(150,145,132,0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(g.cx + wobble, y + step / 2, 10, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#d8d3c6';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(g.cx + wobble, y + step / 2, 10, 0, Math.PI);
    ctx.stroke();
  }
  const midY = (coilTop + coilBottom) / 2;
  ctx.fillStyle = '#8d8779';
  ctx.beginPath();
  ctx.arc(g.cx + Math.cos(phase) * 10, midY + Math.sin(phase) * 3, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(g.cx + Math.cos(phase + Math.PI) * 10, midY + Math.sin(phase + Math.PI) * 3, 2.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawLever(angle) {
  ctx.save();
  ctx.translate(g.cx, g.pivotY);
  ctx.rotate(angle);
  ctx.fillStyle = '#6e695e';
  ctx.beginPath();
  ctx.roundRect(14, 3, 96, 6, 4);
  ctx.fill();
  ctx.fillStyle = '#8d8779';
  ctx.beginPath();
  ctx.roundRect(14, -5, g.leverLen - 10, 9, 5);
  ctx.fill();
  ctx.fillStyle = '#57534a';
  ctx.beginPath();
  ctx.arc(g.leverLen - 2, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a8a294';
  ctx.beginPath();
  ctx.arc(g.leverLen - 2, -2, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#4c4840';
  ctx.beginPath();
  ctx.arc(g.cx, g.pivotY, 7, 0, Math.PI * 2);
  ctx.fill();
}

function drawBurst(tj) {
  if (tj < 0 || tj > 1.05) return;
  const a = 1 - (tj / 1.05) * 0.85;
  ctx.strokeStyle = `rgba(232,178,58,${a * 0.55})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(g.cx, g.mouthY - 24, 12 + (tj / 1.05) * 150, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(244,236,217,${a * 0.4})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(g.cx, g.mouthY - 24, 8 + (tj / 1.05) * 112, 0, Math.PI * 2);
  ctx.stroke();
  if (tj < 0.5) {
    const sa = 1 - tj / 0.5;
    ctx.strokeStyle = `rgba(124,36,52,${sa * 0.7})`;
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2 + 0.3;
      const r0 = 20 + tj * 220;
      ctx.beginPath();
      ctx.moveTo(g.cx + Math.cos(ang) * r0, g.mouthY - 20 + Math.sin(ang) * r0);
      ctx.lineTo(g.cx + Math.cos(ang) * (r0 + 22), g.mouthY - 20 + Math.sin(ang) * (r0 + 22));
      ctx.stroke();
    }
  }
  const puffs = [[-26, -46, 11], [10, -58, 8], [30, -38, 12], [-4, -70, 7], [46, -60, 6]];
  ctx.fillStyle = `rgba(248,242,226,${a * 0.55})`;
  puffs.forEach(([ox, oy, r]) => {
    ctx.beginPath();
    ctx.arc(g.cx + ox + tj * 30, g.mouthY + oy - tj * 70, r, 0, Math.PI * 2);
    ctx.fill();
  });
  if (tj < 1.05) {
    ctx.save();
    ctx.translate(g.cx + 95, g.mouthY - 64 - tj * 50);
    ctx.rotate(-0.1);
    ctx.fillStyle = `rgba(160,59,40,${(1 - Math.max(0, (tj - 0.4) / 0.65)) * 0.9})`;
    ctx.font = 'italic 400 34px "Lora Var", Georgia, serif';
    ctx.fillText('pop!', 0, 0);
    ctx.restore();
  }
}

function dripPoint(q) {
  const target = q * g.dripLen[g.dripLen.length - 1];
  for (let i = 1; i < g.drip.length; i++) {
    if (target <= g.dripLen[i]) {
      const t = (target - g.dripLen[i - 1]) / Math.max(0.001, g.dripLen[i] - g.dripLen[i - 1]);
      return [
        g.drip[i - 1][0] + (g.drip[i][0] - g.drip[i - 1][0]) * t,
        g.drip[i - 1][1] + (g.drip[i][1] - g.drip[i - 1][1]) * t,
      ];
    }
  }
  return g.drip[g.drip.length - 1];
}

function drawBeads(t) {
  const spans = [[1.5, 1.95], [1.72, 2.4]];
  for (let i = 0; i < 2; i++) {
    const [tA, tB] = spans[i];
    const q = t <= tA ? 0 : t >= tB ? 1 : easeInOut((t - tA) / (tB - tA));
    if (q <= 0) {
      prevQ[i] = 0;
      hasBead[i] = false;
      continue;
    }
    if (prevQ[i] === 0 && q > 0) prevQ[i] = 0.001;
    if (q > prevQ[i]) {
      stainCtx.strokeStyle = 'rgba(107,31,42,0.7)';
      stainCtx.lineWidth = 4;
      stainCtx.beginPath();
      const p0 = dripPoint(Math.max(0.001, prevQ[i]));
      const p1 = dripPoint(q);
      stainCtx.moveTo(p0[0], p0[1]);
      stainCtx.lineTo(p1[0], p1[1]);
      stainCtx.stroke();
      prevQ[i] = q;
    }
    hasBead[i] = q < 1;
    if (hasBead[i]) {
      const p = dripPoint(q);
      ctx.fillStyle = '#7c2434';
      ctx.beginPath();
      ctx.arc(p[0], p[1], 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(p[0] - 1.4, p[1] - 1.4, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function updateDust(dt, t, corkTop) {
  if (running && t < TWIST_TIME + 0.12) dustAcc += dt * 85;
  while (dustAcc >= 1) {
    dustAcc -= 1;
    dust.push({
      x: g.cx + (Math.random() - 0.5) * 26,
      y: corkTop + 4 + Math.random() * 8,
      vx: (Math.random() - 0.5) * 70,
      vy: 30 + Math.random() * 60,
      age: 0,
      life: 1.1,
      r: 1.2 + Math.random() * 1.6,
      col: Math.random() < 0.5 ? '#c9a877' : '#b08d5c',
    });
  }
  ctx.save();
  for (let i = dust.length - 1; i >= 0; i--) {
    const p = dust[i];
    p.age += dt;
    p.vy += 620 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.y > g.tableY - 4) {
      stainCtx.fillStyle = 'rgba(176,141,92,0.55)';
      stainCtx.beginPath();
      stainCtx.arc(p.x, g.tableY - 3, p.r, 0, Math.PI * 2);
      stainCtx.fill();
      dust.splice(i, 1);
      continue;
    }
    if (p.age > p.life) {
      dust.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = 1 - p.age / p.life;
    ctx.fillStyle = p.col;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function render(now) {
  const t = running ? (now - t0) / 1000 : -1;
  const di = t < 0 ? 0 : t < TWIST_TIME ? WORM_DEPTH * easeInOut(t / TWIST_TIME) : WORM_DEPTH;
  const phase = t < 0 ? 0 : t < TWIST_TIME ? (t / TWIST_TIME) * WORM_TURNS * Math.PI * 2 : WORM_TURNS * Math.PI * 2;
  let lift = 0;
  let jitter = 0;
  if (t >= TWIST_TIME && t < POP_AT) {
    const p = (t - TWIST_TIME) / PULL_TIME;
    lift = LIFT * easeInOut(p);
    jitter = Math.sin(t * 46) * 1.4 * (1 - p);
  }
  const leverA =
    t < 0
      ? LEVER_REST
      : t < TWIST_TIME
        ? LEVER_REST
        : t < POP_AT
          ? LEVER_REST + (LEVER_UP - LEVER_REST) * easeInOut((t - TWIST_TIME) / PULL_TIME)
          : LEVER_UP;
  let corkTop;
  if (t < 0) corkTop = g.mouthY + 4;
  else if (t < POP_AT) corkTop = g.mouthY + 4 - lift + jitter;
  else {
    const q = clamp((t - POP_AT) / 0.24, 0, 1);
    const k = (1 - Math.pow(1 - q, 3)) * (1 + 0.08 * Math.sin(q * Math.PI));
    corkTop = g.mouthY + 4 - LIFT + (g.mouthY - 118 - (g.mouthY + 4 - LIFT)) * k;
  }

  ctx.drawImage(bg, 0, 0, W, H);
  ctx.drawImage(stain, 0, 0, W, H);
  drawCork(corkTop, di);
  drawWorm(corkTop, di, phase, t >= POP_AT);
  drawLever(leverA);
  updateDust(Math.min(0.05, Math.max(0.001, (now - last) / 1000)), t, corkTop);
  last = now;
  if (t >= POP_AT) drawBurst(t - POP_AT);
  if (t >= POP_AT) drawBeads(t);

  setText(roState, t < 0 ? 'READY' : t < TWIST_TIME ? 'AUGERING' : t < POP_AT ? 'PULLING' : 'POPPED');
  setText(roCork, t >= POP_AT ? 'OUT' : 'IN');
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

function start() {
  if (running && (performance.now() - t0) / 1000 < 3) return;
  running = true;
  t0 = performance.now();
  prevQ = [0, 0];
  hasBead = [false, false];
  dust.length = 0;
  dustAcc = 0;
  stainCtx.clearRect(0, 0, W, H);
  pad.classList.add('used');
}

pad.addEventListener('click', start);

window.addEventListener('resize', () => {
  layout();
  buildBg();
});

layout();
buildBg();
render(performance.now());
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => buildBg());
requestAnimationFrame(frame);
