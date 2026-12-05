/**
 * Windmill sail sweep.
 *
 * Two full pages (dusk and dawn) are pre-rendered to offscreen canvases. On one click the
 * four cloth sails make a single revolution; a trailing wedge of the new page is revealed
 * behind each sail as it passes, so the old page's quarters are replaced in passing while
 * the canvas luffs, fills and sweeps across the frame. The mill tower, hub and sails are
 * drawn over both pages every frame.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const REVOLUTION_SECONDS = 1.3; // seconds for the one full turn
const EASE = 'power1.in'; // turn curve; still visibly sweeping in the middle frame
const TRAIL_BASE = 0.55; // wedge of new page trailing each sail, in quadrant units
const TRAIL_FINAL = 1.05; // wedges grow past a full quadrant at the end, closing the circle
const LUFF = 0.35; // cloth width factor while the canvas is still luffing
const SAIL_REST = -Math.PI / 4; // resting angle of the sail cross
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const button = document.querySelector('[data-go]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let unit = 1;
let hubX = 0;
let hubY = 0;
let sail = 1;
let R = 1;
let pageOld = null;
let pageNew = null;
const state = { r: 0 };
let dirty = true;
let pass = null;

const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (t) => {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
};

function sky(g, stops) {
  const gr = g.createLinearGradient(0, 0, 0, H * 0.82);
  stops.forEach(([p, c]) => gr.addColorStop(p, c));
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
}

function sun(g, x, y, r, core, halo) {
  const gr = g.createRadialGradient(x, y, r * 0.2, x, y, r * 4);
  gr.addColorStop(0, halo);
  gr.addColorStop(1, 'rgba(255, 200, 140, 0)');
  g.fillStyle = gr;
  g.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
  g.fillStyle = core;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function fence(g, y, color) {
  g.strokeStyle = color;
  g.lineWidth = 3 * unit;
  const step = 90 * unit;
  for (let x = 20 * unit; x < W; x += step) {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - 6 * unit, y + 46 * unit);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(0, y + 12 * unit);
  g.lineTo(W, y + 4 * unit);
  g.moveTo(0, y + 30 * unit);
  g.lineTo(W, y + 22 * unit);
  g.stroke();
}

function birds(g, color) {
  g.strokeStyle = color;
  g.lineWidth = 2 * unit;
  [[0.3, 0.18], [0.36, 0.15], [0.42, 0.19]].forEach(([fx, fy]) => {
    const x = W * fx;
    const y = H * fy;
    const s = 10 * unit;
    g.beginPath();
    g.moveTo(x - s, y);
    g.quadraticCurveTo(x - s * 0.5, y - s * 0.7, x, y);
    g.quadraticCurveTo(x + s * 0.5, y - s * 0.7, x + s, y);
    g.stroke();
  });
}

function textBlock(g, o) {
  const x = W * 0.07;
  const size = Math.min(92 * unit, W * 0.075);
  let y = H * 0.26;
  try {
    g.letterSpacing = `${3.5 * unit}px`;
  } catch (err) {
    /* older canvas: no letter spacing, fine */
  }
  g.fillStyle = o.accent;
  g.font = `600 ${13 * unit}px "Inter Var", sans-serif`;
  g.fillText(o.kicker.toUpperCase(), x, y);
  try {
    g.letterSpacing = '0px';
  } catch (err) {
    /* ignore */
  }
  y += size * 1.24;
  g.fillStyle = o.ink;
  g.font = `300 ${size}px "Mona Sans Var", "Inter Var", sans-serif`;
  g.fillText(o.h1a, x, y);
  y += size * 1.02;
  g.font = `italic 400 ${size * 0.94}px "Lora Var", Georgia, serif`;
  g.fillStyle = o.accent;
  g.fillText(o.h1b, x, y);
  y += size * 1.15;
  g.fillStyle = o.sub;
  g.font = `400 ${19 * unit}px "Inter Var", sans-serif`;
  o.lines.forEach((line) => {
    g.fillText(line, x, y);
    y += 30 * unit;
  });
}

