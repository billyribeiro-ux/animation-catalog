/**
 * Paramecium cilia glide — a darkfield canvas simulation. The ciliate rows across the
 * slide on a metachronal wave of cilia while food vacuoles drift through its cytoplasm;
 * it bumps a bubble of debris, tumbles in place, and rows away in reverse. Every frame is
 * a pure function of the clock, so the loop wraps without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 16; // seconds for the full out-and-back swim
const BODY_L = 350; // body length at unit scale
const BODY_W = 190; // body width at unit scale
const CILIA = 88; // cilia around the perimeter
const CIL_LEN = 30; // cilium length at unit scale
const WAVES = 3; // metachronal wave cycles along the body — broad, countable bands
const BEAT_HZ = 1.6; // beats per second (keeps the wave travelling at the old rate)
const TURN = 3.2; // seconds a reversal takes
// ----------------------------------------------------------------------------------------------

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (v) => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const chip = document.querySelector('[data-state]');
const copy = document.querySelector('.copy');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1;
let h = 1;
let u = 1;
let cy = 0;
let AX = 0;
let BX = 0;
let bx = 0;
let bg = null;
let lastLabel = '';

const MOTES = [];
const VAC = [];
const GRAN = [];
for (let i = 0; i < 26; i++) MOTES.push({ nx: Math.random(), ny: Math.random(), spd: 0.4 + Math.random(), r: 1.2 + Math.random() * 1.6 });
for (let i = 0; i < 6; i++) VAC.push({ or: 0.3 + Math.random() * 0.32, ph: Math.random(), spd: 0.05 + Math.random() * 0.08, r: 11 + Math.random() * 6 });
for (let i = 0; i < 46; i++) GRAN.push({ ux: (Math.random() * 2 - 1) * 0.85, uy: (Math.random() * 2 - 1) * 0.8, r: 1.2 + Math.random() * 1.5 });

function paintSlide() {
  const g = document.createElement('canvas');
  g.width = Math.ceil(w);
  g.height = Math.ceil(h);
  const c = g.getContext('2d');
  const rand = (() => {
    let s = 21;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  })();
  const base = c.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, '#07242b');
  base.addColorStop(1, '#0a3036');
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 22; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 60 + rand() * 110;
    const light = rand() < 0.45;
    const gr = c.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, light ? 'rgba(22, 96, 100, 0.18)' : 'rgba(4, 20, 24, 0.24)');
    gr.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = gr;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  const cone = c.createRadialGradient(w * 0.86, -h * 0.05, 0, w * 0.86, -h * 0.05, h * 1.2);
  cone.addColorStop(0, 'rgba(140, 220, 210, 0.11)');
  cone.addColorStop(1, 'rgba(140, 220, 210, 0)');
  c.fillStyle = cone;
  c.fillRect(0, 0, w, h);
  const vg = c.createRadialGradient(w * 0.5, h * 0.55, Math.min(w, h) * 0.3, w * 0.5, h * 0.55, Math.hypot(w, h) * 0.65);
  vg.addColorStop(0, 'rgba(3, 14, 17, 0)');
  vg.addColorStop(1, 'rgba(3, 14, 17, 0.62)');
  c.fillStyle = vg;
  c.fillRect(0, 0, w, h);
  return g;
}

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.min(1.3, Math.max(0.72, Math.min(w / 1280, h / 720)));
  cy = h * 0.6;
  const box = copy.getBoundingClientRect();
  AX = Math.min(box.right + 235 * u, w * 0.62);
  bx = w - 18 - 92 * u;
  BX = Math.max(AX + 70, bx - 215 * u);
  bg = paintSlide();
}

function headingAt(t) {
  if (t < 1.6) return Math.PI + Math.PI * ease((t + 1.6) / TURN);
  if (t < 5.6) return 0;
  if (t < 8.8) return Math.PI * ease((t - 5.6) / TURN);
  if (t < 14.4) return Math.PI;
  return Math.PI + Math.PI * ease((t - 14.4) / TURN);
}

function render(t) {
  const p2 = t / LOOP;
  const tri = 1 - Math.abs(1 - 2 * p2);
  const uu = clamp01((tri - 0.1) / 0.8);
  const q = uu * uu * (3 - 2 * uu);
  const x0 = AX + (BX - AX) * q;
  const y0 = cy + Math.sin(p2 * Math.PI * 4) * 10 * u - 6 * u + (q - 0.5) * 72 * u;
  // The view drifts closer as the ciliate nears the debris — a windowed push-in: fully home
  // through the mid-glide cilia close-up, released again before the reversal tumble.
  const zb = ease(clamp01((t - 2.7) / 1.2)) * ease(clamp01((5.9 - t) / 1.2));
  const zoom = 1 + 0.45 * zb;
  const x = x0 + (w * 0.5 - x0) * 0.45 * zb;
  const y = y0 + (h * 0.5 - y0) * 0.5 * zb;
  const rot = headingAt(t) - 0.26 * zb;
  const k = Math.max(
    Math.sin(Math.PI * clamp01((t - 5.6) / TURN)),
    Math.sin(Math.PI * clamp01(((t + 1.6) % LOOP) / TURN)) * 0.55
  );

  ctx.drawImage(bg, 0, 0, w, h);
  ctx.fillStyle = 'rgba(150, 207, 198, 0.4)';
  for (const m of MOTES) {
    const mx = ((m.nx + t * 0.0045 * m.spd) % 1) * w;
    const my = (0.18 + m.ny * 0.78) * h;
    ctx.beginPath();
    ctx.arc(mx, my, m.r * u, 0, Math.PI * 2);
    ctx.fill();
  }

  // The debris bubble it collides with.
  const bub = 92 * u;
  const byY = cy - 34 * u;
  ctx.fillStyle = 'rgba(140, 210, 205, 0.05)';
  ctx.beginPath();
  ctx.arc(bx, byY, bub, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150, 225, 215, 0.1)';
  ctx.lineWidth = 7 * u;
  ctx.beginPath();
  ctx.arc(bx, byY, bub * 1.06, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(150, 225, 215, 0.05)';
  ctx.lineWidth = 15 * u;
  ctx.beginPath();
  ctx.arc(bx, byY, bub * 1.16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(185, 235, 225, 0.3)';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.arc(bx, byY, bub, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(235, 252, 248, 0.55)';
  ctx.lineWidth = 3.5 * u;
  ctx.beginPath();
  ctx.arc(bx, byY, bub * 0.93, -Math.PI * 0.95, -Math.PI * 0.3);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(185, 235, 225, 0.16)';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.arc(bx, byY, bub * 0.9, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();

  // The ciliate: cilia first (their bases are hidden by the body fill), then the body.
  const rx = (BODY_L / 2) * u;
  const ry = (BODY_W / 2) * u;
  const cl = CIL_LEN * u;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(zoom * (1 - 0.18 * k), zoom * (1 + 0.12 * k));
  // Metachronal wave field: each cilium's length, sweep and ink follow its wave phase, so
  // long bright bristles swept toward the tail mark every crest while the troughs between
  // them are short dim tufts — broad countable bands of light travelling the slipper rim.
  ctx.lineCap = 'round';
  for (let i = 0; i < CILIA; i++) {
    const sI = i / CILIA;
    const ph = sI * Math.PI * 2;
    const bx0 = Math.cos(ph) * rx;
    const by0 = Math.sin(ph) * ry;
    let nx = Math.cos(ph) * ry;
    let ny = Math.sin(ph) * rx;
    const nl = Math.hypot(nx, ny);
    nx /= nl;
    ny /= nl;
    const tx = -ny;
    const ty = nx;
    const psi = Math.PI * 2 * (sI * WAVES - t * BEAT_HZ);
    const sw = Math.sin(psi);
    const crest = 0.5 + 0.5 * sw; // 1 on the travelling wave crest, 0 in the trough
    const lenF = 0.34 + 1.16 * crest; // crests throw long bristles, troughs stay tufts
    const sweep = -cl * 0.9 * crest * crest; // crests swept hard toward the tail (local -x)
    const tipx = bx0 + nx * cl * lenF + tx * cl * 0.16 * sw + sweep * 0.72;
    const tipy = by0 + ny * cl * lenF + ty * cl * 0.16 * sw + sweep * 0.28;
    const mxp = bx0 + nx * cl * lenF * 0.45 + tx * cl * 0.1 * sw + sweep * 0.22;
    const myp = by0 + ny * cl * lenF * 0.45 + ty * cl * 0.1 * sw + sweep * 0.08;
    ctx.strokeStyle = `rgba(198, 242, 231, ${0.14 + 0.82 * crest})`;
    ctx.lineWidth = (0.9 + 1.7 * crest) * u;
    ctx.beginPath();
    ctx.moveTo(bx0, by0);
    ctx.quadraticCurveTo(mxp, myp, tipx, tipy);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(12, 49, 56, 0.95)';
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(17, 68, 73, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.85, ry * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 220, 210, 0.1)';
  ctx.lineWidth = 14 * u;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(222, 250, 243, 0.85)';
  ctx.lineWidth = 2.5 * u;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  // A soft pool of light rides each crest along the rim as the metachronal wave travels.
  for (let ci = 0; ci < WAVES; ci++) {
    const sH = ((((0.25 + t * BEAT_HZ + ci) / WAVES) % 1) + 1) % 1;
    const phH = sH * Math.PI * 2;
    const hx = Math.cos(phH) * rx;
    const hy = Math.sin(phH) * ry;
    const glow = ctx.createRadialGradient(hx, hy, 0, hx, hy, 36 * u);
    glow.addColorStop(0, 'rgba(208, 247, 237, 0.4)');
    glow.addColorStop(1, 'rgba(208, 247, 237, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(hx, hy, 36 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(185, 232, 222, 0.38)';
  ctx.lineWidth = 3.2 * u;
  ctx.beginPath();
  ctx.moveTo(rx * 0.78, -ry * 0.06);
  ctx.quadraticCurveTo(rx * 0.36, -ry * 0.62, rx * 0.02, -ry * 0.34);
  ctx.stroke();
  ctx.fillStyle = 'rgba(205, 245, 235, 0.5)';
  ctx.beginPath();
  ctx.arc(rx * 0.82, ry * 0.02, 4.5 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(143, 201, 192, 0.3)';
  for (const g2 of GRAN) {
    ctx.beginPath();
    ctx.arc(g2.ux * rx * 0.8, g2.uy * ry * 0.8, g2.r * u, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const v of VAC) {
    const ang = Math.PI * 2 * (v.spd * t + v.ph);
    const vx = Math.cos(ang) * v.or * rx * 0.72;
    const vy = Math.sin(ang) * v.or * ry * 0.72;
    ctx.fillStyle = 'rgba(16, 64, 68, 0.85)';
    ctx.beginPath();
    ctx.arc(vx, vy, v.r * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(170, 225, 215, 0.5)';
    ctx.lineWidth = 1.4 * u;
    ctx.beginPath();
    ctx.arc(vx, vy, v.r * u, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(210, 245, 238, 0.4)';
    ctx.beginPath();
    ctx.arc(vx - v.r * u * 0.3, vy - v.r * u * 0.3, v.r * u * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  const pulse = 0.5 + 0.5 * Math.sin((Math.PI * 2 * t) / 2.4);
  ctx.strokeStyle = `rgba(190, 240, 230, ${0.3 + 0.25 * pulse})`;
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.arc(rx * 0.48, ry * 0.4, (12 + 3.2 * Math.sin((Math.PI * 2 * t) / 2.4)) * u, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  let label;
  if (k > 0.35) label = 'Contact · tumbling round';
  else if (Math.cos(rot) < -0.35) label = 'Reverse glide · ←';
  else label = 'Forward glide · →';
  if (label !== lastLabel) {
    chip.textContent = label;
    lastLabel = label;
  }
}

function frame(now) {
  render((now / 1000) % LOOP);
  requestAnimationFrame(frame);
}
new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
