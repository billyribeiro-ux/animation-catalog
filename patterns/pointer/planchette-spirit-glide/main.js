/**
 * Planchette on a spirit board. A three-legged, pencil-tipped planchette glides after the
 * pointer with a soft spring, tracing graphite through its aperture and lighting the letters
 * it crosses. At rest it slowly circles the letter beneath it; lift off (pointer leaves) and
 * the circled message stays on the sheet. A candle at the left edge flickers over everything.
 */

// --- Tunables ----------------------------------------------------------------------------
const FOLLOW_K = 26; // spring stiffness pulling the planchette to the pointer
const FOLLOW_D = 6.5; // spring damping
const CIRCLE_R = 30; // px radius of the idle circle around a resting letter
const CIRCLE_PERIOD = 2.6; // seconds per idle revolution
const LIT_RADIUS = 44; // px in which the aperture lights a letter
const TRACE_INK = 'rgba(64,57,48,0.6)'; // graphite
// -----------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let sw = 0;
let sh = 0;
let sx = 0;
let sy = 0;
let bg = null;
let vig = null;
let sheet = null;
let trace = null;
let traceCtx = null;
let glowSprite = null;
let litSprite = null;

const glyphs = []; // { ch, x, y, size, lit }
const pointer = { x: 0, y: 0, has: false, last: -1e3 };
const plan = { x: 0, y: 0, vx: 0, vy: 0, ang: -Math.PI / 2, lift: 0 };
let rest = { x: 0, y: 0 };
let circleT = 0;
let prevAp = null;
let ready = false;

const smooth = (p) => p * p * (3 - 2 * p);

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  sw = W * 0.82;
  sh = H * 0.71;
  sx = (W - sw) / 2;
  sy = H * 0.215;

  bg = document.createElement('canvas');
  bg.width = canvas.width;
  bg.height = canvas.height;
  const b = bg.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);
  b.fillStyle = '#100a07';
  b.fillRect(0, 0, W, H);
  let g = b.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.45, Math.max(W, H) * 0.7);
  g.addColorStop(0, 'rgba(64,44,26,0.4)');
  g.addColorStop(1, 'rgba(16,10,7,0)');
  b.fillStyle = g;
  b.fillRect(0, 0, W, H);

  vig = document.createElement('canvas');
  vig.width = canvas.width;
  vig.height = canvas.height;
  const v = vig.getContext('2d');
  v.setTransform(DPR, 0, 0, DPR, 0, 0);
  g = v.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.35, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
  g.addColorStop(0, 'rgba(5,3,2,0)');
  g.addColorStop(1, 'rgba(5,3,2,0.6)');
  v.fillStyle = g;
  v.fillRect(0, 0, W, H);

  glowSprite = document.createElement('canvas');
  glowSprite.width = glowSprite.height = 320;
  const gl = glowSprite.getContext('2d');
  g = gl.createRadialGradient(160, 160, 0, 160, 160, 160);
  g.addColorStop(0, 'rgba(255,166,70,0.32)');
  g.addColorStop(0.5, 'rgba(255,140,50,0.12)');
  g.addColorStop(1, 'rgba(255,140,50,0)');
  gl.fillStyle = g;
  gl.fillRect(0, 0, 320, 320);

  litSprite = document.createElement('canvas');
  litSprite.width = litSprite.height = 160;
  const ls = litSprite.getContext('2d');
  g = ls.createRadialGradient(80, 80, 0, 80, 80, 80);
  g.addColorStop(0, 'rgba(232,114,46,0.55)');
  g.addColorStop(1, 'rgba(232,114,46,0)');
  ls.fillStyle = g;
  ls.fillRect(0, 0, 160, 160);

  trace = document.createElement('canvas');
  trace.width = Math.round(sw * DPR);
  trace.height = Math.round(sh * DPR);
  traceCtx = trace.getContext('2d');
  traceCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  traceCtx.lineCap = 'round';
  traceCtx.lineJoin = 'round';
}

