/**
 * Pondweed photosynthesis bench. A cut pondweed sprig stands in a backlit jar under an
 * inverted graduated tube; a bench lamp brightens toward noon and dims at dusk. Oxygen
 * bubbles stream from the cut stem and collect as measurable gas at the top of the tube.
 * Lamp level, bubble rate, the gas column and the readouts are all read from the same day
 * clock, so the chip always agrees with the drawing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 14; // seconds in one day cycle
const FADE = 0.5; // seconds of fade into the next day
const DAWN_END = 4; // second the morning trickle ends
const NOON_END = 8; // second the midday stream ends
const RATE_MAX = 18; // bubbles per second under the full lamp
const ML_PER_BUBBLE = 0.26; // gas added to the tube per bubble
const TUBE_ML = 30; // capacity of the graduated tube
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const gasEl = document.querySelector('[data-gas]');
const stageEl = document.querySelector('[data-stage]');
const lampEl = document.querySelector('[data-lamp]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const smooth = (x) => {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
};

function lampLevel(t) {
  if (t < DAWN_END) return 0.16 + 0.84 * smooth(t / DAWN_END);
  if (t < NOON_END) return 1;
  if (t < NOON_END + 1.5) return 1 - 0.88 * smooth((t - NOON_END) / 1.5);
  return 0.12;
}
function bubbleRate(t) {
  const k = Math.max(0, Math.min(1, (lampLevel(t) - 0.12) / 0.88));
  return k * k * RATE_MAX;
}

// Gas collected, integrated once at load so every frame reads the same curve.
const GAS_AT = [];
{
  let g = 0;
  for (let i = 0; i <= 141; i++) {
    GAS_AT.push(Math.min(TUBE_ML, g));
    g += bubbleRate(i * 0.1) * 0.1 * ML_PER_BUBBLE;
  }
}
function gasAt(t) {
  const x = Math.max(0, Math.min(13.99, t));
  const i = Math.floor(x / 0.1);
  const f = x / 0.1 - i;
  return GAS_AT[i] + (GAS_AT[i + 1] - GAS_AT[i]) * f;
}
function stageLabel(t) {
  if (t < DAWN_END) return 'MORNING TRICKLE';
  if (t < NOON_END) return 'MIDDAY STREAM';
  return 'DUSK — GAS READ';
}

const G = {};
let glow = null;
let bgGrad = null;
let waterGrad = null;
let bandGrad = null;
let vignette = null;
const BUBBLES = Array.from({ length: 160 }, () => ({ x: 0, y: 0, r: 0, seed: 0, live: false }));
const STEMS = [
  { bx: 0.5, main: true, sway: 5, phase: 0 },
  { bx: 0.28, len: 0.55, sway: 4, phase: 2.3 },
  { bx: 0.66, len: 0.68, sway: 4.5, phase: 4.1 },
];
let spawnAcc = 0;
let lastMs = -1;
let startMs = -1;
let seeded = false;

function layout() {
  const w = Math.max(1, hero.clientWidth);
  const h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const U = Math.max(0.55, Math.min(1.3, Math.min(w / 1280, h / 720)));
  G.U = U;
  G.W = w;
  G.H = h;
  G.jarW = 300 * U;
  G.jarH = 400 * U;
  G.jarX = Math.round(w * 0.6 - G.jarW / 2);
  G.jarY = Math.round(h * 0.86 - G.jarH);
  G.waterY = G.jarY + 38 * U;
  G.tableY = Math.round(h * 0.858);
  G.lampX = Math.round(w * 0.9);
  G.lampY = Math.round(h * 0.4);
  G.tubeW = 62 * U;
  G.tubeX = Math.round(w * 0.6 - G.tubeW / 2 + 8 * U);
  G.tubeTop = G.jarY + 46 * U;
  G.mouthY = G.jarY + G.jarH - 44 * U;
  G.gasTop = G.tubeTop + 12 * U;
  G.pxPerMl = Math.max(1, (G.mouthY - 10 * U - G.gasTop) / TUBE_ML);
  G.tipX = w * 0.6 + 8 * U;
  G.tipY = G.mouthY + 16 * U;

  glow = document.createElement('canvas');
  glow.width = 160;
  glow.height = 160;
  const gg = glow.getContext('2d');
  const rg = gg.createRadialGradient(80, 80, 4, 80, 80, 80);
  rg.addColorStop(0, 'rgba(255, 216, 150, 0.95)');
  rg.addColorStop(0.4, 'rgba(255, 190, 110, 0.32)');
  rg.addColorStop(1, 'rgba(255, 190, 110, 0)');
  gg.fillStyle = rg;
  gg.fillRect(0, 0, 160, 160);

  bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, '#0d1813');
  bgGrad.addColorStop(1, '#0a120d');
  waterGrad = ctx.createLinearGradient(G.jarX, 0, G.jarX + G.jarW, 0);
  waterGrad.addColorStop(0, 'rgba(126, 178, 142, 0.16)');
  waterGrad.addColorStop(0.55, 'rgba(140, 196, 156, 0.24)');
  waterGrad.addColorStop(1, 'rgba(196, 226, 170, 0.34)');
  bandGrad = ctx.createLinearGradient(G.jarX + G.jarW * 0.5, 0, G.jarX + G.jarW, 0);
  bandGrad.addColorStop(0, 'rgba(255, 226, 150, 0)');
  bandGrad.addColorStop(1, 'rgba(255, 226, 150, 0.26)');
  vignette = ctx.createRadialGradient(w * 0.5, h * 0.45, Math.min(w, h) * 0.35, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
  vignette.addColorStop(0, 'rgba(5, 10, 8, 0)');
  vignette.addColorStop(1, 'rgba(5, 10, 8, 0.55)');
}

function render(nowMs) {
  if (startMs < 0) startMs = nowMs;
  if (!seeded) {
    // Warm start: a few bubbles already on their way, so the dawn frame shows the trickle.
    seeded = true;
    const seeds = [
      [G.tipX, G.tipY - 6 * G.U],
      [G.tubeX + G.tubeW / 2, G.mouthY - 30 * G.U],
      [G.tubeX + G.tubeW / 2, G.mouthY - 130 * G.U],
      [G.tubeX + G.tubeW / 2, G.mouthY - 230 * G.U],
    ];
    for (const [sx, sy] of seeds) {
      const b = BUBBLES.find((q) => !q.live);
      if (b) {
        b.live = true;
        b.x = sx;
        b.y = sy;
        b.r = (2.6 + Math.random() * 2.4) * G.U;
        b.seed = Math.random() * TAU;
      }
    }
  }
  if (lastMs < 0) lastMs = nowMs;
  const dt = Math.min(0.08, (nowMs - lastMs) / 1000);
  lastMs = nowMs;
  const t = ((nowMs - startMs) / 1000) % LOOP;
  const L = lampLevel(t);
  const rate = bubbleRate(t);
  const gas = gasAt(t);
  const fade = Math.max(0, Math.min(1, t / 0.35, (LOOP - t) / FADE));
  const U = G.U;
  const W = G.W;
  const H = G.H;

  gasEl.textContent = gas.toFixed(1);
  stageEl.textContent = stageLabel(t);
  lampEl.textContent = 'LAMP ' + String(Math.round(L * 100)).padStart(3, '0') + '%';

  ctx.globalAlpha = 1;
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = (0.1 + 0.28 * L) * fade;
  ctx.drawImage(glow, G.lampX - 340 * U, G.lampY - 300 * U, 680 * U, 600 * U);
  ctx.globalAlpha = fade;
  ctx.fillStyle = '#101d15';
  ctx.fillRect(0, G.tableY, W, H - G.tableY);
  ctx.fillStyle = 'rgba(214, 240, 210, 0.08)';
  ctx.fillRect(0, G.tableY, W, 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(G.jarX + G.jarW / 2, G.tableY + 6 * U, G.jarW * 0.58, 9 * U, 0, 0, TAU);
  ctx.fill();

  // Lamp on its wall arm, brightness keyed to the clock.
  ctx.strokeStyle = '#2a3830';
  ctx.lineWidth = 5 * U;
  ctx.beginPath();
  ctx.moveTo(W, G.lampY - 64 * U);
  ctx.lineTo(G.lampX + 30 * U, G.lampY - 64 * U);
  ctx.lineTo(G.lampX, G.lampY - 22 * U);
  ctx.stroke();
  ctx.globalAlpha = (0.25 + 0.75 * L) * fade;
  ctx.drawImage(glow, G.lampX - 95 * U, G.lampY - 84 * U, 190 * U, 190 * U);
  ctx.globalAlpha = fade;
  ctx.fillStyle = '#1c271f';
  ctx.beginPath();
  ctx.moveTo(G.lampX - 34 * U, G.lampY + 4 * U);
  ctx.lineTo(G.lampX + 34 * U, G.lampY + 4 * U);
  ctx.lineTo(G.lampX + 15 * U, G.lampY - 26 * U);
  ctx.lineTo(G.lampX - 15 * U, G.lampY - 26 * U);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(214, 233, 200, 0.2)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 232, 170, ' + (0.35 + 0.6 * L).toFixed(3) + ')';
  ctx.beginPath();
  ctx.arc(G.lampX, G.lampY + 10 * U, 11 * U, 0, TAU);
  ctx.fill();
  // Light shaft toward the jar, and a halo behind the glass.
  ctx.fillStyle = 'rgba(255, 214, 140, ' + ((0.04 + 0.1 * L) * fade).toFixed(3) + ')';
  ctx.beginPath();
  ctx.moveTo(G.lampX, G.lampY + 12 * U);
  ctx.lineTo(G.jarX + G.jarW * 0.1, G.jarY + 16 * U);
  ctx.lineTo(G.jarX + G.jarW * 1.02, G.waterY + 30 * U);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = (0.08 + 0.22 * L) * fade;
  ctx.drawImage(glow, G.jarX + G.jarW / 2 - 260 * U, G.jarY + G.jarH / 2 - 260 * U, 520 * U, 520 * U);
  ctx.globalAlpha = fade;

  // Jar and water (clipped to the glass).
  const jarB = G.jarY + G.jarH;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(G.jarX, G.jarY, G.jarW, G.jarH, 16 * U);
  ctx.clip();
  ctx.fillStyle = waterGrad;
  ctx.fillRect(G.jarX, G.waterY, G.jarW, jarB - G.waterY);
  ctx.globalAlpha = fade * (0.35 + 0.65 * L);
  ctx.fillStyle = bandGrad;
  ctx.fillRect(G.jarX, G.waterY, G.jarW, jarB - G.waterY);
  ctx.globalAlpha = fade;
  ctx.fillStyle = 'rgba(228, 248, 230, 0.3)';
  ctx.fillRect(G.jarX + 6 * U, G.waterY, G.jarW - 12 * U, 2);

  // Pondweed stems and leaves.
  for (const s of STEMS) {
    const bxp = G.jarX + s.bx * G.jarW;
    const tx = s.main ? G.tipX : bxp + (s.bx < 0.5 ? -1 : 1) * 18 * U;
    const ty = s.main ? G.tipY : jarB - s.len * (G.jarH - 60 * U);
    const swayX = Math.sin(nowMs * 0.0011 + s.phase) * s.sway * U;
    ctx.strokeStyle = 'rgba(56, 110, 74, 0.95)';
    ctx.lineWidth = 3.2 * U;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bxp, jarB - 4 * U);
    ctx.bezierCurveTo(bxp + swayX, G.jarY + G.jarH * 0.62, tx - swayX, ty + 60 * U, tx, ty);
    ctx.stroke();
    const nL = s.main ? 6 : 4;
    ctx.fillStyle = 'rgba(74, 138, 94, 0.92)';
    for (let k = 1; k <= nL; k++) {
      const f = k / (nL + 1);
      const lx = bxp + (tx - bxp) * f + swayX * Math.sin(f * 3.1);
      const ly = jarB - 4 * U + (ty - (jarB - 4 * U)) * f;
      const side = k % 2 === 0 ? 1 : -1;
      ctx.beginPath();
      ctx.ellipse(lx + side * 9 * U, ly, 13 * U, 4.2 * U, side * (0.5 + f * 0.3), 0, TAU);
      ctx.fill();
    }
  }

  // Inverted graduated tube: interior, gas pocket, graduation.
  ctx.fillStyle = 'rgba(214, 240, 226, 0.13)';
  ctx.fillRect(G.tubeX, G.tubeTop, G.tubeW, G.mouthY - G.tubeTop);
  const gasBottom = G.gasTop + gas * G.pxPerMl;
  if (gas > 0.05) {
    ctx.fillStyle = 'rgba(243, 236, 198, 0.95)';
    ctx.fillRect(G.tubeX + 4 * U, G.gasTop, G.tubeW - 8 * U, gas * G.pxPerMl);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.fillRect(G.tubeX + 4 * U, gasBottom - 2 * U, G.tubeW - 8 * U, 2);
    ctx.fillStyle = 'rgba(226, 216, 168, 0.9)';
    ctx.beginPath();
    ctx.arc(G.tubeX + G.tubeW * 0.35, gasBottom + 6 * U, 2.4 * U, 0, TAU);
    ctx.arc(G.tubeX + G.tubeW * 0.68, gasBottom + 12 * U, 1.8 * U, 0, TAU);
    ctx.fill();
  }
  ctx.font = '600 ' + Math.max(8, Math.round(10 * U)) + 'px "Inter Var"';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  for (let ml = 0; ml <= TUBE_ML; ml += 5) {
    const y = G.gasTop + ml * G.pxPerMl;
    const major = ml % 10 === 0;
    ctx.fillStyle = major ? 'rgba(240, 252, 244, 0.55)' : 'rgba(240, 252, 244, 0.28)';
    ctx.fillRect(G.tubeX - 2 * U, y - 0.75, (major ? 12 : 7) * U, 1.5);
    if (major && ml > 0) {
      ctx.fillStyle = 'rgba(16, 40, 28, 0.7)';
      ctx.fillText(String(ml), G.tubeX - 6 * U, y + 3.5);
    }
  }

  // Oxygen bubbles: spawn at the cut tip, wobble up, enter the mouth, join the pocket.
  spawnAcc += rate * dt;
  while (spawnAcc >= 1) {
    spawnAcc -= 1;
    let b = null;
    for (const q of BUBBLES) {
      if (!q.live) {
        b = q;
        break;
      }
    }
    if (b) {
      b.live = true;
      b.x = G.tipX + (Math.random() - 0.5) * 8 * U;
      b.y = G.tipY;
      b.r = (2.6 + Math.random() * 2.4) * U;
      b.seed = Math.random() * TAU;
    }
  }
  for (const b of BUBBLES) {
    if (!b.live) continue;
    b.y -= (110 + 40 * Math.sin(b.seed)) * U * dt;
    if (b.y > G.mouthY + 14 * U) b.x += Math.sin(nowMs * 0.004 + b.seed) * 26 * U * dt;
    else b.x += (G.tubeX + G.tubeW / 2 - b.x) * Math.min(1, 6 * dt);
    if (b.y < gasBottom + 3 * U) b.live = false;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, TAU);
    ctx.fillStyle = 'rgba(233, 252, 240, 0.92)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(24, 58, 40, 0.45)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.3, 0, TAU);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.fill();
  }
  ctx.restore();

  // Glass edges over everything: soft rim, bright backlit edge on the lamp side.
  ctx.globalAlpha = fade;
  ctx.strokeStyle = 'rgba(226, 246, 232, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(G.jarX, G.jarY, G.jarW, G.jarH, 16 * U);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 236, 180, ' + ((0.25 + 0.45 * L) * fade).toFixed(3) + ')';
  ctx.fillRect(G.jarX + G.jarW - 4 * U, G.jarY + 10 * U, 3 * U, G.jarH - 24 * U);
  ctx.fillStyle = 'rgba(226, 246, 232, 0.2)';
  ctx.fillRect(G.jarX + 1 * U, G.jarY + 10 * U, 2 * U, G.jarH - 24 * U);
  ctx.strokeStyle = 'rgba(232, 250, 240, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(G.tubeX, G.tubeTop, G.tubeW, G.mouthY - G.tubeTop, [8 * U, 8 * U, 2 * U, 2 * U]);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(G.tubeX + G.tubeW / 2, G.mouthY, G.tubeW / 2 - 3 * U, 6 * U, 0, 0, TAU);
  ctx.stroke();

  ctx.globalAlpha = fade * 0.9;
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
}

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
Promise.all([
  document.fonts.load('500 12px "Inter Var"'),
  document.fonts.load('600 30px "Mona Sans Var"'),
])
  .catch(() => {})
  .then(() => requestAnimationFrame(frame));
