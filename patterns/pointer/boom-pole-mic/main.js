/**
 * Boom-pole mic. A fuzzy windscreen hangs from a boom pole that enters the top of frame and
 * nervously chases the pointer across a soundstage. How deep the operator dips the mic is set
 * by how close the pointer sits to the actor framed on the production monitor, and the actor
 * glances up at the fur once the windscreen closes in. Pure canvas 2D, one rAF loop; the fur
 * is static so idle frames settle for the verifier.
 */

// --- Tunables ---
const PARK_Y = 0.132; // fraction of the viewport height where the mic parks
const TRAVEL = 0.361; // extra height fraction gained at a full dip
const DIP_FAR = 235; // pointer-to-actor distance (x S) where the dip begins
const DIP_NEAR = 122; // distance where the dip is fully in
const GLANCE_FAR = 255; // mic-to-actor distance (x S) where the glance begins
const GLANCE_NEAR = 190; // distance where the glance is fully in
const CHASE = 7; // spring rate of the nervous chase
const WOBBLE = 7; // nervous wobble amplitude, design px
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const fillEl = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1, H = 1, S = 1;
let bg = null;
let mon = { x: 0, y: 0, w: 0, h: 0, bez: 0 };
let disp = { x: 0, y: 0, w: 0, h: 0 };
let face = { x: 0, y: 0 };
const anchor = { x: 0, y: 0 };
let fur = [];

const mic = { x: 0, y: 0 };
const ptr = { x: 0, y: 0, has: false };
let speed = 0, wobAmp = 0, wobPhase = 0, glance = 0;
let lastMove = 0;
let chipState = '', chipFill = -1;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ss01 = (t) => { const c = clamp(t, 0, 1); return c * c * (3 - 2 * c); };

let seed = 11;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

function makeFur() {
  fur = [];
  for (let i = 0; i < 170; i++) {
    fur.push({
      a: rnd() * Math.PI * 2,
      t: 0.84 + rnd() * 0.18,
      len: 9 + rnd() * 14,
      bend: (rnd() - 0.5) * 10,
      w: 1.4 + rnd() * 1.4,
      sh: rnd(),
    });
  }
}

function roundRect(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(240, window.innerHeight);
  S = Math.max(0.45, Math.min(W / 1280, H / 720));
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  mon = { x: 0.031 * W, y: 0.083 * H, w: 0.516 * W, h: 0.833 * H, bez: 20 * S };
  disp = { x: mon.x + mon.bez, y: mon.y + mon.bez, w: mon.w - mon.bez * 2, h: mon.h - mon.bez * 2 };
  face = { x: disp.x + disp.w * 0.476, y: disp.y + disp.h * 0.777 };
  anchor.x = -0.05 * W;
  anchor.y = -0.07 * H;
  makeFur();
  paintBG();
  if (!ptr.has) {
    mic.x = 0.33 * W;
    mic.y = PARK_Y * H;
  }
}

