/**
 * Tally wall: a limewashed cellar wall counts crates the old way. Chalk strokes land one at
 * a time, every fifth stroke slashes through the gate of four, and finished groups march
 * down the plaster as the count climbs. Every frame is a pure function of a loop clock that
 * starts once the fonts are ready: the wall opens blank, counts, holds when it is full,
 * fades and begins again.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LEAD = 0.9; // seconds of blank plaster before the first stroke lands
const STEP = 0.26; // seconds between strokes
const DRAW = 0.15; // seconds one stroke takes to land
const SLASH = 0.7; // seconds the fifth slash takes to land — slower, deliberate
const SLASH_STEP = 0.8; // seconds from a slash to the next group's first stroke
const GROUPS = 14; // groups the wall fills before it holds and fades
const HOLD = 2.4; // seconds the finished wall holds before the fade
const FADE = 0.9; // seconds the fade out takes
const WARMUP = 0.0; // seconds of count already on the wall when the page opens
const CELL_W = 160; // width of one group of five, at 720p scale
const CELL_H = 122; // height of one group of five
const MARGIN = 0.055; // side margin as a share of the wall width
const TOP_Y = 0.5; // where the tally field begins, as a share of the wall height
// -----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-wall]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let strokes = [];
let LOOP = 1;
let HOLD_END = 1;
let wallLayer = null;

const noise = new Image();
noise.src = '/assets/noise.png';
noise.onload = () => buildWall();

// The loop clock starts once the fonts are ready, so a capture planned from that moment
// lands on the state the timeline says it should.
let boot = null;
document.fonts.ready.then(() => {
  boot = performance.now();
});

// Small seeded generator so the hand of the "writer" is stable across relayouts.
function mulberry(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.3, Math.min(width / 1280, height / 720)));
  buildStrokes();
  buildWall();
}

function mkStroke(x0, y0, x1, y1, bend, rand, scale = 1) {
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const dust = [];
  for (let i = 0; i < 7; i++) {
    dust.push({ dx: (rand() - 0.5) * 30, dy: 4 + rand() * 16, r: 1.1 + rand() * 1.6, lag: rand() * 0.12 });
  }
  return {
    x0, y0, x1, y1,
    cx: mx + nx * bend,
    cy: my + ny * bend,
    w: 11 * unit * scale,
    ex: x1,
    ey: y1,
    dust,
  };
}

function buildStrokes() {
  const rand = mulberry(20261212);
  strokes = [];
  const mx = Math.round(width * MARGIN);
  const top = Math.round(height * TOP_Y);
  const cw = CELL_W * unit;
  const ch = CELL_H * unit;
  const cols = Math.max(1, Math.floor((width - mx * 2) / cw));
  const baseboard = height * 0.055;
  const rowsFit = Math.max(1, Math.floor((height - top - baseboard - 20) / ch));
  const count = Math.min(GROUPS, cols * rowsFit);
  let at = LEAD; // clock time the next stroke starts landing
  for (let g = 0; g < count; g++) {
    const gx = mx + (g % cols) * cw;
    const gy = top + Math.floor(g / cols) * ch;
    for (let k = 0; k < 4; k++) {
      const x0 = gx + cw * 0.1 + k * cw * 0.17 + (rand() - 0.5) * 4;
      const x1 = x0 + (rand() - 0.5) * 9;
      const y0 = gy + ch * (0.08 + rand() * 0.04);
      const y1 = gy + ch * (0.74 + rand() * 0.06);
      const stroke = mkStroke(x0, y0, x1, y1, (rand() - 0.5) * 12, rand);
      stroke.t0 = at;
      stroke.dur = DRAW;
      strokes.push(stroke);
      at += STEP;
    }
    const slash = mkStroke(gx - cw * 0.03, gy + ch * 0.72, gx + cw * 0.66, gy + ch * 0.08, (rand() - 0.5) * 8, rand, 1.2);
    slash.t0 = at;
    slash.dur = SLASH;
    strokes.push(slash);
    at += SLASH_STEP;
  }
  const lastEnd = strokes.length ? strokes[strokes.length - 1].t0 + strokes[strokes.length - 1].dur : 0;
  HOLD_END = lastEnd + HOLD;
  LOOP = HOLD_END + FADE;
}

function chalkPath(s, p) {
  const t = Math.max(0.001, p);
  const ix = (1 - t) * (1 - t) * s.x0 + 2 * (1 - t) * t * s.cx + t * t * s.x1;
  const iy = (1 - t) * (1 - t) * s.y0 + 2 * (1 - t) * t * s.cy + t * t * s.y1;
  ctx.beginPath();
  ctx.moveTo(s.x0, s.y0);
  ctx.quadraticCurveTo(s.cx, s.cy, ix, iy);
}

function drawStroke(s, p, alpha) {
  if (p <= 0) return;
  const press = 0.55 + 0.45 * Math.min(1, p * 1.6); // chalk presses in as it lands
  ctx.strokeStyle = '#f7f2e3';
  ctx.globalAlpha = alpha * 0.1 * press;
  ctx.lineWidth = s.w * 2.3;
  chalkPath(s, p);
  ctx.stroke();
  ctx.globalAlpha = alpha * 0.82 * press;
  ctx.lineWidth = s.w;
  chalkPath(s, p);
  ctx.stroke();
  ctx.globalAlpha = alpha;
}

function drawDust(s, age, alpha) {
  ctx.fillStyle = '#f2ecdb';
  for (const d of s.dust) {
    const a = age - d.lag;
    if (a <= 0 || a >= 0.5) continue;
    const k = a / 0.5;
    ctx.globalAlpha = alpha * 0.4 * (1 - k);
    ctx.beginPath();
    ctx.arc(s.ex + d.dx * k, s.ey + d.dy * k + 8 * k * k, d.r * unit, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function buildWall() {
  if (!strokes.length) return;
  wallLayer = document.createElement('canvas');
  wallLayer.width = canvas.width;
  wallLayer.height = canvas.height;
  const g = wallLayer.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const rand = mulberry(7);

  const sky = g.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#b5aa94');
  sky.addColorStop(0.55, '#a89d89');
  sky.addColorStop(1, '#998e7a');
  g.fillStyle = sky;
  g.fillRect(0, 0, width, height);

  for (let i = 0; i < 170; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const rx = 24 + rand() * 110;
    const ry = 16 + rand() * 70;
    g.globalAlpha = 0.035 + rand() * 0.05;
    g.fillStyle = rand() > 0.5 ? '#8d8168' : '#c2b69f';
    g.beginPath();
    g.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 0.06;
  g.fillStyle = '#cabfa8';
  for (let i = 0; i < 9; i++) {
    const x = rand() * width;
    g.fillRect(x, 0, 26 + rand() * 60, height * (0.3 + rand() * 0.6));
  }
  g.globalAlpha = 1;

  // Ghost groups from an older count, only in rows the live count cannot reach.
  const mx = Math.round(width * MARGIN);
  const top = Math.round(height * TOP_Y);
  const cw = CELL_W * unit;
  const ch = CELL_H * unit;
  const cols = Math.max(1, Math.floor((width - mx * 2) / cw));
  const usedRows = Math.ceil(strokes.length / 5 / cols);
  const baseboard = height * 0.055;
  const rowsFit = Math.max(1, Math.floor((height - top - baseboard - 20) / ch));
  const grand = mulberry(99);
  g.strokeStyle = '#efe8d6';
  g.lineCap = 'round';
  for (let r = usedRows; r < rowsFit; r++) {
    for (let c = 0; c < cols; c++) {
      if (grand() > 0.72) continue;
      const gx = mx + c * cw;
      const gy = top + r * ch;
      g.globalAlpha = 0.1;
      g.lineWidth = 4.6 * unit;
      for (let k = 0; k < 5; k++) {
        g.beginPath();
        if (k < 4) {
          const x = gx + cw * 0.1 + k * cw * 0.17 + (grand() - 0.5) * 4;
          g.moveTo(x, gy + ch * 0.12);
          g.lineTo(x + (grand() - 0.5) * 8, gy + ch * 0.74);
        } else {
          g.moveTo(gx - cw * 0.03, gy + ch * 0.72);
          g.lineTo(gx + cw * 0.66, gy + ch * 0.08);
        }
        g.stroke();
      }
    }
  }
  g.globalAlpha = 1;

  if (noise.complete && noise.naturalWidth > 0) {
    g.globalAlpha = 0.06;
    g.drawImage(noise, 0, 0, width, height);
    g.globalAlpha = 1;
  }

  const vig = g.createRadialGradient(
    width / 2, height * 0.42, Math.min(width, height) * 0.25,
    width / 2, height * 0.5, Math.hypot(width, height) * 0.62
  );
  vig.addColorStop(0, 'rgba(56,47,34,0)');
  vig.addColorStop(1, 'rgba(56,47,34,0.34)');
  g.fillStyle = vig;
  g.fillRect(0, 0, width, height);

  const bh = height * 0.055;
  g.fillStyle = '#4d4237';
  g.fillRect(0, height - bh, width, bh);
  g.fillStyle = 'rgba(255,242,220,0.14)';
  g.fillRect(0, height - bh, width, 3);
  g.fillStyle = 'rgba(30,24,18,0.25)';
  g.fillRect(0, height - bh - 4, width, 4);
}

function render(nowMs) {
  ctx.drawImage(wallLayer, 0, 0, width, height);
  if (boot === null) return;
  const t = ((nowMs - boot) / 1000 + WARMUP) % LOOP;
  let fade = 1;
  if (t > HOLD_END) fade = Math.max(0, 1 - (t - HOLD_END) / FADE);
  if (fade <= 0) return;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < strokes.length; i++) {
    const s = strokes[i];
    if (t < s.t0) break;
    const p = Math.min(1, (t - s.t0) / s.dur);
    drawStroke(s, p, fade);
    if (p >= 1) {
      const age = t - (s.t0 + s.dur);
      if (age > 0 && age < 0.5) drawDust(s, age, fade);
    }
  }
  ctx.globalAlpha = 1;
}

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
