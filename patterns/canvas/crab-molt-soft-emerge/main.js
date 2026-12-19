/**
 * A blue crab molts behind the eelgrass. The whole scene is a pure function of
 * the clock: the old shell splits along the back seam, the soft pale crab backs
 * out of it, and the new shell hardens to blue. No state advances between frames.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CRACK = { t0: 0.25, t1: 0.5, part0: 0.45, part1: 0.95 }; // seam splits, halves gape
const EMERGE = { t0: 1.9, t1: 3.3 }; // the soft crab backs out
const ARC_UP = 105; // px it rises clear of the shell, at 720p
const HARDEN = { t0: 3.85, t1: 4.3 }; // colour sweep to blue
const RAISE = { t0: 4.0, t1: 4.45 }; // the claws come up
const SAND = 0.815; // sand line, fraction of height
const HUSK = { x: 0.545, y: 0.68 }; // old shell centre
const FINAL = { x: 0.815, y: 0.676 }; // where the soft crab stands
const CARAPACE = 168; // carapace half width in px at 720p
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1, H = 1, S = 1;
let waterGrad, glowGrad, sandGrad;
let bgBlades = [], fgBlades = [], motes = [], speckles = [];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const lerp = (a, b, u) => a + (b - a) * u;
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

const SOFT_RGB = { body: hex('#e4ddc7'), lo: hex('#c9c0a4'), edge: hex('#a89d7f'), leg: hex('#d6cdb2') };
const HARD_RGB = { body: hex('#3a6aa4'), lo: hex('#2b5387'), edge: hex('#1e3d64'), leg: hex('#38699e') };
const OLD = { body: '#8f815a', lo: '#6e6344', edge: '#4a4128', leg: '#7c7048' };

function crabColors(h) {
  const out = {};
  for (const k in SOFT_RGB) {
    const a = SOFT_RGB[k], b = HARD_RGB[k];
    out[k] = `rgb(${Math.round(lerp(a[0], b[0], h))},${Math.round(lerp(a[1], b[1], h))},${Math.round(lerp(a[2], b[2], h))})`;
  }
  out.tip = `rgba(196,67,46,${h.toFixed(2)})`;
  return out;
}

function layout() {
  W = Math.max(8, hero.clientWidth);
  H = Math.max(8, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  S = clamp(H / 720, 0.7, 1.3);

  waterGrad = ctx.createLinearGradient(0, 0, 0, H);
  waterGrad.addColorStop(0, '#0d332d');
  waterGrad.addColorStop(0.55, '#134639');
  waterGrad.addColorStop(1, '#0a2b24');
  glowGrad = ctx.createRadialGradient(0.84 * W, 0.05 * H, 0, 0.84 * W, 0.05 * H, 0.55 * W);
  glowGrad.addColorStop(0, 'rgba(150,200,158,0.22)');
  glowGrad.addColorStop(1, 'rgba(150,200,158,0)');
  sandGrad = ctx.createLinearGradient(0, SAND * H, 0, H);
  sandGrad.addColorStop(0, '#41503a');
  sandGrad.addColorStop(1, '#28331f');

  let seed = 23;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const bgCols = ['#153c2b', '#1a4a33', '#123527'];
  bgBlades = [];
  for (let i = 0; i < 26; i++) bgBlades.push({ x: (0.42 + rnd() * 0.52) * W, h: 0.1 + rnd() * 0.2, ph: rnd() * 6.28, amp: 6 + rnd() * 10, w: 3 + rnd() * 4, col: bgCols[i % 3] });
  fgBlades = [];
  for (let i = 0; i < 3; i++) fgBlades.push({ x: (0.03 + i * 0.012) * W, h: 0.3 + rnd() * 0.1, ph: rnd() * 6.28, amp: 9 + rnd() * 8, w: 5 + rnd() * 4, col: i % 2 ? '#2a6844' : '#357a50' });
  for (let i = 0; i < 3; i++) fgBlades.push({ x: (0.885 + i * 0.02) * W, h: 0.28 + rnd() * 0.12, ph: rnd() * 6.28, amp: 9 + rnd() * 8, w: 5 + rnd() * 4, col: i % 2 ? '#357a50' : '#2a6844' });
  motes = [];
  for (let i = 0; i < 12; i++) motes.push({ x: rnd() * W, y: rnd() * H, r: (1 + rnd() * 2) * S, a: 0.1 + rnd() * 0.16, sp: 8 + rnd() * 14 });
  speckles = [];
  for (let i = 0; i < 40; i++) speckles.push({ x: rnd() * W, y: (0.82 + rnd() * 0.17) * H, r: (0.8 + rnd() * 2) * S, a: 0.06 + rnd() * 0.14 });
}

function blade(b, t, col) {
  const by = SAND * H + 8 * S;
  const h = b.h * H;
  const sw = Math.sin(t * 0.7 + b.ph) * b.amp * S;
  const mx = b.x + sw * 0.25, my = by - h * 0.48;
  const w0 = b.w * S;
  ctx.beginPath();
  ctx.moveTo(b.x - w0, by);
  ctx.quadraticCurveTo(mx - w0 * 0.6, my, b.x + sw, by - h);
  ctx.quadraticCurveTo(mx + w0 * 0.6, my, b.x + w0, by);
  ctx.closePath();
  ctx.fillStyle = col;
  ctx.fill();
}

function carapacePath(cw, ch) {
  ctx.beginPath();
  ctx.moveTo(-cw, ch * 0.12);
  ctx.bezierCurveTo(-cw * 0.97, -ch * 0.52, -cw * 0.68, -ch * 0.9, -cw * 0.24, -ch * 0.97);
  ctx.bezierCurveTo(cw * 0.2, -ch * 1.02, cw * 0.68, -ch * 0.76, cw, -ch * 0.02);
  ctx.bezierCurveTo(cw * 0.95, ch * 0.5, cw * 0.48, ch * 0.84, 0, ch * 0.86);
  ctx.bezierCurveTo(-cw * 0.5, ch * 0.84, -cw * 0.94, ch * 0.58, -cw, ch * 0.12);
  ctx.closePath();
}

function legs(cw, ch, gy, C, wob, t, phase, far) {
  ctx.lineCap = 'round';
  if (far) ctx.globalAlpha = 0.6;
  for (let i = 0; i < 4; i++) {
    const hipX = cw * (0.06 + 0.18 * i), hipY = ch * 0.4;
    const w0 = Math.sin(t * 2.8 + i * 1.4 + phase) * wob;
    const kneeX = hipX + 16 * S + w0 * 30 * S, kneeY = hipY + (gy - hipY) * 0.36;
    const footX = kneeX + 12 * S + w0 * 50 * S;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(kneeX, kneeY);
    ctx.lineTo(footX, gy);
    ctx.lineWidth = 7 * S;
    ctx.strokeStyle = C.leg;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(kneeX, kneeY, 2.6 * S, 0, Math.PI * 2);
    ctx.fillStyle = C.edge;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function claw(cw, ch, C, raise, wob, far) {
  const sx = -cw * 0.72, sy = ch * 0.34;
  const ex = sx - 30 * S, ey = sy + 16 * S - raise * 60 * S;
  if (far) ctx.globalAlpha = 0.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.lineWidth = 12 * S;
  ctx.strokeStyle = C.leg;
  ctx.stroke();
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(-0.35 + raise * 0.95 + wob * 0.4);
  ctx.beginPath();
  ctx.moveTo(10 * S, -7 * S);
  ctx.quadraticCurveTo(-34 * S, -20 * S, -60 * S, -2 * S);
  ctx.quadraticCurveTo(-38 * S, 9 * S, 8 * S, 9 * S);
  ctx.closePath();
  ctx.fillStyle = C.body;
  ctx.fill();
  ctx.strokeStyle = C.edge;
  ctx.lineWidth = 1.6 * S;
  ctx.stroke();
  ctx.save();
  ctx.rotate(0.48 + raise * 0.3);
  ctx.beginPath();
  ctx.moveTo(8 * S, 4 * S);
  ctx.quadraticCurveTo(-28 * S, 16 * S, -50 * S, 10 * S);
  ctx.quadraticCurveTo(-24 * S, 20 * S, 6 * S, 12 * S);
  ctx.closePath();
  ctx.fillStyle = C.lo;
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(0, 0, 4.5 * S, 0, Math.PI * 2);
  ctx.fillStyle = C.edge;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-54 * S, 0, 5 * S, 0, Math.PI * 2);
  ctx.fillStyle = C.tip;
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function eyesFront(cw, ch, t, C, stub) {
  for (const o of [{ x: -0.52, y: -0.62, dx: -6, dy: -18 }, { x: -0.36, y: -0.72, dx: -2, dy: -22 }]) {
    const bx = o.x * cw, by = o.y * ch;
    const sway = Math.sin(t * 1.3 + o.x * 9) * 2 * S * (stub ? 0 : 1);
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + o.dx * S + sway, by + o.dy * S);
    ctx.lineWidth = 4.5 * S;
    ctx.strokeStyle = stub ? '#3a321f' : C.leg;
    ctx.stroke();
    if (!stub) {
      ctx.beginPath();
      ctx.ellipse(bx + o.dx * S + sway, by + o.dy * S, 11 * S, 8.5 * S, -0.3, 0, Math.PI * 2);
      ctx.fillStyle = '#22332c';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(bx + o.dx * S + sway - 2.5 * S, by + o.dy * S - 2.5 * S, 2.4 * S, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(230,240,232,0.7)';
      ctx.fill();
    }
  }
}

function antennae(cw, ch, t, C) {
  ctx.lineCap = 'round';
  for (const o of [{ y: -0.3, dy: -0.52 }, { y: -0.18, dy: -0.3 }]) {
    ctx.beginPath();
    ctx.moveTo(-cw * 0.8, ch * o.y);
    ctx.quadraticCurveTo(-cw * 1.08, ch * o.dy + Math.sin(t * 1.2 + o.y * 7) * 3 * S, -cw * 1.24, ch * (o.dy + 0.3));
    ctx.lineWidth = 2 * S;
    ctx.strokeStyle = C.edge;
    ctx.stroke();
  }
}

function drawSoftCrab(e, hard, raise, t) {
  const cw = CARAPACE * S, ch = 66 * S;
  const x = lerp(HUSK.x * W, FINAL.x * W, e);
  const y = lerp(HUSK.y * H, FINAL.y * H, e) - ARC_UP * S * Math.sin(Math.PI * e);
  const C = crabColors(hard);
  const wob = (1 - hard) * 0.05;
  ctx.save();
  ctx.translate(x, y);
  legs(cw, ch, SAND * H - y, C, wob, t, 1.4, true);
  claw(cw, ch, C, raise, wob, true);
  carapacePath(cw * 0.98, ch * 0.98);
  ctx.fillStyle = C.body;
  ctx.fill();
  ctx.save();
  carapacePath(cw * 0.98, ch * 0.98);
  ctx.clip();
  for (const m of [[-0.3, -0.25, 0.3], [0.15, -0.4, 0.24], [0.4, 0.05, 0.2], [-0.05, 0.3, 0.34]]) {
    ctx.beginPath();
    ctx.ellipse(m[0] * cw, m[1] * ch, m[2] * cw, m[2] * ch * 0.6, 0.4, 0, Math.PI * 2);
    ctx.fillStyle = hard > 0.5 ? 'rgba(122,170,215,0.4)' : 'rgba(255,252,238,0.5)';
    ctx.fill();
  }
  ctx.restore();
  carapacePath(cw * 0.98, ch * 0.98);
  ctx.strokeStyle = C.edge;
  ctx.lineWidth = 2 * S;
  ctx.stroke();
  legs(cw, ch, SAND * H - y, C, wob, t, 0, false);
  claw(cw, ch, C, raise, wob, false);
  eyesFront(cw, ch, t, C, false);
  antennae(cw, ch, t, C);
  ctx.restore();
}

function huskLegs(cw, ch, gy, droop, t) {
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const hipX = cw * (0.06 + 0.18 * i), hipY = ch * 0.4;
    const w0 = Math.sin(t * 1.8 + i * 1.3) * 0.05 * (1 - droop);
    const kneeX = hipX + 16 * S + w0 * 30 * S + droop * 8 * S;
    const kneeY = hipY + (gy - hipY) * 0.36 + droop * 10 * S;
    const footX = kneeX + 12 * S + w0 * 50 * S + droop * 20 * S;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(kneeX, kneeY);
    ctx.lineTo(footX, gy);
    ctx.lineWidth = 7 * S;
    ctx.strokeStyle = OLD.leg;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(kneeX, kneeY, 2.6 * S, 0, Math.PI * 2);
    ctx.fillStyle = '#5a5138';
    ctx.fill();
  }
}

function drawHusk(t, gap, tip, swap) {
  const cw = CARAPACE * S * 1.02, ch = 66 * S * 1.02;
  ctx.save();
  ctx.translate(HUSK.x * W, HUSK.y * H);
  ctx.rotate(tip);
  huskLegs(cw, ch, SAND * H - HUSK.y * H, swap, t);
  const raise = -0.2 * swap + (1 - swap) * Math.sin(t * 1.6) * 0.05;
  claw(cw, ch, { body: OLD.body, lo: OLD.lo, leg: OLD.leg, tip: 'rgba(0,0,0,0)' }, raise, 0, true);
  carapacePath(cw, ch);
  ctx.fillStyle = OLD.body;
  ctx.fill();
  ctx.save();
  carapacePath(cw, ch);
  ctx.clip();
  for (const m of [[-0.32, -0.2, 0.3], [0.2, -0.42, 0.26], [0.42, 0.1, 0.2], [-0.02, 0.34, 0.32]]) {
    ctx.beginPath();
    ctx.ellipse(m[0] * cw, m[1] * ch, m[2] * cw, m[2] * ch * 0.6, 0.4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(93,107,110,0.45)';
    ctx.fill();
  }
  ctx.restore();
  carapacePath(cw, ch);
  ctx.strokeStyle = OLD.edge;
  ctx.lineWidth = 2 * S;
  ctx.stroke();
  claw(cw, ch, { body: OLD.body, lo: OLD.lo, leg: OLD.leg, tip: 'rgba(0,0,0,0)' }, raise, 0, false);
  const f0 = { x: -cw * 0.34, y: -ch * 0.88 };
  const b0 = { x: cw * 0.52, y: -ch * 0.78 };
  if (gap > 0.5) {
    ctx.beginPath();
    ctx.moveTo(f0.x, f0.y);
    ctx.quadraticCurveTo(cw * 0.08, -ch * 1.04, b0.x, b0.y);
    ctx.quadraticCurveTo(cw * 0.05, -ch * 0.42, f0.x + gap * 0.3, f0.y + gap * 0.5);
    ctx.closePath();
    ctx.fillStyle = '#2e2517';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(f0.x, f0.y - gap * 0.5);
    ctx.quadraticCurveTo(cw * 0.08, -ch * 1.06 - gap * 0.6, b0.x, b0.y - gap * 0.35);
    ctx.strokeStyle = '#a89a6e';
    ctx.lineWidth = 3 * S;
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(f0.x, f0.y);
    ctx.quadraticCurveTo(cw * 0.08, -ch, b0.x, b0.y);
    ctx.strokeStyle = 'rgba(58,48,28,0.55)';
    ctx.lineWidth = 1.8 * S;
    ctx.stroke();
  }
  eyesFront(cw, ch, t, OLD, swap > 0.5);
  ctx.restore();
}

function drawShafts(t) {
  const drop = H * 0.46, drift = drop * 0.3;
  for (let i = 0; i < 3; i++) {
    const x0 = (0.58 + i * 0.15) * W;
    ctx.beginPath();
    ctx.moveTo(x0, -20);
    ctx.lineTo(x0 + 90 * S, -20);
    ctx.lineTo(x0 + 90 * S - drift, drop);
    ctx.lineTo(x0 - drift, drop);
    ctx.closePath();
    ctx.fillStyle = `rgba(190,230,200,${(0.05 + 0.025 * Math.sin(t * 0.4 + i * 1.7)).toFixed(3)})`;
    ctx.fill();
  }
}

function render(t) {
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 0, W, H);
  drawShafts(t);
  for (const m of motes) {
    const x = (m.x + t * m.sp * S) % W;
    const y = ((m.y - t * m.sp * 1.6 * S) % H + H) % H;
    ctx.beginPath();
    ctx.arc(x, y, m.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(210,236,220,${m.a.toFixed(3)})`;
    ctx.fill();
  }
  ctx.fillStyle = sandGrad;
  ctx.fillRect(0, SAND * H, W, H - SAND * H);
  for (const sp of speckles) {
    ctx.fillStyle = `rgba(16,26,14,${sp.a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const b of bgBlades) blade(b, t, b.col);
  ctx.beginPath();
  ctx.ellipse(HUSK.x * W + 120 * S, SAND * H + 8 * S, 250 * S, 16 * S, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(5,18,14,0.4)';
  ctx.fill();
  const gap = 16 * S * smooth(CRACK.part0, CRACK.part1, t);
  const swap = smooth(EMERGE.t0 + 0.05, EMERGE.t0 + 0.55, t);
  const e = t < EMERGE.t0 ? 0 : clamp((t - EMERGE.t0) / (EMERGE.t1 - EMERGE.t0), 0, 1);
  const hard = smooth(HARDEN.t0, HARDEN.t1, t);
  const raise = smooth(RAISE.t0, RAISE.t1, t);
  if (e > 0.02 && e < 0.75) drawSoftCrab(e, hard, raise, t);
  drawHusk(t, gap, gap * 0.006, swap);
  if (e >= 0.75) drawSoftCrab(e, hard, raise, t);
  for (const b of fgBlades) blade(b, t, b.col);
}

function stageText(t) {
  if (t < CRACK.t0) return 'shell intact';
  if (t < EMERGE.t0) return 'seam splits';
  if (t < EMERGE.t1) return 'backing out';
  if (t < HARDEN.t1) return 'shell hardening';
  return 'new shell hardened';
}

let t0 = null, ready = false;
document.fonts.ready.then(() => { ready = true; });

function frame(now) {
  if (ready && t0 === null) t0 = now;
  const t = t0 === null ? 0 : (now - t0) / 1000;
  render(t);
  const st = stageText(t);
  if (st !== readout.textContent) readout.textContent = st;
  requestAnimationFrame(frame);
}
new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
