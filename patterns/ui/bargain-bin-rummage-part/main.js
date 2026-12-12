/**
 * Bargain-bin rummage. The pile is eight woven straps simulated as damped spring chains:
 * the pointer parts the cloth around itself and drags it (velocity coupling), and when it
 * comes near the tagged brass find, the find rides up out of the heap while the straps
 * slump back into place behind it.
 */

// --- Tunables ----------------------------------------------------------------------------
const STRAPS = 8;
const SEGS = 15;        // segments per strap
const SPRING = 30;      // stiffness pulling each point back to its heap pose
const DAMPING = 6.0;    // 1/s velocity damping
const NEIGHBOR = 26;    // stiffness pulling a point toward its neighbours (cloth feel)
const PUSH_R = 185;     // px radius of the pointer's parting push
const PUSH = 10000;     // strength of the parting push
const SLUMP_R = 120;    // px radius around the find's home that slumps once it lifts
const SLUMP = 34;       // px the slumped straps drop into the gap the find left
const DRAG_R = 100;     // px radius of the cloth drag that follows the pointer
const DRAG = 0.2;       // share of pointer velocity the cloth picks up
const LIFT_R = 150;     // px pointer distance at which the marked find lifts
const LIFT_SPEED = 6.5; // 1/s the find rises
// ------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let straps = [];
let findPoint = null;
let lift = 0;
let px = -9999;
let py = -9999;
let pvx = 0;
let pvy = 0;
let lastPx = 0;
let lastPy = 0;
let hasPointer = false;

const rimY = () => H * 0.58;
const binL = () => W * 0.36;
const binR = () => W * 0.96;
const floorY = () => H * 0.9;
const heapTopAt = (x) => rimY() - H * 0.28 * Math.exp(-(((x - W * 0.66) / (W * 0.24)) ** 2));

const COLORS = [
  ['#3f5a78', '#2c4058'],
  ['#6b7a4a', '#4d5a33'],
  ['#a8563a', '#7e3d27'],
  ['#c8b48a', '#9c8a60'],
  ['#4a6a62', '#345049'],
  ['#8a5a78', '#663f58'],
  ['#5a5f66', '#41454b'],
  ['#b8862e', '#8f651d'],
];

function build() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  straps = [];
  for (let i = 0; i < STRAPS; i++) {
    const pts = [];
    const rev = i % 2 === 1;
    const f = i / (STRAPS - 1);
    for (let s = 0; s <= SEGS; s++) {
      const u = s / SEGS;
      const uu = rev ? 1 - u : u;
      const x = W * (0.39 + 0.54 * uu);
      const top = heapTopAt(x);
      const y =
        top + f * (rimY() - top - H * 0.012) + Math.sin(u * Math.PI * (1.6 + 0.35 * i) + i * 1.7) * H * 0.02;
      pts.push({ x, y, rx: x, ry: y, vx: 0, vy: 0 });
    }
    straps.push(pts);
  }
  // the marked find lives nearest the heap's lower left third, under the hover's second stop
  let best = null;
  let bestD = 1e9;
  for (const pts of straps) {
    for (const p of pts) {
      const d = Math.hypot(p.rx - W * 0.548, p.ry - H * 0.505);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
  }
  findPoint = best;
}

function step(dt) {
  if (hasPointer) {
    const ivx = Math.max(-1500, Math.min(1500, (px - lastPx) / dt));
    const ivy = Math.max(-1500, Math.min(1500, (py - lastPy) / dt));
    pvx += (ivx - pvx) * Math.min(1, dt * 10);
    pvy += (ivy - pvy) * Math.min(1, dt * 10);
  }
  lastPx = px;
  lastPy = py;
  const damp = Math.exp(-DAMPING * dt);
  const hx = findPoint.rx;
  const hy = findPoint.ry;
  for (const pts of straps) {
    for (const p of pts) {
      let trx = p.rx;
      let trY = p.ry;
      if (lift > 0.002) {
        // once the find rides up, the straps around its home slump into the gap it left
        const hd = Math.hypot(p.rx - hx, p.ry - hy);
        if (hd < SLUMP_R) {
          const f = 1 - hd / SLUMP_R;
          const s = lift * f * f;
          trY += s * SLUMP;
          trx += (hx - trx) * s * 0.3;
        }
      }
      let ax = (trx - p.x) * SPRING;
      let ay = (trY - p.y) * SPRING;
      if (hasPointer) {
        const dx = p.x - px;
        const dy = p.y - py;
        const d = Math.hypot(dx, dy) || 0.001;
        if (d < PUSH_R) {
          const f = 1 - d / PUSH_R;
          const push = PUSH * f * f;
          ax += (dx / d) * push;
          ay += (dy / d) * push * 0.95;
        }
        if (d < DRAG_R) {
          const f = 1 - d / DRAG_R;
          ax += pvx * DRAG * f;
          ay += pvy * DRAG * f;
        }
      }
      p.vx = (p.vx + ax * dt) * damp;
      p.vy = (p.vy + ay * dt) * damp;
    }
    for (let s = 1; s < pts.length - 1; s++) {
      const p = pts[s];
      p.vx += ((pts[s - 1].x + pts[s + 1].x) * 0.5 - p.x) * NEIGHBOR * dt;
      p.vy += ((pts[s - 1].y + pts[s + 1].y) * 0.5 - p.y) * NEIGHBOR * dt;
    }
    for (const p of pts) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }
  const want = hasPointer && findPoint && Math.hypot(px - findPoint.rx, py - findPoint.ry) < LIFT_R ? 1 : 0;
  lift += (want - lift) * Math.min(1, LIFT_SPEED * dt);
}

