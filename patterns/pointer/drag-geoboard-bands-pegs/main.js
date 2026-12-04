/**
 * Rubber bands on a geoboard.
 *
 * A band is a segment between two endpoints, each either hooked to a peg or held free. A
 * grabbed endpoint chases the pointer on a stiff spring, so the band stretches with a
 * slight elastic overshoot; its belly is a quadratic that sags with any slack and snaps
 * straight (with a small decaying wobble) once it is taut. On release the endpoint springs
 * to the nearest peg within hooking range, or back to the peg it came from.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 17;
const ROWS = 9;
const MARGIN = 44; // px from the board edge to the first peg
const PEG_R = 5.5;
const GRAB_R = 30; // px within which a press grabs a band end or peg
const HOOK_R = 52; // px within which a release hooks onto a peg
const SPRING = 380; // stiffness of the grabbed endpoint's spring
const SPRING_DAMP = 7; // damping of that spring
const BAND_W = 6.5; // band stroke width
const COLORS = ['#d94436', '#2f9e8f', '#dfa032', '#7c58a8', '#4a86c9'];
const SLACK_SAG = 0.45; // px of belly per px of slack
const MAX_SAG = 34;
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-board]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let wood = null;
const pegs = []; // { x, y }
const bands = [];
let colorIdx = 0;

function nearestPeg(x, y, limit = Infinity) {
  let best = null;
  let bestD = limit;
  for (const p of pegs) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function makeEnd(peg) {
  return { x: peg.x, y: peg.y, home: peg, peg, vx: 0, vy: 0, tx: peg.x, ty: peg.y, free: false };
}

function addBand(aPeg, bPeg, color) {
  const a = makeEnd(aPeg);
  const b = makeEnd(bPeg);
  bands.push({ a, b, color, phase: Math.random() * Math.PI * 2, energy: 0 });
}

function buildBands() {
  bands.length = 0;
  const at = (c, r) => pegs[r * COLS + c];
  addBand(at(8, 4), at(12, 4), COLORS[0]); // the band whose end sits on the centre peg
  addBand(at(4, 7), at(8, 2), COLORS[1]);
  addBand(at(8, 2), at(12, 7), COLORS[1]);
  addBand(at(12, 7), at(4, 7), COLORS[1]);
  addBand(at(2, 2), at(2, 6), COLORS[2]);
  addBand(at(14, 2), at(14, 6), COLORS[3]);
  colorIdx = 4;
}

function buildWood() {
  wood = document.createElement('canvas');
  wood.width = Math.round(W * DPR);
  wood.height = Math.round(H * DPR);
  const g = wood.getContext('2d');
  g.scale(DPR, DPR);
  g.fillStyle = '#cf9d5e';
  g.fillRect(0, 0, W, H);
  const plank = H / 6;
  for (let i = 0; i < 6; i++) {
    g.fillStyle = `rgba(${i % 2 ? '255, 232, 190' : '120, 80, 35'}, 0.06)`;
    g.fillRect(0, i * plank, W, plank);
    g.fillStyle = 'rgba(90, 55, 20, 0.14)';
    g.fillRect(0, i * plank, W, 1);
  }
  g.strokeStyle = 'rgba(110, 70, 28, 0.10)';
  for (let i = 0; i < 60; i++) {
    const y = Math.random() * H;
    const x0 = Math.random() * W;
    g.lineWidth = 0.8 + Math.random() * 1.6;
    g.beginPath();
    g.moveTo(x0, y);
    g.bezierCurveTo(x0 + 60, y + (Math.random() - 0.5) * 6, x0 + 140, y + (Math.random() - 0.5) * 6, x0 + 220, y);
    g.stroke();
  }
  const edge = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.36, W / 2, H / 2, Math.max(W, H) * 0.72);
  edge.addColorStop(0, 'rgba(0, 0, 0, 0)');
  edge.addColorStop(1, 'rgba(70, 40, 10, 0.25)');
  g.fillStyle = edge;
  g.fillRect(0, 0, W, H);
}

function layout() {
  W = Math.max(1, wrap.clientWidth);
  H = Math.max(1, wrap.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sx = (W - MARGIN * 2) / (COLS - 1);
  const sy = (H - MARGIN * 2) / (ROWS - 1);
  pegs.length = 0;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      pegs.push({ x: MARGIN + c * sx, y: MARGIN + r * sy });
    }
  }
  buildWood();
  if (bands.length === 0) buildBands();
}

// --- pointer ----------------------------------------------------------------------------------
let held = null; // the band end being dragged

canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  let bestEnd = null;
  let bestBand = null;
  let bestD = GRAB_R;
  for (const band of bands) {
    for (const end of [band.a, band.b]) {
      const d = Math.hypot(end.x - x, end.y - y);
      if (d < bestD) {
        bestD = d;
        bestEnd = end;
        bestBand = band;
      }
    }
  }
  if (bestEnd) {
    held = bestEnd;
  } else {
    const peg = nearestPeg(x, y, GRAB_R);
    if (!peg) return;
    const end = makeEnd(peg);
    end.free = true;
    end.peg = null;
    const color = COLORS[colorIdx++ % COLORS.length];
    bands.push({ a: end, b: makeEnd(peg), color, phase: Math.random() * Math.PI * 2, energy: 0 });
    held = end;
    countEl.innerHTML = `<b>${bands.length}</b> bands on the board`;
  }
  held.free = true;
  held.peg = null;
  held.tx = x;
  held.ty = y;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!held) return;
  const rect = canvas.getBoundingClientRect();
  held.tx = e.clientX - rect.left;
  held.ty = e.clientY - rect.top;
});
const drop = () => {
  if (!held) return;
  const target = nearestPeg(held.x, held.y, HOOK_R) || held.home;
  held.home = target;
  held.tx = target.x;
  held.ty = target.y;
  held.settle = true;
  held = null;
};
canvas.addEventListener('pointerup', drop);
canvas.addEventListener('pointercancel', drop);

function stepBand(band, dt, t) {
  for (const end of [band.a, band.b]) {
    if (!end.free) continue;
    end.vx += (end.tx - end.x) * SPRING * dt;
    end.vy += (end.ty - end.y) * SPRING * dt;
    const damp = Math.exp(-SPRING_DAMP * dt);
    end.vx *= damp;
    end.vy *= damp;
    end.x += end.vx * dt;
    end.y += end.vy * dt;
    if (end.settle && Math.hypot(end.tx - end.x, end.ty - end.y) < 1 && Math.hypot(end.vx, end.vy) < 12) {
      end.x = end.tx;
      end.y = end.ty;
      end.free = false;
      end.peg = end.home;
      end.settle = false;
      end.vx = 0;
      end.vy = 0;
    }
  }
  const speed = Math.max(
    held === band.a || held === band.b ? 0 : Math.hypot(band.a.vx, band.a.vy),
    Math.hypot(band.b.vx, band.b.vy)
  );
  band.energy = Math.max(band.energy * Math.exp(-dt * 6), Math.min(26, speed * 0.05));
}

function drawBand(band, t) {
  const { a, b } = band;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy) || 1;
  const nx = -dy / d;
  const ny = dx / d;
  const rest = Math.hypot(a.home.x - b.home.x, a.home.y - b.home.y) * 1.04;
  const slack = Math.max(0, rest - d);
  const sag = Math.min(MAX_SAG, slack * SLACK_SAG) + Math.sin(t * 36 + band.phase) * band.energy * 0.22;
  const mx = (a.x + b.x) / 2 + nx * sag;
  const my = (a.y + b.y) / 2 + ny * sag;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo(mx, my, b.x, b.y);
  ctx.strokeStyle = 'rgba(40, 20, 5, 0.25)';
  ctx.lineWidth = BAND_W + 2;
  ctx.stroke();
  ctx.strokeStyle = band.color;
  ctx.globalAlpha = 0.88;
  ctx.lineWidth = BAND_W;
  ctx.stroke();
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(a.x + nx * 1.4, a.y + ny * 1.4);
  ctx.quadraticCurveTo(mx + nx * 1.4, my + ny * 1.4, b.x + nx * 1.4, b.y + ny * 1.4);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawPeg(p, capped) {
  ctx.fillStyle = 'rgba(70, 40, 12, 0.4)';
  ctx.beginPath();
  ctx.ellipse(p.x + 1, p.y + 2, PEG_R * 0.9, PEG_R * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  const grad = ctx.createRadialGradient(p.x - 2, p.y - 2, 0.5, p.x, p.y, PEG_R);
  grad.addColorStop(0, '#f4e3bd');
  grad.addColorStop(0.6, '#b98d4e');
  grad.addColorStop(1, '#6e4c1e');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(p.x, p.y, capped ? PEG_R * 0.9 : PEG_R, 0, Math.PI * 2);
  ctx.fill();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.04, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(wood, 0, 0, W, H);
  for (const p of pegs) drawPeg(p, false);
  for (const band of bands) stepBand(band, dt, t);
  for (const band of bands) drawBand(band, t);
  for (const band of bands) {
    for (const end of [band.a, band.b]) if (end.peg) drawPeg(end.peg, true);
  }
  if (held) {
    ctx.strokeStyle = 'rgba(45, 30, 12, 0.5)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.arc(held.tx, held.ty, 10 + Math.sin(t * 8) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  requestAnimationFrame(frame);
}

layout();
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
