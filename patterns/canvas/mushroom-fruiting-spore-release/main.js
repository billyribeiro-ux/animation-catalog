/**
 * Mushroom fruiting time-lapse. Pinheads emerge from the moss, stems stretch and caps
 * swell, veils tear to bare radial gills, and then a draft carries the spore cloud away.
 * The moss-floor scene is pre-rendered once; mushrooms, grass and spores are redrawn every
 * frame as pure functions of the clock, so the loop seeks and restarts without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const OPEN_START = 5.0; // seconds when the veils tear and the gills open
const SPORE_START = 7.0; // seconds when sporulation begins
const SPORE_SPREAD = 5.2; // seconds over which spores keep launching
const SPORE_LIFE = 4.6; // seconds a spore drifts before it fades
const FADE_START = 13.8; // seconds before the time-lapse fades and restarts
const FADE = 1.0;
const SPORES = 520;
const MUSHROOMS = [
  { fx: 0.63, fy: 0.88, s: 0.66, start: 0.4, dur: 2.4 },
  { fx: 0.37, fy: 0.9, s: 0.4, start: 1.0, dur: 2.6 },
  { fx: 0.21, fy: 0.85, s: 0.27, start: 1.7, dur: 2.6 },
];
const BLADES = 6;
const MOTES = 14;
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const LOOP = FADE_START + FADE;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stageLabel = document.querySelector('[data-stage]');
const DPR = Math.min(window.devicePixelRatio || 1, DPR_CAP);

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => { const c = clamp01(v); return c * c * (3 - 2 * c); };

function makeSprite(rgb) {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const s = c.getContext('2d');
  const g = s.createRadialGradient(48, 48, 2, 48, 48, 47);
  g.addColorStop(0, `rgba(${rgb},0.8)`);
  g.addColorStop(0.45, `rgba(${rgb},0.28)`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  s.fillStyle = g;
  s.fillRect(0, 0, 96, 96);
  return c;
}
const SOFT_SPRITE = makeSprite('224, 236, 200');
const SPORE_SPRITE = makeSprite('240, 228, 198');

let W = 1, H = 1, back = null, vignette = null;
const spores = [];
for (let i = 0; i < SPORES; i++) {
  spores.push({
    u: Math.sin(i * 78.233),
    e: SPORE_START + ((i * 0.0137) % 1) * SPORE_SPREAD,
    vx: 18 + ((i * 37) % 40),
    vy: 5 + ((i * 17) % 10),
    wob: 4 + (i % 5) * 2,
    ph: i * 1.31,
    size: 3 + (i % 4) * 2,
  });
}
const blades = [];
for (let i = 0; i < BLADES; i++) blades.push({ fx: 0.04 + ((i * 0.163) % 0.9), h: 0.05 + (i % 3) * 0.02, ph: i * 1.7, lw: 2 + (i % 2) });
const motes = [];
for (let i = 0; i < MOTES; i++) motes.push({ fx: 0.5 + Math.sin(i * 56.7) * 0.45, fy: 0.1 + (i % 7) * 0.07, ph: i * 2.1, s: 4 + (i % 3) * 3 });
const puffs = [
  { e: SPORE_START + 0.6, fx: 0.6, fy: 0.5, size: 0.42, vx: 30, a: 0.2 },
  { e: SPORE_START + 1.8, fx: 0.64, fy: 0.54, size: 0.56, vx: 22, a: 0.16 },
  { e: SPORE_START + 3.1, fx: 0.58, fy: 0.47, size: 0.4, vx: 38, a: 0.18 },
];

function paintBackdrop() {
  back = document.createElement('canvas');
  back.width = canvas.width;
  back.height = canvas.height;
  const b = back.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);
  const g = b.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a120d');
  g.addColorStop(0.62, '#0f1c13');
  g.addColorStop(1, '#16281a');
  b.fillStyle = g;
  b.fillRect(0, 0, W, H);
  b.save();
  b.translate(W * 0.3, -H * 0.1);
  b.rotate(0.62);
  for (let i = 0; i < 3; i++) {
    const swd = W * (0.36 + i * 0.14);
    b.globalAlpha = 0.14 - i * 0.03;
    b.drawImage(SOFT_SPRITE, -swd / 2 + i * W * 0.07, H * (0.1 + i * 0.24), swd, swd * 1.5);
  }
  b.restore();
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 12; i++) {
    const s = 10 + rnd() * 26;
    b.globalAlpha = 0.05 + rnd() * 0.05;
    b.drawImage(SOFT_SPRITE, rnd() * W, rnd() * H * 0.6, s, s);
  }
  b.globalAlpha = 1;
  const floor = H * 0.76;
  const fg = b.createLinearGradient(0, floor - H * 0.06, 0, H);
  fg.addColorStop(0, 'rgba(19, 34, 18, 0)');
  fg.addColorStop(0.4, '#132212');
  fg.addColorStop(1, '#1b3119');
  b.fillStyle = fg;
  b.fillRect(0, floor - H * 0.06, W, H - floor + H * 0.06 + 1);
  const greens = ['#1d2f17', '#243c1c', '#2c4a22', '#38582a', '#416534'];
  for (let i = 0; i < 420; i++) {
    const x = rnd() * W;
    const y = floor + rnd() * (H - floor);
    const h2 = 2 + rnd() * 6;
    b.strokeStyle = greens[i % greens.length];
    b.globalAlpha = 0.5 + rnd() * 0.5;
    b.lineWidth = 1.2;
    b.beginPath();
    b.moveTo(x, y);
    b.quadraticCurveTo(x + (rnd() - 0.5) * 4, y - h2 * 0.6, x + (rnd() - 0.5) * 7, y - h2);
    b.stroke();
  }
  b.globalAlpha = 0.55;
  b.fillStyle = 'rgba(6, 10, 6, 0.6)';
  for (const m of MUSHROOMS) {
    b.beginPath();
    b.ellipse(m.fx * W, m.fy * H + 2, m.s * H * 0.5, m.s * H * 0.1, 0, 0, Math.PI * 2);
    b.fill();
  }
  b.globalAlpha = 1;
}

function drawMush(m, t) {
  const g = smooth((t - m.start) / m.dur);
  if (g <= 0) return;
  const S = m.s * H;
  const bx = m.fx * W;
  const by = m.fy * H;
  const sw = S * 0.09;
  const stemH = S * 0.62 * smooth(g * 1.25);
  const capR = S * 0.42 * smooth((g - 0.15) / 0.85) * (1 + 0.008 * Math.sin(t * 2 + m.start * 4));
  const open = smooth((t - OPEN_START) / 1.1);
  const lean = Math.sin(t * 0.7 + m.start * 5) * S * 0.012;
  const cx = bx + lean;
  const capH = capR * 0.62;
  const cy = by - stemH;

  if (stemH > 1) {
    ctx.fillStyle = '#d9cbae';
    ctx.beginPath();
    ctx.moveTo(bx - sw / 2, by + 2);
    ctx.quadraticCurveTo(bx - sw * 0.46, by - stemH * 0.55, cx - sw * 0.34, cy);
    ctx.lineTo(cx + sw * 0.34, cy);
    ctx.quadraticCurveTo(bx + sw * 0.46, by - stemH * 0.55, bx + sw / 2, by + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(84, 60, 38, 0.32)';
    ctx.beginPath();
    ctx.moveTo(bx + sw * 0.1, by + 1);
    ctx.quadraticCurveTo(bx + sw * 0.42, by - stemH * 0.55, cx + sw * 0.3, cy);
    ctx.lineTo(cx + sw * 0.16, cy);
    ctx.quadraticCurveTo(bx + sw * 0.2, by - stemH * 0.5, bx + sw * 0.02, by + 1);
    ctx.closePath();
    ctx.fill();
  }
  if (capR <= 2) {
    if (stemH > 0.5) {
      ctx.fillStyle = '#54332a';
      ctx.beginPath();
      ctx.ellipse(bx, by - stemH, S * 0.03, S * 0.036, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  ctx.fillStyle = '#20130a';
  ctx.beginPath();
  ctx.ellipse(cx, cy + capH * 0.1, capR * 0.94, capH * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  if (open > 0.05) {
    ctx.strokeStyle = `rgba(226, 202, 156, ${0.75 * open})`;
    ctx.lineWidth = Math.max(1, S * 0.014);
    const GILLS = 22;
    for (let k = 0; k <= GILLS; k++) {
      const u = -1 + (2 * k) / GILLS;
      const gx = cx + u * capR * 0.86;
      const gy = cy + capH * 0.12 + capH * 0.3 * Math.sqrt(Math.max(0, 1 - u * u * 0.9));
      ctx.beginPath();
      ctx.moveTo(cx + u * capR * 0.1, cy + capH * 0.02);
      ctx.lineTo(gx, gy);
      ctx.stroke();
    }
  }
  if (open < 1) {
    ctx.globalAlpha = 1 - open * 0.92;
    ctx.fillStyle = '#ded0b0';
    ctx.beginPath();
    ctx.ellipse(cx, cy + capH * 0.16, capR * (0.9 - 0.25 * open), capH * (0.4 - 0.22 * open), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = '#8a5a34';
  ctx.beginPath();
  ctx.moveTo(cx - capR, cy + capH * 0.06);
  ctx.bezierCurveTo(cx - capR, cy - capH * 1.7, cx + capR, cy - capH * 1.7, cx + capR, cy + capH * 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(58, 32, 16, 0.5)';
  ctx.beginPath();
  ctx.ellipse(cx, cy - capH * 0.55, capR * 0.5, capH * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(236, 210, 170, 0.45)';
  ctx.lineWidth = Math.max(1, S * 0.01);
  ctx.beginPath();
  ctx.ellipse(cx, cy + capH * 0.06, capR * 0.96, capH * 0.52, 0, Math.PI * 1.06, Math.PI * 1.94);
  ctx.stroke();
  if (open > 0.4 && stemH > 1) {
    ctx.globalAlpha = smooth((open - 0.4) / 0.5);
    ctx.fillStyle = '#cbbd9e';
    ctx.fillRect(cx - sw * 0.8, cy + stemH * 0.34, sw * 1.6, S * 0.03);
    ctx.globalAlpha = 1;
  }
}

function drawBlades(t) {
  ctx.lineCap = 'round';
  for (const bl of blades) {
    const x = bl.fx * W;
    const y = H * 0.99;
    const bh = bl.h * H;
    const sway = Math.sin(t * 0.9 + bl.ph) * 6 + Math.sin(t * 0.37 + bl.ph * 2) * 4;
    ctx.strokeStyle = 'rgba(32, 54, 28, 0.95)';
    ctx.lineWidth = bl.lw;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + sway * 0.4, y - bh * 0.6, x + sway, y - bh);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}

function drawSpores(t) {
  const m = MUSHROOMS[0];
  const S = m.s * H;
  const capR = S * 0.42;
  const capH = capR * 0.62;
  const oy = m.fy * H - S * 0.62 + capH * 0.24;
  ctx.globalCompositeOperation = 'lighter';
  for (const s of spores) {
    const age = t - s.e;
    if (age <= 0 || age >= SPORE_LIFE) continue;
    const x = m.fx * W + s.u * capR * 0.8 + s.vx * age + Math.sin(t * 1.3 + s.ph) * s.wob;
    const y = oy + s.vy * age;
    ctx.globalAlpha = Math.sin(Math.min(1, age / SPORE_LIFE) * Math.PI) * 0.7;
    ctx.drawImage(SPORE_SPRITE, x - s.size / 2, y - s.size / 2, s.size, s.size);
  }
  for (const p of puffs) {
    const age = t - p.e;
    if (age <= 0 || age > 5.2) continue;
    const size = p.size * H * (0.8 + age * 0.14);
    ctx.globalAlpha = p.a * Math.sin(Math.min(1, age / 5.2) * Math.PI);
    ctx.drawImage(SPORE_SPRITE, p.fx * W + p.vx * age - size / 2, p.fy * H + age * 4 - size / 2, size, size);
  }
  for (const d of motes) {
    const x = (d.fx + Math.sin(t * 0.22 + d.ph) * 0.03) * W;
    const y = (d.fy + Math.sin(t * 0.31 + d.ph * 2) * 0.04) * H;
    ctx.globalAlpha = 0.1 + 0.05 * Math.sin(t * 0.8 + d.ph);
    ctx.drawImage(SOFT_SPRITE, x, y, d.s * 3, d.s * 3);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

let lastStage = '';

function render(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(back, 0, 0, W, H);
  drawMush(MUSHROOMS[2], t);
  drawMush(MUSHROOMS[1], t);
  drawMush(MUSHROOMS[0], t);
  drawBlades(t);
  drawSpores(t);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
  if (t > FADE_START) {
    ctx.fillStyle = `rgba(8, 14, 9, ${clamp01((t - FADE_START) / FADE) * 0.96})`;
    ctx.fillRect(0, 0, W, H);
  }
  const stage = t < 2.6 ? 'Primordia · pinheads emerging' : t < OPEN_START ? 'Caps swelling · veils straining' : t < SPORE_START ? 'Veils torn · gills open' : 'Sporulation · the draft takes the spores';
  if (stage !== lastStage) {
    stageLabel.textContent = stage;
    lastStage = stage;
  }
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  vignette = ctx.createRadialGradient(W * 0.5, H * 0.42, Math.min(W, H) * 0.34, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.62);
  vignette.addColorStop(0, 'rgba(4, 8, 5, 0)');
  vignette.addColorStop(1, 'rgba(4, 8, 5, 0.6)');
  paintBackdrop();
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