function findPos() {
  const p = findPoint;
  return { x: p.x + (px - p.x) * 0.85 * lift, y: p.y + (py - 46 - p.y) * lift };
}

function tracePath(pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let s = 1; s < pts.length - 1; s++) {
    const mx = (pts[s].x + pts[s + 1].x) / 2;
    const my = (pts[s].y + pts[s + 1].y) / 2;
    ctx.quadraticCurveTo(pts[s].x, pts[s].y, mx, my);
  }
  const l = pts[pts.length - 1];
  ctx.lineTo(l.x, l.y);
}

function drawStrap(pts, ci) {
  const base = COLORS[ci][0];
  const dark = COLORS[ci][1];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  tracePath(pts);
  ctx.strokeStyle = dark;
  ctx.lineWidth = 19;
  ctx.stroke();
  tracePath(pts);
  ctx.strokeStyle = base;
  ctx.lineWidth = 13;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.20)';
  ctx.lineWidth = 3;
  for (let s = 1; s < pts.length - 1; s += 2) {
    const p = pts[s];
    const a = Math.atan2(pts[s + 1].y - pts[s - 1].y, pts[s + 1].x - pts[s - 1].x) + Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(a) * 6, p.y + Math.sin(a) * 6);
    ctx.lineTo(p.x - Math.cos(a) * 6, p.y - Math.sin(a) * 6);
    ctx.stroke();
  }
}

function drawTag(x, y, ang, marked) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const w2 = marked ? 15 : 11;
  const h2 = marked ? 21 : 15;
  ctx.fillStyle = marked ? '#bf4f2e' : '#d9b98c';
  ctx.strokeStyle = marked ? '#8f3218' : '#a8834f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-w2, -h2, w2 * 2, h2 * 2, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath();
  ctx.roundRect(-w2, h2 * 0.3, w2 * 2, h2 * 0.7, 4);
  ctx.fill();
  ctx.fillStyle = '#f2e8d4';
  ctx.beginPath();
  ctx.arc(0, -h2 + 5, 2.4, 0, Math.PI * 2);
  ctx.fill();
  if (marked) {
    ctx.fillStyle = '#f7ead2';
    ctx.font = `700 ${Math.round(H * 0.018)}px "Inter Var"`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('50¢', 0, 2);
  }
  ctx.restore();
}

function drawTagOnPile(si, pi, ang) {
  const p = straps[si][pi];
  ctx.strokeStyle = 'rgba(240,232,214,0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + 6, p.y + 14);
  ctx.stroke();
  drawTag(p.x + 6, p.y + 26, ang, false);
}

