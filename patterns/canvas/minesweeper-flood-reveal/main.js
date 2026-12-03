/**
 * Minesweeper cascading flood-fill reveal with numbered cells and flag markers.
 *
 * Each wave triggers BFS from a zero-count pocket, scheduling cells by radial distance so
 * the reveal sweeps smoothly across the board while adjacent mines receive spring-pop flags.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 18;
const ROWS = 13;
const MINE_COUNT = 32;
const WAVE_SPEED = 7.5; // radial tile rings revealed per second
const HOLD_AFTER_SOLVE = 1.6; // seconds before sweeping into a fresh board
// ---------------------------------------------------------------------------------------------

const NUM_COLORS = ['', '#2563eb', '#15803d', '#dc2626', '#4338ca', '#b45309', '#0f766e', '#1e293b', '#475569'];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const revealedEl = document.querySelector('[data-revealed]');
const flaggedEl = document.querySelector('[data-flagged]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const STEP = 1 / 60;

let seed = 6217;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

let width = 1280;
let height = 720;
let scale = 1;
const board = { x: 480, y: 60, w: 720, h: 520, cell: 40 };

let cells = [];
let simTime = 0;
let nextActionAt = 0;
let solveHold = 0;
let ripples = [];
let revealedCount = 0;
let flaggedCount = 0;

const idxOf = (x, y) => y * COLS + x;
const inBounds = (x, y) => x >= 0 && x < COLS && y >= 0 && y < ROWS;

function neighbors(x, y) {
  const out = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (inBounds(nx, ny)) out.push(cells[idxOf(nx, ny)]);
    }
  }
  return out;
}

function generateBoard() {
  cells = [];
  ripples = [];
  revealedCount = 0;
  flaggedCount = 0;
  solveHold = 0;

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      cells.push({
        x,
        y,
        mine: false,
        count: 0,
        state: 'hidden', // 'hidden' | 'revealed' | 'flagged'
        revealAt: Infinity,
        flagAt: Infinity,
        anim: 0,
      });
    }
  }

  // Reserve a guaranteed central zero-basin so the opening flood is lush.
  const safeCx = Math.floor(COLS * (0.28 + rand() * 0.44));
  const safeCy = Math.floor(ROWS * (0.28 + rand() * 0.44));
  let placed = 0;
  let guard = 0;
  while (placed < MINE_COUNT && guard < 2000) {
    guard++;
    const x = Math.floor(rand() * COLS);
    const y = Math.floor(rand() * ROWS);
    if (Math.hypot(x - safeCx, y - safeCy) < 2.6) continue;
    const cell = cells[idxOf(x, y)];
    if (!cell.mine) {
      cell.mine = true;
      placed++;
    }
  }

  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    if (c.mine) continue;
    let n = 0;
    const nb = neighbors(c.x, c.y);
    for (let j = 0; j < nb.length; j++) if (nb[j].mine) n++;
    c.count = n;
  }

  triggerFlood(safeCx, safeCy, simTime);
}

function triggerFlood(sx, sy, startTime) {
  const start = cells[idxOf(sx, sy)];
  if (!start || start.state !== 'hidden' || start.revealAt < Infinity) return 0;

  ripples.push({ x: sx, y: sy, r: 0, life: 1 });

  const visited = new Set([idxOf(sx, sy)]);
  const queue = [start];
  let maxDelay = 0;

  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const dist = Math.hypot(cur.x - sx, cur.y - sy);
    const delay = dist / WAVE_SPEED;
    cur.revealAt = Math.min(cur.revealAt, startTime + delay);
    if (delay > maxDelay) maxDelay = delay;

    if (cur.count === 0) {
      const nb = neighbors(cur.x, cur.y);
      for (let i = 0; i < nb.length; i++) {
        const next = nb[i];
        const k = idxOf(next.x, next.y);
        if (!visited.has(k) && !next.mine && next.state === 'hidden') {
          visited.add(k);
          queue.push(next);
        }
      }
    }
  }
  nextActionAt = startTime + Math.min(0.85, maxDelay * 0.72 + 0.25);
  return visited.size;
}

function scheduleNextStep() {
  // First, flag mines bordering already-revealed numbered cells.
  const frontierMines = [];
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    if (!c.mine || c.state !== 'hidden' || c.flagAt < Infinity) continue;
    const nb = neighbors(c.x, c.y);
    if (nb.some((n) => n.state === 'revealed')) frontierMines.push(c);
  }
  if (frontierMines.length > 0) {
    const batch = frontierMines.slice(0, Math.min(4, frontierMines.length));
    batch.forEach((m, idx) => {
      m.flagAt = simTime + idx * 0.12;
    });
    nextActionAt = simTime + 0.36;
    return;
  }

  // Next, pick a hidden zero-cell for a fresh flood cascade, else any hidden safe cell.
  const zeros = cells.filter((c) => !c.mine && c.count === 0 && c.state === 'hidden' && c.revealAt === Infinity);
  if (zeros.length > 0) {
    const pick = zeros[Math.floor(rand() * zeros.length)];
    triggerFlood(pick.x, pick.y, simTime);
    return;
  }

  const safes = cells.filter((c) => !c.mine && c.state === 'hidden' && c.revealAt === Infinity);
  if (safes.length > 0) {
    const pick = safes[Math.floor(rand() * safes.length)];
    triggerFlood(pick.x, pick.y, simTime);
    return;
  }

  // Flag any remaining unflagged mines.
  const hiddenMines = cells.filter((c) => c.mine && c.state === 'hidden' && c.flagAt === Infinity);
  if (hiddenMines.length > 0) {
    hiddenMines.forEach((m, idx) => {
      m.flagAt = simTime + idx * 0.08;
    });
    nextActionAt = simTime + hiddenMines.length * 0.08 + 0.3;
    return;
  }

  solveHold = HOLD_AFTER_SOLVE;
}

function step(dt) {
  simTime += dt;

  if (solveHold > 0) {
    solveHold -= dt;
    if (solveHold <= 0) generateBoard();
  } else if (simTime >= nextActionAt) {
    scheduleNextStep();
  }

  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    if (c.state === 'hidden' && simTime >= c.revealAt) {
      c.state = 'revealed';
      c.anim = 0;
      revealedCount++;
    } else if (c.state === 'hidden' && simTime >= c.flagAt) {
      c.state = 'flagged';
      c.anim = 0;
      flaggedCount++;
    }
    if (c.state !== 'hidden' && c.anim < 1) {
      c.anim = Math.min(1, c.anim + dt * 4.4);
    }
  }

  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    r.r += WAVE_SPEED * dt;
    r.life -= dt * 0.85;
    if (r.life <= 0) ripples.splice(i, 1);
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));

  const margin = Math.round(42 * scale);
  const availX = Math.round(width * 0.38);
  const availW = Math.max(320, width - availX - margin);
  const availH = Math.max(260, height - margin * 2);
  board.cell = Math.floor(Math.min(availW / COLS, availH / ROWS));
  board.w = board.cell * COLS;
  board.h = board.cell * ROWS;
  board.x = Math.round(availX + (availW - board.w) * 0.5);
  board.y = Math.round((height - board.h) * 0.5);
}

function draw() {
  ctx.fillStyle = '#ebe7de';
  ctx.fillRect(0, 0, width, height);

  const cs = board.cell;

  // Outer recessed tray.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(board.x - 12, board.y - 12, board.w + 24, board.h + 24, 14 * scale);
  ctx.fillStyle = '#ddd7c9';
  ctx.fill();
  ctx.strokeStyle = 'rgba(25, 26, 31, 0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const numFont = `700 ${Math.round(cs * 0.48)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.font = numFont;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    const px = board.x + c.x * cs;
    const py = board.y + c.y * cs;
    const gap = Math.max(2, Math.round(cs * 0.08));
    const s = cs - gap * 2;

    if (c.state === 'revealed') {
      // Spring-pop reveal tile.
      const ease = 1 - Math.pow(1 - c.anim, 3);
      const flash = Math.max(0, 1 - c.anim * 1.6);
      ctx.fillStyle = flash > 0.05 ? '#fffdf8' : '#f7f4ee';
      ctx.beginPath();
      ctx.roundRect(px + gap, py + gap, s, s, 4 * scale);
      ctx.fill();
      ctx.strokeStyle = 'rgba(25, 26, 31, 0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();

      if (flash > 0.05) {
        ctx.fillStyle = `rgba(37, 99, 235, ${flash * 0.18})`;
        ctx.fillRect(px + gap, py + gap, s, s);
      }

      if (c.count > 0) {
        ctx.save();
        ctx.translate(px + cs * 0.5, py + cs * 0.52);
        const pop = 0.65 + 0.35 * ease;
        ctx.scale(pop, pop);
        ctx.fillStyle = NUM_COLORS[c.count];
        ctx.fillText(String(c.count), 0, 0);
        ctx.restore();
      }
    } else {
      // Tactile raised unrevealed tile.
      ctx.fillStyle = '#d3cbb9';
      ctx.beginPath();
      ctx.roundRect(px + gap, py + gap, s, s, 5 * scale);
      ctx.fill();

      // Top/left crisp light highlight bevel.
      ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
      ctx.fillRect(px + gap + 2, py + gap + 1.5, s - 4, 2);
      ctx.fillStyle = 'rgba(25, 26, 31, 0.14)';
      ctx.fillRect(px + gap + 2, py + gap + s - 3, s - 4, 2);

      if (c.state === 'flagged') {
        const pop = 1 + Math.sin(Math.min(1, c.anim) * Math.PI) * 0.22;
        ctx.save();
        ctx.translate(px + cs * 0.5, py + cs * 0.5);
        ctx.scale(pop, pop);
        // Flag pole.
        ctx.strokeStyle = '#191a1f';
        ctx.lineWidth = Math.max(1.8, cs * 0.065);
        ctx.beginPath();
        ctx.moveTo(-cs * 0.08, -cs * 0.24);
        ctx.lineTo(-cs * 0.08, cs * 0.24);
        ctx.stroke();
        // Base bar.
        ctx.beginPath();
        ctx.moveTo(-cs * 0.2, cs * 0.24);
        ctx.lineTo(cs * 0.12, cs * 0.24);
        ctx.stroke();
        // Vermilion pennant.
        ctx.fillStyle = '#dc3b2a';
        ctx.beginPath();
        ctx.moveTo(-cs * 0.06, -cs * 0.24);
        ctx.lineTo(cs * 0.24, -cs * 0.1);
        ctx.lineTo(-cs * 0.06, cs * 0.04);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // Expanding flood-fill wave front rings.
  ctx.save();
  ctx.beginPath();
  ctx.rect(board.x, board.y, board.w, board.h);
  ctx.clip();
  for (let i = 0; i < ripples.length; i++) {
    const r = ripples[i];
    ctx.strokeStyle = `rgba(37, 99, 235, ${Math.max(0, r.life * 0.42)})`;
    ctx.lineWidth = 2.5 * scale;
    ctx.beginPath();
    ctx.arc(board.x + (r.x + 0.5) * cs, board.y + (r.y + 0.5) * cs, r.r * cs, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();

  revealedEl.textContent = String(revealedCount).padStart(3, '0');
  flaggedEl.textContent = `${String(flaggedCount).padStart(2, '0')} / ${MINE_COUNT}`;
}

generateBoard();
// Warm up 0.65s so the initial flood wave is actively expanding on frame 0.
for (let i = 0; i < 40; i++) step(STEP);

new ResizeObserver(layout).observe(hero);
layout();
draw();

let lastTime = performance.now();
let accum = 0;

function frame(now) {
  const dt = Math.min(0.4, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  accum += dt;
  while (accum >= STEP) {
    step(STEP);
    accum -= STEP;
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