function buildSheet() {
  sheet = document.createElement('canvas');
  sheet.width = Math.round(sw * DPR);
  sheet.height = Math.round(sh * DPR);
  const s = sheet.getContext('2d');
  s.setTransform(DPR, 0, 0, DPR, 0, 0);
  glyphs.length = 0;

  // Aged parchment.
  let g = s.createLinearGradient(0, 0, 0, sh);
  g.addColorStop(0, '#efe4c9');
  g.addColorStop(0.6, '#e4d5ae');
  g.addColorStop(1, '#d3bf97');
  s.beginPath();
  s.roundRect(0, 0, sw, sh, 16);
  s.fillStyle = g;
  s.fill();
  let seed = 23;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 20; i++) {
    const fx = rnd() * sw;
    const fy = rnd() * sh;
    const fr = 8 + rnd() * 34;
    const fg = s.createRadialGradient(fx, fy, 0, fx, fy, fr);
    fg.addColorStop(0, `rgba(140,100,55,${0.04 + rnd() * 0.06})`);
    fg.addColorStop(1, 'rgba(140,100,55,0)');
    s.fillStyle = fg;
    s.beginPath();
    s.arc(fx, fy, fr, 0, 7);
    s.fill();
  }
  // Double keyline border.
  s.strokeStyle = 'rgba(107,81,51,0.55)';
  s.lineWidth = 1.5;
  s.beginPath();
  s.roundRect(13, 13, sw - 26, sh - 26, 12);
  s.stroke();
  s.lineWidth = 0.8;
  s.beginPath();
  s.roundRect(20, 20, sw - 40, sh - 40, 9);
  s.stroke();
  // Corner crescents.
  s.fillStyle = 'rgba(107,81,51,0.6)';
  for (const [cx0, cy0] of [[34, 34], [sw - 34, 34], [34, sh - 34], [sw - 34, sh - 34]]) {
    s.beginPath();
    s.arc(cx0, cy0, 7, 0, 7);
    s.arc(cx0 + 3, cy0 - 2, 6, 0, 7, true);
    s.fill();
  }

  const serif = (px) => `600 ${Math.round(px)}px "Lora Var", Georgia, serif`;
  const ink = 'rgba(67,51,31,0.9)';
  const put = (ch, x, y, px) => {
    s.font = serif(px);
    s.textAlign = 'center';
    s.textBaseline = 'middle';
    s.fillStyle = ink;
    s.fillText(ch, x, y);
    glyphs.push({ ch, x, y, size: px, lit: 0 });
  };
  // Equal arc-length spacing along a quadratic bow.
  const bow = (str, p0, p1, p2, px) => {
    const pts = [];
    for (let i = 0; i <= 64; i++) {
      const t = i / 64;
      pts.push({ x: (1 - t) * (1 - t) * p0.x + 2 * (1 - t) * t * p1.x + t * t * p2.x, y: (1 - t) * (1 - t) * p0.y + 2 * (1 - t) * t * p1.y + t * t * p2.y });
    }
    const lens = [0];
    for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    const total = lens[lens.length - 1];
    for (let i = 0; i < str.length; i++) {
      const target = (total * (i + 0.5)) / str.length;
      let k = 1;
      while (lens[k] < target) k++;
      const f = (target - lens[k - 1]) / (lens[k] - lens[k - 1] || 1);
      put(str[i], pts[k - 1].x + (pts[k].x - pts[k - 1].x) * f, pts[k - 1].y + (pts[k].y - pts[k - 1].y) * f, px);
    }
  };
  const P = (fx, fy) => ({ x: fx * sw, y: fy * sh });

  // Title between YES and NO.
  s.font = `500 ${Math.round(sw * 0.016)}px "Lora Var", Georgia, serif`;
  s.textAlign = 'center';
  s.textBaseline = 'middle';
  s.fillStyle = 'rgba(107,81,51,0.8)';
  s.fillText('T H E   T A L K I N G   B O A R D', sw * 0.5, sh * 0.075);
  put('Y', sw * 0.1, sh * 0.14, sw * 0.04);
  put('E', sw * 0.17, sh * 0.11, sw * 0.04);
  put('S', sw * 0.24, sh * 0.14, sw * 0.04);
  put('N', sw * 0.76, sh * 0.14, sw * 0.04);
  put('O', sw * 0.83, sh * 0.11, sw * 0.04);
  put('*', sw * 0.31, sh * 0.1, sw * 0.02);
  put('*', sw * 0.69, sh * 0.1, sw * 0.02);
  bow('ABCDEFGHIJKLM', P(0.14, 0.4), P(0.5, 0.16), P(0.86, 0.4), sw * 0.033);
  bow('NOPQRSTUVWXYZ', P(0.14, 0.64), P(0.5, 0.4), P(0.86, 0.64), sw * 0.033);
  bow('1234567890', P(0.26, 0.82), P(0.5, 0.64), P(0.74, 0.82), sw * 0.03);
  put('G', sw * 0.42, sh * 0.92, sw * 0.026);
  put('O', sw * 0.46, sh * 0.92, sw * 0.026);
  put('O', sw * 0.5, sh * 0.92, sw * 0.026);
  put('D', sw * 0.54, sh * 0.92, sw * 0.026);
  put('B', sw * 0.58, sh * 0.92, sw * 0.026);
  put('Y', sw * 0.62, sh * 0.92, sw * 0.026);
  put('E', sw * 0.66, sh * 0.92, sw * 0.026);
}

