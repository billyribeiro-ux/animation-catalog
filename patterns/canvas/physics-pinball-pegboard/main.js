/**
 * Galton board physics simulation: marbles drop from a hopper, collide with staggered brass
 * pegs with elastic restitution, and settle into collector columns that build a Gaussian curve.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PEG_ROWS = 11; // staggered rows of deflection pegs
const GRAVITY = 960; // px/s^2 downward acceleration in reference coordinates
const RESTITUTION = 0.36; // modest vertical bounce so marbles step cleanly row to row
const SPAWN_RATE = 24; // marbles released per second
const MAX_SETTLED = 340; // marbles collected before flushing and restarting
const WARMUP_SECONDS = 7.4; // pre-simulated seconds so the bell curve opens tall and rich
const MARBLE_RADIUS = 5.4; // marble radius in reference px
const PEG_RADIUS = 4.2; // brass peg radius in reference px
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const settledEl = document.querySelector('[data-settled]');
const activeEl = document.querySelector('[data-active]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const BIN_COUNT = PEG_ROWS + 1;

let width = 1280;
let height = 720;
let board = { cx: 820, top: 70, bottom: 660, spacingX: 46, spacingY: 36, binTop: 488, w: 560 };

let pegs = [];
let bins = new Array(BIN_COUNT).fill(0);
let marbles = [];
let totalSettled = 0;
let spawnCarry = 0;
let flushTimer = 0;
let seed = 1337;

function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

function buildGeometry() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 920;
  const cx = side ? width * 0.66 : width * 0.5;
  const availW = side ? width * 0.56 : width * 0.88;
  const spacingX = Math.min(46, availW / (BIN_COUNT + 1.4));
  const spacingY = Math.min(35, (height * 0.56) / (PEG_ROWS + 1));
  const top = Math.max(58, height * 0.11);
  const binTop = top + (PEG_ROWS + 0.45) * spacingY;
  const bottom = height - Math.max(36, height * 0.07);
  board = { cx, top, bottom, spacingX, spacingY, binTop, w: BIN_COUNT * spacingX };

  pegs = [];
  for (let row = 0; row < PEG_ROWS; row++) {
    const cols = row + 2;
    const rowWidth = (cols - 1) * spacingX;
    const y = top + (row + 1) * spacingY;
    for (let col = 0; col < cols; col++) {
      const x = cx - rowWidth / 2 + col * spacingX;
      pegs.push({ x, y, flash: 0 });
    }
  }
}

function spawnMarble(burst = 1) {
  for (let i = 0; i < burst; i++) {
    marbles.push({
      x: board.cx + (rand() - 0.5) * 6,
      y: board.top - 16 - rand() * 10,
      vx: (rand() - 0.5) * 14,
      vy: 42 + rand() * 24,
      hue: rand() > 0.25 ? 0 : 1,
      trailX: board.cx,
      trailY: board.top - 16,
    });
  }
}

function stepPhysics(dt) {
  if (flushTimer > 0) {
    flushTimer -= dt;
    if (flushTimer <= 0) {
      bins.fill(0);
      totalSettled = 0;
    }
  } else {
    spawnCarry += SPAWN_RATE * dt;
    while (spawnCarry >= 1 && marbles.length < 110) {
      spawnCarry -= 1;
      spawnMarble(1);
    }
  }

  const rSum = MARBLE_RADIUS + PEG_RADIUS;
  const rSumSq = rSum * rSum;
  const leftWall = board.cx - board.w / 2 + MARBLE_RADIUS;
  const rightWall = board.cx + board.w / 2 - MARBLE_RADIUS;
  const airDragX = Math.exp(-1.15 * dt);

  for (let i = 0; i < pegs.length; i++) {
    if (pegs[i].flash > 0) pegs[i].flash = Math.max(0, pegs[i].flash - dt * 3.8);
  }

  for (let i = marbles.length - 1; i >= 0; i--) {
    const m = marbles[i];
    m.trailX = m.x;
    m.trailY = m.y;
    m.vy += GRAVITY * dt;
    m.vx *= airDragX;
    m.x += m.vx * dt;
    m.y += m.vy * dt;

    // Collide with staggered pegs using crisp binary Galton deflections
    for (let p = 0; p < pegs.length; p++) {
      const peg = pegs[p];
      const dx = m.x - peg.x;
      const dy = m.y - peg.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < rSumSq && dSq > 0.0001) {
        const dist = Math.sqrt(dSq);
        let nx = dx / dist;
        let ny = dy / dist;
        // Independent 50/50 binary nudge at each peg so 11 rows build a smooth Gaussian bell
        const sideKick = rand() < 0.5 ? -1 : 1;
        m.x = peg.x + nx * (rSum + 0.25);
        m.y = peg.y + ny * (rSum + 0.25);
        const vn = m.vx * nx + m.vy * ny;
        if (vn < 0) {
          m.vx = m.vx * 0.42 + sideKick * (board.spacingX * 2.15 + rand() * 24);
          m.vy = Math.max(24, (m.vy - (1 + RESTITUTION) * vn * ny) * 0.72);
        }
        peg.flash = 1;
      }
    }

    // Side boundaries
    if (m.x < leftWall) {
      m.x = leftWall;
      m.vx = Math.abs(m.vx) * 0.6;
    } else if (m.x > rightWall) {
      m.x = rightWall;
      m.vx = -Math.abs(m.vx) * 0.6;
    }

    // Settle into collector bin
    if (m.y >= board.binTop) {
      const rawBin = Math.floor((m.x - (board.cx - board.w / 2)) / board.spacingX);
      const binIdx = Math.max(0, Math.min(BIN_COUNT - 1, rawBin));
      bins[binIdx]++;
      totalSettled++;
      marbles.splice(i, 1);
      if (totalSettled >= MAX_SETTLED && flushTimer <= 0) {
        flushTimer = 0.7;
      }
    }
  }
}

function draw() {
  ctx.clearRect(0, 0, width, height);

  // Subtle architectural drafting grid
  ctx.strokeStyle = 'rgba(25, 22, 18, 0.045)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 36; x < width; x += 36) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
  }
  for (let y = 36; y < height; y += 36) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }
  ctx.stroke();

  const left = board.cx - board.w / 2;
  const right = board.cx + board.w / 2;
  const binHeight = board.bottom - board.binTop;

  // Board frame & subtle warm backing plate
  ctx.fillStyle = 'rgba(255, 252, 245, 0.62)';
  ctx.beginPath();
  ctx.roundRect(left - 22, board.top - 32, board.w + 44, board.bottom - board.top + 48, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(25, 22, 18, 0.14)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Funnel hopper at top
  ctx.strokeStyle = '#8c7b67';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(board.cx - 42, board.top - 26);
  ctx.lineTo(board.cx - 12, board.top + 2);
  ctx.moveTo(board.cx + 42, board.top - 26);
  ctx.lineTo(board.cx + 12, board.top + 2);
  ctx.stroke();

  // Collector bin dividers and filled columns
  const maxBin = Math.max(18, ...bins);
  const flushAlpha = flushTimer > 0 ? Math.max(0.15, flushTimer / 0.7) : 1;

  for (let b = 0; b < BIN_COUNT; b++) {
    const bx = left + b * board.spacingX;
    const count = bins[b];
    const barH = Math.min(binHeight - 8, (count / (maxBin * 1.12)) * (binHeight - 14));

    if (barH > 1) {
      ctx.globalAlpha = flushAlpha;
      ctx.fillStyle = b === 5 || b === 6 ? '#c84b24' : '#2c594d';
      ctx.beginPath();
      ctx.roundRect(bx + 4, board.bottom - barH, board.spacingX - 8, barH, [4, 4, 0, 0]);
      ctx.fill();

      // Stacked marble dots inside each column
      const cols = 2;
      const dotR = Math.min(3.5, (board.spacingX - 14) / 4.5);
      const visibleDots = Math.min(count, Math.floor((barH - 4) / (dotR * 2.15)) * cols);
      ctx.fillStyle = 'rgba(255, 249, 238, 0.42)';
      for (let d = 0; d < visibleDots; d++) {
        const col = d % cols;
        const row = Math.floor(d / cols);
        const dx = bx + board.spacingX * (col === 0 ? 0.34 : 0.66);
        const dy = board.bottom - 5 - row * dotR * 2.15;
        ctx.beginPath();
        ctx.arc(dx, dy, dotR * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Glass divider wall
    ctx.strokeStyle = 'rgba(25, 22, 18, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx, board.binTop);
    ctx.lineTo(bx, board.bottom);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(right, board.binTop);
  ctx.lineTo(right, board.bottom);
  ctx.moveTo(left, board.bottom);
  ctx.lineTo(right, board.bottom);
  ctx.stroke();

  // Theoretical Gaussian bell-curve overlay
  ctx.strokeStyle = 'rgba(200, 75, 36, 0.72)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  const peakH = Math.min(binHeight - 10, (totalSettled * 0.22 / (maxBin * 1.12)) * (binHeight - 14));
  const curveAmp = Math.max(binHeight * 0.35, peakH);
  const sigma = board.spacingX * 1.85;
  for (let i = 0; i <= 60; i++) {
    const x = left + (i / 60) * board.w;
    const z = (x - board.cx) / sigma;
    const y = board.bottom - curveAmp * Math.exp(-(z * z) * 0.5);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // Brass pegs with impact flash rings
  for (let i = 0; i < pegs.length; i++) {
    const peg = pegs[i];
    if (peg.flash > 0.02) {
      ctx.strokeStyle = `rgba(200, 75, 36, ${peg.flash * 0.75})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(peg.x, peg.y, PEG_RADIUS + (1 - peg.flash) * 11, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = peg.flash > 0.2 ? '#c84b24' : '#b2863d';
    ctx.beginPath();
    ctx.arc(peg.x, peg.y, PEG_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 250, 235, 0.7)';
    ctx.beginPath();
    ctx.arc(peg.x - 1.3, peg.y - 1.3, PEG_RADIUS * 0.34, 0, Math.PI * 2);
    ctx.fill();
  }

  // Falling marbles with motion streaks
  for (let i = 0; i < marbles.length; i++) {
    const m = marbles[i];
    ctx.strokeStyle = m.hue === 0 ? 'rgba(25, 22, 18, 0.22)' : 'rgba(200, 75, 36, 0.28)';
    ctx.lineWidth = MARBLE_RADIUS * 1.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(m.trailX, m.trailY);
    ctx.lineTo(m.x, m.y);
    ctx.stroke();

    ctx.fillStyle = m.hue === 0 ? '#1d2420' : '#c84b24';
    ctx.beginPath();
    ctx.arc(m.x, m.y, MARBLE_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.arc(m.x - 1.7, m.y - 1.7, MARBLE_RADIUS * 0.32, 0, Math.PI * 2);
    ctx.fill();
  }

  settledEl.textContent = String(totalSettled).padStart(3, '0');
  activeEl.textContent = String(marbles.length).padStart(2, '0');
}

buildGeometry();
// Warm-start physics so frame 0 opens with an active cascade and rising bell curve
const fixedDt = 1 / 120;
const warmSteps = Math.round(WARMUP_SECONDS / fixedDt);
for (let s = 0; s < warmSteps; s++) {
  stepPhysics(fixedDt);
}
draw();

hero.addEventListener('pointerdown', () => spawnMarble(6));
new ResizeObserver(() => {
  buildGeometry();
  draw();
}).observe(hero);

let lastTime = performance.now();
function frame(now) {
  const elapsed = Math.min(0.25, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const substeps = Math.max(1, Math.min(24, Math.ceil(elapsed / fixedDt)));
  const stepDt = elapsed / substeps;
  for (let i = 0; i < substeps; i++) {
    stepPhysics(stepDt);
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
