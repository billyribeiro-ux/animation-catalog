/**
 * Wireworld Electron Circuit: authentic 4-state Wireworld cellular automaton simulating two
 * clock generators, forward-conducting diodes guarding an OR junction, a reverse-blocking
 * diode demo branch and a recirculating output pulse bus on a crisp schematic board.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 56; // grid width in Wireworld cells
const ROWS = 27; // grid height in Wireworld cells
const TICKS_PER_SEC = 8.5; // automaton generations stepped per second
const WARMUP_TICKS = 14; // initial ticks stepped so pulses populate every bus on frame 0
// ---------------------------------------------------------------------------------------------

// Wireworld cell states: 0 empty, 1 electron head, 2 electron tail, 3 copper conductor.
const EMPTY = 0;
const HEAD = 1;
const TAIL = 2;
const WIRE = 3;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const tickEl = document.querySelector('[data-tick]');
const headsEl = document.querySelector('[data-heads]');
const pulsesEl = document.querySelector('[data-pulses]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

// Pre-rendered glow sprite so frame rendering never allocates gradients.
const glowSprite = document.createElement('canvas');
glowSprite.width = 64;
glowSprite.height = 64;
const gctx = glowSprite.getContext('2d');
const rg = gctx.createRadialGradient(32, 32, 2, 32, 32, 30);
rg.addColorStop(0, 'rgba(70, 246, 255, 0.85)');
rg.addColorStop(0.38, 'rgba(56, 218, 255, 0.28)');
rg.addColorStop(1, 'rgba(56, 218, 255, 0)');
gctx.fillStyle = rg;
gctx.fillRect(0, 0, 64, 64);

let grid = new Uint8Array(COLS * ROWS);
let nextGrid = new Uint8Array(COLS * ROWS);
let tickCount = 0;
let outputPulses = 0;
let tickCarry = 0;
let lastMs = 0;
let width = 1280;
let height = 720;
let scale = 1;

const idx = (x, y) => y * COLS + x;
const setCell = (x, y, val) => {
  if (x >= 0 && x < COLS && y >= 0 && y < ROWS) grid[idx(x, y)] = val;
};

function drawHWire(x0, x1, y) {
  const a = Math.min(x0, x1);
  const b = Math.max(x0, x1);
  for (let x = a; x <= b; x++) setCell(x, y, WIRE);
}

function drawVWire(x, y0, y1) {
  const a = Math.min(y0, y1);
  const b = Math.max(y0, y1);
  for (let y = a; y <= b; y++) setCell(x, y, WIRE);
}

// Chamfered clock loop of length 2*(len+1) around (x0..x0+len+1, yCenter-1..yCenter+1).
function buildClock(x0, yCenter, len, seedOffset) {
  for (let x = x0 + 1; x <= x0 + len; x++) {
    setCell(x, yCenter - 1, WIRE);
    setCell(x, yCenter + 1, WIRE);
  }
  setCell(x0, yCenter, WIRE);
  setCell(x0 + len + 1, yCenter, WIRE);
  // Seed electron moving clockwise across top edge.
  setCell(x0 + 1 + seedOffset, yCenter - 1, TAIL);
  setCell(x0 + 2 + seedOffset, yCenter - 1, HEAD);
}

// Verified Wireworld diode: dir = 1 conducts left->right; dir = -1 blocks left->right (conducts right->left).
function buildDiode(cx, cy, dir) {
  setCell(cx, cy - 1, WIRE);
  setCell(cx + 1, cy - 1, WIRE);
  setCell(cx, cy + 1, WIRE);
  setCell(cx + 1, cy + 1, WIRE);
  if (dir === 1) {
    setCell(cx, cy, WIRE);
    setCell(cx + 1, cy, EMPTY);
  } else {
    setCell(cx, cy, EMPTY);
    setCell(cx + 1, cy, WIRE);
  }
}

const PROBE_X = 42;
const PROBE_Y = 10;

function buildCircuit() {
  grid.fill(EMPTY);
  tickCount = 0;
  outputPulses = 0;

  // 1. Upper Master Clock A (period 14) feeding upper forward diode -> OR gate.
  buildClock(3, 8, 6, 1);
  drawHWire(11, 27, 8);
  buildDiode(18, 8, 1); // conducts left -> right

  // 2. Lower Clock B (period 16) feeding lower forward diode -> OR gate.
  buildClock(3, 12, 7, 3);
  drawHWire(12, 27, 12);
  buildDiode(18, 12, 1); // conducts left -> right

  // 3. OR-Gate combining upper (y=8) and lower (y=12) protected lines into output bus (y=10).
  setCell(28, 9, WIRE);
  setCell(28, 11, WIRE);
  drawHWire(29, 49, 10);

  // Output bus splits into a visual display ring on the far right (x=46..52, y=6..14).
  setCell(50, 9, WIRE);
  setCell(51, 8, WIRE);
  drawVWire(52, 6, 7);
  drawHWire(44, 51, 5);
  setCell(43, 6, WIRE);
  setCell(42, 7, WIRE);
  drawHWire(36, 41, 7);
  buildDiode(38, 7, -1); // one-way feedback guard (right -> left)

  // Bottom continuation of output display snake
  setCell(50, 11, WIRE);
  setCell(51, 12, WIRE);
  drawVWire(52, 13, 15);
  drawHWire(38, 51, 16);
  setCell(37, 15, WIRE);
  setCell(36, 14, WIRE);
  drawHWire(33, 35, 13);

  // 4. Dedicated Reverse-Blocking Diode showcase (y=21):
  // Left clock fires right into a REVERSED diode that absorbs every pulse on contact,
  // while a right-side clock fires left through a forward-aligned diode into a detector loop.
  buildClock(3, 21, 5, 1);
  drawHWire(10, 26, 21);
  buildDiode(17, 21, -1); // blocks left->right pulses cleanly!

  // Right-side paired forward demo showing clear passage into an indicator ring
  buildClock(30, 21, 5, 2);
  drawHWire(37, 51, 21);
  buildDiode(42, 21, 1);
  // Small return loop on far right so passing pulses visibly circulate
  setCell(52, 20, WIRE);
  setCell(52, 22, WIRE);
  drawHWire(48, 51, 19);
  drawHWire(48, 51, 23);
  setCell(47, 20, WIRE);
  setCell(47, 22, WIRE);

  for (let i = 0; i < WARMUP_TICKS; i++) stepAutomaton();
}

function stepAutomaton() {
  const prevProbe = grid[idx(PROBE_X, PROBE_Y)];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const i = y * COLS + x;
      const s = grid[i];
      if (s === EMPTY) {
        nextGrid[i] = EMPTY;
      } else if (s === HEAD) {
        nextGrid[i] = TAIL;
      } else if (s === TAIL) {
        nextGrid[i] = WIRE;
      } else {
        let heads = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= ROWS) continue;
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx;
            if (nx < 0 || nx >= COLS) continue;
            if (grid[ny * COLS + nx] === HEAD) heads++;
          }
        }
        nextGrid[i] = heads === 1 || heads === 2 ? HEAD : WIRE;
      }
    }
  }
  const tmp = grid;
  grid = nextGrid;
  nextGrid = tmp;
  tickCount++;
  if (prevProbe !== HEAD && grid[idx(PROBE_X, PROBE_Y)] === HEAD) {
    outputPulses++;
  }
}

const LABELS = [
  { x: 6.5, y: 5.5, text: 'CLOCK A · 14T', color: '#83a89f' },
  { x: 18.8, y: 5.5, text: 'DIODE FWD ▶', color: '#46e8f2' },
  { x: 29.0, y: 5.5, text: 'OR JUNCTION', color: '#f4b24e' },
  { x: 45.0, y: 3.6, text: 'OUTPUT BUS', color: '#83a89f' },
  { x: 6.5, y: 15.2, text: 'CLOCK B · 16T', color: '#83a89f' },
  { x: 18.8, y: 15.2, text: 'DIODE FWD ▶', color: '#46e8f2' },
  { x: 6.0, y: 18.3, text: 'TEST CLK', color: '#83a89f' },
  { x: 17.8, y: 18.3, text: 'REVERSE DIODE ✕ BLOCKED', color: '#ff6a4d' },
  { x: 42.5, y: 18.0, text: 'PASS DIODE ▶', color: '#46e8f2' },
];

function render() {
  // Deep PCB solder-mask background
  ctx.fillStyle = '#07100e';
  ctx.fillRect(0, 0, width, height);

  const marginX = Math.round(width * 0.04);
  const topY = Math.round(height * 0.17);
  const botY = Math.round(height * 0.89);
  const availW = width - marginX * 2;
  const availH = botY - topY;
  const cell = Math.floor(Math.min(availW / COLS, availH / ROWS));
  const boardW = cell * COLS;
  const boardH = cell * ROWS;
  const ox = Math.round((width - boardW) * 0.5);
  const oy = Math.round(topY + (availH - boardH) * 0.5);

  // Subtle circuit-board backing frame
  ctx.fillStyle = '#0a1714';
  ctx.strokeStyle = 'rgba(70, 232, 242, 0.15)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(ox - 12, oy - 12, boardW + 24, boardH + 24, 12);
  ctx.fill();
  ctx.stroke();

  // Faint PCB pad dots
  ctx.fillStyle = 'rgba(128, 178, 166, 0.08)';
  for (let y = 0; y < ROWS; y += 2) {
    for (let x = 0; x < COLS; x += 2) {
      ctx.fillRect(ox + x * cell + cell * 0.45, oy + y * cell + cell * 0.45, 2, 2);
    }
  }

  // Highlight schematic boxes around key functional blocks
  const drawZone = (gx, gy, gw, gh, stroke) => {
    ctx.save();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(ox + gx * cell - 4, oy + gy * cell - 4, gw * cell + 8, gh * cell + 8);
    ctx.restore();
  };
  drawZone(17.4, 6.7, 3.2, 3.6, 'rgba(70, 232, 242, 0.28)');
  drawZone(17.4, 10.7, 3.2, 3.6, 'rgba(70, 232, 242, 0.28)');
  drawZone(16.4, 19.7, 3.2, 3.6, 'rgba(255, 106, 77, 0.36)');
  drawZone(41.4, 19.7, 3.2, 3.6, 'rgba(70, 232, 242, 0.28)');

  // Render Wireworld cells
  const pad = Math.max(1.2, cell * 0.12);
  const inner = cell - pad * 2;
  const r = Math.max(2, cell * 0.2);
  const headCoords = [];

  for (let y = 0; y < ROWS; y++) {
    const py = oy + y * cell + pad;
    for (let x = 0; x < COLS; x++) {
      const s = grid[y * COLS + x];
      if (s === EMPTY) continue;
      const px = ox + x * cell + pad;
      if (s === WIRE) {
        ctx.fillStyle = '#bd7f2b';
        ctx.beginPath();
        ctx.roundRect(px, py, inner, inner, r);
        ctx.fill();
        ctx.fillStyle = '#dfab58';
        ctx.fillRect(px + inner * 0.2, py + inner * 0.18, inner * 0.6, Math.max(1.5, inner * 0.18));
      } else if (s === TAIL) {
        ctx.fillStyle = '#ff5738';
        ctx.beginPath();
        ctx.roundRect(px, py, inner, inner, r);
        ctx.fill();
        ctx.fillStyle = '#ff9878';
        ctx.fillRect(px + inner * 0.22, py + inner * 0.22, inner * 0.56, inner * 0.24);
      } else {
        ctx.fillStyle = '#38f6ff';
        ctx.beginPath();
        ctx.roundRect(px - 0.5, py - 0.5, inner + 1, inner + 1, r);
        ctx.fill();
        ctx.fillStyle = '#e8ffff';
        ctx.fillRect(px + inner * 0.24, py + inner * 0.24, inner * 0.52, inner * 0.52);
        headCoords.push([ox + (x + 0.5) * cell, oy + (y + 0.5) * cell]);
      }
    }
  }

  // Blit pre-rendered soft glow onto active electron heads
  const glowSize = cell * 3.4;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < headCoords.length; i++) {
    const [hx, hy] = headCoords[i];
    ctx.drawImage(glowSprite, hx - glowSize * 0.5, hy - glowSize * 0.5, glowSize, glowSize);
  }
  ctx.restore();

  // Silkscreen component labels
  ctx.font = `600 ${Math.max(9, Math.round(10.5 * scale))}px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < LABELS.length; i++) {
    const lb = LABELS[i];
    ctx.fillStyle = lb.color;
    ctx.fillText(lb.text, ox + lb.x * cell, oy + lb.y * cell);
  }

  tickEl.textContent = String(tickCount).padStart(4, '0');
  headsEl.textContent = String(headCoords.length).padStart(2, '0');
  pulsesEl.textContent = String(outputPulses).padStart(2, '0');
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));
}

new ResizeObserver(layout).observe(hero);
layout();
buildCircuit();
render();

function frame(now) {
  if (!lastMs) lastMs = now;
  const elapsed = Math.min(0.28, Math.max(0, (now - lastMs) / 1000));
  lastMs = now;
  tickCarry += elapsed * TICKS_PER_SEC;
  const steps = Math.min(5, Math.floor(tickCarry));
  if (steps > 0) {
    tickCarry -= steps;
    for (let i = 0; i < steps; i++) stepAutomaton();
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
