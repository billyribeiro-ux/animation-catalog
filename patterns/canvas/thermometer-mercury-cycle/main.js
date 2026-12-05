/**
 * Mercury thermometer on a day-night temperature cycle.
 *
 * A clock drives a sine temperature curve; the column follows it through a thermal
 * lag (exponential smoothing) plus a small breathing oscillation. The same clock
 * crossfades the sky, hills, sun, moon and stars — and, through a class on the
 * section, the HTML copy colour — so every frame of the cycle carries motion.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DAY_LENGTH = 18; // seconds for one full day-night cycle
const TEMP_LOW = 9; // coldest point of the night, °C
const TEMP_HIGH = 33; // peak of the afternoon, °C
const SCALE_MIN = -10; // bottom of the printed scale
const SCALE_MAX = 40; // top of the printed scale
const LAG = 2.4; // seconds of thermal inertia in the column
const BREATH_AMP = 0.45; // degrees of the slow breathing on top of the cycle
const BREATH_HZ = 0.22; // breathing frequency, Hz
// ----------------------------------------------------------------------------------------------

const MID = (TEMP_LOW + TEMP_HIGH) / 2;
const AMP = (TEMP_HIGH - TEMP_LOW) / 2;
const TWO_PI = Math.PI * 2;

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const C = {
  dayTop: hex('#c7dcea'),
  nightTop: hex('#10162a'),
  hillBackDay: hex('#d8cba6'),
  hillBackNight: hex('#1e2539'),
  hillFrontDay: hex('#bfb083'),
  hillFrontNight: hex('#171d30'),
  inkDay: hex('#3a3020'),
  inkNight: hex('#e9e4d6'),
  cool: hex('#2f6fb8'),
  warm: hex('#e2482c'),
  sunLow: hex('#ff8a3d'),
  sunHigh: hex('#ffd98a'),
};
const mix = (a, b, t) =>
  `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)}, ${Math.round(a[1] + (b[1] - a[1]) * t)}, ${Math.round(
    a[2] + (b[2] - a[2]) * t,
  )})`;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let wide = true;
let cx = 0;
let bulbY = 0;
let bulbR = 0;
let stemHalf = 0;
let colHalf = 0;
let glassTop = 0;
let scaleTop = 0;
let scaleBottom = 0;
let horizonY = 0;
let readX = 0;
let skyDay = null;
let skyNight = null;
let glowWarm = null;
let moon = null;

const stars = [];
{
  let s = 42;
  const r = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < 70; i++) {
    stars.push({ x: r(), y: r() * 0.55, w: 0.6 + r() * 1.8, p: r() * TWO_PI, size: 0.8 + r() * 1.3 });
  }
}

function makeGlow(inner, outer) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, inner);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return c;
}

function makeStrip(top, mid, low) {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, top);
  grad.addColorStop(0.62, mid);
  grad.addColorStop(1, low);
  g.fillStyle = grad;
  g.fillRect(0, 0, 16, 256);
  return c;
}

function makeMoon() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  g.beginPath();
  g.arc(64, 64, 34, 0, TWO_PI);
  g.fillStyle = '#e6ebf5';
  g.fill();
  g.fillStyle = '#b9c2d6';
  [[50, 52, 7], [76, 72, 5], [62, 84, 4], [82, 50, 3.4]].forEach(([x, y, r]) => {
    g.beginPath();
    g.arc(x, y, r, 0, TWO_PI);
    g.globalAlpha = 0.45;
    g.fill();
  });
  g.globalAlpha = 0.2;
  g.fillStyle = '#f8fbff';
  g.beginPath();
  g.arc(56, 56, 28, 0, TWO_PI);
  g.fill();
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
  cx = wide ? width * 0.585 : width * 0.5;
  bulbY = height * (wide ? 0.78 : 0.84);
  bulbR = 62 * unit;
  stemHalf = 19 * unit;
  colHalf = 8.5 * unit;
  scaleTop = height * 0.18;
  scaleBottom = bulbY - bulbR * 0.62;
  glassTop = scaleTop - 42 * unit;
  horizonY = height * 0.87;
  readX = width - Math.round(width * 0.06);
  skyDay = makeStrip('#c7dcea', '#e6e2cf', '#f2e9d8');
  skyNight = makeStrip('#10162a', '#1a2238', '#2e3654');
  glowWarm = makeGlow('rgba(255, 176, 96, 0.9)', 'rgba(255, 176, 96, 0)');
  moon = makeMoon();
}

const yFor = (temp) => scaleBottom + (scaleTop - scaleBottom) * ((temp - SCALE_MIN) / (SCALE_MAX - SCALE_MIN));

let dispTemp = TEMP_LOW;
let last = performance.now();
let night = false;

function render(now, dt) {
  const t = now / 1000;
  const sunT = (((t / DAY_LENGTH) % 1) + 1) % 1;
  const alt = Math.sin(Math.PI * sunT);
  const m = clamp01(alt * 2.2 - 0.2);
  const target = MID + AMP * Math.sin(TWO_PI * sunT - Math.PI / 2);
  dispTemp += (target - dispTemp) * (1 - Math.exp(-dt / LAG));
  const shown = dispTemp + BREATH_AMP * Math.sin(TWO_PI * BREATH_HZ * t);
  const dayN = Math.floor(t / DAY_LENGTH) + 1;

  if (!night && m < 0.48) {
    night = true;
    hero.classList.add('night');
  } else if (night && m > 0.52) {
    night = false;
    hero.classList.remove('night');
  }

  const ink = mix(C.inkDay, C.inkNight, 1 - m); // dark ink by day, pale ink by night

  // Sky
  ctx.globalAlpha = 1;
  ctx.drawImage(skyDay, 0, 0, 16, 256, 0, 0, width, height);
  if (m < 1) {
    ctx.globalAlpha = 1 - m;
    ctx.drawImage(skyNight, 0, 0, 16, 256, 0, 0, width, height);
  }
  ctx.globalAlpha = 1;

  // Stars
  if (m < 0.9) {
    ctx.fillStyle = '#e8edf8';
    for (let i = 0; i < stars.length; i++) {
      const st = stars[i];
      const tw = clamp01(Math.sin(t * st.w + st.p) * 0.5 + 0.5) * (1 - m) * 0.85;
      if (tw < 0.05) continue;
      ctx.globalAlpha = tw;
      ctx.fillRect(st.x * width, st.y * height, st.size, st.size);
    }
    ctx.globalAlpha = 1;
  }

  // Sun
  if (alt > -0.02) {
    const sx = width * (0.2 + 0.66 * sunT);
    const sy = horizonY - alt * (horizonY - height * 0.09);
    const gs = 320 * unit;
    ctx.globalAlpha = 0.34;
    ctx.drawImage(glowWarm, sx - gs / 2, sy - gs / 2, gs, gs);
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(sx, sy, 24 * unit, 0, TWO_PI);
    ctx.fillStyle = mix(C.sunLow, C.sunHigh, alt);
    ctx.fill();
  }

  // Moon
  const moonT = (sunT + 0.5) % 1;
  const moonAlt = Math.sin(Math.PI * moonT);
  const moonAlpha = clamp01((1 - m) * moonAlt * 1.4);
  if (moonAlpha > 0.02) {
    const mx = width * (0.12 + 0.76 * moonT);
    const my = horizonY - moonAlt * (horizonY - height * 0.1);
    ctx.globalAlpha = moonAlpha;
    ctx.drawImage(moon, mx - 34 * unit, my - 34 * unit, 68 * unit, 68 * unit);
    ctx.globalAlpha = 1;
  }

  // Hills
  ctx.fillStyle = mix(C.hillBackDay, C.hillBackNight, m);
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.quadraticCurveTo(width * 0.22, horizonY - 62 * unit, width * 0.45, horizonY - 8 * unit);
  ctx.quadraticCurveTo(width * 0.68, horizonY + 34 * unit, width, horizonY - 26 * unit);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = mix(C.hillFrontDay, C.hillFrontNight, m);
  ctx.beginPath();
  ctx.moveTo(0, horizonY + 42 * unit);
  ctx.quadraticCurveTo(width * 0.3, horizonY + 6 * unit, width * 0.55, horizonY + 44 * unit);
  ctx.quadraticCurveTo(width * 0.8, horizonY + 70 * unit, width, horizonY + 42 * unit);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  // Thermometer
  const scaleN = clamp01((shown - TEMP_LOW) / (TEMP_HIGH - TEMP_LOW));
  const mercTop = Math.min(scaleBottom - 8 * unit, yFor(shown));
  const mr = [
    Math.round(C.cool[0] + (C.warm[0] - C.cool[0]) * scaleN),
    Math.round(C.cool[1] + (C.warm[1] - C.cool[1]) * scaleN),
    Math.round(C.cool[2] + (C.warm[2] - C.cool[2]) * scaleN),
  ];
  const merc = `rgb(${mr[0]}, ${mr[1]}, ${mr[2]})`;

  const gs = 330 * unit;
  ctx.globalAlpha = 0.14 + 0.2 * scaleN + 0.12 * (1 - m);
  ctx.drawImage(glowWarm, cx - gs / 2, bulbY - gs / 2, gs, gs);
  ctx.globalAlpha = 1;

  ctx.fillStyle = merc;
  ctx.beginPath();
  ctx.arc(cx, bulbY, bulbR * 0.82, 0, TWO_PI);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(cx - colHalf, mercTop, colHalf * 2, bulbY - mercTop, colHalf);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.beginPath();
  ctx.ellipse(cx, mercTop, colHalf, 3.6 * unit, 0, 0, TWO_PI);
  ctx.fill();

  // Glass: tinted fill, dark edge, white highlight
  ctx.globalAlpha = 0.16 + 0.1 * (1 - m);
  ctx.fillStyle = m > 0.5 ? '#ffffff' : '#1c2440';
  ctx.beginPath();
  ctx.roundRect(cx - stemHalf, glassTop, stemHalf * 2, bulbY - glassTop + bulbR * 0.1, stemHalf);
  ctx.fill();
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(cx - stemHalf, glassTop, stemHalf * 2, bulbY - glassTop + bulbR * 0.1, stemHalf);
  ctx.moveTo(cx + bulbR, bulbY);
  ctx.arc(cx, bulbY, bulbR, 0, TWO_PI);
  ctx.stroke();
  ctx.globalAlpha = 0.55 * (0.45 + 0.55 * (1 - m));
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.lineWidth = 2.5 * unit;
  ctx.beginPath();
  ctx.moveTo(cx - stemHalf * 0.45, glassTop + 12 * unit);
  ctx.lineTo(cx - stemHalf * 0.45, bulbY - bulbR * 0.85);
  ctx.moveTo(cx + stemHalf * 0.4, glassTop + 12 * unit);
  ctx.lineTo(cx + stemHalf * 0.4, bulbY - bulbR * 0.9);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Scale ticks
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${Math.round(12 * unit)}px 'Inter Var'`;
  for (let deg = SCALE_MIN; deg <= SCALE_MAX; deg++) {
    const y = yFor(deg);
    if (y < scaleTop) continue;
    const major = deg % 10 === 0;
    const mid5 = deg % 5 === 0;
    const len = major ? 14 * unit : mid5 ? 9 * unit : 5 * unit;
    ctx.globalAlpha = major ? 1 : mid5 ? 0.7 : 0.42;
    ctx.fillStyle = ink;
    ctx.fillRect(cx + stemHalf + 4 * unit, y - 0.5, len, major ? 1.5 : 1);
    if (major) ctx.fillText(String(deg), cx + stemHalf + 4 * unit + len + 7 * unit, y);
  }
  ctx.globalAlpha = 0.9;
  ctx.fillText('°C', cx + stemHalf + 4 * unit, glassTop - 10 * unit);
  ctx.globalAlpha = 1;
  ctx.textBaseline = 'alphabetic';

  // Readout
  const hour = (6 + sunT * 24) % 24;
  const hh = Math.floor(hour);
  const mm = Math.floor((hour - hh) * 60);
  const part = hh < 5 || hh >= 21 ? 'night' : hh < 11 ? 'morning' : hh < 17 ? 'afternoon' : 'evening';
  ctx.textAlign = 'right';
  ctx.fillStyle = ink;
  ctx.font = `600 ${Math.round(46 * unit)}px 'Inter Var'`;
  ctx.fillText(`${shown.toFixed(1)}°C`, readX, height * 0.17);
  ctx.globalAlpha = 0.7;
  ctx.font = `500 ${Math.round(13 * unit)}px 'Inter Var'`;
  ctx.fillText(
    `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} · ${part}`,
    readX,
    height * 0.17 + 30 * unit,
  );
  ctx.globalAlpha = 0.45;
  ctx.fillText(`day ${dayN} · station 04 · 240 m`, readX, height * 0.17 + 52 * unit);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function frame(now) {
  const dt = Math.min(0.3, Math.max(0.001, (now - last) / 1000));
  last = now;
  render(now, dt);
  requestAnimationFrame(frame);
}

try {
  await Promise.all([document.fonts.load('600 46px "Inter Var"'), document.fonts.load('500 13px "Inter Var"')]);
} catch {
  /* fonts are optional */
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
