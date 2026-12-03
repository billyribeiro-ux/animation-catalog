/**
 * Sierpinski Chaos Game.
 *
 * Pre-generates a seeded chaos-game sequence of midpoint jumps toward three triangle vertices,
 * then reveals the growing fractal point cloud as a pure function of time while continuously
 * rotating the three vertex palette tints and tracing the newest live hops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_POINTS = 5600; // total fractal points plotted over one cycle
const CYCLE_SECONDS = 7.2; // seconds to grow the fractal before resetting smoothly
const WARMUP = 1.65; // seconds already populated on initial frame
const HUE_SPEED = 42; // degrees per second the vertex palette rotates
const DOT_SIZE = 2.2; // base pixel size of each glowing fractal point
const TRAIL_HOPS = 14; // number of recent jumps connected by luminous guide lines
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const phaseEl = document.querySelector('[data-phase]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Normalized equilateral triangle vertices centered around (0, 0).
const UNIT_VERTS = [
  { x: 0, y: -0.96 },
  { x: -0.89, y: 0.62 },
  { x: 0.89, y: 0.62 },
];

// Deterministic chaos-game trajectory stored in flat typed arrays (zero per-frame allocations).
const px = new Float32Array(MAX_POINTS);
const py = new Float32Array(MAX_POINTS);
const pv = new Uint8Array(MAX_POINTS);

let seed = 133791;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

let curX = 0.08;
let curY = 0.04;
// Discard initial burn-in steps so every plotted point sits cleanly on the attractor.
for (let i = 0; i < 16; i++) {
  const v = UNIT_VERTS[(rand() * 3) | 0];
  curX = (curX + v.x) * 0.5;
  curY = (curY + v.y) * 0.5;
}
for (let i = 0; i < MAX_POINTS; i++) {
  const vi = (rand() * 3) | 0;
  const v = UNIT_VERTS[vi];
  curX = (curX + v.x) * 0.5;
  curY = (curY + v.y) * 0.5;
  px[i] = curX;
  py[i] = curY;
  pv[i] = vi;
}

// Pre-rendered soft white glow sprite tinted via offscreen/layered fills for vertex beacons.
const glowSprite = document.createElement('canvas');
glowSprite.width = 96;
glowSprite.height = 96;
const gCtx = glowSprite.getContext('2d');
const gGrad = gCtx.createRadialGradient(48, 48, 2, 48, 48, 48);
gGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
gGrad.addColorStop(0.28, 'rgba(255, 255, 255, 0.38)');
gGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
gCtx.fillStyle = gGrad;
gCtx.fillRect(0, 0, 96, 96);

let width = 1;
let height = 1;
let cx = 0;
let cy = 0;
let radius = 200;
let bgGlow = null;
const screenVerts = [
  { x: 0, y: 0 },
  { x: 0, y: 0 },
  { x: 0, y: 0 },
];
const sx = new Float32Array(MAX_POINTS);
const sy = new Float32Array(MAX_POINTS);

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 900;
  cx = side ? width * 0.64 : width * 0.5;
  cy = side ? height * 0.53 : height * 0.58;
  radius = Math.min(width * (side ? 0.34 : 0.44), height * 0.44);

  for (let i = 0; i < 3; i++) {
    screenVerts[i].x = cx + UNIT_VERTS[i].x * radius;
    screenVerts[i].y = cy + UNIT_VERTS[i].y * radius;
  }
  for (let i = 0; i < MAX_POINTS; i++) {
    sx[i] = cx + px[i] * radius;
    sy[i] = cy + py[i] * radius;
  }

  bgGlow = ctx.createRadialGradient(cx, cy, radius * 0.05, cx, cy, radius * 1.45);
  bgGlow.addColorStop(0, 'rgba(34, 62, 108, 0.24)');
  bgGlow.addColorStop(0.55, 'rgba(14, 22, 42, 0.12)');
  bgGlow.addColorStop(1, 'rgba(7, 9, 15, 0)');
}

function render(now) {
  const cycleT = (now + WARMUP) % CYCLE_SECONDS;
  const progress = cycleT / CYCLE_SECONDS;
  const fadeOut = progress > 0.9 ? (1 - progress) / 0.1 : 1;
  // Smooth ease-out-in population growth so early frames already read clearly and density surges.
  const density = Math.min(1, 0.14 + 0.86 * Math.pow(Math.min(1, progress / 0.88), 1.35));
  const activeCount = Math.max(24, Math.floor(density * MAX_POINTS));

  const hueBase = (195 + now * HUE_SPEED) % 360;
  const hues = [hueBase, (hueBase + 118) % 360, (hueBase + 236) % 360];
  const coreColors = [
    `hsl(${hues[0].toFixed(1)}, 94%, 66%)`,
    `hsl(${hues[1].toFixed(1)}, 92%, 64%)`,
    `hsl(${hues[2].toFixed(1)}, 94%, 68%)`,
  ];
  const haloColors = [
    `hsla(${hues[0].toFixed(1)}, 95%, 56%, 0.22)`,
    `hsla(${hues[1].toFixed(1)}, 95%, 54%, 0.22)`,
    `hsla(${hues[2].toFixed(1)}, 95%, 58%, 0.22)`,
  ];

  countEl.textContent = String(activeCount).padStart(4, '0');
  phaseEl.textContent = `${String(Math.round(hueBase)).padStart(3, '0')}°`;

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#07090f';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, width, height);

  // Subtle geometric construction frame.
  ctx.strokeStyle = 'rgba(180, 204, 240, 0.13)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(screenVerts[0].x, screenVerts[0].y);
  ctx.lineTo(screenVerts[1].x, screenVerts[1].y);
  ctx.lineTo(screenVerts[2].x, screenVerts[2].y);
  ctx.closePath();
  ctx.stroke();

  // Median guidelines to centroid.
  ctx.strokeStyle = 'rgba(180, 204, 240, 0.055)';
  ctx.setLineDash([4, 6]);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(screenVerts[i].x, screenVerts[i].y);
    ctx.lineTo(cx, cy);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Plot fractal points grouped by vertex tint (only 6 fillStyle switches per frame).
  ctx.globalCompositeOperation = 'lighter';
  const halfHalo = DOT_SIZE * 1.45;
  const sizeHalo = DOT_SIZE * 2.9;
  const halfDot = DOT_SIZE * 0.5;

  ctx.globalAlpha = 0.85 * fadeOut;
  for (let v = 0; v < 3; v++) {
    ctx.fillStyle = haloColors[v];
    for (let i = 0; i < activeCount; i++) {
      if (pv[i] === v) {
        ctx.fillRect(sx[i] - halfHalo, sy[i] - halfHalo, sizeHalo, sizeHalo);
      }
    }
    ctx.fillStyle = coreColors[v];
    for (let i = 0; i < activeCount; i++) {
      if (pv[i] === v) {
        ctx.fillRect(sx[i] - halfDot, sy[i] - halfDot, DOT_SIZE, DOT_SIZE);
      }
    }
  }

  // Highlight recent chaos-game jumps so the midpoint rule is visibly in action.
  const trailStart = Math.max(1, activeCount - TRAIL_HOPS);
  ctx.lineWidth = 1.25;
  for (let i = trailStart; i < activeCount; i++) {
    const tNorm = (i - trailStart + 1) / TRAIL_HOPS;
    ctx.globalAlpha = tNorm * 0.65 * fadeOut;
    ctx.strokeStyle = coreColors[pv[i]];
    ctx.beginPath();
    ctx.moveTo(sx[i - 1], sy[i - 1]);
    ctx.lineTo(sx[i], sy[i]);
    ctx.stroke();
  }

  // Active target ray from current point to its chosen vertex.
  const head = activeCount - 1;
  const headV = screenVerts[pv[head]];
  ctx.globalAlpha = 0.55 * fadeOut;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(sx[head], sy[head]);
  ctx.lineTo(headV.x, headV.y);
  ctx.stroke();
  ctx.globalAlpha = 0.9 * fadeOut;
  ctx.drawImage(glowSprite, sx[head] - 18, sy[head] - 18, 36, 36);

  // Luminous vertex beacons.
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 3; i++) {
    const v = screenVerts[i];
    const active = pv[head] === i;
    const pulse = active ? 1.25 : 0.82 + 0.14 * Math.sin(now * 3.2 + i * 2.1);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = active ? 0.85 : 0.45;
    const s = 44 * pulse;
    ctx.drawImage(glowSprite, v.x - s * 0.5, v.y - s * 0.5, s, s);
    ctx.restore();

    ctx.globalAlpha = 1;
    ctx.fillStyle = coreColors[i];
    ctx.beginPath();
    ctx.arc(v.x, v.y, active ? 5.5 : 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(v.x, v.y, active ? 11 : 8.5, 0, Math.PI * 2);
    ctx.stroke();
  }
}

new ResizeObserver(() => {
  layout();
  render(performance.now() / 1000);
}).observe(hero);

layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