function aperture() {
  const u = (sw * 0.135) / 110;
  return { x: plan.x + 8 * u * Math.sin(plan.ang), y: plan.y - 8 * u * Math.cos(plan.ang) };
}

function strokeTrace(a, b2) {
  traceCtx.strokeStyle = TRACE_INK;
  traceCtx.lineWidth = 3.2;
  traceCtx.beginPath();
  traceCtx.moveTo(a.x, a.y);
  traceCtx.lineTo(b2.x, b2.y);
  traceCtx.stroke();
  const dx = b2.x - a.x;
  const dy = b2.y - a.y;
  const d = Math.hypot(dx, dy) || 1;
  traceCtx.strokeStyle = 'rgba(64,57,48,0.25)';
  traceCtx.lineWidth = 1.3;
  traceCtx.beginPath();
  traceCtx.moveTo(a.x - (dy / d) * 1.3, a.y + (dx / d) * 1.3);
  traceCtx.lineTo(b2.x - (dy / d) * 1.3, b2.y + (dx / d) * 1.3);
  traceCtx.stroke();
}

function drawPlanchette(t) {
  const u = (sw * 0.135) / 110;
  const bob = Math.sin(t * 2.2) * 2.5;
  const y = plan.y + bob - plan.lift * 18;
  // Shadow.
  ctx.beginPath();
  ctx.ellipse(plan.x + 10, plan.y + 16, 74 * u * 0.9, 26 * u * 0.9, 0, 0, 7);
  ctx.fillStyle = `rgba(18,11,6,${0.34 - plan.lift * 0.16})`;
  ctx.fill();
  ctx.save();
  ctx.translate(plan.x, y);
  ctx.rotate(plan.ang + Math.sin(t * 3) * 0.04);
  ctx.scale(u * (1 + plan.lift * 0.03), u * (1 + plan.lift * 0.03));
  // Pencil legs peeking from under the body.
  ctx.fillStyle = '#caa06a';
  ctx.strokeStyle = 'rgba(60,40,20,0.6)';
  ctx.lineWidth = 1;
  for (const [lx, ly, la] of [[-40, 44, -0.5], [40, 44, 0.5], [0, 58, 0]]) {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(la);
    ctx.beginPath();
    ctx.roundRect(-3.5, 0, 7, 24, 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-3.5, 24);
    ctx.lineTo(0, 33);
    ctx.lineTo(3.5, 24);
    ctx.closePath();
    ctx.fillStyle = '#2c2c2e';
    ctx.fill();
    ctx.restore();
  }
  // Body with a true aperture hole (evenodd), so sheet and trace show through.
  const body = new Path2D();
  body.moveTo(0, -78);
  body.bezierCurveTo(30, -70, 52, -38, 54, -6);
  body.bezierCurveTo(55, 22, 40, 44, 20, 52);
  body.lineTo(-20, 52);
  body.bezierCurveTo(-40, 44, -55, 22, -54, -6);
  body.bezierCurveTo(-52, -38, -30, -70, 0, -78);
  body.closePath();
  body.moveTo(24, -6);
  body.arc(0, -6, 24, 0, 7, true);
  const wg = ctx.createLinearGradient(-54, 0, 54, 0);
  wg.addColorStop(0, '#5a4430');
  wg.addColorStop(0.5, '#43301e');
  wg.addColorStop(1, '#2b1d11');
  ctx.fillStyle = wg;
  ctx.fill(body, 'evenodd');
  ctx.strokeStyle = 'rgba(240,205,150,0.22)';
  ctx.lineWidth = 2;
  ctx.stroke(body);
  // Brass ring around the aperture and three screws.
  ctx.beginPath();
  ctx.arc(0, -6, 26, 0, 7);
  ctx.strokeStyle = 'rgba(169,133,63,0.95)';
  ctx.lineWidth = 4.5;
  ctx.stroke();
  ctx.fillStyle = '#a9853f';
  for (const [scx, scy] of [[-38, 30], [38, 30], [0, 44]]) {
    ctx.beginPath();
    ctx.arc(scx, scy, 5, 0, 7);
    ctx.fill();
    ctx.fillStyle = 'rgba(40,26,12,0.8)';
    ctx.beginPath();
    ctx.arc(scx, scy, 1.8, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#a9853f';
  }
  ctx.restore();
}

function drawCandle(t) {
  const cx0 = W * 0.045;
  const cy0 = H * 0.84;
  const flick = 0.82 + 0.18 * (0.5 + 0.5 * Math.sin(t * 9) * Math.sin(t * 4.3 + 1.7) + 0.25 * Math.sin(t * 23.7));
  const gr = 300 + 60 * flick;
  ctx.globalAlpha = 0.5 + 0.3 * flick;
  ctx.drawImage(glowSprite, cx0 - gr / 2, cy0 - 60 - gr / 2, gr, gr);
  ctx.globalAlpha = 1;
  // Stick.
  ctx.fillStyle = '#e7dbc2';
  ctx.beginPath();
  ctx.roundRect(cx0 - 8, cy0 - 62, 16, 74, 4);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx0 - 4, cy0 - 40, 3, 9, 0.2, 0, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fill();
  // Brass dish.
  ctx.beginPath();
  ctx.ellipse(cx0, cy0 + 14, 30, 9, 0, 0, 7);
  ctx.fillStyle = '#8a6a34';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx0, cy0 + 12, 22, 6, 0, 0, 7);
  ctx.fillStyle = '#b08d4a';
  ctx.fill();
  // Flame with a wobble and a thread of smoke.
  const sway = Math.sin(t * 7) * 2 + Math.sin(t * 13.7) * 1.2;
  ctx.strokeStyle = 'rgba(200,200,200,0.10)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx0 + sway * 0.3, cy0 - 68);
  ctx.quadraticCurveTo(cx0 + sway, cy0 - 92, cx0 - sway * 1.4, cy0 - 116);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx0, cy0 - 62);
  ctx.bezierCurveTo(cx0 - 9, cy0 - 74, cx0 - 6 + sway, cy0 - 92, cx0 + sway * 0.6, cy0 - 96);
  ctx.bezierCurveTo(cx0 + 6 + sway, cy0 - 92, cx0 + 9, cy0 - 74, cx0, cy0 - 62);
  ctx.fillStyle = 'rgba(255,157,61,0.95)';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx0, cy0 - 64);
  ctx.bezierCurveTo(cx0 - 4, cy0 - 72, cx0 - 2 + sway * 0.5, cy0 - 82, cx0 + sway * 0.4, cy0 - 85);
  ctx.bezierCurveTo(cx0 + 3 + sway * 0.5, cy0 - 82, cx0 + 4, cy0 - 72, cx0, cy0 - 64);
  ctx.fillStyle = 'rgba(255,232,176,0.95)';
  ctx.fill();
}

