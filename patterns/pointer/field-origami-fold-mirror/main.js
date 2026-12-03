/**
 * Origami fold mirror field.
 *
 * A grid of metallic quads is scored along alternating diagonal creases. Within the pointer's
 * radius of influence, each quad's active triangular flap hinges upward around its crease in
 * 2.5D orthographic projection, exposing a warm dark copper cavity beneath while its rotated
 * surface normal catches a directional studio specular reflection.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 15; // horizontal quad count
const ROWS = 9; // vertical quad count
const INFLUENCE_RADIUS = 310; // px radius around the pointer that lifts facets
const MAX_FOLD_DEG = 82; // maximum hinge angle in degrees
const POINTER_FOLLOW = 11; // exponential smoothing rate for pointer tracking (1/s)
const FOLD_FOLLOW = 10; // exponential smoothing rate for facet crease hinges (1/s)
const REST_ANCHOR = [0.76, 0.34]; // normalized resting focus before hover
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const angleOut = document.querySelector('[data-angle]');
const countOut = document.querySelector('[data-count]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let cells = [];

const pointer = {
  targetX: 0,
  targetY: 0,
  x: 0,
  y: 0,
  active: false,
};

function buildGrid() {
  const padX = Math.round(width * 0.045);
  const padTop = Math.round(height * 0.11);
  const padBottom = Math.round(height * 0.14);
  const gridW = width - padX * 2;
  const gridH = height - padTop - padBottom;
  const cellW = gridW / COLS;
  const cellH = gridH / ROWS;
  const gap = Math.max(2, Math.min(cellW, cellH) * 0.055);

  const prev = cells;
  cells = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const idx = r * COLS + c;
      const x = padX + c * cellW + gap * 0.5;
      const y = padTop + r * cellH + gap * 0.5;
      const w = cellW - gap;
      const h = cellH - gap;
      const parity = (r + c) % 2;
      const fold = prev[idx] ? prev[idx].fold : 0;
      cells.push({
        x,
        y,
        w,
        h,
        cx: x + w * 0.5,
        cy: y + h * 0.5,
        parity,
        fold,
      });
    }
  }
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!pointer.active) {
    pointer.targetX = width * REST_ANCHOR[0];
    pointer.targetY = height * REST_ANCHOR[1];
    pointer.x = pointer.targetX;
    pointer.y = pointer.targetY;
  }
  buildGrid();
}

function computeTargetFold(cell, px, py) {
  const dx = cell.cx - px;
  const dy = cell.cy - py;
  const dist = Math.hypot(dx, dy);
  if (dist >= INFLUENCE_RADIUS) return 0;
  const u = 1 - dist / INFLUENCE_RADIUS;
  return u * u * (3 - 2 * u);
}

function seedInitialFolds() {
  for (let i = 0; i < cells.length; i++) {
    cells[i].fold = computeTargetFold(cells[i], pointer.x, pointer.y);
  }
}

function drawQuad(cell) {
  const { x, y, w, h, parity, fold } = cell;
  const maxRad = (MAX_FOLD_DEG * Math.PI) / 180;
  const angle = fold * maxRad;

  // Define the two crease endpoints A and B, the stationary corner S, and the folding corner F.
  let ax, ay, bx, by, sx, sy, fx, fy;
  if (parity === 0) {
    // Diagonal from bottom-left to top-right; top-left folds across toward bottom-right
    ax = x;
    ay = y + h;
    bx = x + w;
    by = y;
    sx = x + w;
    sy = y + h;
    fx = x;
    fy = y;
  } else {
    // Diagonal from top-left to bottom-right; top-right folds across toward bottom-left
    ax = x;
    ay = y;
    bx = x + w;
    by = y + h;
    sx = x;
    sy = y + h;
    fx = x + w;
    fy = y;
  }

  // Foot of perpendicular from F onto crease line AB
  const abx = bx - ax;
  const aby = by - ay;
  const abLenSq = abx * abx + aby * aby;
  const t = ((fx - ax) * abx + (fy - ay) * aby) / abLenSq;
  const px = ax + abx * t;
  const py = ay + aby * t;

  // Vector from crease foot P to folding tip F
  const vx = fx - px;
  const vy = fy - py;

  // Orthographic 2.5D projection of the hinged tip + slight vertical lift for depth
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const liftY = -sinA * Math.hypot(vx, vy) * 0.24;
  const tipX = px + vx * cosA;
  const tipY = py + vy * cosA + liftY;

  // Base recessed cavity exposed when the flap lifts
  if (fold > 0.01) {
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineTo(fx, fy);
    ctx.closePath();
    const cavityShade = 22 + Math.round(fold * 46);
    const cavityGrad = ctx.createLinearGradient(fx, fy, px, py);
    cavityGrad.addColorStop(0, `rgb(${48 + cavityShade}, ${24 + Math.round(cavityShade * 0.4)}, 18)`);
    cavityGrad.addColorStop(1, '#1a1513');
    ctx.fillStyle = cavityGrad;
    ctx.fill();

    // Subtle interior architectural grid line inside cavity
    ctx.strokeStyle = `rgba(226, 134, 88, ${0.22 + fold * 0.35})`;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // Stationary half (base silver-stone facet)
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.lineTo(sx, sy);
  ctx.closePath();
  const baseTone = 216 - Math.round(fold * 18);
  ctx.fillStyle = `rgb(${baseTone}, ${baseTone - 3}, ${baseTone - 8})`;
  ctx.fill();
  ctx.strokeStyle = 'rgba(24, 23, 20, 0.14)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Cast shadow of the lifted flap onto the stationary half
  if (fold > 0.02) {
    const shX = px + vx * (cosA - sinA * 0.38);
    const shY = py + vy * (cosA - sinA * 0.38) + sinA * 9;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineTo(sx, sy);
    ctx.closePath();
    ctx.clip();

    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineTo(shX, shY);
    ctx.closePath();
    ctx.fillStyle = `rgba(18, 16, 14, ${0.08 + fold * 0.34})`;
    ctx.fill();
    ctx.restore();
  }

  // Hinged origami mirror flap
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.lineTo(tipX, tipY);
  ctx.closePath();

  // Mirror shading driven by rotated facet normal against directional studio light
  const vLen = Math.hypot(vx, vy) || 1;
  const nx = (vx / vLen) * sinA;
  const ny = (vy / vLen) * sinA;
  const nz = cosA;

  // Light vector from upper-left front
  const lx = -0.45;
  const ly = -0.58;
  const lz = 0.68;
  const ndotl = Math.max(0, nx * lx + ny * ly + nz * lz);
  const spec = Math.pow(Math.max(0, ndotl), 5);

  const grad = ctx.createLinearGradient(px, py, tipX, tipY);
  if (fold < 0.02) {
    grad.addColorStop(0, '#dad6ce');
    grad.addColorStop(1, '#e4e0d8');
  } else {
    const hiR = Math.min(255, Math.round(182 + ndotl * 64 + spec * 70));
    const hiG = Math.min(255, Math.round(186 + ndotl * 60 + spec * 68));
    const hiB = Math.min(255, Math.round(196 + ndotl * 52 + spec * 65));
    const loR = Math.min(255, Math.round(92 + ndotl * 95 + fold * 28));
    const loG = Math.min(255, Math.round(98 + ndotl * 92 + fold * 18));
    const loB = Math.min(255, Math.round(110 + ndotl * 90 + fold * 10));
    grad.addColorStop(0, `rgb(${loR}, ${loG}, ${loB})`);
    grad.addColorStop(0.55, `rgb(${hiR}, ${hiG}, ${hiB})`);
    grad.addColorStop(1, spec > 0.3 ? '#ffffff' : `rgb(${Math.min(255, hiR + 18)}, ${Math.min(255, hiG + 14)}, ${Math.min(255, hiB + 10)})`);
  }

  ctx.fillStyle = grad;
  ctx.fill();

  // Crisp metallic edge bevel on the lifted flap
  ctx.strokeStyle = fold > 0.05 ? `rgba(255, 255, 255, ${0.35 + fold * 0.55})` : 'rgba(24, 23, 20, 0.14)';
  ctx.lineWidth = fold > 0.05 ? 1.15 : 0.75;
  ctx.stroke();

  // Crease ridge highlight
  if (fold > 0.04) {
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.strokeStyle = `rgba(194, 65, 28, ${fold * 0.65})`;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}

function render(dt) {
  const pAlpha = 1 - Math.exp(-POINTER_FOLLOW * dt);
  const fAlpha = 1 - Math.exp(-FOLD_FOLLOW * dt);

  pointer.x += (pointer.targetX - pointer.x) * pAlpha;
  pointer.y += (pointer.targetY - pointer.y) * pAlpha;

  ctx.clearRect(0, 0, width, height);

  // Subtle architectural stone paper background with faint radial light
  ctx.fillStyle = '#ece8df';
  ctx.fillRect(0, 0, width, height);

  let peakFold = 0;
  let activeCount = 0;

  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const target = computeTargetFold(cell, pointer.x, pointer.y);
    cell.fold += (target - cell.fold) * fAlpha;
    if (cell.fold > peakFold) peakFold = cell.fold;
    if (cell.fold > 0.08) activeCount++;
    drawQuad(cell);
  }

  // Subtle geometric influence ring around pointer
  ctx.save();
  ctx.beginPath();
  ctx.arc(pointer.x, pointer.y, 18, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(194, 65, 28, 0.55)';
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pointer.x, pointer.y, 3, 0, Math.PI * 2);
  ctx.fillStyle = '#c2411c';
  ctx.fill();
  ctx.restore();

  angleOut.textContent = `${String(Math.round(peakFold * MAX_FOLD_DEG)).padStart(2, '0')}°`;
  countOut.textContent = String(activeCount).padStart(2, '0');
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.active = true;
  pointer.targetX = event.clientX - rect.left;
  pointer.targetY = event.clientY - rect.top;
});

stage.addEventListener('pointerenter', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.active = true;
  pointer.targetX = event.clientX - rect.left;
  pointer.targetY = event.clientY - rect.top;
});

window.addEventListener('resize', resize);

resize();
seedInitialFolds();
render(0.016);

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
