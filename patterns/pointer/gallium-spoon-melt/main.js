/**
 * Gallium spoon melt. The cursor is a warm hand hovering over the bowl. A press floods the
 * metal with heat: the bowl sags, a drip of silver falls into the dish and a pool spreads.
 * As the hand's heat decays and the readout falls back through gallium's 29.8 °C melting
 * point, the spoon refreezes where it slumped — flattened, blanched, a matte mirror.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HEAT_TAU = 1.606; // seconds the hand's heat takes to decay
const FREEZE_AT = 0.95; // seconds after the press when the metal drops below 29.8 °C
const FREEZE_TIME = 0.25; // seconds the matte refreeze takes
const COOL_TEMP = 24.0; // room temperature the readout rests at
const HOT_RISE = 10.6; // degrees a warm hand adds at full heat
const MELT_POINT = 29.8; // gallium's melting point
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = stage.querySelector('canvas');
const ctx = canvas.getContext('2d');
const elTemp = document.querySelector('[data-temp]');
const elState = document.querySelector('[data-state]');
const elFill = document.querySelector('[data-fill]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let U = 1;
let bgGrad = null;
let warmGrad = null;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);

let clickT = -1;
let flareT = -9;
const pointer = { x: 0, y: 0, on: true };

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = H / 620;
  bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#262b31');
  bgGrad.addColorStop(0.5, '#1e2228');
  bgGrad.addColorStop(1, '#171a1f');
  warmGrad = ctx.createRadialGradient(W * 0.5, H * 0.45, 10, W * 0.5, H * 0.45, H * 0.75);
  warmGrad.addColorStop(0, 'rgba(255,158,84,0.10)');
  warmGrad.addColorStop(1, 'rgba(255,158,84,0)');
  pointer.x = W * 0.5;
  pointer.y = H * 0.5;
}
new ResizeObserver(layout).observe(stage);
layout();

stage.addEventListener('pointermove', (e) => {
  const r = stage.getBoundingClientRect();
  pointer.x = e.clientX - r.left;
  pointer.y = e.clientY - r.top;
  pointer.on = true;
});
stage.addEventListener('pointerdown', (e) => {
  const r = stage.getBoundingClientRect();
  pointer.x = e.clientX - r.left;
  pointer.y = e.clientY - r.top;
  if (clickT < 0) clickT = tNow;
  flareT = tNow;
});

// Drip schedule: each drip grows at the lip, falls, then rings the pool.
const DRIPS = [
  { grow: 0.16, fall0: 0.3, fall1: 0.52 },
  { grow: 0.5, fall0: 0.62, fall1: 0.86 },
];

function drawScene(t) {
  const clicked = clickT >= 0;
  const age = clicked ? Math.max(0, t - clickT) : 0;
  const heat = clicked ? Math.exp(-age / HEAT_TAU) : 0;
  const melt = smooth(0.1, 0.52, heat);
  const frozen = clicked && age >= FREEZE_AT;
  const q = frozen ? clamp01((age - FREEZE_AT) / FREEZE_TIME) : 0;
  const f = clicked ? (frozen ? 1 : melt) : 0;
  const m = q;

  const BCx = W * 0.5;
  const BCy = H * 0.485 + H * 0.028 * f + H * 0.006 * q;
  const BRx = (W * 0.095 + W * 0.022 * f) * (1 - 0.05 * q);
  const BRy = Math.max(6, H * 0.06 - H * 0.038 * f - H * 0.012 * q);
  const axis = 0.46 + 0.08 * f;
  const PCx = W * 0.52;
  const PCy = H * 0.585;
  const poolCx = BCx + W * 0.02;
  const poolCy = BCy + H * 0.052;
  const poolA = clicked ? (frozen ? 1 : smooth(0.22, 0.62, f)) : 0;
  let prx = W * 0.075 + W * 0.055 * poolA;
  for (const d of DRIPS) prx += 9 * U * smooth(d.fall1, d.fall1 + 0.1, age);
  const pry = prx * 0.2;
  const lipX = BCx + Math.cos(axis + 0.5) * BRx * 0.8;
  const lipY = BCy + Math.sin(axis + 0.5) * BRy * 0.8;

  const state = !clicked ? 'SOLID' : frozen ? 'REFROZEN' : 'MELTING';
  const temp = COOL_TEMP + HOT_RISE * heat;
  elTemp.textContent = temp.toFixed(1);
  elState.textContent = state;
  elState.style.color = state === 'MELTING' ? '#ffb267' : state === 'REFROZEN' ? '#bcd0e0' : '#9aa4b2';
  elFill.style.width = (clamp01((temp - 20) / 16) * 100).toFixed(2) + '%';

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = warmGrad;
  ctx.fillRect(0, 0, W, H);

  // The warm hand: a soft halo that follows the pointer and flares on the press.
  const flare = Math.max(0, 0.35 * (1 - (t - flareT) / 0.5));
  if (pointer.on) {
    const g = ctx.createRadialGradient(pointer.x, pointer.y, 4, pointer.x, pointer.y, 110 * U);
    g.addColorStop(0, 'rgba(255,150,80,' + (0.15 + flare).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255,150,80,0)');
    ctx.fillStyle = g;
    ctx.fillRect(pointer.x - 110 * U, pointer.y - 110 * U, 220 * U, 220 * U);
  }

  // Heat glow over the bowl while the metal is hot.
  if (heat > 0.02) {
    const g = ctx.createRadialGradient(BCx, BCy - H * 0.03, 4, BCx, BCy - H * 0.03, H * 0.28);
    const a = 0.3 * heat * (1 - q);
    g.addColorStop(0, 'rgba(255,145,64,' + a.toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255,145,64,0)');
    ctx.fillStyle = g;
    ctx.fillRect(BCx - H * 0.28, BCy - H * 0.31, H * 0.56, H * 0.56);
  }

  // Plate and dish.
  ctx.fillStyle = 'rgba(6,8,11,0.55)';
  ctx.beginPath();
  ctx.ellipse(PCx, PCy + H * 0.095, W * 0.36, H * 0.05, 0, 0, Math.PI * 2);
  ctx.fill();
  const plGrad = ctx.createLinearGradient(0, PCy - H * 0.125, 0, PCy + H * 0.125);
  plGrad.addColorStop(0, '#3d444d');
  plGrad.addColorStop(1, '#2b3138');
  ctx.beginPath();
  ctx.ellipse(PCx, PCy, W * 0.335, H * 0.125, 0, 0, Math.PI * 2);
  ctx.fillStyle = plGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(158,170,184,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(PCx, PCy, W * 0.335, H * 0.125, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(PCx, PCy + H * 0.006, W * 0.295, H * 0.098, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#242931';
  ctx.fill();
  ctx.fillStyle = 'rgba(255,150,80,0.05)';
  ctx.beginPath();
  ctx.ellipse(PCx, PCy + H * 0.006, W * 0.295, H * 0.098, 0, 0, Math.PI * 2);
  ctx.fill();

  // Spoon shadow on the dish.
  ctx.fillStyle = 'rgba(8,10,14,' + (0.35 - 0.15 * f).toFixed(3) + ')';
  ctx.beginPath();
  ctx.ellipse(BCx + W * 0.012, BCy + H * 0.058, BRx * 1.15, 9 * U * (1 - 0.3 * q), 0, 0, Math.PI * 2);
  ctx.fill();

  // The pool of melted silver under the bowl.
  if (poolA > 0.02) {
    const pg = ctx.createLinearGradient(0, poolCy - pry, 0, poolCy + pry);
    pg.addColorStop(0, '#f2f6f9');
    pg.addColorStop(0.55, '#c3ccd5');
    pg.addColorStop(1, '#98a3ad');
    ctx.beginPath();
    ctx.ellipse(poolCx, poolCy, prx, pry, 0, 0, Math.PI * 2);
    ctx.fillStyle = pg;
    ctx.fill();
    if (m > 0) {
      ctx.strokeStyle = 'rgba(240,246,250,' + (0.85 * m).toFixed(3) + ')';
      ctx.lineWidth = 2 * U;
      ctx.beginPath();
      ctx.ellipse(poolCx, poolCy, prx, pry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.8 * m).toFixed(3) + ')';
      ctx.lineWidth = 1.5 * U;
      ctx.beginPath();
      const angles = [-2.2, -1.6, -0.9, 0.4, 1.2, 2.4];
      for (const a of angles) {
        const gx = poolCx + Math.cos(a) * prx;
        const gy = poolCy + Math.sin(a) * pry;
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + Math.cos(a) * 7 * U, gy + Math.sin(a) * 7 * U);
      }
      ctx.stroke();
    }
  }

  // Handle: a tapered silver rod that droops as the metal softens.
  const HEx = W * 0.115;
  const HEy = H * 0.265;
  const Nx = W * 0.335;
  const Ny = H * 0.395 + H * 0.02 * f;
  const ctrlX = W * 0.205;
  const ctrlY = H * 0.298 + H * 0.022 * f;
  ctx.strokeStyle = '#aeb8c2';
  ctx.lineWidth = 10 * U;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(HEx, HEy);
  ctx.quadraticCurveTo(ctrlX, ctrlY, Nx, Ny);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(238,243,247,' + (0.6 * (1 - 0.85 * m)).toFixed(3) + ')';
  ctx.lineWidth = 3 * U;
  ctx.beginPath();
  ctx.moveTo(HEx - 1.5 * U, HEy - 1.5 * U);
  ctx.quadraticCurveTo(ctrlX - 1.5 * U, ctrlY - 1.5 * U, Nx - 1.5 * U, Ny - 1.5 * U);
  ctx.stroke();
  // Neck from the handle into the bowl.
  ctx.strokeStyle = '#aeb8c2';
  ctx.lineWidth = 11 * U;
  ctx.beginPath();
  ctx.moveTo(Nx, Ny);
  ctx.lineTo(BCx - Math.cos(axis) * BRx * 0.7, BCy - Math.sin(axis) * BRy * 0.7);
  ctx.stroke();
  ctx.lineCap = 'butt';

  // Bowl: solid and glossy when cold, slumped and flat when hot, matte when refrozen.
  ctx.save();
  ctx.translate(BCx, BCy);
  ctx.rotate(axis);
  const bowlGrad = ctx.createLinearGradient(0, -BRy, 0, BRy);
  bowlGrad.addColorStop(0, '#eef2f6');
  bowlGrad.addColorStop(0.45, '#c6ced7');
  bowlGrad.addColorStop(1, '#9faab4');
  ctx.beginPath();
  ctx.ellipse(0, 0, BRx, BRy, 0, 0, Math.PI * 2);
  ctx.fillStyle = bowlGrad;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-BRx * 0.06, -BRy * 0.05, BRx * 0.6, BRy * 0.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(96,106,118,' + (0.5 * (1 - 0.75 * f)).toFixed(3) + ')';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 * (1 - 0.85 * m)).toFixed(3) + ')';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, BRx, BRy, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-BRx * 0.28, -BRy * 0.34, BRx * 0.26, BRy * 0.16, -0.2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,' + (0.8 * (1 - 0.88 * m)).toFixed(3) + ')';
  ctx.fill();
  if (m > 0) {
    ctx.fillStyle = 'rgba(228,234,240,' + (0.55 * m).toFixed(3) + ')';
    ctx.beginPath();
    ctx.ellipse(0, 0, BRx, BRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240,246,250,' + (0.55 * m).toFixed(3) + ')';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, BRx, BRy, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Drips of silver falling from the lip into the pool.
  if (clicked && age < FREEZE_AT + 0.12) {
    for (const d of DRIPS) {
      if (age < d.grow) continue;
      if (age < d.fall0) {
        const r = 7.5 * U * easeOutCubic(clamp01((age - d.grow) / (d.fall0 - d.grow)));
        ctx.strokeStyle = 'rgba(214,224,232,0.85)';
        ctx.lineWidth = 3 * U;
        ctx.beginPath();
        ctx.moveTo(lipX, lipY);
        ctx.lineTo(lipX + 1, lipY + r * 0.7);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(lipX + 1, lipY + r * 0.7, r, 0, Math.PI * 2);
        ctx.fillStyle = '#e6edf3';
        ctx.fill();
      } else if (age < d.fall1) {
        const u = (age - d.fall0) / (d.fall1 - d.fall0);
        const x = lipX + 8 * U * u;
        const y = lipY + (poolCy - pry * 0.4 - lipY) * u * u;
        ctx.beginPath();
        ctx.ellipse(x, y, 7 * U * (1 - 0.2 * u), 9 * U * (1 - 0.2 * u), 0, 0, Math.PI * 2);
        ctx.fillStyle = '#e6edf3';
        ctx.fill();
        ctx.strokeStyle = 'rgba(214,224,232,' + Math.max(0, 0.85 * (1 - u * 2.2)).toFixed(3) + ')';
        ctx.lineWidth = 3 * U;
        ctx.beginPath();
        ctx.moveTo(lipX, lipY);
        ctx.lineTo(x, y - 8 * U);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x - 2 * U, y - 2 * U, 2 * U, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fill();
      } else {
        const u2 = clamp01((age - d.fall1) / 0.16);
        ctx.strokeStyle = 'rgba(215,228,238,' + ((1 - u2) * 0.55).toFixed(3) + ')';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(lipX + 8 * U, poolCy, (8 + 30 * u2) * U, (2.5 + 7 * u2) * U, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
}

let tNow = 0;
function frame(nowMs) {
  tNow = nowMs / 1000;
  drawScene(tNow);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
