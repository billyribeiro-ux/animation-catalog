/**
 * Galileo thermometer.
 *
 * The ambient temperature swells on a slow sine; each sealed bulb seeks the height
 * its density demands (tag below ambient sinks, tag above ambient floats, the
 * nearest tag hovers mid-tube). Bulb heights ease toward their buoyancy level with
 * exponential smoothing, tag pendulums sway with the bulbs' speed, and a rail plus
 * readout report the ambient value as it drifts.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 24; // seconds for one ambient temperature swell
const TEMP_LOW = 17.5; // coolest point of the cycle, °C
const TEMP_HIGH = 26.5; // warmest point of the cycle, °C
const BULB_TAGS = [16, 18, 20, 22, 24, 26, 28]; // degrees printed on the tags
const BULB_COLORS = ['#5a7fc0', '#4e9e7f', '#c9a227', '#d98e2b', '#c4552e', '#a25e93', '#6a5a9e'];
const BULB_LANES = [-14, 10, -6, 14, -12, 4, -8]; // horizontal lane offsets, units
const FOLLOW = 1.5; // how quickly bulbs seek their buoyancy level
const TAG_SWAY = 0.07; // radians of tag pendulum sway
// ----------------------------------------------------------------------------------------------

const MID = (TEMP_LOW + TEMP_HIGH) / 2;
const AMP = (TEMP_HIGH - TEMP_LOW) / 2;
const TWO_PI = Math.PI * 2;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let wide = true;
let cx = 0;
let tubeTop = 0;
let tubeBottom = 0;
let glassHalf = 0;
let midY = 0;
let span = 0;
let bulbR = 0;
let railX = 0;
let railTop = 0;
let railBottom = 0;
let readX = 0;
let bulbSprites = [];
let liquidStrip = null;
let brassStrip = null;
let warmGlow = null;
let vignette = null;

const bulbYs = BULB_TAGS.map((tag, i) => i); // current heights, seeded at first layout

function makeBulbSprite(color, r) {
  const pad = Math.ceil(r * 0.7);
  const c = document.createElement('canvas');
  c.width = (r + pad) * 2;
  c.height = (r + pad) * 2;
  const g = c.getContext('2d');
  const m = r + pad;
  const grad = g.createRadialGradient(m - r * 0.35, m - r * 0.4, r * 0.15, m, m, r);
  grad.addColorStop(0, color);
  grad.addColorStop(0.75, color);
  grad.addColorStop(1, 'rgba(10, 12, 8, 0.85)');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(m, m, r, 0, TWO_PI);
  g.fill();
  g.strokeStyle = 'rgba(235, 240, 230, 0.55)';
  g.lineWidth = 1.6;
  g.beginPath();
  g.arc(m, m, r, 0, TWO_PI);
  g.stroke();
  g.fillStyle = 'rgba(255, 255, 255, 0.65)';
  g.beginPath();
  g.ellipse(m - r * 0.38, m - r * 0.45, r * 0.22, r * 0.14, -0.7, 0, TWO_PI);
  g.fill();
  g.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(m, m, r * 0.82, Math.PI * 1.15, Math.PI * 1.55);
  g.stroke();
  return { c, half: r + pad };
}

function makeStrip() {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(196, 160, 84, 0.20)');
  grad.addColorStop(1, 'rgba(140, 112, 56, 0.09)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 16, 256);
  return c;
}

function makeBrass() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 8;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#6e5618');
  grad.addColorStop(0.28, '#d9b545');
  grad.addColorStop(0.55, '#9c7c26');
  grad.addColorStop(1, '#5c4712');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 8);
  return c;
}

function makeGlow() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, 'rgba(217, 181, 69, 0.5)');
  grad.addColorStop(1, 'rgba(217, 181, 69, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return c;
}

function makeVignette() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 144;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 72, 30, 128, 72, 150);
  grad.addColorStop(0, 'rgba(8, 10, 6, 0)');
  grad.addColorStop(1, 'rgba(8, 10, 6, 0.6)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 144);
  return c;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.62, Math.min(1.3, Math.min(width / 1280, height / 720)));
  wide = width >= 920;
  cx = wide ? width * 0.66 : width * 0.5;
  tubeTop = height * (wide ? 0.12 : 0.16);
  tubeBottom = height * (wide ? 0.86 : 0.9);
  glassHalf = 84 * unit;
  bulbR = 30 * unit;
  midY = (tubeTop + tubeBottom) / 2;
  span = (tubeBottom - tubeTop) / 2 - bulbR - 30 * unit;
  railX = cx + glassHalf + 34 * unit;
  railTop = tubeTop + 6 * unit;
  railBottom = tubeBottom - 6 * unit;
  readX = width - Math.round(width * 0.055);
  bulbSprites = BULB_COLORS.map((color) => makeBulbSprite(color, bulbR));
  liquidStrip = makeStrip();
  brassStrip = makeBrass();
  warmGlow = makeGlow();
  vignette = makeVignette();
}

let last = performance.now();

function render(now, dt) {
  const t = now / 1000;
  const temp = MID + AMP * Math.sin(TWO_PI * (t / CYCLE) - Math.PI / 2);
  const trend = Math.cos(TWO_PI * (t / CYCLE) - Math.PI / 2);
  let nearest = BULB_TAGS[0];
  let nearestGap = 1e9;

  ctx.globalAlpha = 1;
  ctx.fillStyle = '#12150f';
  ctx.fillRect(0, 0, width, height);

  // Buoyancy
  for (let i = 0; i < BULB_TAGS.length; i++) {
    const d = BULB_TAGS[i] - temp;
    const targetY = midY - Math.max(-1, Math.min(1, d / AMP)) * span;
    const k = 1 - Math.exp(-dt * FOLLOW);
    bulbYs[i] += (targetY - bulbYs[i]) * k;
    const gap = Math.abs(BULB_TAGS[i] - temp);
    if (gap < nearestGap) {
      nearestGap = gap;
      nearest = BULB_TAGS[i];
    }
  }

  // Glow behind the instrument
  let gs = 620 * unit;
  ctx.globalAlpha = 0.5;
  ctx.drawImage(warmGlow, cx - gs / 2, midY - gs / 2, gs, gs);
  ctx.globalAlpha = 1;

  // Tube: liquid, glass walls, caps
  ctx.drawImage(liquidStrip, 0, 0, 16, 256, cx - glassHalf, tubeTop, glassHalf * 2, tubeBottom - tubeTop);
  ctx.strokeStyle = 'rgba(236, 229, 211, 0.22)';
  ctx.lineWidth = 2 * unit;
  ctx.beginPath();
  ctx.moveTo(cx - glassHalf, tubeTop);
  ctx.lineTo(cx - glassHalf, tubeBottom);
  ctx.moveTo(cx + glassHalf, tubeTop);
  ctx.lineTo(cx + glassHalf, tubeBottom);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 4 * unit;
  ctx.beginPath();
  ctx.moveTo(cx - glassHalf + 9 * unit, tubeTop + 14 * unit);
  ctx.lineTo(cx - glassHalf + 9 * unit, tubeBottom - 14 * unit);
  ctx.stroke();
  ctx.fillStyle = '#191b16';
  ctx.strokeStyle = 'rgba(201, 162, 39, 0.65)';
  ctx.lineWidth = 1.2;
  for (const top of [tubeTop, tubeBottom]) {
    ctx.beginPath();
    ctx.ellipse(cx, top, glassHalf, 16 * unit, 0, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();
  }

  // Bulbs with swaying tags
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < BULB_TAGS.length; i++) {
    const bx = cx + BULB_LANES[i] * unit;
    const by = bulbYs[i];
    const sp = bulbSprites[i];
    ctx.drawImage(sp.c, bx - sp.half, by - sp.half);
    const targetY = midY - Math.max(-1, Math.min(1, (BULB_TAGS[i] - temp) / AMP)) * span;
    const motion = Math.min(1, Math.abs(targetY - by) / (span * 0.3));
    const sway = TAG_SWAY * Math.sin(t * 1.7 + i * 2.3) * (0.35 + 0.65 * motion);
    ctx.save();
    ctx.translate(bx, by + bulbR * 0.96);
    ctx.rotate(sway);
    ctx.strokeStyle = 'rgba(201, 162, 39, 0.6)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 15 * unit);
    ctx.stroke();
    const tw = 46 * unit;
    const th = 23 * unit;
    ctx.fillStyle = '#221d12';
    ctx.strokeStyle = 'rgba(201, 162, 39, 0.75)';
    ctx.beginPath();
    ctx.roundRect(-tw / 2, 15 * unit, tw, th, 5 * unit);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e8dfc8';
    ctx.font = `600 ${Math.round(12 * unit)}px 'Inter Var'`;
    ctx.fillText(`${BULB_TAGS[i]}°`, 0, 15 * unit + th / 2 + 0.5);
    ctx.restore();
  }

  // Brass cap and pedestal
  ctx.drawImage(brassStrip, 0, 0, 256, 8, cx - glassHalf - 14 * unit, tubeTop - 20 * unit, (glassHalf + 14 * unit) * 2, 13 * unit);
  ctx.drawImage(brassStrip, 0, 0, 256, 8, cx - glassHalf - 14 * unit, tubeBottom + 7 * unit, (glassHalf + 14 * unit) * 2, 13 * unit);
  ctx.fillStyle = '#1a1c16';
  ctx.strokeStyle = 'rgba(201, 162, 39, 0.4)';
  ctx.beginPath();
  ctx.moveTo(cx - glassHalf - 30 * unit, tubeBottom + 22 * unit);
  ctx.lineTo(cx + glassHalf + 30 * unit, tubeBottom + 22 * unit);
  ctx.lineTo(cx + glassHalf + 52 * unit, tubeBottom + 52 * unit);
  ctx.lineTo(cx - glassHalf - 52 * unit, tubeBottom + 52 * unit);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rail with ambient marker
  ctx.strokeStyle = 'rgba(236, 229, 211, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(railX, railTop);
  ctx.lineTo(railX, railBottom);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `500 ${Math.round(10.5 * unit)}px 'Inter Var'`;
  for (let deg = 16; deg <= 30; deg += 2) {
    const y = railBottom - ((deg - 16) / 14) * (railBottom - railTop);
    ctx.globalAlpha = deg % 4 === 0 ? 0.65 : 0.3;
    ctx.fillStyle = '#ece5d3';
    ctx.fillRect(railX - 5 * unit, y - 0.5, 10 * unit, 1);
    if (deg % 4 === 0) ctx.fillText(`${deg}°`, railX + 10 * unit, y);
  }
  ctx.globalAlpha = 1;
  const markY = railBottom - ((temp - 16) / 14) * (railBottom - railTop);
  ctx.fillStyle = '#d9b545';
  ctx.beginPath();
  ctx.moveTo(railX - 12 * unit, markY);
  ctx.lineTo(railX - 3 * unit, markY - 5 * unit);
  ctx.lineTo(railX - 3 * unit, markY + 5 * unit);
  ctx.closePath();
  ctx.fill();

  // Readout
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ece5d3';
  ctx.font = `600 ${Math.round(44 * unit)}px 'Inter Var'`;
  ctx.fillText(`${temp.toFixed(1)}°C`, readX, height * 0.17);
  ctx.font = `500 ${Math.round(13 * unit)}px 'Inter Var'`;
  ctx.globalAlpha = 0.7;
  ctx.fillText(
    trend > 0.02 ? 'ambient warming ↗' : trend < -0.02 ? 'ambient cooling ↘' : 'ambient steady →',
    readX,
    height * 0.17 + 28 * unit,
  );
  ctx.globalAlpha = 0.45;
  ctx.fillText(`hovering bulb ${nearest}°`, readX, height * 0.17 + 50 * unit);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';

  ctx.globalAlpha = 0.9;
  ctx.drawImage(vignette, 0, 0, 256, 144, 0, 0, width, height);
  ctx.globalAlpha = 1;
}

function frame(now) {
  const dt = Math.min(0.3, Math.max(0.001, (now - last) / 1000));
  last = now;
  render(now, dt);
  requestAnimationFrame(frame);
}

try {
  await Promise.all([
    document.fonts.load('600 44px "Inter Var"'),
    document.fonts.load('500 13px "Inter Var"'),
    document.fonts.load('500 10.5px "Inter Var"'),
  ]);
} catch {
  /* fonts are optional */
}

new ResizeObserver(layout).observe(hero);
layout();
// seed bulbs spread across the tube on first paint
for (let i = 0; i < BULB_TAGS.length; i++) {
  bulbYs[i] = midY - (i - (BULB_TAGS.length - 1) / 2) * (span / 3);
}
requestAnimationFrame(frame);
