/**
 * Signal-box lever frame with route interlocking.
 *
 * Pressing the frame starts the interlocked pull: levers 3, 5 and 7 travel down in their
 * locked order, the points slide, the route bars drop onto the track and the semaphores
 * clear down the line. Every position on screen is a pure function of the time since the
 * pull began, so the sequence runs, settles and can be pulled again with no state to clean.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LEVER_STAGGER = 0.55; // seconds between the start of one lever pull and the next
const PULL_TIME = 0.5;      // seconds one lever takes to travel from upright to pulled
const PULL_ANGLE = 1.95;    // radians a lever swings from upright towards the floor
const POINTS_AT = 0.15;     // sequence time when the points start to slide
const BAR_AT = 0.72;        // sequence time when the first route bar drops
const SEM_AT = 1.25;        // sequence time when the first semaphore clears
const CLEAR_AT = 1.7;       // sequence time when the panel lamp announces the road
const PULLED = [3, 5, 7];   // the interlocked order, numbered as on the brass plates
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const zone = document.querySelector('[data-pull]');

const BRASS = '#c9a45a';
const TRACK = 'rgba(217, 210, 196, 0.85)';
const RED = '#c2372c';
const AMBER = '#e09b3a';
const GREEN = '#54b06e';

let w = 1;
let h = 1;
let u = 1;
let t0 = -1; // seconds clock of the running pull; -1 while the frame rests

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (v) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const mono = (size, weight = 500) => `${weight} ${Math.round(size * u)}px ui-monospace, SFMono-Regular, Menlo, monospace`;

function roundRect(x, y, rw, rh, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, rw, rh, r);
}

function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  w = Math.max(1, stage.clientWidth);
  h = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  u = Math.max(0.72, Math.min(1.25, Math.min(w / 1280, h / 720)));
}

// Pull progress of the k-th pulled lever; negative time rests at 0.
const pullOf = (k, t) => smooth((t - (0.05 + k * LEVER_STAGGER)) / PULL_TIME);

function draw(nowMs) {
  const now = nowMs / 1000;
  const t = t0 < 0 ? -1 : now - t0;

  // Room: warm dark walls, a lit working floor.
  const wall = ctx.createLinearGradient(0, 0, w, h);
  wall.addColorStop(0, '#1d2320');
  wall.addColorStop(0.55, '#121714');
  wall.addColorStop(1, '#0a0d0b');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, h);

  const lampPool = ctx.createRadialGradient(w * 0.42, h * 0.52, 0, w * 0.42, h * 0.52, h * 0.75);
  lampPool.addColorStop(0, 'rgba(255, 190, 110, 0.07)');
  lampPool.addColorStop(1, 'rgba(255, 190, 110, 0)');
  ctx.fillStyle = lampPool;
  ctx.fillRect(0, 0, w, h);

  drawPanel(t);
  drawLevers(t, now);
}

// --- The track diagram panel ---------------------------------------------------------------
function drawPanel(t) {
  const px = w * 0.375;
  const py = h * 0.08;
  const pw = w * 0.575;
  const ph = h * 0.33;

  // Iron housing, slate face, brass border, glass sheen.
  ctx.fillStyle = '#05070a';
  roundRect(px - 10 * u, py - 10 * u, pw + 20 * u, ph + 20 * u, 12 * u);
  ctx.fill();
  ctx.fillStyle = '#10161d';
  roundRect(px, py, pw, ph, 6 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(201, 164, 90, 0.55)';
  ctx.lineWidth = 1.5 * u;
  roundRect(px + 1, py + 1, pw - 2, ph - 2, 6 * u);
  ctx.stroke();
  const sheen = ctx.createLinearGradient(px, py, px + pw * 0.7, py + ph);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.055)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.015)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(px, py, pw, ph);

  ctx.fillStyle = 'rgba(200, 210, 220, 0.42)';
  ctx.font = mono(10);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('NORTH JUNCTION — PANEL B', px + 16 * u, py + 24 * u);

  const trackY = py + ph * 0.68;
  const left = px + 26 * u;
  const right = px + pw - 26 * u;

  // Sleepers under a double track.
  ctx.strokeStyle = 'rgba(217, 210, 196, 0.22)';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  for (let x = left; x < right; x += 26 * u) {
    ctx.moveTo(x, trackY - 9 * u);
    ctx.lineTo(x, trackY + 9 * u);
  }
  ctx.stroke();
  ctx.strokeStyle = TRACK;
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(left, trackY - 5 * u);
  ctx.lineTo(right, trackY - 5 * u);
  ctx.moveTo(left, trackY + 5 * u);
  ctx.lineTo(right, trackY + 5 * u);
  ctx.stroke();

  // Route bars: they hang above the track and drop onto it as the lever is pulled.
  const d1 = smooth((t - BAR_AT) / 0.4);
  const d2 = smooth((t - BAR_AT - 0.18) / 0.4);
  routeBar(px + pw * 0.16, trackY, d1);
  routeBar(px + pw * 0.36, trackY, d2);

  // Points: a brass indicator slides between the straight and the diverged position.
  const s = smooth((t - POINTS_AT) / 0.45);
  const cxp = px + pw * 0.55;
  ctx.strokeStyle = 'rgba(216, 162, 74, 0.9)';
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.moveTo(cxp - 26 * u, trackY + 5 * u);
  ctx.lineTo(cxp - 26 * u + 34 * u * s, trackY + 5 * u - 24 * u * s);
  ctx.stroke();
  const tri = (x) => {
    ctx.beginPath();
    ctx.moveTo(x - 8 * u, trackY - 12 * u);
    ctx.lineTo(x + 8 * u, trackY - 12 * u);
    ctx.lineTo(x, trackY + 2 * u);
    ctx.closePath();
  };
  ctx.fillStyle = BRASS;
  tri(cxp - 18 * u + 36 * u * s);
  ctx.fill();

  // Semaphores down the line.
  semaphore(px + pw * 0.74, trackY, smooth((t - SEM_AT) / 0.45));
  semaphore(px + pw * 0.88, trackY, smooth((t - SEM_AT - 0.2) / 0.45));

  // "Road set" lamp, etched into the top right corner of the panel.
  const road = smooth((t - CLEAR_AT) / 0.4);
  const lampX = px + pw - 92 * u;
  const lampY = py + 20 * u;
  const glow = ctx.createRadialGradient(lampX, lampY, 0, lampX, lampY, 26 * u);
  glow.addColorStop(0, `rgba(224, 155, 58, ${0.5 * road})`);
  glow.addColorStop(1, 'rgba(224, 155, 58, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(lampX - 26 * u, lampY - 26 * u, 52 * u, 52 * u);
  ctx.fillStyle = road > 0.5 ? AMBER : 'rgba(150, 130, 100, 0.4)';
  ctx.beginPath();
  ctx.arc(lampX, lampY, 5 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(224, 155, 58, ${lerp(0.35, 1, road)})`;
  ctx.font = mono(9.5);
  ctx.textAlign = 'right';
  ctx.fillText('ROUTE 2 SET', px + pw - 16 * u, lampY + 3.5 * u);
}

function routeBar(x, trackY, d) {
  const y = lerp(trackY - 48 * u, trackY - 14 * u, d);
  ctx.strokeStyle = 'rgba(217, 210, 196, 0.4)';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(x - 34 * u, trackY - 52 * u);
  ctx.lineTo(x - 34 * u, y);
  ctx.moveTo(x + 34 * u, trackY - 52 * u);
  ctx.lineTo(x + 34 * u, y);
  ctx.stroke();
  ctx.fillStyle = d > 0.5 ? '#ffb254' : '#e8e2d2';
  roundRect(x - 38 * u, y - 4.5 * u, 76 * u, 9 * u, 4 * u);
  ctx.fill();
  ctx.fillStyle = 'rgba(10, 12, 14, 0.55)';
  ctx.font = mono(7.5, 700);
  ctx.textAlign = 'center';
  ctx.fillText('R2', x, y + 3 * u);
}

function semaphore(x, trackY, clear) {
  const mastTop = trackY - 92 * u;
  ctx.fillStyle = '#31373d';
  ctx.fillRect(x - 2.5 * u, mastTop, 5 * u, trackY - mastTop);
  ctx.beginPath();
  ctx.moveTo(x - 9 * u, trackY);
  ctx.lineTo(x + 9 * u, trackY);
  ctx.lineTo(x, trackY - 12 * u);
  ctx.closePath();
  ctx.fill();

  const lampX = x + 14 * u;
  const lampY = mastTop + 4 * u;
  const glow = ctx.createRadialGradient(lampX, lampY, 0, lampX, lampY, 22 * u);
  const lit = clear > 0.55;
  glow.addColorStop(0, lit ? 'rgba(84, 176, 110, 0.55)' : 'rgba(194, 55, 44, 0.5)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(lampX - 22 * u, lampY - 22 * u, 44 * u, 44 * u);
  ctx.fillStyle = lit ? GREEN : RED;
  ctx.beginPath();
  ctx.arc(lampX, lampY, 4.5 * u, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, mastTop + 4 * u);
  ctx.rotate(clear * 0.95);
  ctx.fillStyle = '#b3362e';
  roundRect(-6 * u, -4 * u, 44 * u, 8 * u, 4 * u);
  ctx.fill();
  ctx.fillStyle = '#f0e8d8';
  ctx.beginPath();
  ctx.arc(30 * u, 0, 3.4 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// --- The lever frame -------------------------------------------------------------------------
function drawLevers(t, now) {
  const top = h * 0.52;
  const bot = h * 0.94;

  const board = ctx.createLinearGradient(0, top, 0, bot);
  board.addColorStop(0, '#191e22');
  board.addColorStop(1, '#10141a');
  ctx.fillStyle = board;
  ctx.fillRect(0, top, w, bot - top);
  ctx.fillStyle = 'rgba(201, 164, 90, 0.5)';
  ctx.fillRect(0, top, w, 3 * u);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fillRect(0, bot, w, h - bot);

  const pivotY = h * 0.875;
  const length = h * 0.3;
  const lampY = h * 0.545;

  for (let i = 0; i < 8; i++) {
    const x = w * (0.085 + i * 0.118);
    const pulledIdx = PULLED.indexOf(i + 1);
    const pull = pulledIdx >= 0 ? pullOf(pulledIdx, t) : 0;

    // Guide slot behind the lever.
    ctx.fillStyle = '#0b0e11';
    roundRect(x - 6 * u, top + 16 * u, 12 * u, pivotY - top - 30 * u, 6 * u);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(x + 4 * u, top + 20 * u, 1.5 * u, pivotY - top - 38 * u);

    // Lock lamp: red while locked, amber while the lever travels, green once pulled.
    const flick = 0.88 + 0.12 * Math.sin(now * 7 + i * 2.1);
    const lampColor = pulledIdx < 0 || pull <= 0 ? RED : pull < 1 ? AMBER : GREEN;
    const glow = ctx.createRadialGradient(x, lampY, 0, x, lampY, 34 * u);
    glow.addColorStop(0, hexAlpha(lampColor, 0.38 * flick));
    glow.addColorStop(1, hexAlpha(lampColor, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(x - 34 * u, lampY - 34 * u, 68 * u, 68 * u);
    ctx.fillStyle = '#0b0e11';
    ctx.beginPath();
    ctx.arc(x, lampY, 9.5 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = lampColor;
    ctx.beginPath();
    ctx.arc(x, lampY, 6.5 * u, 0, Math.PI * 2);
    ctx.fill();

    // The lever itself: a tapered iron bar with an oil-shine ball handle.
    const a = -Math.PI / 2 + pull * PULL_ANGLE;
    ctx.save();
    ctx.translate(x, pivotY);
    ctx.rotate(a);
    const barGrad = ctx.createLinearGradient(0, 0, length, 0);
    barGrad.addColorStop(0, '#4a5058');
    barGrad.addColorStop(1, '#1c2126');
    ctx.strokeStyle = barGrad;
    ctx.lineCap = 'round';
    ctx.lineWidth = 13 * u;
    ctx.beginPath();
    ctx.moveTo(4 * u, 0);
    ctx.lineTo(length - 15 * u, 0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(225, 232, 238, 0.35)';
    ctx.lineWidth = 3 * u;
    ctx.beginPath();
    ctx.moveTo(7 * u, -3.4 * u);
    ctx.lineTo(length - 18 * u, -3.4 * u);
    ctx.stroke();
    const ballX = length;
    const ball = ctx.createRadialGradient(ballX - 6 * u, -6 * u, 2 * u, ballX, 0, 18 * u);
    ball.addColorStop(0, '#f2ece0');
    ball.addColorStop(0.45, '#6a727b');
    ball.addColorStop(1, '#1f2429');
    ctx.fillStyle = ball;
    ctx.beginPath();
    ctx.arc(ballX, 0, 17 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.beginPath();
    ctx.arc(ballX - 7 * u, -7 * u, 3 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Brass number plate on the pivot.
    const plate = ctx.createRadialGradient(x - 3 * u, pivotY + 15 * u, 1 * u, x, pivotY + 18 * u, 12 * u);
    plate.addColorStop(0, '#dfc07e');
    plate.addColorStop(1, '#8a6d3b');
    ctx.fillStyle = plate;
    ctx.beginPath();
    ctx.arc(x, pivotY + 18 * u, 11 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241c0e';
    ctx.font = mono(11, 700);
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), x, pivotY + 22 * u);
  }
}

const hexAlpha = (hex, alpha) => {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

zone.addEventListener('click', () => {
  t0 = performance.now() / 1000;
});

layout();
window.addEventListener('resize', layout);

function frame(nowMs) {
  draw(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
