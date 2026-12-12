/**
 * Frisbee hyzer bank. The pointer's height stages a golden-hour throw: up top the thrower
 * holds the backhand wind-up, mid-field the disc is released and freezes mid-glide at its
 * hardest bank (the hyzer curve dotted behind it), low down the flight resumes and the dog
 * rises to snatch it at head height and holds the catch. Every stage ends in a still,
 * composed tableau, and the readout always names the stage on screen.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FLIGHT_RATE = 0.72; // bezier progress per second while the disc flies
const BANK_PEAK = 42; // degrees of bank at mid-glide
const ARM_TIME = 0.32; // seconds of wind-up sweep before the release
const STAGE_TOP = 0.45; // pointer-height fraction below which the throw resets to wind-up
const STAGE_LOW = 0.63; // pointer-height fraction above which the catch plays
const DOTS_FROM = 0.02; // flight progress between dotted trail points
// ---------------------------------------------------------------------------------------------

const W = 1280;
const H = 720;
const TAU = Math.PI * 2;
const HORIZON = 400;

const P0 = { x: 287, y: 445 };
const C1 = { x: 500, y: 300 };
const C2 = { x: 660, y: 470 };
const P3 = { x: 871, y: 370 };
const U_END = 0.78;
const U_HOLD = 0.5; // where the mid-glide freeze holds

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const bg = document.createElement('canvas');
const bgx = bg.getContext('2d');
const layer = document.createElement('canvas'); // dotted flight trail
const lx = layer.getContext('2d');

let w = 1;
let h = 1;
let dpr = 1;
let scale = 1;
let ox = 0;
let oy = 0;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

let seed = 21;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function rrect(g, x, y, ww, hh, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + ww, y, x + ww, y + hh, r);
  g.arcTo(x + ww, y + hh, x, y + hh, r);
  g.arcTo(x, y + hh, x, y, r);
  g.arcTo(x, y, x + ww, y, r);
  g.closePath();
}

function bez(u) {
  const v = 1 - u;
  const a = v * v * v;
  const b = 3 * v * v * u;
  const c = 3 * v * u * u;
  const d = u * u * u;
  return {
    x: a * P0.x + b * C1.x + c * C2.x + d * P3.x,
    y: a * P0.y + b * C1.y + c * C2.y + d * P3.y,
  };
}

function bankAt(u) {
  const m = clamp01((u - 0.04) / 0.92);
  const base = Math.sin(Math.PI * m);
  const level = 1 - smooth(clamp01((u - 0.66) / 0.12)) * 0.85;
  return -(BANK_PEAK * base * level * Math.PI) / 180;
}

const TUFTS = [];
for (let i = 0; i < 80; i++) TUFTS.push({ x: 20 + rnd() * 1240, y: 430 + rnd() * 270, s: 6 + rnd() * 9 });
const SHORE = [];
for (let x = 0; x <= W + 24; x += 24) SHORE.push({ x, y: 399 - rnd() * 13 - Math.sin(x * 0.017) * 5 });

function buildBackground() {
  bgx.setTransform(1, 0, 0, 1, 0, 0);
  bgx.fillStyle = '#2a1e3c';
  bgx.fillRect(0, 0, bg.width, bg.height);
  bgx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);

  const sky = bgx.createLinearGradient(0, 0, 0, HORIZON);
  sky.addColorStop(0, '#241a38');
  sky.addColorStop(0.42, '#6e3a4e');
  sky.addColorStop(0.66, '#c96a4a');
  sky.addColorStop(0.86, '#f0a45e');
  sky.addColorStop(1, '#f8cf8a');
  bgx.fillStyle = sky;
  bgx.fillRect(0, 0, W, HORIZON);

  // low sun
  const halo = bgx.createRadialGradient(985, 330, 0, 985, 330, 170);
  halo.addColorStop(0, 'rgba(255,232,170,0.4)');
  halo.addColorStop(1, 'rgba(255,232,170,0)');
  bgx.fillStyle = halo;
  bgx.fillRect(810, 155, 350, 350);
  bgx.fillStyle = '#ffe6ae';
  bgx.beginPath();
  bgx.arc(985, 330, 42, 0, TAU);
  bgx.fill();

  // thin dusk clouds, right side only
  bgx.fillStyle = 'rgba(107, 58, 74, 0.45)';
  rrect(bgx, 700, 118, 300, 14, 7);
  bgx.fill();
  rrect(bgx, 880, 168, 250, 12, 6);
  bgx.fill();
  rrect(bgx, 640, 218, 190, 10, 5);
  bgx.fill();

  // far shore treeline on the horizon
  bgx.fillStyle = 'rgba(67, 50, 58, 0.9)';
  bgx.beginPath();
  bgx.moveTo(0, 400);
  for (const p of SHORE) bgx.lineTo(p.x, p.y);
  bgx.lineTo(W, 400);
  bgx.closePath();
  bgx.fill();

  // pasture
  const grass = bgx.createLinearGradient(0, HORIZON, 0, H);
  grass.addColorStop(0, '#b08d4e');
  grass.addColorStop(0.35, '#77743c');
  grass.addColorStop(1, '#55642f');
  bgx.fillStyle = grass;
  bgx.fillRect(0, HORIZON, W, H - HORIZON);
  bgx.fillStyle = 'rgba(30, 40, 16, 0.06)';
  bgx.fillRect(0, 468, W, 42);
  bgx.fillRect(0, 548, W, 62);
  bgx.fillRect(0, 648, W, 72);
  bgx.strokeStyle = 'rgba(58, 74, 32, 0.5)';
  bgx.lineWidth = 2;
  bgx.lineCap = 'round';
  for (const t of TUFTS) {
    bgx.beginPath();
    bgx.moveTo(t.x, t.y);
    bgx.quadraticCurveTo(t.x + 2, t.y - t.s, t.x - 3, t.y - t.s - 2);
    bgx.moveTo(t.x, t.y);
    bgx.quadraticCurveTo(t.x + 5, t.y - t.s * 0.8, t.x + 8, t.y - t.s - 1);
    bgx.stroke();
  }

  // trees with warm rim light on their sun side
  const trees = [
    { cx: 610, cy: 225, r: 100, lobes: [[610, 225, 100], [540, 262, 62], [680, 260, 60]] },
    { cx: 790, cy: 272, r: 90, lobes: [[790, 272, 90], [732, 298, 56], [848, 296, 54]] },
    { cx: 1075, cy: 235, r: 74, lobes: [[1075, 235, 74], [1030, 262, 46], [1120, 258, 44]] },
  ];
  for (const t of trees) {
    const baseY = t.cy + t.r + 62;
    // cast shadow on the grass, away from the sun
    bgx.fillStyle = 'rgba(40, 34, 12, 0.16)';
    bgx.beginPath();
    bgx.ellipse(t.cx - 52, Math.min(baseY + 10, 408), 96, 12, 0, 0, TAU);
    bgx.fill();
    bgx.strokeStyle = '#4a3220';
    bgx.lineWidth = 15;
    bgx.lineCap = 'round';
    bgx.beginPath();
    bgx.moveTo(t.cx + 4, t.cy + t.r * 0.6);
    bgx.lineTo(t.cx - 4, baseY);
    bgx.stroke();
    for (const [lx0, ly0, lr] of t.lobes) {
      bgx.fillStyle = lx0 === t.cx && ly0 === t.cy ? '#4f5c2c' : '#5b692f';
      bgx.beginPath();
      bgx.arc(lx0, ly0, lr, 0, TAU);
      bgx.fill();
    }
    bgx.strokeStyle = 'rgba(240, 190, 110, 0.5)';
    bgx.lineWidth = 5;
    bgx.beginPath();
    bgx.arc(t.cx, t.cy, t.r - 4, -0.55, 0.95);
    bgx.stroke();
  }

  const vig = bgx.createRadialGradient(640, 360, 340, 640, 360, 880);
  vig.addColorStop(0, 'rgba(36, 20, 28, 0)');
  vig.addColorStop(1, 'rgba(36, 20, 28, 0.4)');
  bgx.fillStyle = vig;
  bgx.fillRect(0, 0, W, H);
}

function resize() {
  w = Math.max(1, stage.clientWidth);
  h = Math.max(1, stage.clientHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  for (const c of [canvas, bg, layer]) {
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
  }
  scale = Math.min(w / W, h / H);
  ox = (w - W * scale) / 2;
  oy = (h - H * scale) / 2;
  for (const g of [ctx, bgx, lx]) g.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
  buildBackground();
}

// --- state ------------------------------------------------------------------------------------
const ptr = { x: 0, y: 0, has: false };
let stage1T = null; // seconds when the wind-up sweep began
let uTarget = 0;
let u = 0;
let nextDot = 0;
let flecks = [];
let flecksDone = false;

function limb(g, x1, y1, x2, y2, wd, color) {
  g.strokeStyle = color;
  g.lineWidth = wd;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
}

function drawDisc(x, y, bank, spin, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(bank);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = 'rgba(255, 217, 160, 0.4)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(0, 0, 54, 16, 0, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = 'rgba(233, 88, 58, 0.94)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 52, 15, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(244, 116, 78, 0.9)';
  ctx.beginPath();
  ctx.ellipse(-2, -3, 34, 9, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 216, 150, 0.8)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 52, 15, 0, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  for (const off of [0, Math.PI]) {
    ctx.beginPath();
    ctx.arc(Math.cos(spin + off) * 46, Math.sin(spin + off) * 12.5, 2.4, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawThrower(armT, t) {
  ctx.save();
  ctx.translate(218, 618);
  ctx.fillStyle = 'rgba(40, 24, 10, 0.25)';
  ctx.beginPath();
  ctx.ellipse(8, 4, 56, 9, 0, 0, TAU);
  ctx.fill();
  limb(ctx, -2, -92, -18, -50, 13, '#a8502e');
  limb(ctx, -18, -50, -44, -4, 10, '#c98d63');
  limb(ctx, 6, -92, 24, -48, 13, '#a8502e');
  limb(ctx, 24, -48, 38, -4, 10, '#c98d63');
  ctx.fillStyle = '#2e2620';
  ctx.beginPath();
  ctx.ellipse(-48, -2, 14, 8, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(42, -2, 14, 8, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#a8502e';
  rrect(ctx, -18, -104, 42, 26, 9);
  ctx.fill();
  limb(ctx, 0, -96, 8, -166, 30, '#efe6d2');
  limb(ctx, -2, -158, -26, -124, 9, '#c98d63');
  ctx.fillStyle = '#c98d63';
  ctx.beginPath();
  ctx.arc(14, -188, 16, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#2e4a5f';
  rrect(ctx, -2, -206, 32, 13, 6);
  ctx.fill();
  ctx.fillRect(24, -199, 18, 4);
  const phi = lerp(2.7, -0.18, smooth(clamp01(armT)));
  const S = { x: 8, y: -162 };
  const hand = { x: S.x + Math.cos(phi) * 62, y: S.y + Math.sin(phi) * 62 };
  const elbow = { x: S.x + Math.cos(phi + 0.4) * 34, y: S.y + Math.sin(phi + 0.4) * 34 };
  limb(ctx, S.x, S.y, elbow.x, elbow.y, 10, '#c98d63');
  limb(ctx, elbow.x, elbow.y, hand.x, hand.y, 9, '#c98d63');
  ctx.restore();
  return { x: 218 + hand.x, y: 618 + hand.y };
}

function drawDog(e) {
  const nose = {
    x: lerp(940, 884, e),
    y: lerp(566, 369, e) - 24 * Math.sin(Math.PI * clamp01(e / 0.9)),
  };
  const pitch = lerp(0.06, -0.55, e);
  // ground shadow shrinks as the dog rises
  ctx.fillStyle = 'rgba(30, 34, 10, ' + 0.2 * (1 - 0.55 * e) + ')';
  ctx.beginPath();
  ctx.ellipse(nose.x + 36, 646, 64 * (1 - 0.4 * e), 10 * (1 - 0.3 * e), 0, 0, TAU);
  ctx.fill();

  ctx.save();
  ctx.translate(nose.x, nose.y);
  ctx.rotate(pitch);
  const FUR = '#6b4226';
  const FUR_D = '#59371e';
  const CREAM = '#e8d5b2';
  // tail
  ctx.strokeStyle = FUR;
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(92, 56);
  ctx.quadraticCurveTo(lerp(112, 124, e), lerp(44, 74, e), lerp(118, 136, e), lerp(22, 88, e));
  ctx.stroke();
  // back leg
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(66, 52);
  ctx.quadraticCurveTo(84, 74, lerp(76, 108, e), lerp(86, 94, e));
  ctx.stroke();
  // haunch and torso
  ctx.fillStyle = FUR;
  ctx.beginPath();
  ctx.ellipse(72, 48, 30, 27, -0.25, 0, TAU);
  ctx.fill();
  limb(ctx, 24, 4, 58, 36, 32, FUR);
  // chest patch
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.ellipse(16, 26, 15, 19, 0.15, 0, TAU);
  ctx.fill();
  // front legs: hanging when sitting, reaching up-forward at the catch
  const ends = [
    [lerp(12, -38, e), lerp(90, -16, e)],
    [lerp(24, -30, e), lerp(92, -24, e)],
  ];
  for (const [ex, ey] of ends) {
    limb(ctx, 14, 36, ex, ey, 9, FUR);
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.arc(ex, ey, 5, 0, TAU);
    ctx.fill();
  }
  // collar
  limb(ctx, 4, 4, 26, 2, 5, '#b8452a');
  ctx.fillStyle = '#e8b54a';
  ctx.beginPath();
  ctx.arc(15, 6, 3, 0, TAU);
  ctx.fill();
  // head
  ctx.fillStyle = FUR;
  ctx.beginPath();
  ctx.arc(12, -12, 17, 0, TAU);
  ctx.fill();
  // ears
  ctx.fillStyle = FUR_D;
  ctx.beginPath();
  ctx.moveTo(2, -24);
  ctx.lineTo(9, -42);
  ctx.lineTo(16, -25);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(18, -24);
  ctx.lineTo(26, -40);
  ctx.lineTo(31, -22);
  ctx.closePath();
  ctx.fill();
  // muzzle and jaw
  ctx.fillStyle = CREAM;
  rrect(ctx, -14, -9, 22, 13, 5);
  ctx.fill();
  ctx.save();
  ctx.translate(-4, 1);
  ctx.rotate(e * 0.5);
  ctx.fillStyle = FUR;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-14, 3);
  ctx.lineTo(-2, 8);
  ctx.closePath();
  ctx.fill();
  if (e > 0.5) {
    ctx.fillStyle = '#2a1a10';
    ctx.beginPath();
    ctx.moveTo(-2, -1);
    ctx.lineTo(-13, 2);
    ctx.lineTo(-2, 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#241a12';
  ctx.beginPath();
  ctx.arc(-12, -4, 2.6, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#1a120c';
  ctx.beginPath();
  ctx.arc(8, -16, 2.3, 0, TAU);
  ctx.fill();
  ctx.restore();
  return {
    nose,
    mouth: {
      x: nose.x + -12 * Math.cos(pitch) - -6 * Math.sin(pitch),
      y: nose.y + -12 * Math.sin(pitch) + -6 * Math.cos(pitch),
    },
  };
}

function drawChipHud() {
  let value;
  if (u >= U_END - 0.001) value = 'THE CATCH · HELD';
  else if (u > 0.02) value = 'MID-GLIDE · HYZER ' + Math.round(Math.abs((bankAt(u) * 180) / Math.PI)) + '°';
  else if (stage1T !== null) value = 'RELEASE';
  else value = 'WIND-UP';
  ctx.fillStyle = 'rgba(30, 20, 12, 0.78)';
  rrect(ctx, 48, 644, 254, 46, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240, 225, 200, 0.22)';
  ctx.lineWidth = 1;
  rrect(ctx, 48.5, 644.5, 253, 45, 10);
  ctx.stroke();
  ctx.fillStyle = '#b99a6e';
  ctx.font = "500 10px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('T H R O W', 70, 662);
  ctx.fillStyle = '#f2e3c8';
  ctx.font = "500 13px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(value, 70, 680);
}

function updateParticles(dt) {
  for (let i = flecks.length - 1; i >= 0; i--) {
    const f = flecks[i];
    f.t += dt;
    f.vy += 500 * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (f.t >= f.life) flecks.splice(i, 1);
  }
}

function render(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(bg, 0, 0);
  ctx.drawImage(layer, 0, 0);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);

  for (const f of flecks) {
    ctx.fillStyle = 'rgba(52, 66, 30, 0.8)';
    ctx.fillRect(f.x - 1.5, f.y - 1.5, 3, 3);
  }

  const armT = stage1T === null ? 0 : clamp01((t - stage1T) / ARM_TIME);
  const hand = drawThrower(armT, t);
  const e = smooth(clamp01((u - 0.64) / 0.14));
  const dog = drawDog(e);

  if (u >= U_END - 0.001) {
    drawDisc(dog.mouth.x, dog.mouth.y, 0, 0.6, 1);
  } else if (u > 0.004) {
    const p = bez(u);
    drawDisc(p.x, p.y, bankAt(u), t * 9, 1);
  } else {
    drawDisc(hand.x - 4, hand.y + 2, 0.12, t * 1.5, 1);
  }

  drawChipHud();
}

function paintTrailDot(uk) {
  const p = bez(uk);
  lx.globalAlpha = 0.2 + 0.45 * uk;
  lx.fillStyle = 'rgb(255, 236, 200)';
  lx.beginPath();
  lx.arc(p.x, p.y, 2.6, 0, TAU);
  lx.fill();
  lx.globalAlpha = 1;
}

// --- input ------------------------------------------------------------------------------------
function toDesign(cx, cy) {
  return { x: (cx - ox) / scale, y: (cy - oy) / scale };
}

window.addEventListener('pointermove', (e) => {
  const p = toDesign(e.clientX, e.clientY);
  ptr.x = p.x;
  ptr.y = p.y;
  ptr.has = true;
  const fy = p.y / H;
  const st = fy < STAGE_TOP ? 0 : fy < STAGE_LOW ? 1 : 2;
  if (st >= 1 && stage1T === null) stage1T = performance.now() / 1000;
  if (st >= 2) uTarget = U_END;
  else if (st === 1) uTarget = U_HOLD;
});

// --- loop -------------------------------------------------------------------------------------
let lastT = -1;
function frame(nowMs) {
  const t = nowMs / 1000; // milliseconds in; divide once, here
  if (lastT < 0) lastT = t;
  const dt = Math.min(0.05, t - lastT);
  lastT = t;

  const armT = stage1T === null ? 0 : clamp01((t - stage1T) / ARM_TIME);
  if (stage1T !== null && armT >= 0.5 && uTarget > u + 1e-4) {
    u = Math.min(uTarget, u + FLIGHT_RATE * dt);
    while ((nextDot + 1) * DOTS_FROM <= u) {
      nextDot += 1;
      paintTrailDot(nextDot * DOTS_FROM);
    }
    if (!flecksDone && u > 0.66) {
      flecksDone = true;
      for (let i = 0; i < 6; i++) {
        flecks.push({
          x: 905 + (Math.random() - 0.5) * 60,
          y: 636,
          vx: (Math.random() - 0.5) * 120,
          vy: -60 - Math.random() * 80,
          t: 0,
          life: 0.5,
        });
      }
    }
  }

  updateParticles(dt);
  render(t);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
resize();
render(0);
(document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => {
  requestAnimationFrame(frame);
});
