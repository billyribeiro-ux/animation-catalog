/**
 * Slot reels with pull-to-spin. Holding the cabinet and pulling down winds the reels through
 * a staggered spring lag; on release each reel spins on with inertia, friction bleeds the
 * speed off, and an underdamped snap spring seats it on the payline with a visible overshoot.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 76; // px of reel strip per symbol
const PULL_MAX = 280; // px of pull before rubber-banding
const REEL_RESPONSE = [11, 8, 5.6]; // per-second tracking stiffness per reel while held
const FREE_TAU = 0.85; // seconds of inertia decay once released
const SNAP_ENTER = 150; // px/s below which a reel starts snapping
const SNAP_K = 280; // snap spring stiffness
const SNAP_D = 15; // snap spring damping (underdamped, gives the overshoot)
const RELEASE_KICK = 520; // px/s of extra spin per full pull
const PAYLINE_ROW = 1; // strip row the payline reads
// ---------------------------------------------------------------------------------------------

const machine = document.querySelector('[data-machine]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MW = 500;
const MH = 360;

const SEQ = [3, 0, 4, 1, 5, 2, 0, 3, 5, 1, 4, 2];
const SYM_COLORS = ['#e2593e', '#e9b23c', '#3f8f7b', '#f2e4cf', '#e2593e', '#e9b23c'];
const WIN = { x0: 30, y: 74, w: 118, h: 170, gap: 18 };
const LEVER = { x: 456, y: 196, len: 34, rest: -0.9 };

const reels = [0, 1, 2].map(() => ({ off: 0, vel: 0, mode: 'hold', target: 0 }));
let pull = 0;
let held = false;
let startY = 0;
let leverA = LEVER.rest;
let leverV = 0;
let flashT = -10;
let lastMs = performance.now();

function resize() {
  canvas.width = Math.round(MW * DPR);
  canvas.height = Math.round(MH * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

const mod = (n, m) => ((n % m) + m) % m;

function drawSymbol(idx, cx, cy) {
  const s = 26;
  ctx.fillStyle = SYM_COLORS[idx];
  ctx.strokeStyle = 'rgba(20, 12, 18, 0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (idx === 0) {
    ctx.moveTo(cx, cy - s);
    ctx.lineTo(cx + s * 0.8, cy);
    ctx.lineTo(cx, cy + s);
    ctx.lineTo(cx - s * 0.8, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (idx === 1) {
    ctx.arc(cx, cy, s * 0.7, 0, Math.PI * 2);
    ctx.lineWidth = s * 0.3;
    ctx.stroke();
  } else if (idx === 2) {
    ctx.moveTo(cx, cy - s);
    ctx.lineTo(cx + s * 0.9, cy + s * 0.7);
    ctx.lineTo(cx - s * 0.9, cy + s * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (idx === 3) {
    for (let k = 0; k < 10; k++) {
      const r = k % 2 === 0 ? s : s * 0.45;
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (idx === 4) {
    ctx.strokeStyle = 'rgba(20, 12, 18, 0.25)';
    for (let k = -1; k <= 1; k++) {
      ctx.fillRect(cx - s * 0.85, cy + k * s * 0.42 - s * 0.14, s * 1.7, s * 0.28);
      ctx.strokeRect(cx - s * 0.85, cy + k * s * 0.42 - s * 0.14, s * 1.7, s * 0.28);
    }
  } else {
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      const px = cx + Math.cos(a) * s * 0.95;
      const py = cy + Math.sin(a) * s * 0.95;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawReel(i) {
  const wx = WIN.x0 + i * (WIN.w + WIN.gap);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(wx, WIN.y, WIN.w, WIN.h, 10);
  ctx.clip();
  ctx.fillStyle = '#191016';
  ctx.fillRect(wx, WIN.y, WIN.w, WIN.h);
  const r = reels[i];
  const first = Math.floor(r.off / CELL);
  const yShift = r.off - first * CELL;
  for (let k = -1; k <= 2; k++) {
    const y = WIN.y + k * CELL + yShift;
    if (y > WIN.y + WIN.h || y + CELL < WIN.y) continue;
    drawSymbol(SEQ[mod(first + k, SEQ.length)], wx + WIN.w / 2, y + CELL / 2);
  }
  const sh = ctx.createLinearGradient(wx, 0, wx + WIN.w, 0);
  sh.addColorStop(0, 'rgba(12, 7, 12, 0.78)');
  sh.addColorStop(0.24, 'rgba(12, 7, 12, 0)');
  sh.addColorStop(0.76, 'rgba(12, 7, 12, 0)');
  sh.addColorStop(1, 'rgba(12, 7, 12, 0.78)');
  ctx.fillStyle = sh;
  ctx.fillRect(wx, WIN.y, WIN.w, WIN.h);
  ctx.restore();
  ctx.strokeStyle = '#463342';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(wx, WIN.y, WIN.w, WIN.h, 10);
  ctx.stroke();
}

const allRest = () => reels.every((r) => r.mode === 'rest');
const centerSym = (i) => SEQ[mod(Math.round(reels[i].off / CELL) + PAYLINE_ROW, SEQ.length)];

function draw(now) {
  ctx.clearRect(0, 0, MW, MH);

  // Cabinet.
  ctx.beginPath();
  ctx.roundRect(4, 4, MW - 8, MH - 8, 18);
  ctx.fillStyle = '#eadfc9';
  ctx.fill();
  ctx.strokeStyle = 'rgba(43, 28, 40, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Marquee band with pulsing bulbs.
  ctx.beginPath();
  ctx.roundRect(16, 12, 406, 46, 10);
  ctx.fillStyle = '#2b1c28';
  ctx.fill();
  for (let i = 0; i < 6; i++) {
    const bx = 252 + i * 30;
    const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now * 2.6 + i * 1.05));
    ctx.fillStyle = `rgba(255, 217, 168, ${a * 0.3})`;
    ctx.beginPath();
    ctx.arc(bx, 35, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 217, 168, ${0.35 + 0.65 * a})`;
    ctx.beginPath();
    ctx.arc(bx, 35, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Reels and payline.
  for (let i = 0; i < 3; i++) drawReel(i);
  const flashP = (now - flashT) / 0.9;
  if (flashP < 1) {
    ctx.strokeStyle = `rgba(255, 200, 120, ${0.9 * (1 - flashP)})`;
    ctx.lineWidth = 5;
  } else {
    ctx.strokeStyle = 'rgba(226, 89, 62, 0.9)';
    ctx.lineWidth = 2;
  }
  ctx.beginPath();
  ctx.moveTo(24, 188);
  ctx.lineTo(426, 188);
  ctx.stroke();

  // Coin tray and corner bolts.
  ctx.beginPath();
  ctx.roundRect(180, 266, 140, 40, 10);
  ctx.fillStyle = '#26161f';
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(196, 276, 108, 20, 6);
  ctx.fillStyle = '#120b14';
  ctx.fill();
  ctx.fillStyle = 'rgba(43, 28, 40, 0.4)';
  for (const [bx, by] of [[20, 20], [480, 20], [20, 340], [480, 340]]) {
    ctx.beginPath();
    ctx.arc(bx, by, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Side lever, wound down by the pull, springing back on release.
  const target = held ? LEVER.rest + Math.min(1.25, (pull / PULL_MAX) * 1.25) : LEVER.rest;
  const ex = LEVER.x + Math.cos(leverA) * LEVER.len;
  const ey = LEVER.y + Math.sin(leverA) * LEVER.len;
  ctx.strokeStyle = '#6b5560';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(LEVER.x, LEVER.y);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.fillStyle = '#e2593e';
  ctx.beginPath();
  ctx.arc(ex, ey, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2b1c28';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#463342';
  ctx.beginPath();
  ctx.arc(LEVER.x, LEVER.y, 7, 0, Math.PI * 2);
  ctx.fill();
}

function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
  lastMs = nowMs;

  if (held) {
    for (let i = 0; i < 3; i++) {
      const r = reels[i];
      const prev = r.off;
      r.off += (pull - r.off) * (1 - Math.exp(-dt * REEL_RESPONSE[i]));
      r.vel = (r.off - prev) / Math.max(dt, 0.0001);
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const r = reels[i];
      if (r.mode === 'free') {
        r.vel *= Math.exp(-dt / FREE_TAU);
        r.off += r.vel * dt;
        if (Math.abs(r.vel) < SNAP_ENTER) {
          r.mode = 'snap';
          r.target = Math.round(r.off / CELL) * CELL;
        }
      } else if (r.mode === 'snap') {
        const acc = -SNAP_K * (r.off - r.target) - SNAP_D * r.vel;
        r.vel += acc * dt;
        r.off += r.vel * dt;
        if (Math.abs(r.vel) < 2 && Math.abs(r.off - r.target) < 0.6) {
          r.off = r.target;
          r.vel = 0;
          r.mode = 'rest';
          if (allRest() && centerSym(0) === centerSym(1) && centerSym(1) === centerSym(2)) flashT = now;
        }
      }
    }
  }

  const leverTarget = held ? LEVER.rest + Math.min(1.25, (pull / PULL_MAX) * 1.25) : LEVER.rest;
  leverV += (90 * (leverTarget - leverA) - 9 * leverV) * dt;
  leverA += leverV * dt;

  draw(now);
  requestAnimationFrame(frame);
}

machine.addEventListener('pointerdown', (e) => {
  held = true;
  startY = e.clientY;
  pull = 0;
  e.preventDefault();
});

window.addEventListener('pointermove', (e) => {
  if (!held) return;
  const raw = e.clientY - startY;
  pull = raw <= PULL_MAX ? Math.max(0, raw) : PULL_MAX + (raw - PULL_MAX) * 0.15;
});

window.addEventListener('pointerup', () => {
  if (!held) return;
  held = false;
  for (let i = 0; i < 3; i++) {
    const r = reels[i];
    if (r.mode === 'hold') {
      r.mode = 'free';
      r.vel += (pull / PULL_MAX) * RELEASE_KICK * (1 + i * 0.18) + 100;
    }
  }
});

resize();
requestAnimationFrame(frame);
