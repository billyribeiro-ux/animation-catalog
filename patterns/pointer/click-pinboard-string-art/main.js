/**
 * String art on a pinboard.
 *
 * Every click plants a pin at the pointer and stretches a taut thread from the previous
 * pin. The thread is drawn as a quadratic whose sag follows a damped oscillation: it starts
 * hanging slack, overshoots into a slight upward bow as it snaps taut, then hums with a
 * decaying transverse vibration before settling straight. The board opens with part of a
 * pentagram already strung so the figure grows from a real composition.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STRETCH = 1.5; // seconds for the thread to pull taut
const SAG_DECAY = 2.2; // how quickly the slack oscillation decays
const SAG_WOBBLE = 4.2; // radians per second of the transverse hum
const SAG_START = 0.5; // initial slack as a fraction of thread length
const PIN_COLORS = ['#c9963c', '#b8451a', '#3d6b6e', '#7c58a8'];
const THREAD = '#c62f3e';
const PX_PER_CM = 6.2; // board scale for the thread length readout
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-board]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let cork = null;

// Pins and threads live in unit coordinates so a resize never loses the figure.
const pins = []; // { u, v, t }
const threads = []; // { au, av, bu, bv, t0 }
const puffs = []; // { u, v, vx, vy, t0 }
let lastPin = null;

function vertex(k, cx, cy, R) {
  const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
  return { u: cx + Math.cos(a) * R, v: cy + Math.sin(a) * R };
}

function seedFigure() {
  // chord order of a pentagram: 0 -> 2 -> 4 -> 1 -> 3
  const order = [0, 2, 4, 1, 3];
  const cx = 0.5;
  const cy = 0.52;
  const R = 0.31;
  const pts = order.map((k) => vertex(k, cx, cy, R));
  for (let i = 0; i < 4; i++) pins.push({ u: pts[i].u, v: pts[i].v, t: -10 });
  for (let i = 0; i < 3; i++) {
    threads.push({ au: pts[i].u, av: pts[i].v, bu: pts[i + 1].u, bv: pts[i + 1].v, t0: -10 });
  }
  lastPin = { u: pts[3].u, v: pts[3].v };
}

function buildCork() {
  cork = document.createElement('canvas');
  cork.width = Math.round(W * DPR);
  cork.height = Math.round(H * DPR);
  const g = cork.getContext('2d');
  g.scale(DPR, DPR);
  g.fillStyle = '#d7b488';
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 9; i++) {
    const blob = g.createRadialGradient(Math.random() * W, Math.random() * H, 10, Math.random() * W, Math.random() * H, 90 + Math.random() * 160);
    blob.addColorStop(0, `rgba(${Math.random() > 0.5 ? '92, 60, 28' : '255, 236, 200'}, 0.07)`);
    blob.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = blob;
    g.fillRect(0, 0, W, H);
  }
  for (let i = 0; i < 1700; i++) {
    const dark = Math.random() > 0.5;
    g.fillStyle = dark ? 'rgba(92, 60, 28, 0.10)' : 'rgba(255, 240, 210, 0.09)';
    g.beginPath();
    g.arc(Math.random() * W, Math.random() * H, 0.5 + Math.random() * 1.3, 0, Math.PI * 2);
    g.fill();
  }
  const edge = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.72);
  edge.addColorStop(0, 'rgba(0, 0, 0, 0)');
  edge.addColorStop(1, 'rgba(52, 30, 10, 0.22)');
  g.fillStyle = edge;
  g.fillRect(0, 0, W, H);
}

function layout() {
  W = Math.max(1, wrap.clientWidth - 0);
  H = Math.max(1, wrap.clientHeight - 0);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildCork();
}

function plantAt(u, v) {
  const now = performance.now() / 1000;
  pins.push({ u, v, t: now });
  threads.push({ au: lastPin.u, av: lastPin.v, bu: u, bv: v, t0: now });
  for (let i = 0; i < 7; i++) {
    const a = Math.random() * Math.PI * 2;
    puffs.push({ u, v, vx: Math.cos(a) * (0.02 + Math.random() * 0.05), vy: Math.sin(a) * (0.02 + Math.random() * 0.05) - 0.03, t0: now });
  }
  lastPin = { u, v };
  const total = threads.reduce((sum, th) => {
    const dx = (th.bu - th.au) * W;
    const dy = (th.bv - th.av) * H;
    return sum + Math.hypot(dx, dy);
  }, 0);
  countEl.innerHTML = `<b>${pins.length}</b> pins planted · <b>${Math.round(total / PX_PER_CM)}</b> cm of thread`;
}

wrap.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  plantAt((e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
});

function drawThread(th, now) {
  const ax = th.au * W;
  const ay = th.av * H;
  const bx = th.bu * W;
  const by = th.bv * H;
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const age = now - th.t0;
  let sag = Math.min(3, len * 0.02);
  if (age >= 0) sag = SAG_START * len * Math.exp(-SAG_DECAY * age) * Math.cos(SAG_WOBBLE * age);
  const mx = (ax + bx) / 2 + nx * sag;
  const my = (ay + by) / 2 + ny * sag;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo(mx, my, bx, by);
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(60, 38, 18, 0.20)';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.strokeStyle = THREAD;
  ctx.lineWidth = 1.9;
  ctx.stroke();
}

function drawPin(pin, now) {
  const x = pin.u * W;
  const y = pin.v * H;
  const age = now - pin.t;
  const pop = age < 0 ? 1 : 1 + 0.7 * Math.exp(-age * 9) * Math.cos(age * 26);
  ctx.fillStyle = 'rgba(40, 22, 8, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 4, 5.5 * pop, 3 * pop, 0, 0, Math.PI * 2);
  ctx.fill();
  const color = PIN_COLORS[pins.indexOf(pin) % PIN_COLORS.length];
  ctx.strokeStyle = 'rgba(150, 150, 158, 0.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + 6, y + 9);
  ctx.stroke();
  const head = ctx.createRadialGradient(x - 1.5, y - 1.5, 0.5, x, y, 5 * pop);
  head.addColorStop(0, '#ffffff');
  head.addColorStop(0.35, color);
  head.addColorStop(1, 'rgba(30, 18, 8, 0.85)');
  ctx.fillStyle = head;
  ctx.beginPath();
  ctx.arc(x, y, 4.6 * pop, 0, Math.PI * 2);
  ctx.fill();
}

function render(nowMs) {
  const now = nowMs / 1000;
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(cork, 0, 0, W, H);
  for (const th of threads) drawThread(th, now);
  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i];
    const age = now - p.t0;
    if (age > 0.6) {
      puffs.splice(i, 1);
      continue;
    }
    p.u += p.vx / 60;
    p.v += p.vy / 60;
    p.vy += 0.004;
    ctx.globalAlpha = Math.max(0, 1 - age / 0.6) * 0.6;
    ctx.fillStyle = '#8a6236';
    ctx.beginPath();
    ctx.arc(p.u * W, p.v * H, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const pin of pins) drawPin(pin, now);
  requestAnimationFrame(render);
}

layout();
window.addEventListener('resize', layout);
seedFigure();
requestAnimationFrame(render);
