/**
 * Chalk duster arc swap.
 *
 * Two boards are pre-rendered in chalk (yesterday's chemistry, today's physics). On one
 * click a felt duster sweeps two broad arcs across the blackboard; the swept area reveals
 * the board that was already written behind it, a chalk smear stays in the wake, and
 * backlit dust blooms along the arcs and hangs in the light until it settles.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_SECONDS = 1.3; // seconds for the two broad arcs
const DUSTER_R = 0.105; // duster radius, as a share of frame height
const DUST_LIFE = 0.62; // seconds a dust mote hangs, backlit
const DUST_PER_FRAME = 7; // motes spawned per frame while sweeping
const SMEAR_ALPHA = 0.055; // opacity of the chalk haze left in the wake
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const button = document.querySelector('[data-go]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let unit = 1;
let boardA = null;
let boardB = null;
let smear = null;
const state = { shown: 'a', u: 0, dust: [], sweeping: false };
let t0 = 0;
let dirty = true;

const chalkA = 'rgba(242, 240, 230, 0.92)';
const chalkDim = 'rgba(242, 240, 230, 0.55)';
const chalkFaint = 'rgba(242, 240, 230, 0.28)';

function base(g) {
  g.fillStyle = '#22312a';
  g.fillRect(0, 0, W, H);
  const grain = 0.05;
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * W;
    const y = Math.random() * H;
    const rw = 30 + Math.random() * 130;
    const rh = 10 + Math.random() * 36;
    g.fillStyle = `rgba(214, 214, 204, ${(Math.random() * grain).toFixed(3)})`;
    g.beginPath();
    g.ellipse(x, y, rw, rh, Math.random() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  // half-erased ghosts of older lessons
  g.fillStyle = 'rgba(230, 228, 216, 0.07)';
  g.font = `italic 400 ${54 * unit}px "Lora Var", Georgia, serif`;
  g.fillText('never fully gone', W * 0.3, H * 0.86);
}

function underline(g, x, y, w, color, width) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(x, y);
  const seg = w / 5;
  for (let i = 0; i < 5; i++) {
    g.quadraticCurveTo(x + seg * (i + 0.5), y + (i % 2 ? -4 : 4) * unit, x + seg * (i + 1), y + (i % 2 ? 1 : -1) * unit);
  }
  g.stroke();
}

function boardChemistry(g) {
  base(g);
  const x = W * 0.09;
  let y = H * 0.2;
  g.fillStyle = chalkDim;
  g.font = `500 ${15 * unit}px "Inter Var", sans-serif`;
  g.fillText('R O O M   2 1 4   ·   C H E M I S T R Y', x, y);
  y += 88 * unit;
  g.fillStyle = chalkA;
  g.font = `italic 400 ${Math.min(84 * unit, W * 0.066)}px "Lora Var", Georgia, serif`;
  g.fillText('Stoichiometry,', x, y);
  y += Math.min(84 * unit, W * 0.066) * 1.06;
  g.fillText('day one', x + 40 * unit, y);
  underline(g, x + 20 * unit, y + 22 * unit, 320 * unit, chalkFaint, 3);
  // the hexagon, drawn in chalk
  const hx = W * 0.68;
  const hy = H * 0.6;
  const hr = Math.min(W, H) * 0.14;
  g.strokeStyle = chalkA;
  g.lineWidth = 4 * unit;
  g.beginPath();
  for (let i = 0; i <= 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6;
    const px = hx + Math.cos(a) * hr;
    const py = hy + Math.sin(a) * hr;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.stroke();
  g.strokeStyle = chalkDim;
  g.lineWidth = 2.5 * unit;
  g.beginPath();
  g.arc(hx, hy, hr * 0.55, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = chalkDim;
  g.font = `400 ${22 * unit}px "Inter Var", sans-serif`;
  g.fillText('2 H₂ + O₂ → 2 H₂O', W * 0.6, H * 0.3);
  const ly = H * 0.87;
  g.strokeStyle = chalkFaint;
  g.lineWidth = 3 * unit;
  [0.09, 0.2, 0.31].forEach((fx, i) => {
    g.beginPath();
    g.moveTo(W * fx, ly + i * 26 * unit);
    g.lineTo(W * fx + 180 * unit - i * 30 * unit, ly + i * 26 * unit);
    g.stroke();
  });
}

function boardPhysics(g) {
  base(g);
  const x = W * 0.09;
  let y = H * 0.2;
  g.fillStyle = chalkDim;
  g.font = `500 ${15 * unit}px "Inter Var", sans-serif`;
  g.fillText('R O O M   2 1 4   ·   P H Y S I C S', x, y);
  y += 88 * unit;
  g.fillStyle = chalkA;
  g.font = `italic 400 ${Math.min(84 * unit, W * 0.066)}px "Lora Var", Georgia, serif`;
  g.fillText('Waves &', x, y);
  y += Math.min(84 * unit, W * 0.066) * 1.06;
  g.fillText('light', x + 40 * unit, y);
  underline(g, x + 20 * unit, y + 22 * unit, 240 * unit, chalkFaint, 3);
  // the sine trace
  g.strokeStyle = chalkA;
  g.lineWidth = 4.5 * unit;
  g.beginPath();
  const sy = H * 0.66;
  for (let px = 0; px <= W * 0.84; px += 6) {
    const t = px / (W * 0.84);
    const py = sy - Math.sin(t * Math.PI * 3.2) * H * 0.1 * (0.4 + 0.6 * Math.min(1, t * 3));
    if (px === 0) g.moveTo(W * 0.08 + px, py);
    else g.lineTo(W * 0.08 + px, py);
  }
  g.stroke();
  // arrowhead
  g.fillStyle = chalkA;
  g.beginPath();
  const ax = W * 0.08 + W * 0.84;
  g.moveTo(ax + 16 * unit, sy - Math.sin(3.2 * Math.PI) * H * 0.1);
  g.lineTo(ax - 14 * unit, sy - 12 * unit);
  g.lineTo(ax - 14 * unit, sy + 12 * unit);
  g.closePath();
  g.fill();
  g.fillStyle = chalkDim;
  g.font = `400 ${24 * unit}px "Inter Var", sans-serif`;
  g.fillText('y = A · sin(kx − ωt)', W * 0.6, H * 0.36);
  const ly = H * 0.88;
  g.strokeStyle = chalkFaint;
  g.lineWidth = 3 * unit;
  [0.55, 0.66].forEach((fx, i) => {
    g.beginPath();
    g.moveTo(W * fx, ly + i * 26 * unit);
    g.lineTo(W * fx + 150 * unit, ly + i * 26 * unit);
    g.stroke();
  });
}

function makeBoard(kind) {
  const off = document.createElement('canvas');
  off.width = canvas.width;
  off.height = canvas.height;
  const g = off.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.textBaseline = 'alphabetic';
  if (kind === 'a') boardChemistry(g);
  else boardPhysics(g);
  return off;
}

function makeSmear() {
  const off = document.createElement('canvas');
  off.width = canvas.width;
  off.height = canvas.height;
  const g = off.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  return off;
}

// the sweep path: two broad arcs across the board
function pathPoint(u) {
  const arc = u < 0.5 ? 0 : 1;
  const t = arc === 0 ? u / 0.5 : (u - 0.5) / 0.5;
  const e = t * t * (3 - 2 * t);
  let x0, y0, cx, cy, x1, y1;
  if (arc === 0) {
    x0 = W * 1.14;
    y0 = H * 0.3;
    cx = W * 0.5;
    cy = H * 0.1;
    x1 = -W * 0.14;
    y1 = H * 0.44;
  } else {
    x0 = -W * 0.14;
    y0 = H * 0.5;
    cx = W * 0.5;
    cy = H * 0.86;
    x1 = W * 1.14;
    y1 = H * 0.6;
  }
  const a = 1 - e;
  return {
    x: a * a * x0 + 2 * a * e * cx + e * e * x1,
    y: a * a * y0 + 2 * a * e * cy + e * e * y1,
    dx: 2 * a * (cx - x0) + 2 * e * (x1 - cx),
    dy: 2 * a * (cy - y0) + 2 * e * (y1 - cy),
  };
}

function drawFrame() {
  const target = state.shown === 'a' ? boardB : boardA;
  const current = state.shown === 'a' ? boardA : boardB;
  ctx.drawImage(current, 0, 0, W, H);
  if (state.u > 0.001) {
    const R0 = H * DUSTER_R;
    ctx.save();
    ctx.beginPath();
    const steps = Math.max(8, Math.floor(90 * state.u));
    for (let i = 0; i <= steps; i++) {
      const p = pathPoint((i / steps) * state.u);
      ctx.moveTo(p.x + R0 * 1.08, p.y);
      ctx.arc(p.x, p.y, R0 * 1.08, 0, Math.PI * 2);
    }
    ctx.clip();
    ctx.drawImage(target, 0, 0, W, H);
    ctx.restore();
    ctx.drawImage(smear, 0, 0, W, H);
  }
  // light shafts, backlit
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const sh = ctx.createLinearGradient(W * 0.1, 0, W * 0.75, H);
  sh.addColorStop(0, 'rgba(255, 246, 220, 0.10)');
  sh.addColorStop(0.5, 'rgba(255, 246, 220, 0.03)');
  sh.addColorStop(1, 'rgba(255, 246, 220, 0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.moveTo(W * 0.18, 0);
  ctx.lineTo(W * 0.5, 0);
  ctx.lineTo(W * 0.95, H);
  ctx.lineTo(W * 0.45, H);
  ctx.closePath();
  ctx.fill();
  // dust
  for (const d of state.dust) {
    const age = d.age;
    const k = 1 - age / d.life;
    ctx.fillStyle = `rgba(244, 240, 224, ${(k * d.a).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  drawBoardWood();
  if (state.sweeping || state.u > 0 || state.u < 1) drawDuster();
}

function drawBoardWood() {
  const f = 26 * unit;
  const g = ctx;
  g.fillStyle = '#4a3421';
  g.fillRect(0, 0, W, f);
  g.fillRect(0, H - f, W, f);
  g.fillRect(0, 0, f, H);
  g.fillRect(W - f, 0, f, H);
  g.fillStyle = 'rgba(255, 226, 180, 0.14)';
  g.fillRect(0, f - 3 * unit, W, 2.5 * unit);
  g.fillRect(0, H - f, W, 2.5 * unit);
  // chalk tray with props
  const ty = H - f - 14 * unit;
  g.fillStyle = '#3d2b1a';
  g.fillRect(f, ty, W - 2 * f, 14 * unit);
  g.fillStyle = 'rgba(0, 0, 0, 0.35)';
  g.fillRect(f, ty, W - 2 * f, 3 * unit);
  g.fillStyle = '#efece2';
  g.fillRect(W * 0.24, ty - 4 * unit, 64 * unit, 5 * unit);
  g.fillStyle = '#d8d2c0';
  g.fillRect(W * 0.6, ty - 9 * unit, 110 * unit, 10 * unit);
}

function drawDuster() {
  const p = pathPoint(Math.min(1, state.u));
  const R0 = H * DUSTER_R;
  const ang = Math.atan2(p.dy, p.dx) + Math.sin(state.u * 26) * 0.08;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ang);
  ctx.fillStyle = '#7d5b36';
  ctx.beginPath();
  ctx.roundRect(-R0 * 0.9, -R0 * 0.72, R0 * 1.8, R0 * 0.9, 6 * unit);
  ctx.fill();
  ctx.fillStyle = '#3a3f42';
  ctx.beginPath();
  ctx.roundRect(-R0 * 0.95, R0 * 0.12, R0 * 1.9, R0 * 0.62, 5 * unit);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 246, 220, 0.25)';
  ctx.lineWidth = 2 * unit;
  ctx.strokeRect(-R0 * 0.9, -R0 * 0.72, R0 * 1.8, R0 * 0.9);
  ctx.restore();
}

function spawnDust(p) {
  const sp = Math.hypot(p.dx, p.dy) || 1;
  for (let i = 0; i < DUST_PER_FRAME; i++) {
    const back = Math.random() < 0.75 ? -1 : 1;
    state.dust.push({
      x: p.x + (Math.random() - 0.5) * H * DUSTER_R * 1.6,
      y: p.y + (Math.random() - 0.5) * H * DUSTER_R,
      vx: (-p.dx / sp) * (40 + Math.random() * 130) * back * (back < 0 ? 1 : 0.3),
      vy: (-p.dy / sp) * (40 + Math.random() * 130) * back * (back < 0 ? 1 : 0.3) - 30 - Math.random() * 60,
      r: 1 + Math.random() * (Math.random() < 0.12 ? 6 : 2.6),
      a: 0.25 + Math.random() * 0.5,
      life: DUST_LIFE * (0.6 + Math.random() * 0.7),
      age: 0,
    });
  }
  if (state.dust.length > 900) state.dust.splice(0, state.dust.length - 900);
}

function step(dt) {
  if (state.sweeping) {
    const t = Math.min(1, (performance.now() - t0) / 1000 / SWEEP_SECONDS);
    const prev = state.u;
    state.u = t;
    const p = pathPoint(state.u);
    // lay smear into the persistent haze layer
    const g = smear.getContext('2d');
    g.strokeStyle = `rgba(226, 222, 208, ${SMEAR_ALPHA})`;
    g.lineWidth = H * DUSTER_R * 1.5;
    g.lineCap = 'round';
    g.beginPath();
    const q = pathPoint(prev);
    g.moveTo(q.x, q.y);
    g.lineTo(p.x, p.y);
    g.stroke();
    spawnDust(p);
    if (t >= 1) {
      state.sweeping = false;
      state.shown = state.shown === 'a' ? 'b' : 'a';
      state.u = 0;
    }
  }
  for (const d of state.dust) {
    d.age += dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vy += 90 * dt;
    d.vx *= 1 - 1.6 * dt;
    d.vy *= 1 - 0.9 * dt;
  }
  state.dust = state.dust.filter((d) => d.age < d.life);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const before = state.dust.length;
  step(dt);
  if (dirty || state.sweeping || state.dust.length !== before || state.dust.length > 0) {
    drawFrame();
    dirty = false;
  }
  requestAnimationFrame(frame);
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
  boardA = makeBoard('a');
  boardB = makeBoard('b');
  smear = makeSmear();
  dirty = true;
}

layout();
document.fonts.ready.then(layout);
window.addEventListener('resize', layout);
requestAnimationFrame(frame);

button.addEventListener('click', () => {
  if (state.sweeping) return;
  state.dust.length = 0;
  state.sweeping = true;
  t0 = performance.now();
  button.textContent = state.shown === 'a' ? 'Back to chemistry' : 'Erase to the next lesson';
});
