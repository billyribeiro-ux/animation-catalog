/**
 * Hot-metal type cast. One clock runs a foundry cycle per letter of the headline: molten
 * lead pours into the matrix, the slug cools from white heat to silver, is ejected, takes
 * ink from the roller and is stamped onto the proof sheet. Pure canvas; every frame is a
 * pure function of the loop clock, so the sequence warms up, holds and loops cleanly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'FOUNDRY'; // the word cast and proofed, one letter per cycle
const POUR_S = 0.42; // seconds of molten pour into the matrix
const COOL_S = 0.56; // seconds cooling from white heat to silver
const EJECT_S = 0.2; // seconds the slug rises out of the matrix
const INK_S = 0.15; // seconds the roller takes to ink the slug face
const STAMP_S = 0.22; // seconds the slug falls and prints its proof
const HOLD_S = 1.7; // seconds the finished proof sheet holds before reset
const RESET_S = 0.8; // seconds the fade-out and reset take
const EMBERS = 18; // sparks drifting above the casting floor
// ---------------------------------------------------------------------------------------------

const CYCLE = POUR_S + COOL_S + EJECT_S + INK_S + STAMP_S;
const LOOP = WORD.length * CYCLE + HOLD_S + RESET_S;
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOut = (t) => 1 - (1 - t) ** 3;
const easeIn = (t) => t * t;
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 * t - 2) * (2 * t - 2) / 2);

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const dial = document.querySelector('[data-dial]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Heat ramp: white heat through orange to cold silver.
const HEAT = [
  [1.0, [255, 243, 196], [255, 179, 71], [255, 90, 31]],
  [0.62, [255, 207, 138], [255, 122, 46], [201, 58, 18]],
  [0.3, [217, 123, 74], [160, 58, 32], [88, 32, 22]],
  [0.0, [236, 238, 242], [154, 160, 171], [201, 204, 212]],
];
function heat(t) {
  const v = Math.max(0, Math.min(1, t));
  for (let i = 0; i < HEAT.length - 1; i++) {
    const row = HEAT[i];
    const nxt = HEAT[i + 1];
    if (v <= row[0] && v >= nxt[0]) {
      const k = (row[0] - v) / (row[0] - nxt[0] || 1);
      const col = (a, b) => `rgb(${Math.round(lerp(a[0], b[0], k))}, ${Math.round(lerp(a[1], b[1], k))}, ${Math.round(lerp(a[2], b[2], k))})`;
      return [col(row[1], nxt[1]), col(row[2], nxt[2]), col(row[3], nxt[3])];
    }
  }
  const last = HEAT[HEAT.length - 1];
  return [`rgb(${last[1].join(',')})`, `rgb(${last[2].join(',')})`, `rgb(${last[3].join(',')})`];
}

let W = 1;
let H = 1;
let u = 1;
let bigFont = '';
let proofFont = '';
const M = {};
const off = document.createElement('canvas');
const octx = off.getContext('2d');

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.7, Math.min(1.25, Math.min(W / 1280, H / 720)));
  bigFont = `800 ${Math.round(190 * u)}px "Mona Sans Var", "Inter Var", sans-serif`;
  proofFont = `800 ${Math.round(62 * u)}px "Mona Sans Var", "Inter Var", sans-serif`;
  M.mw = 250 * u;
  M.mh = 288 * u;
  M.cx = W * 0.615;
  M.cy = H * 0.42;
  M.top = M.cy - M.mh / 2;
  M.bot = M.cy + M.mh / 2;
  M.spout = { x: M.cx - M.mw * 0.52, y: M.top - 44 * u };
  M.cru = { x: M.spout.x - 150 * u, y: M.spout.y - 118 * u, w: 168 * u, h: 118 * u };
  M.station = { x: M.cx, y: M.top - 168 * u };
  const step = 84 * u;
  M.paper = { x: M.cx - (WORD.length * step) / 2, y: H * 0.775, w: WORD.length * step, h: 118 * u, step };
  off.width = Math.ceil(M.mw);
  off.height = Math.ceil(M.mh);
}

function phase(t) {
  if (t >= WORD.length * CYCLE) return { name: 'idle', k: WORD.length - 1, p: 1 };
  const k = Math.floor(t / CYCLE);
  const c = t - k * CYCLE;
  if (c < POUR_S) return { name: 'pour', k, p: c / POUR_S };
  if (c < POUR_S + COOL_S) return { name: 'cool', k, p: (c - POUR_S) / COOL_S };
  if (c < POUR_S + COOL_S + EJECT_S) return { name: 'eject', k, p: (c - POUR_S - COOL_S) / EJECT_S };
  if (c < POUR_S + COOL_S + EJECT_S + INK_S) return { name: 'ink', k, p: (c - POUR_S - COOL_S - EJECT_S) / INK_S };
  return { name: 'stamp', k, p: (c - POUR_S - COOL_S - EJECT_S - INK_S) / STAMP_S };
}

function drawCrucible(now, pouring, p) {
  const { x, y, w, h } = M.cru;
  ctx.save();
  ctx.translate(x + w / 2, y + h);
  ctx.rotate(pouring ? 0.14 * Math.sin(Math.min(1, p * 3) * Math.PI / 2) : 0.02 * Math.sin(now * 0.8));
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h);
  ctx.lineTo(w / 2, -h);
  ctx.lineTo(w / 2 - 16 * u, 0);
  ctx.lineTo(-w / 2 + 16 * u, 0);
  ctx.closePath();
  ctx.fillStyle = '#332a20';
  ctx.fill();
  ctx.strokeStyle = '#4d3f2c';
  ctx.lineWidth = 3 * u;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -h + 5 * u, w / 2 - 18 * u, 11 * u, 0, 0, TAU);
  ctx.fillStyle = pouring ? '#ffd27a' : '#e2894a';
  ctx.fill();
  ctx.restore();
  // hearth glow under the ladle
  const g = ctx.createRadialGradient(x + w / 2, y + h, 0, x + w / 2, y + h, 120 * u);
  const a = pouring ? 0.16 : 0.07 + 0.03 * Math.sin(now * 1.7);
  g.addColorStop(0, `rgba(255, 140, 40, ${a})`);
  g.addColorStop(1, 'rgba(255, 140, 40, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - 120 * u, y - 40 * u, w + 240 * u, h + 160 * u);
}

function drawStream(p, now) {
  const x0 = M.spout.x;
  const y0 = M.spout.y + 4 * u;
  const x1 = M.cx + 12 * u;
  const y1 = M.top + 20 * u;
  const a = Math.min(1, p * 6, (1 - p) * 6);
  const wob = Math.sin(now * 9) * 2.5 * u;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.lineCap = 'round';
  const layers = [
    ['rgba(255, 90, 20, 0.35)', 15],
    ['rgba(255, 150, 60, 0.8)', 9],
    ['rgba(255, 244, 214, 0.95)', 4.5],
  ];
  for (const [col, wd] of layers) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2 + wob, (y0 + y1) / 2, x1, y1);
    ctx.strokeStyle = col;
    ctx.lineWidth = wd * u;
    ctx.stroke();
  }
  const g = ctx.createRadialGradient(x1, y1, 0, x1, y1, 36 * u);
  g.addColorStop(0, 'rgba(255, 190, 90, 0.5)');
  g.addColorStop(1, 'rgba(255, 90, 20, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x1, y1, 36 * u, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawMould() {
  ctx.beginPath();
  ctx.roundRect(M.cx - M.mw / 2, M.top, M.mw, M.mh, 10 * u);
  ctx.fillStyle = '#2e2822';
  ctx.fill();
  ctx.strokeStyle = '#4a3f30';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(M.cx - M.mw / 2 + 16 * u, M.top + 16 * u, M.mw - 32 * u, M.mh - 32 * u, 6 * u);
  ctx.fillStyle = '#191410';
  ctx.fill();
  ctx.fillStyle = '#1b1712';
  for (const [fx, fy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    ctx.beginPath();
    ctx.arc(M.cx + fx * (M.mw / 2 - 12 * u), M.top + M.mh / 2 + fy * (M.mh / 2 - 12 * u), 4 * u, 0, TAU);
    ctx.fill();
  }
}

// Molten letter: the glyph is drawn to an offscreen mask, then a rising heat gradient is
// composited through it, so the metal visibly fills the cavity from the bottom up.
function drawMoltenLetter(k, fill, temp, glow) {
  const ch = WORD[k];
  octx.clearRect(0, 0, off.width, off.height);
  octx.font = bigFont;
  octx.textAlign = 'center';
  octx.textBaseline = 'middle';
  octx.fillStyle = '#fff';
  octx.fillText(ch, off.width / 2, off.height / 2 + 6 * u);
  octx.globalCompositeOperation = 'source-in';
  const [c0, c1, c2] = heat(temp);
  const fy = off.height * (1 - fill);
  const g = octx.createLinearGradient(0, fy, 0, off.height);
  g.addColorStop(0, c2);
  g.addColorStop(0.5, c1);
  g.addColorStop(1, c0);
  octx.fillStyle = g;
  octx.fillRect(0, fy, off.width, off.height - fy);
  octx.globalCompositeOperation = 'source-over';
  if (glow > 0.02) {
    const halo = ctx.createRadialGradient(M.cx, M.cy, 0, M.cx, M.cy, 190 * u);
    halo.addColorStop(0, `rgba(255, 122, 26, ${0.22 * glow})`);
    halo.addColorStop(1, 'rgba(255, 122, 26, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(M.cx - 190 * u, M.cy - 190 * u, 380 * u, 380 * u);
    ctx.save();
    ctx.shadowColor = `rgba(255, 122, 26, ${0.8 * glow})`;
    ctx.shadowBlur = 46 * u * glow;
  }
  ctx.drawImage(off, M.cx - M.mw / 2, M.top);
  if (glow > 0.02) ctx.restore();
}

function drawSlug(ch, x, y, size, inked, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = size;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (!inked) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.fillText(ch, x + 3 * u, y + 4 * u);
    const g = ctx.createLinearGradient(0, y - 95 * u, 0, y + 95 * u);
    g.addColorStop(0, '#eef0f4');
    g.addColorStop(0.45, '#b9bec7');
    g.addColorStop(0.55, '#8f95a0');
    g.addColorStop(1, '#d7dade');
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = '#17130d';
  }
  ctx.fillText(ch, x, y);
  ctx.restore();
}

function drawRoller(x, y, p) {
  ctx.save();
  ctx.fillStyle = '#14100c';
  ctx.beginPath();
  ctx.roundRect(x - 62 * u, y - 9 * u, 124 * u, 18 * u, 9 * u);
  ctx.fill();
  ctx.strokeStyle = '#3d3227';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  ctx.strokeStyle = '#57493a';
  ctx.lineWidth = 4 * u;
  ctx.beginPath();
  ctx.moveTo(x + 40 * u * (p - 0.5) * 2, y - 9 * u);
  ctx.lineTo(x + 60 * u * (p - 0.5) * 2, y - 66 * u);
  ctx.stroke();
  ctx.restore();
}

function drawPaper(count, fade) {
  const { x, y, w, h, step } = M.paper;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.fillStyle = '#f1e7d0';
  ctx.beginPath();
  ctx.roundRect(x - 20 * u, y, w + 40 * u, h, 6 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(23, 19, 13, 0.2)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#8c7f66';
  ctx.font = `500 ${Math.round(11 * u)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('PROOF SHEET — CAST IN ORDER', x - 8 * u, y + 20 * u);
  ctx.fillStyle = '#17130d';
  ctx.font = proofFont;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < count; i++) ctx.fillText(WORD[i], x + step * (i + 0.5), y + h * 0.62);
  ctx.restore();
}

const embers = [];
for (let i = 0; i < EMBERS; i++) embers.push({ x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1 });
function updateEmbers(dt, spawn, x, y) {
  for (const e of embers) {
    if (e.life <= 0) {
      if (spawn && Math.random() < 0.6) {
        e.x = x + (Math.random() - 0.5) * 30 * u;
        e.y = y;
        e.vx = (Math.random() - 0.5) * 60 * u;
        e.vy = -(60 + Math.random() * 120) * u;
        e.max = e.life = 0.7 + Math.random() * 0.9;
      }
      continue;
    }
    e.life -= dt;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.vy -= 30 * u * dt;
  }
}
function drawEmbers() {
  for (const e of embers) {
    if (e.life <= 0) continue;
    ctx.globalAlpha = Math.min(1, e.life / e.max) * 0.85;
    ctx.fillStyle = e.life / e.max > 0.5 ? '#ffca7a' : '#e2662a';
    ctx.beginPath();
    ctx.arc(e.x, e.y, 2.4 * u, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

let lastNow = 0;
function render(now) {
  const dt = Math.min(0.05, Math.max(0, now - lastNow));
  lastNow = now;
  const t = now % LOOP;
  const ph = phase(t);
  const active = ph.name !== 'idle';
  const resetP = active ? 0 : clamp01((t - WORD.length * CYCLE - HOLD_S) / RESET_S);
  const paperFade = 1 - easeIn(resetP);

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1e1812');
  bg.addColorStop(0.55, '#191310');
  bg.addColorStop(1, '#110d0a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const pouring = ph.name === 'pour';
  drawCrucible(now, pouring, ph.p);
  if (pouring) drawStream(ph.p, now);

  drawMould();
  let glow = 0;
  let temp = 0;
  if (ph.name === 'pour') {
    glow = 0.35 + 0.65 * ph.p;
    temp = 1;
    drawMoltenLetter(ph.k, easeOut(ph.p), temp, glow);
  } else if (ph.name === 'cool') {
    temp = 1 - easeInOut(ph.p) * 0.99;
    glow = 1 - ph.p;
    drawMoltenLetter(ph.k, 1, temp, glow);
  }

  // Slug flight: eject above the mould, take the roller, fall to its proof slot.
  let count = ph.k;
  if (ph.name === 'eject') {
    const p = easeOut(ph.p);
    drawSlug(WORD[ph.k], M.cx + Math.sin(ph.p * 9) * 2 * u, lerp(M.cy, M.station.y, p), bigFont, false, 1);
  } else if (ph.name === 'ink') {
    drawSlug(WORD[ph.k], M.cx, M.station.y, bigFont, ph.p > 0.5, 1);
    drawRoller(M.cx - 62 * u + ph.p * 124 * u, M.station.y, ph.p);
  } else if (ph.name === 'stamp') {
    const p = easeIn(ph.p);
    const sx = lerp(M.station.x, M.paper.x + M.paper.step * (ph.k + 0.5), p);
    const sy = lerp(M.station.y, M.paper.y + M.paper.h * 0.55, p);
    const font = p < 0.35 ? bigFont : `800 ${Math.round(lerp(190, 62, easeInOut((p - 0.35) / 0.65))) * u}px "Mona Sans Var", "Inter Var", sans-serif`;
    drawSlug(WORD[ph.k], sx, sy, font, true, ph.p > 0.9 ? (1 - ph.p) * 10 : 1);
    if (ph.p > 0.8) count = ph.k + 1;
  } else if (!active) {
    count = WORD.length;
  }
  drawPaper(count, paperFade);
  updateEmbers(dt, pouring, M.cx + 12 * u, M.top + 20 * u);
  drawEmbers();

  const cooled = ph.name === 'pour' ? 0 : ph.name === 'cool' ? ph.p : 1;
  const slugTemp = !active ? '021°C' : pouring ? '———' : `${String(Math.round(lerp(640, 21, cooled))).padStart(3, '0')}°C`;
  dial.textContent = `POT 640°C · SLUG ${slugTemp} · CAST ${count}/${WORD.length}`;
}

function frame(nowMs) {
  render(nowMs / 1000);
  requestAnimationFrame(frame);
}

await Promise.all([document.fonts.load('800 100px "Mona Sans Var"'), document.fonts.ready]);
layout();
render(0);
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