function drawFind() {
  const p = findPos();
  const sc = 1 + 0.28 * lift;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(-0.5 + lift * 0.35);
  ctx.scale(sc, sc);
  ctx.strokeStyle = '#e0b64e';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(-22, 0, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(143,106,42,0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(-22, 0, 16.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#d9ac4a';
  ctx.strokeStyle = '#8f6a2a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-8, -5, 52, 10, 4);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(30, 5, 7, 12, 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(40, 5, 7, 16, 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,200,0.8)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-6, -2.5);
  ctx.lineTo(40, -2.5);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(240,232,214,0.85)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(p.x - 30, p.y + 8);
  ctx.quadraticCurveTo(p.x - 40, p.y + 24, p.x - 44, p.y + 34);
  ctx.stroke();
  drawTag(p.x - 44, p.y + 52, 0.35, true);
}

function drawChip() {
  if (lift < 0.5) return;
  const p = findPos();
  const a = (lift - 0.5) * 2;
  const cx = p.x + 96;
  const cy = p.y - 78;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.strokeStyle = 'rgba(250,243,226,0.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(p.x + 12, p.y - 16);
  ctx.lineTo(cx - 10, cy + 16);
  ctx.stroke();
  ctx.fillStyle = 'rgba(250,243,226,0.96)';
  ctx.strokeStyle = '#b8451a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cx - 10, cy - 15, 178, 30, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7e2d12';
  ctx.font = `700 ${Math.round(H * 0.017)}px "Inter Var"`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('MARKED FIND · 50¢', cx, cy + 1);
  ctx.restore();
}

function spacedText(str, x, y, font, color, gap) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let total = -gap;
  for (const ch of str) total += ctx.measureText(ch).width + gap;
  let cx = x - total / 2;
  for (const ch of str) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + gap;
  }
}

function drawShop() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#a9b598');
  g.addColorStop(1, '#93a181');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#7d8a6d';
  ctx.fillRect(0, H * 0.32, W, H * 0.035);
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.fillRect(0, H * 0.355, W, 3);
  const rg = ctx.createRadialGradient(W * 0.66, H * 0.44, 10, W * 0.66, H * 0.44, W * 0.5);
  rg.addColorStop(0, 'rgba(255,240,205,0.25)');
  rg.addColorStop(1, 'rgba(255,240,205,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#84643f';
  ctx.fillRect(0, floorY(), W, H - floorY());
  ctx.strokeStyle = 'rgba(40,25,12,0.35)';
  ctx.lineWidth = 2;
  for (let x = W * 0.07; x < W; x += W * 0.11) {
    ctx.beginPath();
    ctx.moveTo(x, floorY());
    ctx.lineTo(x - 26, H);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0, floorY(), W, 4);
}

function drawBinBack() {
  ctx.fillStyle = '#463626';
  ctx.fillRect(binL() + 12, H * 0.26, binR() - binL() - 24, rimY() - H * 0.26);
  const g = ctx.createLinearGradient(0, H * 0.26, 0, rimY());
  g.addColorStop(0, 'rgba(0,0,0,0.35)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(binL() + 12, H * 0.26, binR() - binL() - 24, rimY() - H * 0.26);
}

function drawPile() {
  ctx.save();
  ctx.beginPath();
  ctx.rect(binL() + 10, H * 0.24, binR() - binL() - 20, rimY() - H * 0.24 + 12);
  ctx.clip();
  for (let i = 0; i < 5; i++) drawStrap(straps[i], i);
  drawTagOnPile(1, 4, 0.5);
  if (lift < 0.4) drawFind();
  for (let i = 5; i < STRAPS; i++) drawStrap(straps[i], i);
  drawTagOnPile(5, 11, -0.4);
  if (lift >= 0.4) drawFind();
  ctx.restore();
}

function drawBinFront() {
  const l = binL();
  const r = binR();
  const rim = rimY();
  const fy = floorY();
  ctx.fillStyle = 'rgba(30,18,8,0.30)';
  ctx.beginPath();
  ctx.ellipse(W * 0.66, fy + 5, (r - l) * 0.52, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(0, rim - 12, 0, rim + 16);
  g.addColorStop(0, '#96744c');
  g.addColorStop(1, '#6d5233');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(l - 6, rim - 12, r - l + 12, 28, 6);
  ctx.fill();
  const bh = (fy - rim - 26) / 3;
  for (let b = 0; b < 3; b++) {
    const y = rim + 18 + b * (bh + 5);
    ctx.fillStyle = ['#7a5a38', '#725233', '#7a5a38'][b];
    ctx.beginPath();
    ctx.roundRect(l, y, r - l, bh, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,24,10,0.25)';
    ctx.lineWidth = 1.5;
    for (const gy of [y + bh * 0.3, y + bh * 0.7]) {
      ctx.beginPath();
      ctx.moveTo(l + 14, gy);
      ctx.lineTo(r - 20, gy + 2);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#5a3f26';
  ctx.beginPath();
  ctx.roundRect(l - 12, rim - 12, 24, fy - rim + 16, 5);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(r - 12, rim - 12, 24, fy - rim + 16, 5);
  ctx.fill();
  spacedText(
    'BARGAIN BIN · 50¢ BOX',
    W * 0.66,
    rim + 20 + bh * 1.55,
    `700 ${Math.round(bh * 0.48)}px "Mona Sans Var"`,
    'rgba(244,234,214,0.55)',
    6
  );
}

function drawRing() {
  if (!hasPointer) return;
  if (px < binL() + 20 || px > binR() - 20 || py < H * 0.24 || py > rimY() + 16) return;
  ctx.strokeStyle = 'rgba(250,243,226,0.95)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(px, py, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(250,243,226,0.95)';
  ctx.beginPath();
  ctx.arc(px, py, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

let t0 = -1;
let last = 0;
function frame(now) {
  if (t0 < 0) {
    t0 = now;
    last = now;
  }
  const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
  last = now;
  step(dt);
  ctx.clearRect(0, 0, W, H);
  drawShop();
  drawBinBack();
  drawPile();
  drawBinFront();
  drawChip();
  drawRing();
  requestAnimationFrame(frame);
}

window.addEventListener('pointermove', (e) => {
  px = e.clientX;
  py = e.clientY;
  hasPointer = true;
}, { passive: true });
window.addEventListener('resize', build);
document.fonts.ready.then(() => {
  build();
  requestAnimationFrame(frame);
});
