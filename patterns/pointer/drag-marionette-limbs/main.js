/**
 * Marionette on rope physics.
 *
 * The control bar is kinematic: while the pointer is held it follows the pointer (offset by
 * the grab point captured on press, so grabbing anywhere never jumps the puppet), tilting
 * with the horizontal drag velocity; on release it springs back to its perch. The body is a
 * small verlet skeleton — bones are stiff distance constraints, and the three strings from
 * the bar to head and hands are one-way max-length constraints, so the jointed limbs dangle,
 * trail and swing naturally and recover with a springy settle.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRAVITY = 1500; // pull on the body, px/s^2
const DAMPING = 0.985; // velocity kept per substep
const SUBSTEPS = 3; // physics substeps per frame
const ITERATIONS = 5; // constraint relaxation passes
const ROPE_HEAD = 118; // string length, bar to head
const ROPE_HAND = 168; // string length, bar ends to hands
const BAR_LENGTH = 200; // wooden control bar width
const BAR_TILT = 0.0015; // radians of bar tilt per px/s of drag velocity
const REST_SWAY = 9; // px of idle sway while nobody holds the bar
const FLOOR = 0.94; // stage floor as a fraction of the viewport height
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let rest = { x: 0, y: 0 };
let backdrop = null;
const motes = [];

const makePoint = (x, y) => ({ x, y, px: x, py: y });

let barL, barR, head, chest, pelvis, shL, elL, haL, shR, elR, haR, hiL, knL, foL, hiR, knR, foR;
let bones = [];
const body = [];
const bar = { x: 0, y: 0, prevX: 0, tilt: 0 };
const strings = [
  { anchor: 'mid', get p() { return head; }, len: ROPE_HEAD },
  { anchor: 'L', get p() { return haL; }, len: ROPE_HAND },
  { anchor: 'R', get p() { return haR; }, len: ROPE_HAND },
];

function buildSkeleton() {
  const bx = rest.x;
  const by = rest.y;
  barL = makePoint(bx - BAR_LENGTH / 2, by);
  barR = makePoint(bx + BAR_LENGTH / 2, by);
  head = makePoint(bx, by + ROPE_HEAD);
  chest = makePoint(bx, head.y + 40);
  pelvis = makePoint(bx, chest.y + 48);
  shL = makePoint(bx - 17, chest.y + 6);
  shR = makePoint(bx + 17, chest.y + 6);
  elL = makePoint(bx - 30, chest.y + 36);
  elR = makePoint(bx + 30, chest.y + 36);
  haL = makePoint(bx - 36, chest.y + 72);
  haR = makePoint(bx + 36, chest.y + 72);
  hiL = makePoint(bx - 11, pelvis.y + 10);
  hiR = makePoint(bx + 11, pelvis.y + 10);
  knL = makePoint(bx - 13, pelvis.y + 52);
  knR = makePoint(bx + 13, pelvis.y + 52);
  foL = makePoint(bx - 15, pelvis.y + 96);
  foR = makePoint(bx + 15, pelvis.y + 96);
  body.length = 0;
  body.push(head, chest, pelvis, shL, elL, haL, shR, elR, haR, hiL, knL, foL, hiR, knR, foR);
  bones = [];
  const B = (a, b, len, stiff = 0.92) => bones.push([a, b, len, stiff]);
  B(head, chest, 40);
  B(chest, pelvis, 48);
  B(chest, shL, 18, 1);
  B(chest, shR, 18, 1);
  B(shL, elL, 34);
  B(elL, haL, 34);
  B(shR, elR, 34);
  B(elR, haR, 34);
  B(pelvis, hiL, 12, 1);
  B(pelvis, hiR, 12, 1);
  B(hiL, knL, 44);
  B(knL, foL, 46);
  B(hiR, knR, 44);
  B(knR, foR, 46);
  bar.x = bx;
  bar.y = by;
  bar.prevX = bx;
  bar.tilt = 0;
}

function buildBackdrop() {
  backdrop = document.createElement('canvas');
  backdrop.width = Math.round(W * DPR);
  backdrop.height = Math.round(H * DPR);
  const g = backdrop.getContext('2d');
  g.scale(DPR, DPR);
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0b0a0d');
  bg.addColorStop(0.7, '#131016');
  bg.addColorStop(1, '#181119');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  const sp = g.createRadialGradient(rest.x, rest.y + 170, 20, rest.x, rest.y + 170, Math.max(W, H) * 0.55);
  sp.addColorStop(0, 'rgba(255, 213, 158, 0.13)');
  sp.addColorStop(0.5, 'rgba(255, 213, 158, 0.05)');
  sp.addColorStop(1, 'rgba(255, 213, 158, 0)');
  g.fillStyle = sp;
  g.fillRect(0, 0, W, H);
  const fy = H * 0.86;
  g.fillStyle = 'rgba(8, 6, 9, 0.55)';
  g.fillRect(0, fy, W, H - fy);
  g.strokeStyle = 'rgba(255, 218, 170, 0.10)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(0, fy);
  g.lineTo(W, fy);
  g.stroke();
  g.strokeStyle = 'rgba(255, 218, 170, 0.045)';
  for (let x = 40; x < W; x += 95) {
    g.beginPath();
    g.moveTo(x, fy);
    g.lineTo(x + (x - W / 2) * 0.12, H);
    g.stroke();
  }
  drawCurtain(g, 0, 1);
  drawCurtain(g, W, -1);
  const valance = g.createLinearGradient(0, 0, 0, H * 0.07);
  valance.addColorStop(0, '#3d1016');
  valance.addColorStop(1, 'rgba(61, 16, 22, 0)');
  g.fillStyle = valance;
  g.fillRect(0, 0, W, H * 0.07);
}

function drawCurtain(g, edge, dir) {
  const wCurtain = Math.max(70, W * 0.075);
  const grad = g.createLinearGradient(edge, 0, edge + dir * wCurtain, 0);
  grad.addColorStop(0, '#47121a');
  grad.addColorStop(0.7, '#2c0d13');
  grad.addColorStop(1, 'rgba(30, 9, 13, 0)');
  g.fillStyle = grad;
  g.fillRect(Math.min(edge, edge + dir * wCurtain), 0, wCurtain, H);
  g.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  g.lineWidth = 8;
  for (let i = 1; i < 6; i++) {
    const x = edge + dir * (wCurtain * i) / 6;
    g.beginPath();
    g.moveTo(x, 0);
    g.quadraticCurveTo(x + dir * 10, H * 0.5, x, H);
    g.stroke();
  }
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  rest.x = Math.min(W * 0.72, W - 260);
  rest.y = Math.max(150, H * 0.3);
  buildBackdrop();
  if (body.length === 0) buildSkeleton();
  motes.length = 0;
  for (let i = 0; i < 34; i++) {
    motes.push({
      x: rest.x + (Math.random() - 0.5) * W * 0.34,
      y0: Math.random() * H,
      sp: 6 + Math.random() * 14,
      r: 0.7 + Math.random() * 1.5,
      ph: Math.random() * Math.PI * 2,
    });
  }
}

const pointer = { x: 0, y: 0, held: false, offX: 0, offY: 0 };

hero.addEventListener('pointerdown', (e) => {
  pointer.held = true;
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  const bx = (barL.x + barR.x) / 2;
  const by = (barL.y + barR.y) / 2;
  pointer.offX = bx - e.clientX;
  pointer.offY = by - e.clientY;
  hero.setPointerCapture(e.pointerId);
});
hero.addEventListener('pointermove', (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
});
const release = () => { pointer.held = false; };
hero.addEventListener('pointerup', release);
hero.addEventListener('pointercancel', release);

function setKin(p, x, y) {
  p.x = x;
  p.y = y;
  p.px = x;
  p.py = y;
}

function relax(a, b, len, stiff) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy) || 1e-6;
  const diff = ((d - len) / d) * 0.5 * stiff;
  a.x += dx * diff;
  a.y += dy * diff;
  b.x -= dx * diff;
  b.y -= dy * diff;
}

function anchorPos(a) {
  if (a === 'L') return barL;
  if (a === 'R') return barR;
  return { x: (barL.x + barR.x) / 2, y: (barL.y + barR.y) / 2 };
}

function step(dt, t) {
  const tx = pointer.held ? pointer.x + pointer.offX : rest.x + Math.sin(t * 0.7) * REST_SWAY;
  const ty = pointer.held ? pointer.y + pointer.offY : rest.y + Math.sin(t * 1.13) * 5;
  const k = Math.min(1, dt * 10);
  bar.prevX = bar.x;
  bar.x += (tx - bar.x) * k;
  bar.y += (ty - bar.y) * k;
  const vx = (bar.x - bar.prevX) / Math.max(dt, 1e-4);
  const tiltTarget = Math.max(-0.34, Math.min(0.34, vx * BAR_TILT));
  bar.tilt += (tiltTarget - bar.tilt) * Math.min(1, dt * 7);
  const c = Math.cos(bar.tilt);
  const s = Math.sin(bar.tilt);
  const half = BAR_LENGTH / 2;
  setKin(barL, bar.x - c * half, bar.y - s * half);
  setKin(barR, bar.x + c * half, bar.y + s * half);
  const h = dt / SUBSTEPS;
  const floorY = H * FLOOR;
  for (let sub = 0; sub < SUBSTEPS; sub++) {
    for (const p of body) {
      const nx = p.x + (p.x - p.px) * DAMPING;
      const ny = p.y + (p.y - p.py) * DAMPING + GRAVITY * h * h;
      p.px = p.x;
      p.py = p.y;
      p.x = nx;
      p.y = ny;
    }
    for (let it = 0; it < ITERATIONS; it++) {
      for (const [a, b, len, stiff] of bones) relax(a, b, len, stiff);
      for (const st of strings) {
        const a = anchorPos(st.anchor);
        const p = st.p;
        const dx = p.x - a.x;
        const dy = p.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > st.len) {
          const f = (d - st.len) / d;
          p.x -= dx * f;
          p.y -= dy * f;
        }
      }
    }
    for (const p of body) {
      if (p.y > floorY) {
        p.y = floorY;
        p.px += (p.x - p.px) * 0.2;
      }
    }
  }
}

function drawLimb(g, pts, width, color) {
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.lineWidth = width;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = color;
  g.stroke();
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(backdrop, 0, 0, W, H);
  for (const m of motes) {
    const y = (((m.y0 - t * m.sp) % H) + H) % H;
    ctx.globalAlpha = 0.05 + 0.05 * Math.sin(t * 1.3 + m.ph);
    ctx.fillStyle = '#ffe9c4';
    ctx.beginPath();
    ctx.arc(m.x + Math.sin(t * 0.6 + m.ph) * 8, y, m.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // soft stage shadow under the puppet
  const lowest = Math.max(foL.y, foR.y);
  const shadowY = Math.min(H * 0.9, lowest + 26);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.beginPath();
  ctx.ellipse(pelvis.x, shadowY, 74, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // strings
  ctx.strokeStyle = 'rgba(240, 230, 214, 0.5)';
  ctx.lineWidth = 1;
  for (const st of strings) {
    const a = anchorPos(st.anchor);
    const p = st.p;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.fillStyle = '#d9a94c';
    ctx.beginPath();
    ctx.arc(a.x, a.y, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // legs (cream breeches) and shoes
  drawLimb(ctx, [hiL, knL, foL], 11, '#e6dbc2');
  drawLimb(ctx, [hiR, knR, foR], 11, '#e6dbc2');
  drawLimb(ctx, [foL, { x: foL.x + 10, y: foL.y + 2 }], 8, '#3a2d24');
  drawLimb(ctx, [foR, { x: foR.x + 10, y: foR.y + 2 }], 8, '#3a2d24');

  // torso
  drawLimb(ctx, [chest, pelvis], 26, '#8e2430');
  ctx.fillStyle = '#f2e6cf';
  ctx.beginPath();
  ctx.arc(chest.x, chest.y, 9, 0, Math.PI * 2);
  ctx.fill();

  // arms
  drawLimb(ctx, [shL, elL, haL], 9, '#a02836');
  drawLimb(ctx, [shR, elR, haR], 9, '#a02836');
  ctx.fillStyle = '#e0bd90';
  ctx.beginPath();
  ctx.arc(haL.x, haL.y, 5.5, 0, Math.PI * 2);
  ctx.moveTo(haR.x + 5.5, haR.y);
  ctx.arc(haR.x, haR.y, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // head with a painted face
  ctx.fillStyle = '#e6c495';
  ctx.beginPath();
  ctx.arc(head.x, head.y, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#463225';
  ctx.beginPath();
  ctx.arc(head.x, head.y, 17, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fill();
  ctx.fillStyle = '#2c2016';
  ctx.beginPath();
  ctx.arc(head.x - 5.5, head.y - 2, 1.8, 0, Math.PI * 2);
  ctx.moveTo(head.x + 7.3, head.y - 2);
  ctx.arc(head.x + 5.5, head.y - 2, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150, 60, 50, 0.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(head.x, head.y + 3.5, 5.5, 0.35, Math.PI - 0.35);
  ctx.stroke();

  // control bar
  ctx.strokeStyle = '#a87848';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(barL.x, barL.y);
  ctx.lineTo(barR.x, barR.y);
  ctx.stroke();
  ctx.fillStyle = '#d9a94c';
  ctx.beginPath();
  ctx.arc(barL.x, barL.y, 7, 0, Math.PI * 2);
  ctx.moveTo(barR.x + 7, barR.y);
  ctx.arc(barR.x, barR.y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(70, 40, 15, 0.55)';
  ctx.beginPath();
  ctx.arc(barL.x, barL.y, 2.6, 0, Math.PI * 2);
  ctx.moveTo(barR.x + 2.6, barR.y);
  ctx.arc(barR.x, barR.y, 2.6, 0, Math.PI * 2);
  ctx.fill();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt, now / 1000);
  render(now / 1000);
  requestAnimationFrame(frame);
}

layout();
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