function draw(now) {
  const t = now / 1000;
  const dt = Math.min(0.05, (now - (draw.prev || now)) / 1000);
  draw.prev = now;

  // Spring toward the pointer; when it rests, circle the letter beneath instead.
  let tx;
  let ty;
  if (t - pointer.last > 0.5 || !pointer.has) {
    circleT += dt;
    tx = rest.x + Math.cos(circleT * ((Math.PI * 2) / CIRCLE_PERIOD)) * CIRCLE_R;
    ty = rest.y + Math.sin(circleT * ((Math.PI * 2) / CIRCLE_PERIOD)) * CIRCLE_R * 0.85;
  } else {
    circleT = 0;
    tx = pointer.x;
    ty = pointer.y;
  }
  plan.vx += ((tx - plan.x) * FOLLOW_K - plan.vx * FOLLOW_D) * dt;
  plan.vy += ((ty - plan.y) * FOLLOW_K - plan.vy * FOLLOW_D) * dt;
  plan.x += plan.vx * dt;
  plan.y += plan.vy * dt;
  const speed = Math.hypot(plan.vx, plan.vy);
  if (speed > 40) {
    const target = Math.atan2(plan.vy, plan.vx) + Math.PI / 2;
    let d = target - plan.ang;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    plan.ang += d * Math.min(1, dt * 5);
  }

  // Graphite through the aperture, clipped to the sheet.
  const ap = aperture();
  const lx = ap.x - sx;
  const ly = ap.y - sy;
  const onSheet = lx > 8 && lx < sw - 8 && ly > 8 && ly < sh - 8;
  if (onSheet && !plan.lift) {
    if (prevAp && Math.hypot(lx - prevAp.x, ly - prevAp.y) > 1.2) strokeTrace(prevAp, { x: lx, y: ly });
    prevAp = { x: lx, y: ly };
    for (const gl of glyphs) {
      if (Math.hypot(gl.x - lx, gl.y - ly) < LIT_RADIUS) gl.lit = Math.min(1, gl.lit + dt * 6);
    }
  }

  ctx.drawImage(bg, 0, 0, W, H);
  ctx.drawImage(sheet, sx, sy, sw, sh);
  // Lit letters, with a soft ember halo behind each.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const gl of glyphs) {
    if (gl.lit < 0.02) continue;
    const a = gl.lit * (0.8 + 0.2 * Math.sin(t * 2 + gl.x * 0.01));
    const px = gl.x + sx;
    const py = gl.y + sy;
    ctx.globalAlpha = a * 0.7;
    ctx.drawImage(litSprite, px - 60, py - 60, 120, 120);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#b34a17';
    ctx.font = `600 ${Math.round(gl.size)}px "Lora Var", Georgia, serif`;
    ctx.fillText(gl.ch, px, py);
    ctx.globalAlpha = 1;
  }
  ctx.drawImage(trace, sx, sy, sw, sh);
  drawCandle(t);
  drawPlanchette(t);
  ctx.drawImage(vig, 0, 0, W, H);
}

window.addEventListener('pointermove', (e2) => {
  pointer.x = e2.clientX;
  pointer.y = e2.clientY;
  pointer.has = true;
  pointer.last = performance.now() / 1000;
  rest = { x: pointer.x, y: pointer.y };
});
hero.addEventListener('pointerleave', () => {
  plan.lift = 1;
});
hero.addEventListener('pointerenter', () => {
  plan.lift = 0;
});

window.addEventListener('resize', () => {
  layout();
  buildSheet();
  prevAp = null;
});

async function init() {
  await document.fonts.load('600 40px "Lora Var"');
  await document.fonts.ready;
  layout();
  buildSheet();
  rest = { x: sx + sw * 0.2, y: sy + sh * 0.24 };
  plan.x = rest.x;
  plan.y = rest.y;
  circleT = Math.PI * 0.8;
  ready = true;
  draw(performance.now());
}
init();
function frame(now) {
  if (ready) draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
