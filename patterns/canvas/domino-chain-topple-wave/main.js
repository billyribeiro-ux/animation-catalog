/**
 * Domino Chain Topple Wave.
 * Thirty-six 3D-extruded domino tiles stand along a sweeping S-curve in oblique isometric
 * perspective. A propagating chain-reaction wave topples each tile onto the next with crisp
 * floor shadows and impact ticks, followed by a sequential mechanical reset sweep.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TILE_COUNT = 36; // dominoes placed along the curved path
const WAVE_DURATION = 3.1; // seconds for the topple front to traverse the full chain
const RESET_DURATION = 1.3; // seconds for the tiles to ripple back upright
const FALL_DURATION = 0.26; // seconds a single domino takes to tip onto its neighbor
const MAX_TILT = 1.24; // final shingled resting angle in radians
const WARMUP = 0.85; // seconds into the wave on load
// ---------------------------------------------------------------------------------------------

const CYCLE = WAVE_DURATION + RESET_DURATION;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let unit = 1;
let originX = 720;
let originY = 420;
let scale = 320;

// Precompute evenly spaced path samples along a graceful S-curve in world (x, z)
function curvePoint(u) {
  // u in [0, 1]
  const x = -1.18 + u * 2.38;
  const z = Math.sin(u * Math.PI * 1.75 - 0.35) * 0.52 + (u - 0.5) * 0.35;
  return { x, z };
}

const tiles = [];
const rawSamples = 240;
const arcLen = [0];
let prev = curvePoint(0);
for (let i = 1; i <= rawSamples; i++) {
  const cur = curvePoint(i / rawSamples);
  arcLen.push(arcLen[i - 1] + Math.hypot(cur.x - prev.x, cur.z - prev.z));
  prev = cur;
}
const totalLen = arcLen[rawSamples];

for (let i = 0; i < TILE_COUNT; i++) {
  const target = (i / (TILE_COUNT - 1)) * totalLen;
  let idx = 1;
  while (idx < rawSamples && arcLen[idx] < target) idx++;
  const seg = arcLen[idx] - arcLen[idx - 1] || 1;
  const u = (idx - 1 + (target - arcLen[idx - 1]) / seg) / rawSamples;
  const p = curvePoint(u);
  const pNext = curvePoint(Math.min(1, u + 0.004));
  const pPrev = curvePoint(Math.max(0, u - 0.004));
  const tx = pNext.x - pPrev.x;
  const tz = pNext.z - pPrev.z;
  const tl = Math.hypot(tx, tz) || 1;
  tiles.push({
    index: i,
    u,
    x: p.x,
    z: p.z,
    tx: tx / tl,
    tz: tz / tl,
    // Binormal perpendicular to path tangent on floor plane
    bx: -tz / tl,
    bz: tx / tl,
    accent: i % 6 === 0,
  });
}

// Painter's depth order (back-to-front in oblique projection)
const drawOrder = [...tiles].sort((a, b) => (a.z * 0.62 - a.x * 0.14) - (b.z * 0.62 - b.x * 0.14));

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));
  originX = width * 0.56;
  originY = height * 0.62;
  scale = Math.min(width * 0.34, height * 0.56);
}

function project(wx, wy, wz) {
  return {
    x: originX + (wx * 0.92 + wz * 0.32) * scale,
    y: originY + (-wy * 0.95 + wz * 0.52 - wx * 0.14) * scale,
  };
}

function tileTilt(tileIndex, cycleTime) {
  const frac = tileIndex / (TILE_COUNT - 1);
  if (cycleTime < WAVE_DURATION) {
    const start = frac * (WAVE_DURATION - FALL_DURATION);
    const local = (cycleTime - start) / FALL_DURATION;
    if (local <= 0) return 0;
    if (local >= 1) return MAX_TILT;
    // Accelerating tip with slight settled cushion at contact
    const ease = local < 0.7 ? (local / 0.7) * (local / 0.7) * 0.88 : 0.88 + Math.sin(((local - 0.7) / 0.3) * (Math.PI / 2)) * 0.12;
    return ease * MAX_TILT;
  }
  // Smooth sequential wave standing the tiles back up
  const rt = (cycleTime - WAVE_DURATION) / RESET_DURATION;
  const riseStart = frac * 0.58;
  const local = (rt - riseStart) / 0.42;
  if (local <= 0) return MAX_TILT;
  if (local >= 1) return 0;
  const ease = 1 - Math.pow(1 - local, 3);
  return MAX_TILT * (1 - ease);
}

function drawQuad(pts, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(0.8, 1 * unit);
    ctx.stroke();
  }
}

function drawTile(tile, tilt) {
  const halfW = 0.088; // half-width across binormal
  const thick = 0.032; // thickness along tangent
  const h = 0.27; // standing height
  const cosA = Math.cos(tilt);
  const sinA = Math.sin(tilt);

  // Pivot around leading bottom edge so tiles hinge cleanly forward
  const toWorld = (lt, lh, lb) => {
    // Rotate (lt, lh) around (0, 0) in tangent-up plane
    const rt = lt * cosA + lh * sinA;
    const rh = -lt * sinA + lh * cosA;
    return {
      wx: tile.x + tile.tx * rt + tile.bx * lb,
      wy: Math.max(0, rh),
      wz: tile.z + tile.tz * rt + tile.bz * lb,
    };
  };

  // Projected soft floor shadow
  const sh = [
    toWorld(-thick, 0, -halfW),
    toWorld(0, 0, -halfW),
    toWorld(0, h, -halfW),
    toWorld(0, h, halfW),
    toWorld(0, 0, halfW),
    toWorld(-thick, 0, halfW),
  ].map((v) => project(v.wx + v.wy * 0.42, 0, v.wz + v.wy * 0.24));
  ctx.beginPath();
  ctx.moveTo(sh[0].x, sh[0].y);
  for (let i = 1; i < sh.length; i++) ctx.lineTo(sh[i].x, sh[i].y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(28, 25, 22, 0.14)';
  ctx.fill();

  // 8 box corners
  const p000 = project(...Object.values(toWorld(-thick, 0, -halfW)));
  const p100 = project(...Object.values(toWorld(0, 0, -halfW)));
  const p110 = project(...Object.values(toWorld(0, h, -halfW)));
  const p010 = project(...Object.values(toWorld(-thick, h, -halfW)));

  const p001 = project(...Object.values(toWorld(-thick, 0, halfW)));
  const p101 = project(...Object.values(toWorld(0, 0, halfW)));
  const p111 = project(...Object.values(toWorld(0, h, halfW)));
  const p011 = project(...Object.values(toWorld(-thick, h, halfW)));

  const bodyBack = tile.accent ? '#c84b2a' : '#faf6ee';
  const bodySide = tile.accent ? '#9c371c' : '#d8d0c3';
  const bodyTop = tile.accent ? '#de5e3c' : '#ffffff';
  const outline = 'rgba(28, 25, 22, 0.28)';

  // Side face facing camera (positive binormal or negative depending on curve orientation)
  if (tile.bz >= -0.15) {
    drawQuad([p001, p101, p111, p011], bodySide, outline);
  } else {
    drawQuad([p000, p100, p110, p010], bodySide, outline);
  }

  // Broad trailing face (the face revealed upward as domino topples forward)
  drawQuad([p000, p001, p011, p010], bodyBack, outline);

  // Subtle divider line and two crisp domino pips on the broad face
  const divL = project(...Object.values(toWorld(-thick, h * 0.5, -halfW * 0.72)));
  const divR = project(...Object.values(toWorld(-thick, h * 0.5, halfW * 0.72)));
  ctx.beginPath();
  ctx.moveTo(divL.x, divL.y);
  ctx.lineTo(divR.x, divR.y);
  ctx.strokeStyle = tile.accent ? 'rgba(255, 245, 236, 0.55)' : 'rgba(28, 25, 22, 0.24)';
  ctx.lineWidth = Math.max(1, 1.2 * unit);
  ctx.stroke();

  for (const py of [h * 0.26, h * 0.74]) {
    const pip = project(...Object.values(toWorld(-thick, py, 0)));
    ctx.beginPath();
    ctx.arc(pip.x, pip.y, Math.max(1.8, 2.8 * unit), 0, Math.PI * 2);
    ctx.fillStyle = tile.accent ? '#faf6ee' : '#1c1916';
    ctx.fill();
  }

  // Top bevel cap
  drawQuad([p010, p110, p111, p011], bodyTop, outline);
}

function render(now) {
  const ct = ((now + WARMUP) % CYCLE + CYCLE) % CYCLE;
  ctx.clearRect(0, 0, width, height);

  // Subtle architectural isometric floor grid
  ctx.save();
  ctx.strokeStyle = 'rgba(28, 25, 22, 0.06)';
  ctx.lineWidth = 1;
  for (let gx = -1.4; gx <= 1.5; gx += 0.28) {
    const a = project(gx, 0, -0.95);
    const b = project(gx, 0, 1.05);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  for (let gz = -0.95; gz <= 1.05; gz += 0.28) {
    const a = project(-1.4, 0, gz);
    const b = project(1.5, 0, gz);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // Curved path centerline inlaid on the floor
  ctx.beginPath();
  for (let i = 0; i <= 80; i++) {
    const p = curvePoint(i / 80);
    const s = project(p.x, 0, p.z);
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  }
  ctx.strokeStyle = 'rgba(200, 75, 42, 0.28)';
  ctx.lineWidth = 2 * unit;
  ctx.setLineDash([5 * unit, 6 * unit]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Compute tilts and count fallen tiles
  let fallen = 0;
  let activeFront = null;
  const tilts = new Array(TILE_COUNT);
  for (let i = 0; i < TILE_COUNT; i++) {
    const a = tileTilt(i, ct);
    tilts[i] = a;
    if (a > 0.35) fallen++;
    if (ct < WAVE_DURATION && a > 0.15 && a < MAX_TILT * 0.85) {
      activeFront = tiles[i];
    }
  }

  // Draw tiles back-to-front
  for (let i = 0; i < drawOrder.length; i++) {
    const tile = drawOrder[i];
    drawTile(tile, tilts[tile.index]);
  }

  // Crisp impact ring & motion spark right at the moving wave front
  if (activeFront) {
    const hit = project(activeFront.x, 0.18, activeFront.z);
    const pulse = (now * 6) % 1;
    ctx.save();
    ctx.beginPath();
    ctx.arc(hit.x, hit.y, (10 + pulse * 26) * unit, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(200, 75, 42, ${(1 - pulse) * 0.55})`;
    ctx.lineWidth = 1.8 * unit;
    ctx.stroke();
    ctx.restore();
  }

  countEl.textContent = `${String(fallen).padStart(2, '0')} / ${TILE_COUNT}`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
