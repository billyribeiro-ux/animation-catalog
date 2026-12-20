/**
 * Connect Four at match point. The board is a real 7x6 grid holding a near-win position:
 * one click on the lit column releases a checker that clatters down behind the lattice
 * (visible through the holes), lands with a plastic squash-and-rebound, and the moment it
 * seats, the four-across line sweeps across in a glowing red stroke. Any column can be
 * played, turns alternate, and only a real connect four ignites the line.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 7;
const ROWS = 6;
const START_DELAY = 60; // ms from click to release
const DROP_MS = 800; // fall down the lattice
const SQUASH_MS = 140; // plastic squash on landing
const REBOUND_MS = 150; // first rebound up
const REBOUND_H = 13; // rebound height in px at design size
const SETTLE_MS = 190; // second, smaller bounce
const REBOUND2_H = 4;
const LINE_DELAY = 30; // ignition starts after the checker seats
const LINE_MS = 420; // sweep across the four
const TINT = 0.12; // idle highlight on the playable column
// ---------------------------------------------------------------------------------------------

const COL = {
  redA: '#f2624f',
  redB: '#b32c22',
  yelA: '#f6cf55',
  yelB: '#c99a1d',
  panel: '#1e3266',
  panelDark: '#14224a',
  line: '#ff6a52',
  lineCore: '#ffdcb4',
};

const boardBox = document.querySelector('[data-board]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const statusEl = document.querySelector('[data-status]');
const chip = document.querySelector('[data-chip]');

const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
[
  [5, 1, 'R'],
  [5, 2, 'R'],
  [5, 3, 'R'],
  [5, 4, 'Y'],
  [5, 5, 'Y'],
  [4, 1, 'Y'],
  [4, 2, 'Y'],
  [4, 4, 'R'],
].forEach(([r, c, v]) => {
  grid[r][c] = v;
});

let turn = 'R';
let fall = null; // { col, row, color, t0, seated }
let win = null; // { cells, t0 }
let dust = null; // { x, y, t0 }
let W = 1;
let H = 1;
let cell = 40;
let ox = 0;
let oy = 0;
let gradR = null;
let gradY = null;
const hits = [];

function layout() {
  const box = boardBox.getBoundingClientRect();
  W = Math.max(10, box.width);
  H = Math.max(10, box.height);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cell = Math.min(W / (COLS + 0.62), H / (ROWS + 0.85));
  ox = (W - cell * COLS) / 2;
  oy = (H - cell * ROWS) / 2 - cell * 0.12;
  const r = cell * 0.42;
  gradR = ctx.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.15, 0, 0, r);
  gradR.addColorStop(0, COL.redA);
  gradR.addColorStop(1, COL.redB);
  gradY = ctx.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.15, 0, 0, r);
  gradY.addColorStop(0, COL.yelA);
  gradY.addColorStop(1, COL.yelB);
  placeHits();
}

function placeHits() {
  if (!hits.length) {
    for (let c = 0; c < COLS; c++) {
      const d = document.createElement('div');
      d.className = 'hit' + (c === 0 ? ' hit-win' : '');
      d.addEventListener('pointerdown', () => dropIn(c));
      boardBox.appendChild(d);
      hits.push(d);
    }
  }
  hits.forEach((d, c) => {
    d.style.left = ((ox + c * cell) / W) * 100 + '%';
    d.style.width = (cell / W) * 100 + '%';
  });
  chip.style.left = Math.max(0, ox - 4) + 'px';
}

function dropIn(col) {
  if (fall || win) return;
  let row = -1;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (!grid[r][col]) {
      row = r;
      break;
    }
  }
  if (row < 0) return;
  fall = { col, row, color: turn, t0: performance.now(), seated: false };
  statusEl.innerHTML =
    turn === 'R'
      ? `Red drops · column ${col + 1}`
      : `Yellow drops · column ${col + 1}`;
}

function judge(now) {
  const { row, col, color } = fall;
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (const [dr, dc] of dirs) {
    const cells = [[row, col]];
    for (const s of [1, -1]) {
      let r = row + dr * s;
      let c = col + dc * s;
      while (r >= 0 && r < ROWS && c >= 0 && c < COLS && grid[r][c] === color) {
        cells.push([r, c]);
        r += dr * s;
        c += dc * s;
      }
    }
    if (cells.length >= 4) {
      cells.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
      win = { cells, t0: now + LINE_DELAY };
      statusEl.innerHTML =
        color === 'R'
          ? `<b>Red wins</b> · ${cells.length} across`
          : `<b>Yellow wins</b> · ${cells.length} across`;
      chip.style.opacity = '0';
      return;
    }
  }
  turn = color === 'R' ? 'Y' : 'R';
  statusEl.textContent = turn === 'R' ? 'Move 10 · Red to play' : 'Yellow to play';
}

function checker(x, y, kind, sx, sy) {
  const r = cell * 0.42;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = kind === 'R' ? gradR : gradY;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = r * 0.09;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.8, -2.5, -1.25);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = r * 0.13;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}

function draw(now) {
  ctx.clearRect(0, 0, W, H);
  const m = cell * 0.16;
  const px = ox - m;
  const py = oy - m;
  const pw = cell * COLS + m * 2;
  const ph = cell * ROWS + m * 2;

  // feet under the panel
  ctx.fillStyle = COL.panelDark;
  const fw = cell * 0.9;
  ctx.beginPath();
  ctx.roundRect(ox + cell * 1.1, py + ph - 4, fw, cell * 0.28, 6);
  ctx.roundRect(ox + cell * (COLS - 2.0), py + ph - 4, fw, cell * 0.28, 6);
  ctx.fill();

  // idle highlight on the playable column
  if (!fall && !win) {
    ctx.fillStyle = `rgba(255, 106, 82, ${TINT})`;
    ctx.beginPath();
    ctx.roundRect(ox + 2, py - cell * 0.3, cell - 4, ph + cell * 0.34, 10);
    ctx.fill();
  }

  // seated checkers, behind the lattice (the fall cell stays with the falling checker)
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c] && !(fall && fall.seated && r === fall.row && c === fall.col)) {
        checker(ox + (c + 0.5) * cell, oy + (r + 0.5) * cell, grid[r][c], 1, 1);
      }
    }
  }

  // falling checker: release above the mouth, gravity fall behind the panel, plastic bounce
  if (fall) {
    const t = now - fall.t0;
    const seatY = oy + (fall.row + 0.5) * cell;
    const cx = ox + (fall.col + 0.5) * cell;
    const mouthY = oy - cell * 0.62;
    if (t < START_DELAY) {
      checker(cx, mouthY, fall.color, 1, 1);
    } else if (t < START_DELAY + DROP_MS) {
      const p = (t - START_DELAY) / DROP_MS;
      const y = mouthY + (seatY - mouthY) * p * p;
      checker(cx, y, fall.color, 1, 1);
      if (p > 0.12 && p < 0.92) {
        ctx.globalAlpha = 0.16;
        checker(cx, y - cell * 0.55, fall.color, 1, 1);
        ctx.globalAlpha = 0.08;
        checker(cx, y - cell * 1.05, fall.color, 1, 1);
        ctx.globalAlpha = 1;
      }
    } else {
      const u = t - START_DELAY - DROP_MS;
      if (!fall.seated) {
        fall.seated = true;
        grid[fall.row][fall.col] = fall.color;
        dust = { x: cx, y: seatY, t0: now };
        judge(now);
      }
      let sx = 1;
      let sy = 1;
      let dy = 0;
      if (u < SQUASH_MS) {
        const q = u / SQUASH_MS;
        sy = 1 - 0.22 * q;
        sx = 1 + 0.16 * q;
      } else if (u < SQUASH_MS + REBOUND_MS) {
        const q = (u - SQUASH_MS) / REBOUND_MS;
        dy = -REBOUND_H * Math.sin(q * Math.PI);
        sy = 1 - 0.1 * Math.sin(q * Math.PI);
      } else if (u < SQUASH_MS + REBOUND_MS + SETTLE_MS) {
        const q = (u - SQUASH_MS - REBOUND_MS) / SETTLE_MS;
        dy = -REBOUND2_H * Math.sin(q * Math.PI);
      } else {
        fall = null;
      }
      if (fall) checker(cx, seatY + dy, fall.color, sx, sy);
    }
  }

  // impact dust
  if (dust) {
    const t = now - dust.t0;
    if (t > 320) {
      dust = null;
    } else {
      const q = t / 320;
      ctx.strokeStyle = `rgba(233, 226, 205, ${0.55 * (1 - q)})`;
      ctx.lineWidth = 2.5;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(
          dust.x + s * cell * 0.36,
          dust.y + cell * 0.3,
          (4 + 10 * q) * 1,
          s > 0 ? -1.0 : Math.PI - 0.1,
          s > 0 ? -0.1 : Math.PI + 1.0
        );
        ctx.stroke();
      }
    }
  }

  // the lattice panel, holes cut out so the checkers show through
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 16);
  const hr = cell * 0.4;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const hx = ox + (c + 0.5) * cell;
      const hy = oy + (r + 0.5) * cell;
      ctx.moveTo(hx + hr, hy);
      ctx.arc(hx, hy, hr, 0, Math.PI * 2, true);
    }
  }
  ctx.fillStyle = COL.panel;
  ctx.fill('evenodd');

  // hole rims with a top inner shade
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const hx = ox + (c + 0.5) * cell;
      const hy = oy + (r + 0.5) * cell;
      ctx.beginPath();
      ctx.arc(hx, hy, hr, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(6, 10, 26, 0.6)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(hx, hy, hr - 1.5, Math.PI * 1.05, Math.PI * 1.85);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
  ctx.beginPath();
  ctx.roundRect(px + 0.5, py + 0.5, pw - 1, ph - 1, 16);
  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // the winning line sweeps across and keeps pulsing
  if (win && now >= win.t0) {
    const p = Math.min(1, (now - win.t0) / LINE_MS);
    const cs = win.cells.map(([r, c]) => [ox + (c + 0.5) * cell, oy + (r + 0.5) * cell]);
    const [x0, y0] = cs[0];
    const [x1, y1] = cs[cs.length - 1];
    const dx = x1 - x0;
    const dyv = y1 - y0;
    const len = Math.hypot(dx, dyv) || 1;
    const ux = dx / len;
    const uy = dyv / len;
    const ext = cell * 0.22;
    const ax = x0 - ux * ext;
    const ay = y0 - uy * ext;
    const bx = x1 + ux * ext;
    const by = y1 + uy * ext;
    const ex = ax + (bx - ax) * p;
    const ey = ay + (by - ay) * p;
    const pulse = p >= 1 ? 0.72 + 0.28 * Math.sin((now - win.t0 - LINE_MS) / 260) : 1;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.lineCap = 'round';
    ctx.lineWidth = cell * 0.16;
    ctx.shadowColor = 'rgba(255, 64, 40, 0.9)';
    ctx.shadowBlur = 18;
    ctx.strokeStyle = COL.line;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.lineWidth = cell * 0.06;
    ctx.strokeStyle = COL.lineCore;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.restore();
  }
}

function frame(now) {
  draw(now);
  requestAnimationFrame(frame);
}

layout();
draw(performance.now());
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
