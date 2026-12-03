/**
 * Procedural recursive-backtracker maze that carves its corridors step-by-step with a glowing
 * frontier head and subtle visited stack trail. Driven by wall-clock time so every frame
 * advances cleanly regardless of render speed.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 24; // maze columns
const ROWS = 16; // maze rows
const STEPS_PER_SEC = 58; // carving steps per second
const WARMUP_STEPS = 48; // steps already carved on load
const HEAD_COLOR = '#ff6b4a'; // glowing frontier head color
const STACK_COLOR = 'rgba(255, 107, 74, 0.22)'; // active recursion stack trail
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

// Pre-compute the entire carving transcript once so any timestamp renders deterministically.
function buildTranscript(seed) {
  let rng = seed;
  const rand = () => {
    rng = (rng * 16807) % 2147483647;
    return (rng - 1) / 2147483646;
  };

  const visited = new Uint8Array(COLS * ROWS);
  const stack = [[0, 0]];
  visited[0] = 1;
  const steps = [{ x: 0, y: 0, fromX: 0, fromY: 0, stackLen: 1, stackTop: [0, 0] }];
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1];
    const neighbors = [];
    for (let d = 0; d < 4; d++) {
      const nx = cx + dirs[d][0];
      const ny = cy + dirs[d][1];
      if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && !visited[ny * COLS + nx]) {
        neighbors.push([nx, ny]);
      }
    }
    if (neighbors.length > 0) {
      const [nx, ny] = neighbors[Math.floor(rand() * neighbors.length)];
      visited[ny * COLS + nx] = 1;
      stack.push([nx, ny]);
      steps.push({ x: nx, y: ny, fromX: cx, fromY: cy, push: true, stackSnapshot: stack.slice() });
    } else {
      stack.pop();
      const top = stack.length > 0 ? stack[stack.length - 1] : [cx, cy];
      steps.push({ x: top[0], y: top[1], fromX: cx, fromY: cy, push: false, stackSnapshot: stack.slice() });
    }
  }
  return steps;
}

const transcript = buildTranscript(31337);
const totalSteps = transcript.length;

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(now) {
  ctx.fillStyle = '#0a0c10';
  ctx.fillRect(0, 0, width, height);

  const areaX = width * 0.44;
  const areaW = width * 0.5;
  const areaH = height * 0.78;
  const cell = Math.floor(Math.min(areaW / COLS, areaH / ROWS));
  const mazeW = cell * COLS;
  const mazeH = cell * ROWS;
  const ox = Math.round(areaX + (areaW - mazeW) * 0.5);
  const oy = Math.round((height - mazeH) * 0.5);

  // Subtle uncarved grid backdrop.
  ctx.fillStyle = '#11151d';
  ctx.fillRect(ox - 2, oy - 2, mazeW + 4, mazeH + 4);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let c = 0; c <= COLS; c++) {
    ctx.moveTo(ox + c * cell, oy);
    ctx.lineTo(ox + c * cell, oy + mazeH);
  }
  for (let r = 0; r <= ROWS; r++) {
    ctx.moveTo(ox, oy + r * cell);
    ctx.lineTo(ox + mazeW, oy + r * cell);
  }
  ctx.stroke();

  const currentStep = Math.floor(WARMUP_STEPS + now * STEPS_PER_SEC) % totalSteps;

  // Draw carved corridors as thick connected passages.
  const corridorW = Math.max(4, Math.floor(cell * 0.62));
  ctx.lineCap = 'square';
  ctx.strokeStyle = '#1f2633';
  ctx.lineWidth = corridorW;
  ctx.beginPath();
  for (let i = 1; i <= currentStep; i++) {
    const s = transcript[i];
    if (!s.push) continue;
    ctx.moveTo(ox + (s.fromX + 0.5) * cell, oy + (s.fromY + 0.5) * cell);
    ctx.lineTo(ox + (s.x + 0.5) * cell, oy + (s.y + 0.5) * cell);
  }
  ctx.stroke();

  // Crisp inner highlight on carved paths.
  ctx.strokeStyle = 'rgba(215, 226, 245, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Active recursion stack trail.
  const head = transcript[currentStep];
  if (head.stackSnapshot && head.stackSnapshot.length > 1) {
    ctx.strokeStyle = STACK_COLOR;
    ctx.lineWidth = corridorW * 0.72;
    ctx.beginPath();
    for (let i = 0; i < head.stackSnapshot.length; i++) {
      const [sx, sy] = head.stackSnapshot[i];
      const px = ox + (sx + 0.5) * cell;
      const py = oy + (sy + 0.5) * cell;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Glowing frontier head.
  const hx = ox + (head.x + 0.5) * cell;
  const hy = oy + (head.y + 0.5) * cell;
  ctx.fillStyle = 'rgba(255, 107, 74, 0.26)';
  ctx.beginPath();
  ctx.arc(hx, hy, cell * 0.75, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = HEAD_COLOR;
  ctx.fillRect(hx - corridorW * 0.45, hy - corridorW * 0.45, corridorW * 0.9, corridorW * 0.9);
}

new ResizeObserver(resize).observe(hero);
resize();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