function drawDusk(g) {
  sky(g, [[0, '#191b34'], [0.45, '#43304a'], [0.75, '#a75138'], [1, '#e08a4a']]);
  sun(g, W * 0.79, H * 0.66, 46 * unit, 'rgba(255, 196, 120, 0.95)', 'rgba(255, 160, 90, 0.4)');
  g.fillStyle = '#4b2c33';
  g.fillRect(0, H * 0.7, W, H * 0.3);
  g.fillStyle = '#331e28';
  g.beginPath();
  g.moveTo(0, H * 0.82);
  g.lineTo(W, H * 0.76);
  g.lineTo(W, H);
  g.lineTo(0, H);
  g.closePath();
  g.fill();
  fence(g, H * 0.76, 'rgba(24, 14, 20, 0.9)');
  birds(g, 'rgba(20, 14, 22, 0.8)');
  textBlock(g, {
    kicker: 'Molen ’t Avondland · est. 1888',
    h1a: 'Ground',
    h1b: 'at dusk',
    lines: ['The stones turn low and slow when the light', 'goes amber. Meal milled tonight, baked tomorrow.'],
    ink: '#f2e7d4',
    accent: '#ffb27a',
    sub: 'rgba(242, 231, 212, 0.82)',
  });
}

function drawDawn(g) {
  sky(g, [[0, '#8fb8d4'], [0.5, '#d8dfcb'], [1, '#f2e3ba']]);
  sun(g, W * 0.77, H * 0.34, 40 * unit, 'rgba(255, 244, 214, 0.95)', 'rgba(255, 240, 200, 0.5)');
  g.fillStyle = '#7d934e';
  g.fillRect(0, H * 0.7, W, H * 0.3);
  g.fillStyle = '#5d7a3c';
  g.beginPath();
  g.moveTo(0, H * 0.82);
  g.lineTo(W, H * 0.76);
  g.lineTo(W, H);
  g.lineTo(0, H);
  g.closePath();
  g.fill();
  fence(g, H * 0.76, 'rgba(58, 48, 26, 0.85)');
  birds(g, 'rgba(66, 58, 40, 0.7)');
  textBlock(g, {
    kicker: 'Molen ’t Morgenland · batch 0417',
    h1a: 'Stone at',
    h1b: 'first light',
    lines: ['First turn of the day: winter wheat, fresh cut,', 'the sails still cold from the river mist.'],
    ink: '#33301f',
    accent: '#b8451a',
    sub: 'rgba(51, 48, 31, 0.8)',
  });
}

function makePage(kind) {
  const off = document.createElement('canvas');
  off.width = canvas.width;
  off.height = canvas.height;
  const g = off.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.textBaseline = 'alphabetic';
  if (kind === 'dusk') drawDusk(g);
  else drawDawn(g);
  return off;
}

function drawTower(g) {
  const tw = 56 * unit;
  const bw = 150 * unit;
  const base = H * 0.9;
  g.fillStyle = '#1d1410';
  g.beginPath();
  g.moveTo(hubX - tw * 0.5, hubY + 12 * unit);
  g.lineTo(hubX + tw * 0.5, hubY + 12 * unit);
  g.lineTo(hubX + bw * 0.5, base);
  g.lineTo(hubX - bw * 0.5, base);
  g.closePath();
  g.fill();
  g.beginPath();
  g.ellipse(hubX, hubY + 10 * unit, tw * 0.8, 24 * unit, 0, Math.PI, 0);
  g.fill();
  g.fillStyle = '#0e0a08';
  g.beginPath();
  g.moveTo(hubX - 15 * unit, base);
  g.lineTo(hubX - 15 * unit, base - 46 * unit);
  g.arc(hubX, base - 46 * unit, 15 * unit, Math.PI, 0);
  g.lineTo(hubX + 15 * unit, base);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(255, 190, 120, 0.55)';
  g.fillRect(hubX + 22 * unit, base - 78 * unit, 16 * unit, 20 * unit);
}

