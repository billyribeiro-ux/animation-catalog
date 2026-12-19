/**
 * A smith's bar climbs the blackbody ramp. One wall-clock loop soaks the iron in the coal bed
 * from dull red through orange to welding white, the tongs carry it to the anvil, and it dims
 * in the air. Bar colour, glow and the temperature legend marker all come from one temperature
 * value, so the readouts and the picture always agree.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 9.2;
const RISE1 = [0.25, 1.0];  // seconds window for the climb to dull red
const RISE2 = [1.0, 2.25];  // seconds window for the climb to welding white
const LIFT_AT = 3.3;        // seconds when the tongs lift the bar from the coals
const LAND_AT = 3.9;        // seconds when the bar settles on the anvil
const COOL_TAU = 0.8;       // seconds constant of the air cool on the anvil
const MAX_TEMP = 1440;      // degrees C at welding white
const AIR_TEMP = 20;        // degrees C of cold iron
const BAR_LEN = 0.44;       // bar length, share of viewport width
const BAR_THICK = 0.062;    // bar thickness, share of viewport height
const FADE_AT = 8.45;       // seconds when the scene fades for the restart
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};
const lerp = (a, b, t) => a + (b - a) * t;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const tempChip = document.querySelector('[data-temp]');
const stageChip = document.querySelector('[data-stage]');
const marker = document.querySelector('[data-marker]');
const markerTemp = document.querySelector('[data-marker-temp]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;

function makeGlow(size, r, g, b) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const c = off.getContext('2d');
  const grad = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.85)`);
  grad.addColorStop(0.4, `rgba(${r}, ${g}, ${b}, 0.3)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  c.fillStyle = grad;
  c.fillRect(0, 0, size, size);
  return off;
}

const glowOrange = makeGlow(256, 255, 122, 30);
const glowPale = makeGlow(256, 255, 240, 200);
const glowEmber = makeGlow(256, 255, 84, 24);

function layout() {
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
layout();
window.addEventListener('resize', layout);

function blit(sprite, x, y, w, h, alpha) {
  ctx.globalAlpha = clamp01(alpha);
  ctx.drawImage(sprite, x - w / 2, y - h / 2, w, h);
  ctx.globalAlpha = 1;
}

function heat01(t) {
  return 0.5 * smooth((t - RISE1[0]) / (RISE1[1] - RISE1[0])) + 0.5 * smooth((t - RISE2[0]) / (RISE2[1] - RISE2[0]));
}

function tempAt(t) {
  if (t < LAND_AT) return AIR_TEMP + (MAX_TEMP - AIR_TEMP) * heat01(t);
  return AIR_TEMP + (MAX_TEMP - AIR_TEMP) * Math.exp(-(t - LAND_AT) / COOL_TAU);
}

const RAMP_STOPS = [
  [20, [63, 68, 73]],
  [500, [70, 62, 58]],
  [700, [107, 16, 6]],
  [900, [198, 44, 12]],
  [1060, [255, 95, 20]],
  [1200, [255, 166, 46]],
  [1330, [255, 216, 120]],
  [1440, [255, 246, 216]],
];

function tempRGB(tempC) {
  for (let i = 0; i < RAMP_STOPS.length - 1; i++) {
    const [t0, c0] = RAMP_STOPS[i];
    const [t1, c1] = RAMP_STOPS[i + 1];
    if (tempC <= t1) {
      const k = clamp01((tempC - t0) / (t1 - t0));
      return [Math.round(lerp(c0[0], c1[0], k)), Math.round(lerp(c0[1], c1[1], k)), Math.round(lerp(c0[2], c1[2], k))];
    }
  }
  return RAMP_STOPS[RAMP_STOPS.length - 1][1];
}
const rgba = (c, a) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
const mix3 = (a, b, k) => [Math.round(lerp(a[0], b[0], k)), Math.round(lerp(a[1], b[1], k)), Math.round(lerp(a[2], b[2], k))];

function stageName(tempC) {
  if (tempC < 380) return 'Cold iron';
  if (tempC < 720) return 'Dull red';
  if (tempC < 900) return 'Cherry';
  if (tempC < 1160) return 'Orange';
  if (tempC < 1300) return 'Yellow';
  return 'Welding white';
}

function drawFlame(x, baseY, height, width, sway) {
  if (height < 5) return;
  const tip = x + sway;
  ctx.beginPath();
  ctx.moveTo(x - width, baseY);
  ctx.quadraticCurveTo(x - width * 0.4, baseY - height * 0.55, tip, baseY - height);
  ctx.quadraticCurveTo(x + width * 0.4, baseY - height * 0.55, x + width, baseY);
  ctx.closePath();
  ctx.fillStyle = 'rgba(198, 66, 12, 0.78)';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - width * 0.45, baseY);
  ctx.quadraticCurveTo(x - width * 0.18, baseY - height * 0.34, tip, baseY - height * 0.6);
  ctx.quadraticCurveTo(x + width * 0.18, baseY - height * 0.34, x + width * 0.45, baseY);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 178, 64, 0.92)';
  ctx.fill();
}

function render(t) {
  const temp = tempAt(t);
  const L = Math.pow(clamp01((temp - 560) / 880), 1.25);
  const heat = heat01(t);
  const rgb = tempRGB(temp);
  const s = Math.max(0.55, H / 720);
  const scl = s;
  const floorY = H * 0.86;
  const coalY = H * 0.74;
  const LEN = Math.max(200, W * BAR_LEN);
  const TH = Math.max(28, H * BAR_THICK);
  const slabTop = H * 0.565;
  const ax = W * 0.655;

  // Where the bar is: soaking in the coals, in flight, or resting on the anvil.
  const mv = smooth((t - LIFT_AT) / (LAND_AT - LIFT_AT));
  const bx = lerp(W * 0.46, W * 0.655, mv);
  const restY = slabTop - TH / 2 - 2;
  const by = lerp(coalY - TH * 0.35, restY, mv) - Math.sin(Math.PI * mv) * H * 0.07;
  const rot = lerp(-0.16, -0.09, mv);

  // Forge wall and floor.
  const wall = ctx.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#141110');
  wall.addColorStop(1, '#0c0a09');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, H);
  blit(glowPale, bx, by - TH, W * 0.72, H * 0.62, L * 0.2);
  ctx.fillStyle = '#0a0807';
  ctx.fillRect(0, floorY, W, H - floorY);

  // Hearth platform, coal bed and embers.
  ctx.fillStyle = '#16110d';
  ctx.fillRect(W * 0.2, H * 0.76, W * 0.38, floorY - H * 0.76);
  ctx.fillStyle = '#2a2018';
  ctx.fillRect(W * 0.2, H * 0.76, W * 0.38, 3 * s);
  blit(glowEmber, W * 0.39, coalY, W * 0.5, H * 0.2, 0.3 + heat * 0.35);
  for (let i = 0; i < 9; i++) {
    const lx = W * (0.26 + 0.26 * (i / 8));
    ctx.fillStyle = '#20130b';
    ctx.beginPath();
    ctx.ellipse(lx, coalY + (i % 2) * 6 * s, 26 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    if (i % 2 === 0) {
      ctx.fillStyle = `rgba(255, 90, 30, ${0.4 + 0.45 * heat * (0.7 + 0.3 * Math.sin(t * 7 + i * 2))})`;
      ctx.beginPath();
      ctx.arc(lx + 6 * s, coalY - 4 * s + (i % 2) * 5 * s, 2.6 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Rear flames rising around the bar while it soaks.
  const flameEnv = t < LIFT_AT ? 0.35 + 0.65 * heat : 0.12;
  for (let i = 0; i < 6; i++) {
    const fx = W * (0.28 + 0.24 * (i / 5)) + Math.sin(t * 4.1 + i * 1.9) * 7 * s;
    const fh = (10 + flameEnv * 82 * s) * (0.55 + 0.45 * Math.sin(t * 6.4 + i * 2.1));
    drawFlame(fx, coalY + 8 * s, fh, 14 * s, Math.sin(t * 5.2 + i) * 7 * s);
  }

  // Anvil on its stump.
  const stump = ctx.createLinearGradient(0, slabTop, 0, floorY);
  stump.addColorStop(0, '#221a12');
  stump.addColorStop(1, '#150f0b');
  ctx.fillStyle = stump;
  ctx.fillRect(ax - 64 * s, slabTop + 64 * s, 128 * s, floorY - slabTop - 64 * s);
  ctx.fillStyle = '#1b1e21';
  ctx.beginPath();
  ctx.moveTo(ax - 40 * s, slabTop + 20 * s);
  ctx.lineTo(ax + 40 * s, slabTop + 20 * s);
  ctx.lineTo(ax + 26 * s, slabTop + 52 * s);
  ctx.lineTo(ax - 26 * s, slabTop + 52 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#181b1e';
  ctx.beginPath();
  ctx.roundRect(ax - 52 * s, slabTop + 52 * s, 104 * s, 14 * s, 3 * s);
  ctx.fill();
  ctx.fillStyle = '#23262a';
  ctx.beginPath();
  ctx.moveTo(ax - 150 * s, slabTop + 12 * s);
  ctx.quadraticCurveTo(ax - 108 * s, slabTop - 12 * s, ax - 92 * s, slabTop);
  ctx.lineTo(ax + 92 * s, slabTop);
  ctx.lineTo(ax + 92 * s, slabTop + 20 * s);
  ctx.lineTo(ax - 92 * s, slabTop + 20 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(rgb, 0.1 + L * 0.6);
  ctx.lineWidth = 2.5 * s;
  ctx.beginPath();
  ctx.moveTo(ax - 92 * s, slabTop + 1);
  ctx.lineTo(ax + 92 * s, slabTop + 1);
  ctx.stroke();

  // Fire light pooled on the floor.
  blit(glowOrange, bx, floorY + 4 * s, W * 0.5, H * 0.12, 0.05 + L * 0.42);

  // Glow of the bar itself: orange low on the ramp, pale once it burns white.
  blit(glowOrange, bx, by, (240 + 880 * L) * scl, (240 + 880 * L) * scl * 0.7, 0.08 + L * 0.55);
  blit(glowPale, bx, by, (180 + 900 * L) * scl, (180 + 900 * L) * scl * 0.6, Math.max(0, L - 0.5) * 0.75);

  // Bar shadow where it rests.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(bx, mv > 0.95 ? slabTop + 3 : coalY + 22 * s, LEN * 0.42, 7 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // The bar in the tongs, drawn in its own rotated frame.
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(rot);
  const pivotX = -LEN / 2 - 64 * scl;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#17181a';
  ctx.lineWidth = 9 * scl;
  ctx.beginPath();
  ctx.moveTo(-LEN / 2 + 10 * scl, -TH * 0.45);
  ctx.quadraticCurveTo(-LEN / 2 - 30 * scl, TH * 0.3, pivotX, TH * 1.1);
  ctx.quadraticCurveTo(-LEN / 2 - 100 * scl, TH * 1.7, -LEN / 2 - 124 * scl, TH * 2.3);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-LEN / 2 + 10 * scl, TH * 0.45);
  ctx.quadraticCurveTo(-LEN / 2 - 26 * scl, TH * 1.3, pivotX, TH * 1.1);
  ctx.quadraticCurveTo(-LEN / 2 - 96 * scl, TH * 1.9, -LEN / 2 - 118 * scl, TH * 2.55);
  ctx.stroke();
  if (L > 0.05) {
    ctx.strokeStyle = rgba(rgb, 0.1 + L * 0.35);
    ctx.lineWidth = 2.5 * scl;
    ctx.beginPath();
    ctx.moveTo(-LEN / 2 + 10 * scl, -TH * 0.45 - 3 * scl);
    ctx.quadraticCurveTo(-LEN / 2 - 30 * scl, TH * 0.3 - 3 * scl, pivotX, TH * 1.1 - 3 * scl);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.roundRect(-LEN / 2, -TH / 2, LEN, TH, TH * 0.3);
  ctx.fillStyle = rgba(rgb, 1);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-LEN / 2 + TH * 0.4, -TH * 0.24, LEN - TH * 0.8, TH * 0.48, TH * 0.2);
  ctx.fillStyle = rgba(mix3(rgb, [255, 243, 207], 0.25 + 0.45 * L), 1);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(LEN / 2 - TH * 1.4, -TH * 0.3, TH * 1.4, TH * 0.6, TH * 0.2);
  ctx.fillStyle = rgba(mix3(rgb, [255, 248, 224], 0.3 + 0.5 * L), 0.85);
  ctx.fill();
  const tickAlpha = 0.22 * (1 - L * 0.7);
  if (tickAlpha > 0.03) {
    ctx.strokeStyle = `rgba(20, 16, 14, ${tickAlpha})`;
    ctx.lineWidth = 2 * scl;
    for (let i = 0; i < 8; i++) {
      const tx = -LEN / 2 + TH * 0.9 + (i * (LEN - TH * 1.8)) / 7;
      ctx.beginPath();
      ctx.moveTo(tx, -TH * 0.32);
      ctx.lineTo(tx, TH * 0.32);
      ctx.stroke();
    }
  }
  ctx.restore();

  // A pair of flames in front of the bar while it is in the fire.
  if (t < LIFT_AT && heat > 0.3) {
    for (const side of [-1, 1]) {
      const fx = bx + side * LEN * 0.22 + Math.sin(t * 5.6 + side * 2) * 6 * s;
      const fh = (8 + heat * 50 * s) * (0.55 + 0.45 * Math.sin(t * 7 + side));
      drawFlame(fx, coalY + 8 * s, fh, 11 * s, Math.sin(t * 6 + side) * 5 * s);
    }
  }

  // Sparks off the coal bed while the fire is working.
  if (t < LIFT_AT && heat > 0.35) {
    for (let i = 0; i < 12; i++) {
      const cyc = (t * 0.55 + i * 0.41) % 1;
      const sx = W * (0.3 + 0.22 * ((i * 0.618) % 1)) + Math.sin(t * 2.4 + i) * 10 * s;
      const sy = coalY - cyc * (70 + 50 * ((i * 0.37) % 1)) * s;
      ctx.fillStyle = `rgba(255, 190, 100, ${(1 - cyc) * 0.75 * heat})`;
      ctx.beginPath();
      ctx.arc(sx, sy, (1.6 + (i % 3) * 0.7) * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Loop fade.
  let cover = 0;
  if (t > FADE_AT) cover = smooth((t - FADE_AT) / 0.55);
  if (t < 0.3) cover = Math.max(cover, 1 - smooth(t / 0.3));
  if (cover > 0) {
    ctx.fillStyle = `rgba(12, 10, 9, ${cover})`;
    ctx.fillRect(0, 0, W, H);
  }

  // Readouts: one temperature drives the chip, the stage word and the legend marker.
  const shown = Math.round(temp);
  tempChip.textContent = String(shown);
  stageChip.textContent = stageName(temp);
  marker.style.bottom = `${clamp01(temp / 1500) * 100}%`;
  markerTemp.textContent = `${shown} °C`;
}

let tLatch = null;
let lastNow = null;

function frame(nowMs) {
  if (tLatch === null) tLatch = nowMs;
  if (lastNow === null) lastNow = nowMs;
  lastNow = nowMs;
  const t = ((nowMs - tLatch) / 1000) % LOOP;
  render(t);
  requestAnimationFrame(frame);
}

document.fonts.ready.then(() => {
  tLatch = null;
  lastNow = null;
  requestAnimationFrame(frame);
});
