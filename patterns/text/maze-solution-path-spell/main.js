import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const COLS = 67;
const ROWS = 29;
const TOTAL = COLS * ROWS;

// Wall bitmask
const N = 1;
const E = 2;
const S = 4;
const W = 8;

const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
const DIR = [N, E, S, W];
const OPP = [S, W, N, E];

const canvas = document.getElementById('maze-canvas');
const ctx = canvas.getContext('2d');

const phaseDot = document.getElementById('phase-dot');
const phaseLabel = document.getElementById('phase-label');
const caption = document.getElementById('caption');
const mVisited = document.getElementById('m-visited');
const mFrontier = document.getElementById('m-frontier');
const mRoute = document.getElementById('m-route');
const progressBar = document.getElementById('progress-bar');

const idx = (x, y) => y * COLS + x;

// Deterministic PRNG so the maze looks identical and balanced every load
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Build guaranteed self-avoiding route spelling "SOUL" with equal-length twin arcs for "O"
function buildMaze() {
  const walls = new Uint8Array(TOTAL); // bit = OPEN passage
  const visited = new Uint8Array(TOTAL);
  const isLetterCell = new Uint8Array(TOTAL);
  const isConnectorCell = new Uint8Array(TOTAL);
  const isSolution = new Uint8Array(TOTAL);

  function carveEdge(x1, y1, x2, y2) {
    const i1 = idx(x1, y1);
    const i2 = idx(x2, y2);
    if (x2 === x1 + 1 && y2 === y1) {
      walls[i1] |= E;
      walls[i2] |= W;
    } else if (x2 === x1 - 1 && y2 === y1) {
      walls[i1] |= W;
      walls[i2] |= E;
    } else if (y2 === y1 + 1 && x2 === x1) {
      walls[i1] |= S;
      walls[i2] |= N;
    } else if (y2 === y1 - 1 && x2 === x1) {
      walls[i1] |= N;
      walls[i2] |= S;
    }
  }

  function addPolyline(points, kind) {
    const cells = [];
    for (let k = 0; k < points.length - 1; k++) {
      let [x, y] = points[k];
      const [tx, ty] = points[k + 1];
      const sx = Math.sign(tx - x);
      const sy = Math.sign(ty - y);
      if (k === 0) {
        visited[idx(x, y)] = 1;
        cells.push([x, y]);
      }
      while (x !== tx || y !== ty) {
        const nx = x + sx;
        const ny = y + sy;
        carveEdge(x, y, nx, ny);
        x = nx;
        y = ny;
        visited[idx(x, y)] = 1;
        cells.push([x, y]);
      }
    }
    for (const [cx, cy] of cells) {
      if (kind === 'letter') isLetterCell[idx(cx, cy)] = 1;
      else isConnectorCell[idx(cx, cy)] = 1;
    }
    return points;
  }

  const entryPoints = [[0, 20], [8, 20]];
  const sPts = [[8, 20], [16, 20], [16, 14], [8, 14], [8, 8], [16, 8]];
  const cSO = [[16, 8], [19, 8], [19, 14], [22, 14]];
  // Twin equal-length arcs for "O": both 6 + 8 + 6 = 20 steps!
  const oTop = [[22, 14], [22, 8], [30, 8], [30, 14]];
  const oBot = [[22, 14], [22, 20], [30, 20], [30, 14]];
  const cOU = [[30, 14], [33, 14], [33, 8], [36, 8]];
  const uPts = [[36, 8], [36, 20], [44, 20], [44, 8]];
  const cUL = [[44, 8], [46, 8], [46, 5], [48, 5], [48, 8], [50, 8]];
  const lPts = [[50, 8], [50, 20], [58, 20]];
  const exitPoints = [[58, 20], [66, 20]];

  const letterPolylines = [
    addPolyline(sPts, 'letter'),
    addPolyline(oTop, 'letter'),
    addPolyline(oBot, 'letter'),
    addPolyline(uPts, 'letter'),
    addPolyline(lPts, 'letter'),
  ];

  const connectorPolylines = [
    addPolyline(entryPoints, 'connector'),
    addPolyline(cSO, 'connector'),
    addPolyline(cOU, 'connector'),
    addPolyline(cUL, 'connector'),
    addPolyline(exitPoints, 'connector'),
  ];

  // Carve remaining maze cells as strict dead-end trees off the protected path (no shortcuts!)
  const rand = mulberry32(40917);
  const frontier = [];
  const inFrontier = new Uint8Array(TOTAL);

  function addNeighbors(cx, cy) {
    for (let d = 0; d < 4; d++) {
      const nx = cx + DX[d];
      const ny = cy + DY[d];
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const ni = idx(nx, ny);
      if (!visited[ni] && !inFrontier[ni]) {
        inFrontier[ni] = 1;
        frontier.push([nx, ny]);
      }
    }
  }

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (visited[idx(x, y)]) addNeighbors(x, y);
    }
  }

  while (frontier.length > 0) {
    // Growing-tree mix: 70% newest (long dramatic corridors), 30% random (organic branches)
    const pick =
      rand() < 0.72
        ? frontier.length - 1
        : Math.floor(rand() * frontier.length);
    const [cx, cy] = frontier.splice(pick, 1)[0];
    const ci = idx(cx, cy);
    if (visited[ci]) continue;

    // Connect to one already-visited neighbor
    const candidates = [];
    for (let d = 0; d < 4; d++) {
      const nx = cx + DX[d];
      const ny = cy + DY[d];
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      if (visited[idx(nx, ny)]) candidates.push([nx, ny]);
    }
    if (candidates.length === 0) continue;
    const [px, py] = candidates[Math.floor(rand() * candidates.length)];
    carveEdge(cx, cy, px, py);
    visited[ci] = 1;
    addNeighbors(cx, cy);
  }

  // Genuine BFS from Entry (0, 20)
  const entry = idx(0, 20);
  const exit = idx(COLS - 1, 20);
  const distStart = new Int32Array(TOTAL).fill(-1);
  const distEnd = new Int32Array(TOTAL).fill(-1);

  function bfs(startIdx, out) {
    const q = new Int32Array(TOTAL);
    let head = 0;
    let tail = 0;
    out[startIdx] = 0;
    q[tail++] = startIdx;
    let maxD = 0;
    while (head < tail) {
      const cur = q[head++];
      const d = out[cur];
      if (d > maxD) maxD = d;
      const cx = cur % COLS;
      const cy = (cur - cx) / COLS;
      const mask = walls[cur];
      for (let k = 0; k < 4; k++) {
        if ((mask & DIR[k]) === 0) continue;
        const nx = cx + DX[k];
        const ny = cy + DY[k];
        const ni = idx(nx, ny);
        if (out[ni] === -1) {
          out[ni] = d + 1;
          q[tail++] = ni;
        }
      }
    }
    return maxD;
  }

  const maxDist = bfs(entry, distStart);
  bfs(exit, distEnd);
  const shortestLen = distStart[exit];

  for (let i = 0; i < TOTAL; i++) {
    if (distStart[i] !== -1 && distEnd[i] !== -1 && distStart[i] + distEnd[i] === shortestLen) {
      isSolution[i] = 1;
    }
  }

  return {
    walls,
    distStart,
    maxDist,
    shortestLen,
    isSolution,
    isLetterCell,
    isConnectorCell,
    letterPolylines,
    connectorPolylines,
  };
}