function drawSails(g, rot, fill) {
  const fillEff = LUFF + (1 - LUFF) * fill;
  g.save();
  g.translate(hubX, hubY);
  g.rotate(rot + SAIL_REST);
  for (let i = 0; i < 4; i++) {
    g.save();
    g.rotate((i * Math.PI) / 2);
    g.fillStyle = '#33241a';
    g.fillRect(-6 * unit, -3.4 * unit, sail + 12 * unit, 6.8 * unit);
    const r0 = sail * 0.16;
    const w0 = sail * 0.3 * fillEff;
    const w1 = sail * 0.1 * fillEff;
    g.beginPath();
    g.moveTo(r0, -2 * unit);
    g.lineTo(r0, -w0);
    g.lineTo(sail, -w1);
    g.lineTo(sail, -2 * unit);
    g.closePath();
    g.fillStyle = 'rgba(238, 231, 214, 0.94)';
    g.fill();
    g.strokeStyle = 'rgba(70, 50, 32, 0.85)';
    g.lineWidth = 2 * unit;
    for (let k = 1; k < 9; k++) {
      const rr = r0 + ((sail - r0) * k) / 9;
      const ww = w0 + ((w1 - w0) * k) / 9;
      g.beginPath();
      g.moveTo(rr, -2 * unit);
      g.lineTo(rr, -ww);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(r0, -w0 * 0.45);
    g.lineTo(sail, -w1 * 0.45);
    g.moveTo(r0, -w0 * 0.75);
    g.lineTo(sail, -w1 * 0.75);
    g.stroke();
    g.restore();
  }
  g.restore();
  g.fillStyle = '#241a12';
  g.beginPath();
  g.arc(hubX, hubY, 15 * unit, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#6e5222';
  g.beginPath();
  g.arc(hubX, hubY, 5 * unit, 0, Math.PI * 2);
  g.fill();
}

function render() {
  ctx.drawImage(pageOld, 0, 0, W, H);
  const r = state.r;
  const grow = TRAIL_BASE * sstep(Math.min(1, r / 0.15)) + (TRAIL_FINAL - TRAIL_BASE) * sstep((r - 0.68) / 0.32);
  const delta = (Math.PI / 2) * grow;
  if (delta > 0.002) {
    const rot = r * Math.PI * 2;
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = rot + SAIL_REST + (i * Math.PI) / 2;
      ctx.moveTo(hubX, hubY);
      ctx.arc(hubX, hubY, R, a - delta, a);
      ctx.closePath();
    }
    ctx.clip();
    ctx.drawImage(pageNew, 0, 0, W, H);
    ctx.restore();
  }
  drawTower(ctx);
  const fill = r <= 0 ? 0 : Math.min(1, r / 0.32);
  drawSails(ctx, r * Math.PI * 2, fill);
  const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.45, W * 0.5, H * 0.5, R * 0.72);
  vig.addColorStop(0, 'rgba(10, 8, 8, 0)');
  vig.addColorStop(1, 'rgba(10, 8, 8, 0.32)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.55, Math.min(W / 1280, H / 720));
  hubX = W * 0.5;
  hubY = H * 0.4;
  sail = Math.min(W, H) * 0.54;
  R = Math.hypot(W, H);
  pageOld = makePage('dusk');
  pageNew = makePage('dawn');
  dirty = true;
}

layout();
document.fonts.ready.then(layout);
window.addEventListener('resize', layout);

function frame() {
  if (dirty) {
    render();
    dirty = false;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

button.addEventListener('click', () => {
  if (pass && pass.isActive()) return;
  const to = state.r > 0.5 ? 0 : 1;
  button.textContent = to === 1 ? 'Turn it again' : 'Turn the mill';
  pass = gsap.to(state, {
    r: to,
    duration: REVOLUTION_SECONDS,
    ease: EASE,
    onUpdate: () => {
      dirty = true;
    },
  });
});
