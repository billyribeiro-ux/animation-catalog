/**
 * Analog VU meters. Programme material is synthesised as layered bursts; each needle
 * integrates it with first-order VU ballistics (a short lag, settling in about 300 ms),
 * the dB readout tracks the needle, and a red peak lamp latches when the needle crosses
 * the overload zone, holds, then decays. The static dial faces are pre-rendered once per
 * resize; the frame loop only draws needles, lamps and readouts.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TAU = 0.09;          // seconds, needle lag constant: smaller twitches, larger glides
const BURST_PERIOD = 2.4;  // seconds between programme bursts on one channel
const PEAK_LEVEL = 0.84;   // needle value that trips the peak lamp
const PEAK_HOLD = 2.6;     // seconds the lamp stays lit after a peak
const DB_MIN = -20;        // dB at the left end of the scale
const DB_MAX = 3;          // dB at the right end (the red zone starts at 0)
const SUBSTEP = 1 / 120;   // seconds between integration steps
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const TICKS = [-20, -10, -7, -5, -3, -1, 0, 1, 2, 3];
const START = (-138 * Math.PI) / 180; // needle angle at DB_MIN
const SWEEP = (96 * Math.PI) / 180;   // angle covered across the whole scale
const angleOf = (v) => START + SWEEP * v;
const fracOf = (db) => (db - DB_MIN) / (DB_MAX - DB_MIN);
const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const meters = [
  { label: 'L', name: 'TAPE · CH A', seed: 0.0, value: 0.3, lamp: 0, x: 0, y: 0, w: 0, h: 0 },
  { label: 'R', name: 'DECK · CH B', seed: 0.47, value: 0.3, lamp: 0, x: 0, y: 0, w: 0, h: 0 },
];

let W = 1;
let H = 1;
let faces = [null, null];
let glow = null;

// Programme level for one channel: a slow bed plus a burst with a fast attack and a
// decaying tail, with a little high-frequency ripple on top. A pure function of t.
function programme(t, seed) {
  const bed = 0.3 + 0.14 * Math.sin(t * 0.47 + seed * 2.3) + 0.09 * Math.sin(t * 1.33 + seed * 4.9);
  const n = Math.floor(t / BURST_PERIOD + seed * 0.61);
  const p = t / BURST_PERIOD + seed * 0.61 - n;
  const attack = Math.min(1, p / 0.07);
  const tail = Math.exp(-Math.max(0, p - 0.07) / 0.3);
  const ripple = 0.09 * Math.sin(t * 21.7 + seed * 7) + 0.06 * Math.sin(t * 9.1 + seed * 13);
  return Math.min(1.15, bed + (0.3 + 0.42 * hash(n)) * attack * tail + ripple);
}

function makeGlow(color) {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(48, 48, 2, 48, 48, 48);
  rg.addColorStop(0, color);
  rg.addColorStop(1, 'rgba(23, 18, 13, 0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 96, 96);
  return c;
}

function makeFace(m) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(m.w * DPR));
  c.height = Math.max(2, Math.round(m.h * DPR));
  const g = c.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const w = m.w;
  const h = m.h;

  g.beginPath();
  g.roundRect(0.5, 0.5, w - 1, h - 1, 16);
  g.fillStyle = '#231b13';
  g.fill();
  g.strokeStyle = '#8a6d3b';
  g.lineWidth = 1.5;
  g.stroke();

  g.beginPath();
  g.roundRect(9, 9, w - 18, h - 18, 10);
  g.fillStyle = '#f1e7d0';
  g.fill();
  g.strokeStyle = 'rgba(40, 30, 18, 0.4)';
  g.lineWidth = 1;
  g.stroke();

  const cx = w / 2;
  const cy = h * 0.88;
  const rArc = h * 0.6;

  g.beginPath();
  g.arc(cx, cy, rArc, angleOf(fracOf(0)), angleOf(1), false);
  g.strokeStyle = '#b8352a';
  g.lineWidth = 5;
  g.stroke();

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '500 10px "Inter Var"';
  for (const db of TICKS) {
    const a = angleOf(fracOf(db));
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    g.beginPath();
    g.moveTo(cx + ca * (rArc - 7), cy + sa * (rArc - 7));
    g.lineTo(cx + ca * (rArc + 7), cy + sa * (rArc + 7));
    g.strokeStyle = db >= 0 ? '#b8352a' : '#3d362b';
    g.lineWidth = db === 0 ? 2 : 1.2;
    g.stroke();
    g.fillStyle = db >= 0 ? '#b8352a' : '#5b5145';
    g.fillText(db > 0 ? '+' + db : String(db), cx + ca * (rArc + 19), cy + sa * (rArc + 19));
  }

  g.fillStyle = '#332b21';
  g.font = 'italic 600 24px "Lora Var"';
  g.fillText('VU', cx, cy - rArc * 0.42);
  g.font = '500 8px "Inter Var"';
  g.fillStyle = '#8a7d68';
  g.fillText('M O T I O N  A C O U S T I C S  ·  M O D E L  4', cx, h - 17);

  g.textAlign = 'left';
  g.fillStyle = '#2c2419';
  g.font = '700 20px "Mona Sans Var"';
  g.fillText(m.label, 26, 30);
  g.font = '500 8px "Inter Var"';
  g.fillStyle = '#8a7d68';
  g.fillText(m.name, 26, 44);

  g.beginPath();
  g.arc(w - 32, 32, 9, 0, Math.PI * 2);
  g.fillStyle = '#3a251f';
  g.fill();
  g.strokeStyle = '#8a6d3b';
  g.lineWidth = 1.5;
  g.stroke();
  g.textAlign = 'center';
  g.font = '600 8px "Inter Var"';
  g.fillStyle = '#8a7d68';
  g.fillText('PEAK', w - 32, 52);
  return c;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const mw = Math.max(230, Math.min(370, W * 0.26));
  const mh = mw * 0.8;
  const gap = Math.max(36, mw * 0.16);
  const cx = W > 900 ? W * 0.66 : W * 0.5;
  meters[0].x = cx - gap / 2 - mw;
  meters[1].x = cx + gap / 2;
  for (const m of meters) {
    m.w = mw;
    m.h = mh;
    m.y = H * 0.5 - mh * 0.58;
  }
  faces = meters.map(makeFace);
  glow = makeGlow('rgba(255, 168, 82, 0.5)');
}

function render() {
  ctx.clearRect(0, 0, W, H);
  const gw = Math.max(W, H) * 0.9;
  ctx.globalAlpha = 0.32;
  ctx.drawImage(glow, W * 0.66 - gw / 2, H * 0.5 - gw / 2, gw, gw);
  ctx.globalAlpha = 1;

  for (let i = 0; i < meters.length; i++) {
    const m = meters[i];
    ctx.drawImage(faces[i], m.x, m.y, m.w, m.h);
    const px = m.x + m.w / 2;
    const py = m.y + m.h * 0.88;
    const a = angleOf(Math.min(1.12, m.value));
    ctx.strokeStyle = '#191410';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px - Math.cos(a) * m.h * 0.09, py - Math.sin(a) * m.h * 0.09);
    ctx.lineTo(px + Math.cos(a) * m.h * 0.76, py + Math.sin(a) * m.h * 0.76);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, py, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#191410';
    ctx.fill();
    ctx.strokeStyle = '#8a6d3b';
    ctx.lineWidth = 2;
    ctx.stroke();

    const db = DB_MIN + Math.min(1, m.value) * (DB_MAX - DB_MIN);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '600 13px ui-monospace, Menlo, monospace';
    ctx.fillStyle = db >= 0 ? '#c8422f' : '#3d362b';
    ctx.fillText(db.toFixed(1) + ' dB', px, m.y + m.h * 0.72);

    const lx = m.x + m.w - 32;
    const ly = m.y + 32;
    if (m.lamp > 0.02) {
      ctx.globalAlpha = m.lamp * 0.85;
      ctx.drawImage(glow, lx - 30, ly - 30, 60, 60);
      ctx.globalAlpha = 1;
    }
    ctx.beginPath();
    ctx.arc(lx, ly, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = m.lamp > 0.12 ? '#ef4633' : '#4a2a22';
    ctx.fill();
  }
}

let last = null;
function frame(nowMs) {
  if (last === null) last = nowMs;
  let dt = Math.min(0.12, (nowMs - last) / 1000);
  last = nowMs;
  const t = nowMs / 1000;
  while (dt > 1e-4) {
    const s = Math.min(SUBSTEP, dt);
    for (const m of meters) {
      const target = programme(t, m.seed);
      m.value += (target - m.value) * (1 - Math.exp(-s / TAU));
      if (m.value > PEAK_LEVEL) m.lamp = 1;
      else m.lamp = Math.max(0, m.lamp - s / PEAK_HOLD);
    }
    dt -= s;
  }
  render();
  requestAnimationFrame(frame);
}

layout();
Promise.race([
  Promise.all([
    document.fonts.load('500 10px "Inter Var"'),
    document.fonts.load('italic 600 24px "Lora Var"'),
    document.fonts.load('700 20px "Mona Sans Var"'),
  ]),
  new Promise((resolve) => setTimeout(resolve, 900)),
]).then(() => {
  layout();
  requestAnimationFrame(frame);
});
