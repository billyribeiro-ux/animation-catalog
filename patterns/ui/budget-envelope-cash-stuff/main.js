/**
 * Envelope budgeting made physical. Payday notes fly from a wage packet into kraft
 * envelopes and fatten them; the week spends the cash back out to a tray until one
 * envelope drains, grays and sags flat. The cash readout is derived from what is
 * actually inside the drawn envelopes at that instant.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STUFF_FROM = 0.15; // seconds into the loop when payday stuffing starts
const STUFF_STEP = 0.13; // seconds between envelopes at payday
const NOTE_GAP = 0.07; // seconds between the three notes of one envelope
const STUFF_FLIGHT = 0.22; // seconds for a note to fly in
const PAY_AT = 1.9; // seconds in when the week starts spending
const PAY_STEP = 0.36; // seconds between envelopes at the till
const PAY_GAP = 0.13; // seconds between two notes leaving one envelope
const PAY_FLIGHT = 0.38; // seconds for a note to fly to the tray
const DRAIN_AT = 4.1; // seconds in when the takeaway envelope grays and sags
const DRAIN_SPAN = 0.4; // seconds the graying and sagging take
const FADE_AT = 6.55; // seconds in when the week blinks out before the next one
const LOOP = 7; // seconds for the whole week loop
// -----------------------------------------------------------------------------------------------

const ENVELOPES = [
  { name: 'Rent', total: 180 },
  { name: 'Food', total: 120 },
  { name: 'Fuel', total: 90 },
  { name: 'Lights', total: 60 },
  { name: 'Coffee', total: 45 },
  { name: 'Gifts', total: 75 },
  { name: 'Takeaway', total: 60 },
];
const NOTES = 3;
const DRAIN_K = 6;
const TOTAL = ENVELOPES.reduce((s, e) => s + e.total, 0);

const notes = [];
ENVELOPES.forEach((env, k) => {
  const fliesOut = k === DRAIN_K ? NOTES : NOTES - 1;
  for (let i = 0; i < NOTES; i++) {
    const out = i < fliesOut;
    notes.push({
      k,
      value: env.total / NOTES,
      inAt: STUFF_FROM + k * STUFF_STEP + i * NOTE_GAP,
      inLand: STUFF_FROM + k * STUFF_STEP + i * NOTE_GAP + STUFF_FLIGHT,
      leave: out ? PAY_AT + k * PAY_STEP + i * PAY_GAP : Infinity,
      land: out ? PAY_AT + k * PAY_STEP + i * PAY_GAP + PAY_FLIGHT : Infinity,
    });
  }
});
const payOrder = [];
ENVELOPES.forEach((env, k) => {
  const count = k === DRAIN_K ? NOTES : NOTES - 1;
  for (let i = 0; i < count; i++) {
    payOrder.push({
      k,
      value: env.total / NOTES,
      leave: PAY_AT + k * PAY_STEP + i * PAY_GAP,
      land: PAY_AT + k * PAY_STEP + i * PAY_GAP + PAY_FLIGHT,
    });
  }
});

function insideCount(k, t) {
  let n = 0;
  for (const note of notes) if (note.k === k && note.inLand <= t && note.leave > t) n++;
  return n;
}
function trayCount(t) {
  let n = 0;
  for (const p of payOrder) if (p.land <= t) n++;
  return n;
}
function cashInEnvelopes(t) {
  let s = 0;
  ENVELOPES.forEach((env, k) => {
    s += (env.total * insideCount(k, t)) / NOTES;
  });
  return Math.round(s);
}
function smooth01(x) {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}
function mix(a, b, q) {
  return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q];
}
const rgb = (c) => `rgb(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])})`;
const rgba = (c, a) => `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${a})`;

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const cashEl = document.querySelector('[data-cash]');

let W = 1;
let H = 1;
let u = 1;
let ENV_W = 0;
let MIN_H = 0;
let MAX_H = 0;
let row1Top = 0;
let row2Top = 0;
let tray = { x: 0, y: 0, w: 0, h: 0 };
let packet = { x: 0, y: 0 };
let bg = null;

const colX = (i) => W * (0.138 + 0.2335 * i);
const rowTop = (k) => (k < 4 ? row1Top : row2Top);
const mouth = (k) => ({ x: colX(k < 4 ? k : k - 4), y: rowTop(k) });

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.55, Math.min(W / 1280, H / 720));
  ENV_W = Math.min(W * 0.183, 250 * u);
  MIN_H = 96 * u;
  MAX_H = 148 * u;
  row1Top = H * 0.39;
  row2Top = H * 0.705;
  tray = { x: colX(3) - 125 * u, y: row2Top, w: 250 * u, h: 140 * u };
  packet = { x: W * 0.885, y: H * 0.125 };
  buildBackground();
}

function buildBackground() {
  bg = document.createElement('canvas');
  bg.width = canvas.width;
  bg.height = canvas.height;
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  let s = 29;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  g.fillStyle = '#b0824f';
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 1500; i++) {
    g.globalAlpha = 0.05 + rnd() * 0.1;
    g.fillStyle = rnd() > 0.5 ? '#8a6238' : '#c9995e';
    g.beginPath();
    g.arc(rnd() * W, rnd() * H, 0.7 + rnd() * 1.5, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  const sh = g.createRadialGradient(W / 2, H * 0.42, H * 0.2, W / 2, H * 0.5, H * 0.95);
  sh.addColorStop(0, 'rgba(255, 236, 200, 0.10)');
  sh.addColorStop(1, 'rgba(60, 36, 14, 0.28)');
  g.fillStyle = sh;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#5d4128';
  g.fillRect(0, 0, W, 16 * u);
  g.fillRect(0, H - 16 * u, W, 16 * u);
  g.fillRect(0, 0, 16 * u, H);
  g.fillRect(W - 16 * u, 0, 16 * u, H);
  g.strokeStyle = 'rgba(255, 220, 170, 0.18)';
  g.lineWidth = 2;
  g.strokeRect(16 * u, 16 * u, W - 32 * u, H - 32 * u);

  // wage packet, top right
  const w = 170 * u;
  const h = 96 * u;
  g.save();
  g.translate(packet.x, packet.y);
  g.rotate(-0.03);
  g.fillStyle = 'rgba(40, 24, 10, 0.3)';
  g.beginPath();
  g.roundRect(-w / 2 + 5, -h / 2 + 7, w, h, 8 * u);
  g.fill();
  g.fillStyle = '#c8a86e';
  g.beginPath();
  g.roundRect(-w / 2, -h / 2, w, h, 8 * u);
  g.fill();
  g.strokeStyle = 'rgba(122, 88, 44, 0.8)';
  g.lineWidth = 1.5;
  g.stroke();
  g.fillStyle = 'rgba(122, 88, 44, 0.35)';
  g.beginPath();
  g.moveTo(-w / 2, -h / 2);
  g.lineTo(0, -h / 2 + 30 * u);
  g.lineTo(w / 2, -h / 2);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(60, 48, 34, 0.95)';
  g.font = `italic 500 ${Math.round(17 * u)}px "Lora Var", Georgia, serif`;
  g.textAlign = 'center';
  g.fillText(`PAYDAY — £${TOTAL}`, 0, h * 0.3);
  g.restore();
}

function drawNote(x, y, rot, value, alpha) {
  const w = 54 * u;
  const h = 30 * u;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(30, 40, 20, 0.25)';
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 2 * u, -h / 2 + 3 * u, w, h, 3 * u);
  ctx.fill();
  ctx.fillStyle = '#b9cba6';
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 3 * u);
  ctx.fill();
  ctx.strokeStyle = '#7d9464';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(125, 148, 100, 0.6)';
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 4 * u, -h / 2 + 4 * u, w - 8 * u, h - 8 * u, 2 * u);
  ctx.stroke();
  ctx.fillStyle = '#43532f';
  ctx.font = `700 ${Math.round(12 * u)}px "Inter Var", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`£${value}`, 0, 0.5 * u);
  ctx.restore();
}

function quadXY(x0, y0, cx, cy, x1, y1, q) {
  const a = 1 - q;
  return { x: a * a * x0 + 2 * a * q * cx + q * q * x1, y: a * a * y0 + 2 * a * q * cy + q * q * y1 };
}

function drawEnvelope(k, t) {
  const env = ENVELOPES[k];
  const cx = colX(k < 4 ? k : k - 4);
  const top = rowTop(k);
  const w = ENV_W;
  const inside = insideCount(k, t);
  const fill = inside / NOTES;
  const h = MIN_H + (MAX_H - MIN_H) * fill;
  const gray = k === DRAIN_K ? smooth01((t - DRAIN_AT) / DRAIN_SPAN) : 0;

  ctx.save();
  if (gray > 0) {
    ctx.translate(cx, top + h);
    ctx.rotate(gray * 0.06);
    ctx.translate(-cx, -(top + h) + gray * 6 * u);
  }
  const bodyC = mix([201, 169, 112], [148, 141, 131], gray);
  const darkC = mix([160, 128, 74], [118, 112, 104], gray);

  ctx.fillStyle = rgba(darkC, 0.55);
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, top);
  ctx.lineTo(cx, top - 26 * u);
  ctx.lineTo(cx + w / 2, top);
  ctx.closePath();
  ctx.fill();

  for (let j = 0; j < inside; j++) {
    ctx.fillStyle = '#b3c69e';
    ctx.fillRect(cx - w * 0.3, top - 12 * u - j * 6 * u, w * 0.6, 14 * u);
  }

  ctx.fillStyle = rgb(bodyC);
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, top, w, h, 10 * u);
  ctx.fill();
  ctx.strokeStyle = rgba(darkC, 0.8);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = rgba(darkC, 0.5);
  ctx.fillRect(cx - w / 2 + 3 * u, top + 8 * u, w - 6 * u, 3 * u);

  const ly = top + h - 16 * u;
  ctx.fillStyle = gray > 0.4 ? 'rgba(90, 86, 78, 0.9)' : 'rgba(74, 70, 60, 0.92)';
  ctx.font = `italic 500 ${Math.round(19 * u)}px "Lora Var", Georgia, serif`;
  ctx.textAlign = 'left';
  ctx.fillText(env.name, cx - w / 2 + 14 * u, ly);
  ctx.textAlign = 'right';
  ctx.fillText(`£${env.total}`, cx + w / 2 - 14 * u, ly);
  if (gray > 0.4) {
    ctx.strokeStyle = 'rgba(90, 86, 78, 0.85)';
    ctx.lineWidth = 2;
    const nameW = ctx.measureText(env.name).width;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2 + 12 * u, ly - 6 * u);
    ctx.lineTo(cx - w / 2 + 12 * u + nameW + 4 * u, ly + 4 * u);
    ctx.stroke();
    ctx.font = `italic 500 ${Math.round(15 * u)}px "Lora Var", Georgia, serif`;
    ctx.textAlign = 'left';
    ctx.fillText('empty', cx + w / 2 - 72 * u, top + 24 * u);
  }
  ctx.restore();
}

function drawTray(t) {
  const { x, y, w, h } = tray;
  ctx.fillStyle = 'rgba(40, 24, 10, 0.3)';
  ctx.beginPath();
  ctx.roundRect(x + 6, y + 8, w, h, 8 * u);
  ctx.fill();
  ctx.fillStyle = '#6a4b2c';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8 * u);
  ctx.fill();
  ctx.fillStyle = 'rgba(24, 14, 6, 0.35)';
  ctx.fillRect(x + 6 * u, y + 6 * u, w - 12 * u, h - 26 * u);
  const landed = trayCount(t);
  for (let j = 0; j < landed; j++) {
    const col = j % 5;
    const row = Math.floor(j / 5);
    const nx = x + 24 * u + col * 40 * u + (((j * 37) % 9) - 4);
    const ny = y + h - 34 * u - row * 9 * u + (((j * 53) % 7) - 3);
    drawNote(nx, ny, ((j % 3) - 1) * 0.06, payOrder[j].value, 1);
  }
  ctx.fillStyle = '#7d5a35';
  ctx.fillRect(x, y + h - 22 * u, w, 22 * u);
  ctx.fillStyle = '#e2cf9f';
  ctx.font = `700 ${Math.round(15 * u)}px "Inter Var", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('S P E N T', x + w / 2, y + h - 7 * u);
}

let lastCash = -1;
function render(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);
  drawTray(t);
  for (let k = 0; k < ENVELOPES.length; k++) drawEnvelope(k, t);

  for (const note of notes) {
    if (t >= note.inAt && t <= note.inLand) {
      const q = (t - note.inAt) / STUFF_FLIGHT;
      const m = mouth(note.k);
      const pos = quadXY(packet.x, packet.y, (packet.x + m.x) / 2, Math.max(packet.y, m.y) + 70 * u, m.x, m.y, q);
      drawNote(pos.x, pos.y, -0.12 + q * 0.24, note.value, 1);
    }
  }
  for (const p of payOrder) {
    if (t >= p.leave && t <= p.land) {
      const q = (t - p.leave) / PAY_FLIGHT;
      const m = mouth(p.k);
      const tx = tray.x + tray.w / 2;
      const ty = tray.y + tray.h * 0.5;
      const pos = quadXY(m.x, m.y, (m.x + tx) / 2, Math.min(m.y, ty) - 90 * u, tx, ty, q);
      drawNote(pos.x, pos.y, -0.08 + q * 0.5, p.value, 1);
    }
  }

  const fade = smooth01((t - FADE_AT) / (LOOP - FADE_AT));
  if (fade > 0) {
    ctx.fillStyle = `rgba(46, 32, 16, ${0.92 * fade})`;
    ctx.fillRect(0, 0, W, H);
  }

  const cash = cashInEnvelopes(t);
  if (cash !== lastCash) {
    cashEl.textContent = `£${cash}`;
    lastCash = cash;
  }
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

const ready = Promise.race([
  Promise.all([
    document.fonts.load('italic 500 20px "Lora Var"'),
    document.fonts.load('700 12px "Inter Var"'),
  ]).catch(() => {}),
  new Promise((r) => setTimeout(r, 900)),
]);
ready.then(() => {
  layout();
  requestAnimationFrame(frame);
});
window.addEventListener('resize', layout);
