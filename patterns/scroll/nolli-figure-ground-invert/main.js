/**
 * Nolli figure-ground invert. A seeded, Nolli-style plan of Rome: a fabric of building
 * blocks around six plazas, with churches and a rotunda set into it. Scroll flips the
 * plan district by district - the ink drains out of the fabric into the ground, and each
 * church, portico and square opens white into the public void. The whole render is a
 * pure function of the scrubbed progress, so any scroll position is a settled state.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const DESIGN_W = 1280;
const DESIGN_H = 720;
const SEED = 1748;          // seed of the procedural street fabric
const FLIP_START = 0.07;    // progress where the first district inverts
const FLIP_SPAN = 0.13;     // progress width of one district inversion
const FLIP_GAP = 0.03;      // rest between one district and the next
const INK = '#28211a';      // building fabric before the flip
const PAPER = '#e8e1d1';    // ground before the flip
const FABRIC_FLIPPED = '#d7ccb4'; // building voids inside a flipped district
const OPEN = '#fbf5e6';     // opened public interior
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const countOut = document.querySelector('[data-count]');
const fill = document.querySelector('[data-fill]');

function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const smooth = (t) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

// The six plazas, in the order the inversion travels.
const PLAZAS = [
  { name: 'PIAZZA NAVONA', x: 415, y: 330, rx: 118, ry: 50, rot: -0.12, labelBelow: true },
  { name: 'PANTHEON', x: 688, y: 296, rx: 58, ry: 58, rot: 0, rotunda: true },
  { name: "CAMPO DE' FIORI", x: 906, y: 428, rx: 84, ry: 54, rot: 0.22 },
  { name: 'PIAZZA DEL POPOLO', x: 996, y: 128, rx: 100, ry: 58, rot: -0.1 },
  { name: 'PIAZZA DI SPAGNA', x: 252, y: 556, rx: 92, ry: 50, rot: 0.18 },
  { name: 'TRASTEVERE', x: 1008, y: 606, rx: 104, ry: 52, rot: 0.12 },
];

// Churches set into the fabric near a plaza; they face the plaza they belong to.
const CHURCHES = [
  { x: 322, y: 292, w: 30, l: 84 },
  { x: 868, y: 502, w: 27, l: 66 },
  { x: 1092, y: 122, w: 27, l: 62 },
  { x: 312, y: 616, w: 27, l: 64 },
];
CHURCHES.forEach((c) => {
  let d = 0;
  let best = Infinity;
  PLAZAS.forEach((q, i) => {
    const dd = (c.x - q.x) * (c.x - q.x) + (c.y - q.y) * (c.y - q.y);
    if (dd < best) { best = dd; d = i; }
  });
  c.d = d;
  c.rot = Math.atan2(PLAZAS[d].y - c.y, PLAZAS[d].x - c.x);
});

// The building fabric: a jittered grid of blocks threaded between the plazas.
const rand = mulberry(SEED);
const nearPlaza = (x, y, m) => PLAZAS.some((q) => {
  const cos = Math.cos(-q.rot);
  const sin = Math.sin(-q.rot);
  const dx = x - q.x;
  const dy = y - q.y;
  const u = (dx * cos - dy * sin) / (q.rx * m);
  const v = (dx * sin + dy * cos) / (q.ry * m);
  return u * u + v * v <= 1;
});
const nearPt = (x, y, px, py, r) => (x - px) * (x - px) + (y - py) * (y - py) < r * r;

const blocks = [];
for (let gy = -40; gy < 790; gy += 72) {
  for (let gx = -50; gx < 1340; gx += 76) {
    const x = gx + (rand() - 0.5) * 26;
    const y = gy + (rand() - 0.5) * 26;
    if (rand() < 0.17) continue; // a street, a void, a garden
    const w = 28 + rand() * 46;
    const h = 24 + rand() * 42;
    const rot = (rand() - 0.5) * 0.55;
    const cx = x + w / 2;
    const cy = y + h / 2;
    if (nearPlaza(cx, cy, 1.4)) continue;
    if (nearPt(cx, cy, PLAZAS[1].x, PLAZAS[1].y, 98)) continue; // rotunda clearance
    if (CHURCHES.some((c) => nearPt(cx, cy, c.x, c.y, 76))) continue;
    let d = 0;
    let best = Infinity;
    PLAZAS.forEach((q, i) => {
      const dd = (cx - q.x) * (cx - q.x) + (cy - q.y) * (cy - q.y);
      if (dd < best) { best = dd; d = i; }
    });
    const court = w > 50 && h > 44 && rand() < 0.7;
    blocks.push({
      x, y, w, h, rot, d, court,
      cw: w * 0.42, ch: h * 0.4,
      ccx: cx + (court ? w * 0.06 : 0),
      ccy: cy - (court ? h * 0.05 : 0),
    });
  }
}

// Each district's ground disc reaches far enough to cover every block assigned to it.
const districtR = PLAZAS.map((q, i) => {
  let r = 130;
  blocks.forEach((b) => {
    if (b.d !== i) return;
    const ex = Math.abs(Math.cos(b.rot)) * b.w / 2 + Math.abs(Math.sin(b.rot)) * b.h / 2;
    const ey = Math.abs(Math.sin(b.rot)) * b.w / 2 + Math.abs(Math.cos(b.rot)) * b.h / 2;
    r = Math.max(r, Math.hypot(b.x + b.w / 2 - q.x, b.y + b.h / 2 - q.y) + Math.max(ex, ey) + 48);
  });
  return r;
});

const winStart = (i) => FLIP_START + i * (FLIP_SPAN + FLIP_GAP);
const alphaOf = (i, p) => smooth((p - winStart(i)) / FLIP_SPAN);

// --- Stage sizing -----------------------------------------------------------------------------
let W = 1;
let H = 1;
let S = 1;
let OX = 0;
let OY = 0;
let DPR = 1;
function resize() {
  const box = stage.getBoundingClientRect();
  W = Math.max(1, box.width);
  H = Math.max(1, box.height);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  S = Math.max(W / DESIGN_W, H / DESIGN_H);
  OX = (W - DESIGN_W * S) / 2;
  OY = (H - DESIGN_H * S) / 2;
}

function drawRect(x, y, w, h, rot) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(rot);
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.restore();
}

function drawClosedChurch(c) {
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.rot);
  ctx.fillStyle = INK;
  ctx.fillRect(-c.l / 2, -c.w / 2, c.l, c.w);
  ctx.beginPath();
  ctx.arc(-c.l / 2, 0, c.w / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawOpenChurch(c, open) {
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.rot);
  const hx = c.l / 2;
  const hw = c.w / 2;
  ctx.globalAlpha = open;
  ctx.fillStyle = OPEN;
  ctx.beginPath();
  ctx.moveTo(hx, -hw);
  ctx.lineTo(-hx, -hw);
  ctx.arc(-hx, 0, hw, -Math.PI / 2, Math.PI / 2, true);
  ctx.lineTo(hx, hw);
  ctx.closePath();
  ctx.fill();
  // the atrium slab and its colonnade carry the white out toward the plaza
  ctx.fillRect(hx + 4, -hw * 1.18, 20, hw * 2.36);
  ctx.fillStyle = INK;
  for (let k = -1.5; k <= 1.5; k++) {
    ctx.beginPath();
    ctx.arc(hx + 14, k * hw * 0.52, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPlaza(i, p) {
  const q = PLAZAS[i];
  const a = alphaOf(i, p);
  if (q.rotunda) {
    const open = Math.max(0, (a - 0.5) * 2);
    ctx.save();
    ctx.translate(q.x, q.y);
    if (open <= 0) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(0, 0, q.rx, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalAlpha = open;
      ctx.fillStyle = FABRIC_FLIPPED; // the rotunda wall reads as flipped fabric
      ctx.beginPath();
      ctx.arc(0, 0, q.rx, 0, Math.PI * 2);
      ctx.arc(0, 0, q.rx - 14, 0, Math.PI * 2, true);
      ctx.fill();
      ctx.fillStyle = OPEN;
      ctx.beginPath();
      ctx.arc(0, 0, q.rx - 14, 0, Math.PI * 2);
      ctx.fill();
      // portico opening north into the void
      ctx.fillRect(-30, -(q.rx + 40), 60, 27);
      ctx.fillStyle = INK;
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.arc(k * 12, -(q.rx + 40) + 7, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    return;
  }
  const open = Math.max(0, (a - 0.5) * 2);
  if (open <= 0) return;
  ctx.save();
  ctx.translate(q.x, q.y);
  ctx.rotate(q.rot);
  ctx.globalAlpha = open;
  ctx.fillStyle = OPEN;
  ctx.beginPath();
  ctx.ellipse(0, 0, q.rx, q.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// --- Render, a pure function of the scrubbed progress -----------------------------------------
const state = { p: 0 };

function render() {
  const p = state.p;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.setTransform(DPR * S, 0, 0, DPR * S, DPR * OX, DPR * OY);

  // ink ground floods in district by district
  for (let i = 0; i < PLAZAS.length; i++) {
    const a = alphaOf(i, p);
    if (a <= 0) continue;
    ctx.globalAlpha = a;
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(PLAZAS[i].x, PLAZAS[i].y, districtR[i], 0, Math.PI * 2);
    ctx.fill();
  }

  // fabric: ink mass before the flip, paper void after it
  for (const b of blocks) {
    const a = alphaOf(b.d, p);
    const flipped = a > 0.5;
    ctx.globalAlpha = 1;
    ctx.fillStyle = flipped ? FABRIC_FLIPPED : INK;
    drawRect(b.x, b.y, b.w, b.h, b.rot);
    if (b.court) {
      ctx.fillStyle = flipped ? INK : PAPER;
      drawRect(b.ccx - b.cw / 2, b.ccy - b.ch / 2, b.cw, b.ch, b.rot);
    }
  }

  for (const c of CHURCHES) {
    const a = alphaOf(c.d, p);
    const open = Math.max(0, (a - 0.5) * 2);
    if (open <= 0) drawClosedChurch(c);
    else drawOpenChurch(c, open);
  }

  for (let i = 0; i < PLAZAS.length; i++) drawPlaza(i, p);

  // plaza names letter onto the inked ground as each district opens
  ctx.globalAlpha = 1;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
  ctx.font = '600 13px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < PLAZAS.length; i++) {
    const a = alphaOf(i, p);
    if (a < 0.65) continue;
    const q = PLAZAS[i];
    const ly = q.rotunda || q.labelBelow ? q.y + q.ry + 28 : q.y - q.ry - 20;
    ctx.globalAlpha = Math.min(1, (a - 0.65) * 4);
    ctx.fillStyle = 'rgba(40, 33, 26, 0.6)';
    ctx.fillText(q.name, q.x + 1, ly + 1);
    ctx.fillStyle = '#efe7d2';
    ctx.fillText(q.name, q.x, ly);
  }
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.globalAlpha = 1;

  let opened = 0;
  for (let i = 0; i < PLAZAS.length; i++) if (alphaOf(i, p) >= 0.5) opened++;
  readout.textContent = String(Math.round(p * 100)).padStart(3, '0');
  countOut.textContent = opened + ' of ' + PLAZAS.length + ' plazas opened';
  fill.style.transform = 'scaleX(' + p + ')';
}

resize();
render();

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1,
  },
});
timeline.to(state, { p: 1, onUpdate: render }, 0);

window.addEventListener('resize', () => {
  resize();
  render();
});
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => render());