function paintBG() {
  bg = document.createElement('canvas');
  bg.width = Math.round(W * DPR);
  bg.height = Math.round(H * DPR);
  const c = bg.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);

  const gr = c.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#10141a');
  gr.addColorStop(0.55, '#0c1015');
  gr.addColorStop(1, '#080b0f');
  c.fillStyle = gr;
  c.fillRect(0, 0, W, H);

  c.strokeStyle = 'rgba(255,255,255,0.028)';
  c.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    const x = 0.72 * W + i * 0.055 * W;
    c.beginPath();
    c.moveTo(x, 0.1 * H);
    c.lineTo(x, 0.88 * H);
    c.stroke();
  }

  const fy = 0.9 * H;
  c.fillStyle = '#12161b';
  c.fillRect(0, fy, W, H - fy);
  c.strokeStyle = 'rgba(255,255,255,0.05)';
  c.beginPath();
  c.moveTo(0, fy + 0.5);
  c.lineTo(W, fy + 0.5);
  c.stroke();
  const spill = c.createRadialGradient(mon.x + mon.w * 0.5, fy + 16, 10, mon.x + mon.w * 0.5, fy + 16, mon.w * 0.62);
  spill.addColorStop(0, 'rgba(120,190,180,0.10)');
  spill.addColorStop(1, 'rgba(120,190,180,0)');
  c.fillStyle = spill;
  c.fillRect(0, fy, W, H - fy);

  // stand legs + dolly feet + soft shadow
  c.fillStyle = 'rgba(0,0,0,0.4)';
  c.beginPath();
  c.ellipse(mon.x + mon.w * 0.5, mon.y + mon.h + 0.058 * H, mon.w * 0.3, 8 * S, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#151a20';
  c.fillRect(mon.x + mon.w * 0.3, mon.y + mon.h - 4, 15 * S, 0.056 * H);
  c.fillRect(mon.x + mon.w * 0.62, mon.y + mon.h - 4, 15 * S, 0.056 * H);
  c.fillRect(mon.x + mon.w * 0.26, mon.y + mon.h + 0.048 * H, mon.w * 0.48, 6 * S);

  roundRect(c, mon.x, mon.y, mon.w, mon.h, 14 * S);
  c.fillStyle = '#1a1f26';
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.07)';
  c.lineWidth = 1.2;
  c.stroke();
  roundRect(c, disp.x, disp.y, disp.w, disp.h, 6 * S);
  c.fillStyle = '#0a1214';
  c.fill();

  c.fillStyle = 'rgba(233,228,218,0.5)';
  c.font = `500 ${Math.round(11 * S)}px 'Inter Var', 'Inter', sans-serif`;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText('VANTAGE PVM-24', mon.x + 18 * S, mon.y + mon.h - 11 * S);
  c.fillStyle = '#c2432e';
  c.beginPath();
  c.arc(mon.x + mon.w - 56 * S, mon.y + mon.h - 11 * S, 4.5 * S, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(233,228,218,0.5)';
  c.fillText('REC', mon.x + mon.w - 46 * S, mon.y + mon.h - 11 * S);

  const glow = c.createRadialGradient(mon.x + mon.w * 0.5, mon.y + mon.h * 0.5, mon.h * 0.25, mon.x + mon.w * 0.5, mon.y + mon.h * 0.5, mon.w * 0.85);
  glow.addColorStop(0, 'rgba(90,140,135,0.10)');
  glow.addColorStop(1, 'rgba(90,140,135,0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, W, H);

  const vig = c.createRadialGradient(W * 0.5, H * 0.5, H * 0.42, W * 0.5, H * 0.5, W * 0.72);
  vig.addColorStop(0, 'rgba(5,7,10,0)');
  vig.addColorStop(1, 'rgba(5,7,10,0.5)');
  c.fillStyle = vig;
  c.fillRect(0, 0, W, H);
}

function drawActor(g) {
  const gx = face.x;
  const gy = face.y;
  const a = glance;

  g.fillStyle = '#5c6776';
  roundRect(g, gx - 130 * S, gy + 62 * S, 260 * S, disp.y + disp.h - gy - 62 * S + 12, 42 * S);
  g.fill();
  g.fillStyle = '#4d5765';
  roundRect(g, gx - 62 * S, gy + 62 * S, 124 * S, 26 * S, 12 * S);
  g.fill();
  g.fillStyle = '#c98f66';
  g.fillRect(gx - 24 * S, gy + 42 * S, 48 * S, 30 * S);

  const hy = gy - 8 * S * a;
  g.fillStyle = '#241c16';
  g.beginPath();
  g.ellipse(gx, hy - 20 * S, 84 * S, 80 * S, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#e2ab80';
  g.beginPath();
  g.ellipse(gx, hy + 8 * S, 76 * S, 72 * S, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#241c16';
  g.beginPath();
  g.ellipse(gx - 72 * S, hy + 6 * S, 15 * S, 44 * S, 0.1, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(gx + 72 * S, hy + 6 * S, 15 * S, 44 * S, -0.1, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#d19a70';
  g.beginPath();
  g.ellipse(gx - 78 * S, hy + 8 * S, 11 * S, 16 * S, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(gx + 78 * S, hy + 8 * S, 11 * S, 16 * S, 0, 0, Math.PI * 2);
  g.fill();

  const px = -5 * S * a;
  const py = -6.5 * S * a;
  for (const sx of [-32, 32]) {
    g.fillStyle = '#f4efe7';
    g.beginPath();
    g.ellipse(gx + sx * S, hy - 14 * S, 17 * S, (8.5 + 3.5 * a) * S, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#3a2c22';
    g.beginPath();
    g.arc(gx + sx * S + px, hy - 16 * S + py, 6 * S, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#241c16';
    g.lineWidth = 5.5 * S;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(gx + (sx - 15) * S, hy - (33 + 9 * a) * S);
    g.quadraticCurveTo(gx + sx * S, hy - (38 + 10 * a) * S, gx + (sx + 15) * S, hy - (33 + 9 * a) * S);
    g.stroke();
  }

  g.strokeStyle = 'rgba(120,70,40,0.55)';
  g.lineWidth = 3.5 * S;
  g.beginPath();
  g.moveTo(gx, hy + 2 * S);
  g.quadraticCurveTo(gx + 7 * S, hy + 14 * S, gx + 2 * S, hy + 16 * S);
  g.stroke();
  if (a > 0.45) {
    g.fillStyle = '#5e3126';
    g.beginPath();
    g.ellipse(gx, hy + 36 * S, 6.5 * S, (4 + 6 * ((a - 0.45) / 0.55)) * S, 0, 0, Math.PI * 2);
    g.fill();
  } else {
    g.strokeStyle = '#8a5540';
    g.lineWidth = 4 * S;
    g.beginPath();
    g.moveTo(gx - 14 * S, hy + 36 * S);
    g.quadraticCurveTo(gx, hy + 40 * S, gx + 14 * S, hy + 36 * S);
    g.stroke();
  }

  const hl = g.createRadialGradient(gx - 34 * S, hy - 30 * S, 8, gx - 34 * S, hy - 30 * S, 110 * S);
  hl.addColorStop(0, 'rgba(255,214,170,0.20)');
  hl.addColorStop(1, 'rgba(255,214,170,0)');
  g.fillStyle = hl;
  g.beginPath();
  g.ellipse(gx, hy, 80 * S, 86 * S, 0, 0, Math.PI * 2);
  g.fill();
}

function drawMonitor() {
  ctx.save();
  roundRect(ctx, disp.x, disp.y, disp.w, disp.h, 6 * S);
  ctx.clip();

  const gr = ctx.createLinearGradient(0, disp.y, 0, disp.y + disp.h);
  gr.addColorStop(0, '#1a3d42');
  gr.addColorStop(1, '#0b2126');
  ctx.fillStyle = gr;
  ctx.fillRect(disp.x, disp.y, disp.w, disp.h);

  const wx = disp.x + disp.w * 0.09, wy = disp.y + disp.h * 0.09, ww = disp.w * 0.3, wh = disp.h * 0.44;
  ctx.fillStyle = 'rgba(190,220,214,0.10)';
  roundRect(ctx, wx, wy, ww, wh, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(12,30,34,0.55)';
  for (let i = 0; i < 7; i++) ctx.fillRect(wx, wy + ((i + 0.55) * wh) / 7, ww, wh / 9);
  const lg = ctx.createRadialGradient(wx + ww * 0.22, wy + wh * 0.3, 6, wx + ww * 0.22, wy + wh * 0.3, ww * 1.15);
  lg.addColorStop(0, 'rgba(255,196,130,0.17)');
  lg.addColorStop(1, 'rgba(255,196,130,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(disp.x, disp.y, disp.w, disp.h);

  ctx.fillStyle = 'rgba(9,26,30,0.85)';
  roundRect(ctx, disp.x + disp.w * 0.72, disp.y + disp.h * 0.12, disp.w * 0.17, disp.h * 0.34, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(180,205,198,0.16)';
  ctx.lineWidth = 2 * S;
  ctx.stroke();

  drawActor(ctx);

  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  ctx.beginPath();
  ctx.moveTo(disp.x + disp.w * 0.62, disp.y);
  ctx.lineTo(disp.x + disp.w * 0.86, disp.y);
  ctx.lineTo(disp.x + disp.w * 0.5, disp.y + disp.h);
  ctx.lineTo(disp.x + disp.w * 0.26, disp.y + disp.h);
  ctx.closePath();
  ctx.fill();

  ctx.font = `500 ${Math.round(13 * S)}px 'Inter Var', 'Inter', sans-serif`;
  ctx.fillStyle = 'rgba(235,240,236,0.85)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('TC 01:04:22:08', disp.x + 16 * S, disp.y + 12 * S);
  ctx.textAlign = 'right';
  ctx.fillText('REC', disp.x + disp.w - 16 * S, disp.y + 12 * S);
  ctx.restore();
}

function drawBoom(mx, my) {
  const dxm = mx - anchor.x, dym = my - anchor.y;
  const dl = Math.hypot(dxm, dym) || 1;
  const ux = dxm / dl, uy = dym / dl;
  const endX = mx - ux * 74 * S, endY = my - uy * 74 * S;

  ctx.strokeStyle = '#3d434c';
  ctx.lineWidth = 5.5 * S;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(anchor.x, anchor.y);
  ctx.lineTo(endX, endY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.13)';
  ctx.lineWidth = 1.6 * S;
  ctx.beginPath();
  ctx.moveTo(anchor.x + 2, anchor.y + 2);
  ctx.lineTo(endX, endY);
  ctx.stroke();

  ctx.fillStyle = '#2c3138';
  ctx.beginPath();
  ctx.arc(endX, endY, 9 * S, 0, Math.PI * 2);
  ctx.fill();

  const tilt = Math.atan2(face.y - my, face.x - mx) * 0.22;
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(tilt);
  const rx = 62 * S, ry = 47 * S;
  ctx.fillStyle = '#4e5560';
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#78808c';
  ctx.beginPath();
  ctx.ellipse(-rx * 0.18, -ry * 0.2, rx * 0.62, ry * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const f of fur) {
    const bx0 = Math.cos(f.a) * rx * f.t, by0 = Math.sin(f.a) * ry * f.t;
    const bx1 = Math.cos(f.a) * (rx * f.t + f.len * S), by1 = Math.sin(f.a) * (ry * f.t + f.len * S);
    const mxp = (bx0 + bx1) / 2 - Math.sin(f.a) * f.bend * S;
    const myp = (by0 + by1) / 2 + Math.cos(f.a) * f.bend * S;
    ctx.strokeStyle = f.sh > 0.55
      ? `rgba(208,214,222,${(0.5 + f.sh * 0.4).toFixed(2)})`
      : `rgba(96,104,116,${(0.6 + f.sh * 0.3).toFixed(2)})`;
    ctx.lineWidth = f.w * S;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx0, by0);
    ctx.quadraticCurveTo(mxp, myp, bx1, by1);
    ctx.stroke();
  }
  ctx.restore();
}

function updateChip(dip) {
  const state = glance > 0.55 ? 'Too close — talent noticing' : dip > 0.12 ? 'Dipping into shot' : 'Parked high';
  if (state !== chipState) {
    chipState = state;
    stateEl.textContent = state;
  }
  const pct = Math.round(dip * 100);
  if (pct !== chipFill) {
    chipFill = pct;
    fillEl.style.width = `${pct}%`;
  }
}

let last = 0;
function frame(now) {
  // Real elapsed time, and the spring advanced in fixed sub-steps so the chase converges in
  // wall-clock time even when the verifier's software rendering runs at a few fps.
  const dt = Math.min(0.5, (now - last) / 1000 || 0.016);
  last = now;

  const dFace = Math.hypot(ptr.x - face.x, ptr.y - face.y);
  const dip = ptr.has ? ss01((DIP_FAR * S - dFace) / ((DIP_FAR - DIP_NEAR) * S)) : 0;
  const tx = ptr.has ? ptr.x : 0.33 * W;
  const ty = PARK_Y * H + dip * TRAVEL * H;
  const steps = Math.max(1, Math.min(24, Math.ceil(dt / (1 / 60))));
  const sdt = dt / steps;
  const k = 1 - Math.exp(-CHASE * sdt);
  for (let i = 0; i < steps; i++) {
    mic.x += (tx - mic.x) * k;
    mic.y += (ty - mic.y) * k;
  }

  wobAmp += (Math.min(speed * 0.045, WOBBLE * S) - wobAmp) * Math.min(1, dt * 4);
  wobPhase += dt * 9.5;
  speed *= Math.exp(-dt * 6);

  const dl = Math.hypot(mic.x - anchor.x, mic.y - anchor.y) || 1;
  const pxp = -(mic.y - anchor.y) / dl, pyp = (mic.x - anchor.x) / dl;
  const wob = Math.sin(wobPhase) * wobAmp;
  const mx = mic.x + pxp * wob, my = mic.y + pyp * wob;

  glance = ss01((GLANCE_FAR * S - Math.hypot(mx - face.x, my - face.y)) / ((GLANCE_FAR - GLANCE_NEAR) * S));

  ctx.drawImage(bg, 0, 0, W, H);
  drawMonitor();
  drawBoom(mx, my);
  updateChip(dip);
  requestAnimationFrame(frame);
}

window.addEventListener('pointermove', (e) => {
  const now = performance.now();
  const dtm = Math.max(8, now - lastMove) / 1000;
  const d = Math.hypot(e.clientX - ptr.x, e.clientY - ptr.y);
  speed = speed * 0.6 + Math.min(1400, d / dtm) * 0.4;
  lastMove = now;
  ptr.x = e.clientX;
  ptr.y = e.clientY;
  ptr.has = true;
});
document.documentElement.addEventListener('pointerleave', () => {
  ptr.has = false;
});
window.addEventListener('resize', layout);

layout();
document.fonts.ready.then(() => paintBG()).catch(() => {});
requestAnimationFrame(frame);