const maze = buildMaze();

let vw = 1280;
let vh = 720;
let dpr = 1;
let cell = 17;
let ox = 70;
let oy = 120;

function resize() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  canvas.style.width = `${vw}px`;
  canvas.style.height = `${vh}px`;

  const topPad = 88;
  const botPad = 72;
  const sidePad = 64;
  const availW = Math.max(300, vw - sidePad * 2);
  const availH = Math.max(200, vh - topPad - botPad);
  cell = Math.max(5, Math.min(availW / COLS, availH / ROWS));
  const mw = COLS * cell;
  const mh = ROWS * cell;
  ox = Math.floor((vw - mw) * 0.5);
  oy = Math.floor(topPad + (availH - mh) * 0.5);
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const range = (p, a, b) => clamp01((p - a) / (b - a));
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function drawPolyline(pts, stroke, lineWidth) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const px = ox + (pts[i][0] + 0.5) * cell;
    const py = oy + (pts[i][1] + 0.5) * cell;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function drawWalls(floodWave, solFade) {
  const wallBase = solFade > 0.01 ? 0.34 - solFade * 0.14 : 0.34;
  const mw = COLS * cell;
  const mh = ROWS * cell;

  // Outer blueprint coordinate frame
  ctx.save();
  ctx.strokeStyle = `rgba(110, 148, 194, ${(0.22 - solFade * 0.08).toFixed(3)})`;
  ctx.lineWidth = 1;
  ctx.strokeRect(ox - 6, oy - 6, mw + 12, mh + 12);

  // Subtle corner bracket ticks
  const tick = 10;
  ctx.strokeStyle = `rgba(130, 178, 224, ${(0.45 - solFade * 0.1).toFixed(3)})`;
  ctx.lineWidth = 1.4;
  const corners = [
    [ox - 6, oy - 6, 1, 1],
    [ox + mw + 6, oy - 6, -1, 1],
    [ox - 6, oy + mh + 6, 1, -1],
    [ox + mw + 6, oy + mh + 6, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx + sx * tick, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + sy * tick);
    ctx.stroke();
  }

  // Batched maze walls (unlit + subtly brightened where flood hits)
  ctx.beginPath();
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const m = maze.walls[idx(x, y)];
      const x0 = ox + x * cell;
      const y0 = oy + y * cell;
      const x1 = x0 + cell;
      const y1 = y0 + cell;
      // Entry opening on west of (0,20), exit opening on east of (66,20)
      if ((m & N) === 0) {
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y0);
      }
      if ((m & W) === 0 && !(x === 0 && y === 20)) {
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0, y1);
      }
      if (y === ROWS - 1 && (m & S) === 0) {
        ctx.moveTo(x0, y1);
        ctx.lineTo(x1, y1);
      }
      if (x === COLS - 1 && (m & E) === 0 && !(x === COLS - 1 && y === 20)) {
        ctx.moveTo(x1, y0);
        ctx.lineTo(x1, y1);
      }
    }
  }
  ctx.strokeStyle = `rgba(92, 128, 168, ${wallBase.toFixed(3)})`;
  ctx.lineWidth = Math.max(1, cell * 0.09);
  ctx.lineCap = 'square';
  ctx.stroke();

  // Illuminated flooded walls overlay for crisp architectural depth
  if (floodWave > 0.01 && solFade < 0.99) {
    const litAlpha = (1 - solFade * 0.72) * 0.56;
    ctx.beginPath();
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const i = idx(x, y);
        const d = maze.distStart[i];
        if (d < 0 || d > floodWave) continue;
        const m = maze.walls[i];
        const x0 = ox + x * cell;
        const y0 = oy + y * cell;
        const x1 = x0 + cell;
        const y1 = y0 + cell;
        if ((m & N) === 0) { ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); }
        if ((m & W) === 0 && !(x === 0 && y === 20)) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); }
        if (y === ROWS - 1 && (m & S) === 0) { ctx.moveTo(x0, y1); ctx.lineTo(x1, y1); }
        if (x === COLS - 1 && (m & E) === 0 && !(x === COLS - 1 && y === 20)) { ctx.moveTo(x1, y0); ctx.lineTo(x1, y1); }
      }
    }
    ctx.strokeStyle = `rgba(72, 223, 242, ${litAlpha.toFixed(3)})`;
    ctx.lineWidth = Math.max(1, cell * 0.095);
    ctx.stroke();
  }

  ctx.restore();
}

