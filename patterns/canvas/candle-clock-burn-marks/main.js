/**
 * Candle clock. A marked candle burns down past engraved hour rings on a timed loop: the
 * flame gutters on schedule, wax drips slide and harden on the wall, smoke curls off the
 * wick, and each ring flares ember-red the moment the flame crosses it. An HTML dial reads
 * out the elapsed hours. At the end of the burn the spent candle crossfades to a fresh one.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BURN = 5; // seconds of burning per loop - short enough that the wax line, the hour
                // dial and the ring embers visibly move within any half-second window
const RELIGHT = 1.7; // seconds of crossfade to a fresh candle
const CANDLE_H = 320; // candle height in 720p units
const CANDLE_W = 48; // candle width in 720p units
const HOURS = 8; // hour rings on the candle
const GUTTER_GAP = [1.4, 2.6]; // min/max seconds between guttering fits
const GUTTER_DUR = 0.55; // seconds a guttering fit lasts
const DRIP_GAP = [0.5, 1.1]; // min/max seconds between wax drips
const WARM_START = 0.55; // seconds of the burn already gone when the page opens - timed so
                         // the sampled frames land in different hour bands, each just past
                         // a ring crossing with its ember flare still glowing
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const hourEl = document.querySelector('[data-hour]');
const ctx = canvas.getContext('2d');
let DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let cx = 0;
let baseY = 0;
let candleH = 0;
let perHour = 0;
let bodyGrad = null;
let flameGrad = null;
let wallGlow = null;
let flameGlow = null;
const drips = [];
const smoke = [];
const ringEmber = [];
let nextDrip = 0;
let nextGutter = 0;
let lastHourShown = -1;
let lastLoopT = -1;

const loopLen = BURN + RELIGHT;

function sprite(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w));
  c.height = Math.max(2, Math.round(h));
  draw(c.getContext('2d'), c.width, c.height);
  return c;
}

function buildSprites() {
  wallGlow = sprite(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255, 150, 60, 0.4)');
    g.addColorStop(0.5, 'rgba(255, 140, 50, 0.12)');
    g.addColorStop(1, 'rgba(255, 140, 50, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  });
  flameGlow = sprite(192, 192, (c) => {
    const g = c.createRadialGradient(96, 110, 0, 96, 110, 96);
    g.addColorStop(0, 'rgba(255, 200, 110, 0.85)');
    g.addColorStop(0.4, 'rgba(255, 150, 60, 0.3)');
    g.addColorStop(1, 'rgba(255, 150, 60, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 192, 192);
  });
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.55, Math.min(1.35, Math.min(width / 1280, height / 720)));
  cx = width * 0.62;
  baseY = height * 0.82;
  candleH = CANDLE_H * unit;
  perHour = candleH / HOURS;
  bodyGrad = ctx.createLinearGradient(cx - CANDLE_W * unit / 2, 0, cx + CANDLE_W * unit / 2, 0);
  bodyGrad.addColorStop(0, '#e3d3b2');
  bodyGrad.addColorStop(0.28, '#f6ecd6');
  bodyGrad.addColorStop(0.62, '#efe2c6');
  bodyGrad.addColorStop(1, '#d6c29a');
  flameGrad = ctx.createLinearGradient(0, -60 * unit, 0, 0);
  flameGrad.addColorStop(0, 'rgba(255, 236, 170, 0.95)');
  flameGrad.addColorStop(0.45, 'rgba(255, 178, 70, 0.95)');
  flameGrad.addColorStop(1, 'rgba(230, 90, 25, 0.85)');
  buildSprites();
  ringEmber.length = 0;
  for (let i = 0; i <= HOURS; i++) ringEmber.push(-10);
}

// Height and flicker state of the flame at loop time lt.
function flameState(lt) {
  const burning = lt < BURN;
  let bright;
  let fresh = 0;
  if (burning) {
    bright = 1;
    const gStart = nextGutter;
    if (lt >= gStart && lt < gStart + GUTTER_DUR) {
      const p = (lt - gStart) / GUTTER_DUR;
      bright = 1 - 0.4 * Math.sin(Math.PI * p) * (0.6 + 0.4 * Math.sin(lt * 37));
    }
  } else {
    const rp = (lt - BURN) / RELIGHT;
    bright = Math.max(0, 1 - rp * 2.4);
    fresh = Math.max(0, (rp - 0.55) / 0.45);
  }
  return { burning, bright, fresh };
}

function drawCandleBody(topY, alpha) {
  const w = CANDLE_W * unit;
  const h = baseY - topY;
  if (h <= 2) return;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, topY, w, h, [3 * unit, 3 * unit, 2 * unit, 2 * unit]);
  ctx.fill();
  // charred collar under the flame
  const char = ctx.createLinearGradient(0, topY, 0, topY + 12 * unit);
  char.addColorStop(0, 'rgba(30, 20, 14, 0.9)');
  char.addColorStop(1, 'rgba(30, 20, 14, 0)');
  ctx.fillStyle = char;
  ctx.fillRect(cx - w / 2, topY, w, 12 * unit);
  // melt pool at the rim
  ctx.fillStyle = 'rgba(210, 160, 90, 0.55)';
  ctx.beginPath();
  ctx.ellipse(cx, topY + 2.5 * unit, w / 2 - 2 * unit, 4.5 * unit, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 190, 110, 0.5)';
  ctx.beginPath();
  ctx.ellipse(cx, topY + 2.5 * unit, w / 4, 2.4 * unit, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawRings(topY, lt, bright) {
  const w = CANDLE_W * unit;
  ctx.font = '400 ' + Math.round(11 * unit) + 'px "Lora Var"';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (let i = 1; i < HOURS; i++) {
    const ry = baseY - candleH + i * perHour;
    if (ry < topY + 6 * unit) continue;
    if (ringEmber[i] < -5 && topY > ry) ringEmber[i] = lt;
    const em = lt - ringEmber[i];
    const glow = em >= 0 && em < 0.9 ? (1 - em / 0.9) : 0;
    ctx.strokeStyle = 'rgba(122, 84, 44, 0.6)';
    ctx.lineWidth = 1.6 * unit;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2 + 2, ry);
    ctx.lineTo(cx + w / 2 - 2, ry);
    ctx.stroke();
    if (glow > 0) {
      ctx.strokeStyle = 'rgba(255, 120, 40, ' + (0.85 * glow * Math.min(1, bright + 0.3)).toFixed(3) + ')';
      ctx.lineWidth = 2.4 * unit;
      ctx.beginPath();
      ctx.moveTo(cx - w / 2 + 2, ry);
      ctx.lineTo(cx + w / 2 - 2, ry);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(140, 100, 60, 0.8)';
    ctx.fillText(String(i), cx + w / 2 + 8 * unit, ry);
  }
}

function drawDrips(currentTop) {
  ctx.fillStyle = '#f8efdc';
  for (const d of drips) {
    // drips only show once they hang below the current flame line, and soften as the
    // flame works its way down toward them
    if (d.y < currentTop + 6 * unit) continue;
    const fade = d.y < currentTop + 18 * unit ? (d.y - currentTop - 6 * unit) / (12 * unit) : 1;
    ctx.globalAlpha = Math.min(1, Math.max(0, fade));
    const w = 5.5 * unit;
    ctx.beginPath();
    ctx.roundRect(d.x - w / 2, d.y, w, d.len, w / 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(d.x, d.y + d.len, w * 0.62, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFlame(topY, bright, lt) {
  if (bright <= 0.02) return;
  const u = unit;
  const gx = cx + Math.sin(lt * 7.3) * 1.4 * u;
  const gy = topY - 4 * u;
  // wide soft glow
  ctx.globalAlpha = 0.7 * bright;
  const gs = 155 * u * (0.9 + 0.1 * Math.sin(lt * 11));
  ctx.drawImage(flameGlow, gx - gs / 2, gy - gs * 0.62, gs, gs);
  ctx.globalAlpha = 1;
  // flame body: a swaying teardrop
  const bend = Math.sin(lt * 9) * 3 * u + Math.sin(lt * 23 + 1.7) * 1.8 * u;
  const gutter = lt >= nextGutter && lt < nextGutter + GUTTER_DUR && lt < BURN ? Math.sin((Math.PI * (lt - nextGutter)) / GUTTER_DUR) : 0;
  const tipX = gx + bend * (2.2 + gutter * 3.4);
  const tipY = gy - (54 + 7 * Math.sin(lt * 13)) * u * (0.85 + 0.15 * bright) - gutter * 5 * u;
  const hw = 11.5 * u * bright;
  ctx.globalAlpha = bright;
  ctx.fillStyle = flameGrad;
  ctx.beginPath();
  ctx.moveTo(gx - hw, gy);
  ctx.quadraticCurveTo(gx - hw * 1.2, gy - 26 * u, tipX, tipY);
  ctx.quadraticCurveTo(gx + hw * 1.2, gy - 26 * u, gx + hw, gy);
  ctx.closePath();
  ctx.fill();
  // inner core
  ctx.fillStyle = 'rgba(255, 246, 205, 0.85)';
  ctx.beginPath();
  ctx.moveTo(gx - hw * 0.5, gy - 1 * u);
  ctx.quadraticCurveTo(gx - hw * 0.55, gy - 17 * u, tipX * 0.55 + gx * 0.45, tipY + 15 * u);
  ctx.quadraticCurveTo(gx + hw * 0.55, gy - 17 * u, gx + hw * 0.5, gy - 1 * u);
  ctx.closePath();
  ctx.fill();
  // blue base
  ctx.fillStyle = 'rgba(96, 130, 255, 0.4)';
  ctx.beginPath();
  ctx.ellipse(gx, gy - 1.5 * u, hw * 0.7, 3.4 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  // wick
  ctx.strokeStyle = '#241a12';
  ctx.lineWidth = 2.2 * u;
  ctx.beginPath();
  ctx.moveTo(gx, gy + 4 * u);
  ctx.lineTo(gx, gy - 2 * u);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawHolder() {
  const u = unit;
  // brass dish
  ctx.fillStyle = '#5a4325';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 6 * u, 62 * u, 12 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a6a38';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 2 * u, 62 * u, 12 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a9854a';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 1 * u, 44 * u, 8 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  // handle ring
  ctx.strokeStyle = '#8a6a38';
  ctx.lineWidth = 5 * u;
  ctx.beginPath();
  ctx.arc(cx + 78 * u, baseY - 6 * u, 18 * u, -0.4, Math.PI * 1.25);
  ctx.stroke();
  // candle socket
  ctx.fillStyle = '#3d2d17';
  ctx.beginPath();
  ctx.roundRect(cx - 32 * u, baseY - 8 * u, 64 * u, 14 * u, 4 * u);
  ctx.fill();
}

function drawSmoke(dt, x, y, bright) {
  for (const p of smoke) {
    p.age += dt;
    const a = Math.max(0, (p.life - p.age) / p.life);
    p.x += Math.sin(p.age * 2.2 + p.seed) * 14 * unit * dt;
    p.y -= (16 + 6 * Math.sin(p.seed * 9)) * unit * dt * (0.5 + a);
  }
  for (let i = smoke.length - 1; i >= 0; i--) if (smoke[i].age >= smoke[i].life) smoke.splice(i, 1);
  if (bright > 0.5 && smoke.length < 22) {
    smoke.push({ x, y: y - 46 * unit, age: 0, life: 2.2, seed: Math.random() * 6.28 });
  }
  for (const p of smoke) {
    const a = Math.max(0, (p.life - p.age) / p.life);
    ctx.globalAlpha = 0.16 * a;
    ctx.fillStyle = '#d8cdbf';
    ctx.beginPath();
    ctx.arc(p.x, p.y, (3 + 6 * (p.age / p.life)) * unit, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function render(lt, dt) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#0d0a08';
  ctx.fillRect(0, 0, width, height);

  const { burning, bright, fresh } = flameState(lt);

  // fresh candle fading in during relight
  const fullTop = baseY - candleH;
  const burned = Math.min(1, lt / BURN) * (candleH - 26 * unit);
  const oldTop = fullTop + burned;

  const flicker = 0.9 + 0.1 * Math.sin(lt * 15);
  ctx.globalAlpha = 0.5 * flicker * Math.max(bright, fresh);
  ctx.drawImage(wallGlow, cx - 260 * unit, oldTop - 240 * unit, 520 * unit, 520 * unit);
  ctx.globalAlpha = 1;

  if (fresh > 0) drawCandleBody(fullTop, fresh);
  if (bright > 0.02 || burning) {
    drawCandleBody(oldTop, 1);
    drawRings(oldTop, lt, bright);
    drawDrips(oldTop);
  }
  drawHolder();

  const flameBright = Math.max(bright, fresh > 0.4 ? fresh : 0);
  if (flameBright > 0.02) {
    const fTop = fresh > 0.5 ? fullTop : oldTop;
    drawFlame(fTop, flameBright, lt);
    drawSmoke(dt, cx, fTop, flameBright);
    // spawn wax drips while burning
    if (burning && lt >= nextDrip) {
      nextDrip = lt + DRIP_GAP[0] + Math.random() * (DRIP_GAP[1] - DRIP_GAP[0]);
      drips.push({ x: cx + (Math.random() < 0.5 ? -1 : 1) * (CANDLE_W * unit / 2 - 4 * unit), y: oldTop + 4 * unit, len: 0, grow: 1.6 + Math.random() });
    }
    for (const d of drips) if (d.len < d.grow * 26 * unit) d.len += 14 * unit * dt;
  } else if (lt >= BURN) {
    drawSmoke(dt, cx, fullTop, 0.2);
    for (let i = 0; i < 3; i++) {
      if (smoke.length < 22) smoke.push({ x: cx + (Math.random() - 0.5) * 6 * unit, y: fullTop, age: -i * 0.12, life: 2.4, seed: Math.random() * 6.28 });
    }
  }

  // schedule guttering fits
  if (burning && lt >= nextGutter) nextGutter = lt + GUTTER_DUR + GUTTER_GAP[0] + Math.random() * (GUTTER_GAP[1] - GUTTER_GAP[0]);

  // hour readout
  const hours = Math.min(HOURS, Math.floor(burned / perHour));
  if (hours !== lastHourShown) {
    lastHourShown = hours;
    hourEl.textContent = String(hours);
  }
}

function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.05, t - (frame.last || t));
  frame.last = t;
  const lt = (t + WARM_START) % loopLen;
  if (lt < lastLoopT) {
    drips.length = 0;
    smoke.length = 0;
    nextDrip = 0;
    nextGutter = 1.0;
    for (let i = 0; i < ringEmber.length; i++) ringEmber[i] = -10;
    lastHourShown = -1;
  }
  lastLoopT = lt;
  render(lt, dt);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
nextGutter = 1.0;
document.fonts.load('400 12px "Lora Var"').catch(() => {});
requestAnimationFrame(frame);