function drawMarkers(solReveal) {
  const entryY = oy + 20.5 * cell;
  const exitY = oy + 20.5 * cell;
  const mw = COLS * cell;

  ctx.save();
  ctx.font = '700 10px "Inter Var", sans-serif';
  ctx.textBaseline = 'middle';

  // Entry arrow + label
  ctx.fillStyle = '#48dff2';
  ctx.beginPath();
  ctx.moveTo(ox - 10, entryY);
  ctx.lineTo(ox - 20, entryY - 5.5);
  ctx.lineTo(ox - 20, entryY + 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.textAlign = 'right';
  ctx.fillText('IN', ox - 25, entryY);

  // Exit arrow + label
  const exitColor = solReveal > 0.25 ? '#ffbe52' : '#8493a8';
  ctx.fillStyle = exitColor;
  ctx.beginPath();
  ctx.moveTo(ox + mw + 20, exitY);
  ctx.lineTo(ox + mw + 10, exitY - 5.5);
  ctx.lineTo(ox + mw + 10, exitY + 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillText('OUT', ox + mw + 25, exitY);
  ctx.restore();
}

function render(p) {
  progressBar.style.width = `${(p * 100).toFixed(2)}%`;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, vw, vh);

  // Subtle background glow centered on maze
  const solGlowAlpha = easeInOut(range(p, 0.72, 1.0));
  const bgGrad = ctx.createRadialGradient(vw * 0.5, vh * 0.5, 40, vw * 0.5, vh * 0.5, vw * 0.56);
  bgGrad.addColorStop(0, solGlowAlpha > 0.01 ? `rgba(52, 34, 14, ${(solGlowAlpha * 0.42).toFixed(3)})` : 'rgba(18, 30, 48, 0.55)');
  bgGrad.addColorStop(1, 'rgba(7, 11, 18, 0)');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, vw, vh);

  // Phase mapping:
  // 0.00      -> bare maze (0 flooded)
  // 0.08..0.72-> BFS solver flood surges outward (52% at p=0.5!)
  // 0.70..1.00-> flood dims softly, shortest winning path thickens into glowing "SOUL"
  const floodFrac = clamp01((p - 0.04) / 0.74);
  const floodWave = floodFrac * (maze.maxDist + 8);
  const solFade = easeInOut(range(p, 0.68, 0.90));
  const solReveal = easeOutCubic(range(p, 0.68, 0.96));

  // Floor fill for flooded cells
  let visitedCount = 0;
  let frontierCount = 0;
  const inset = Math.max(1, cell * 0.14);
  const size = cell - inset * 2;
  const band = Math.max(5, maze.maxDist * 0.065);

  if (floodFrac > 0.001) {
    const dimMul = 1 - solFade * 0.76;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const i = idx(x, y);
        const d = maze.distStart[i];
        if (d < 0 || d > floodWave) continue;
        visitedCount++;
        const delta = floodWave - d;
        const px = ox + x * cell + inset;
        const py = oy + y * cell + inset;
        if (delta < band && solFade < 0.85) {
          frontierCount++;
          const hot = 1 - delta / band;
          ctx.fillStyle = `rgba(92, 240, 255, ${(dimMul * (0.28 + hot * 0.65)).toFixed(3)})`;
        } else {
          const depth = clamp01(d / Math.max(1, maze.maxDist));
          const r = Math.round(14 + depth * 12);
          const g = Math.round(68 + (1 - depth) * 76);
          const b = Math.round(124 + (1 - depth) * 66);
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(dimMul * 0.48).toFixed(3)})`;
        }
        ctx.fillRect(px, py, size, size);
      }
    }
  }

  // Crisp maze walls over floor flood
  drawWalls(floodWave, solFade);

  // Subtle entry pulse dot at p = 0
  if (p < 0.14) {
    const px = ox + 0.5 * cell;
    const py = oy + 20.5 * cell;
    const pulseR = cell * (0.42 + (1 - p / 0.14) * 0.25);
    ctx.beginPath();
    ctx.arc(px, py, pulseR, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(72, 223, 242, 0.24)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, py, cell * 0.24, 0, Math.PI * 2);
    ctx.fillStyle = '#48dff2';
    ctx.fill();
  }

  // Winning route thickens into glowing "SOUL"
  if (solReveal > 0.005) {
    const connW = cell * (0.16 + solReveal * 0.16);
    const letterGlowW = cell * (0.95 + solReveal * 0.65);
    const letterMidW = cell * (0.42 + solReveal * 0.34);
    const letterCoreW = cell * (0.18 + solReveal * 0.14);

    // Thin connector runs linking Entry -> S -> O -> U -> L -> Exit
    for (const poly of maze.connectorPolylines) {
      drawPolyline(poly, `rgba(255, 190, 82, ${(solReveal * 0.16).toFixed(3)})`, connW * 3.0);
      drawPolyline(poly, `rgba(92, 214, 232, ${(solReveal * 0.62).toFixed(3)})`, connW);
    }

    // Thick glowing letterforms traced by the solution turns
    for (const poly of maze.letterPolylines) {
      drawPolyline(poly, `rgba(255, 138, 36, ${(solReveal * 0.20).toFixed(3)})`, letterGlowW * 1.45);
      drawPolyline(poly, `rgba(255, 174, 52, ${(solReveal * 0.42).toFixed(3)})`, letterGlowW * 0.85);
      drawPolyline(poly, `rgba(255, 204, 92, ${(solReveal * 0.94).toFixed(3)})`, letterMidW);
      drawPolyline(poly, `rgba(255, 248, 222, ${(solReveal * 0.98).toFixed(3)})`, letterCoreW);
    }
  }

  drawMarkers(solReveal);
  ctx.restore();

  // HUD updates
  mVisited.textContent = `${visitedCount.toLocaleString()} / ${TOTAL.toLocaleString()}`;
  mFrontier.textContent = `${frontierCount}`;

  if (p < 0.08) {
    phaseDot.className = 'phase-dot';
    phaseLabel.textContent = 'Bare Maze';
    caption.textContent = 'One continuous shortest route lies hidden inside 1,943 cells.';
    mRoute.textContent = '—';
    mRoute.className = '';
  } else if (p < 0.68) {
    const pct = Math.round((visitedCount / TOTAL) * 100);
    phaseDot.className = 'phase-dot is-flood';
    phaseLabel.textContent = `Flooding · ${pct}%`;
    caption.textContent = 'Breadth-first wavefront expands down every corridor and dead end.';
    mRoute.textContent = 'Searching…';
    mRoute.className = 'is-cyan';
  } else {
    phaseDot.className = 'phase-dot is-solved';
    phaseLabel.textContent = 'Solution Locked';
    caption.textContent = 'Dead ends recede; the winning turns thicken to spell “SOUL”.';
    mRoute.textContent = `${maze.shortestLen} steps · SOUL`;
    mRoute.className = 'is-gold';
  }
}

const proxy = { p: 0 };

await document.fonts.ready;
resize();
render(REDUCED ? 1 : 0);

gsap.to(proxy, {
  p: 1,
  ease: 'none',
  onUpdate: () => render(proxy.p),
  scrollTrigger: {
    trigger: '.scroll-track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: REDUCED ? 0 : SCRUB,
  },
});

window.addEventListener('resize', () => {
  resize();
  render(REDUCED ? 1 : proxy.p);
  ScrollTrigger.refresh();
});
