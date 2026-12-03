/**
 * Isometric tile lift: a 2D canvas isometric diamond grid projects pointer coordinates into tile
 * space and elevates nearby tiles on damped springs, revealing layered studio drop shadows beneath.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID = 13; // tiles per side along both isometric axes
const TILE_W = 58; // half-width of one diamond tile in px at 1280x720
const TILE_H = 31; // half-height of one diamond tile in px at 1280x720
const SLAB_DEPTH = 14; // extruded thickness of each ceramic slab in px
const MAX_LIFT = 54; // maximum vertical elevation beneath the pointer in px
const RADIUS = 2.45; // Gaussian influence radius in isometric tile units
const SPRING_K = 155; // spring stiffness for tile lift
const SPRING_D = 16; // viscous spring damping
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const tileEl = document.querySelector('[data-tile]');
const liftEl = document.querySelector('[data-lift]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1280;
let height = 720;
let scale = 1;

const tiles = [];
for (let r = 0; r < GRID; r++) {
  for (let c = 0; c < GRID; c++) {
    tiles.push({ r, c, lift: 0, vel: 0 });
  }
}
// Strict painter's order back-to-front so elevated tiles overlap rear tiles cleanly.
tiles.sort((a, b) => (a.r + a.c) - (b.r + b.c) || a.c - b.c);

const pointer = { isoC: -99, isoR: -99, active: false };
const mid = (GRID - 1) / 2;

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));
}

function isoToScreen(c, r) {
  const tw = TILE_W * scale;
  const th = TILE_H * scale;
  const u = c - mid;
  const v = r - mid;
  return {
    x: width * 0.5 + (u - v) * tw,
    y: height * 0.5 + (u + v) * th,
  };
}

function screenToIso(x, y) {
  const tw = TILE_W * scale;
  const th = TILE_H * scale;
  const dx = (x - width * 0.5) / tw;
  const dy = (y - height * 0.5) / th;
  return {
    c: (dx + dy) * 0.5 + mid,
    r: (dy - dx) * 0.5 + mid,
  };
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const iso = screenToIso(event.clientX - rect.left, event.clientY - rect.top);
  pointer.isoC = iso.c;
  pointer.isoR = iso.r;
  pointer.active = true;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixRgb(c1, c2, t) {
  return `rgb(${Math.round(lerp(c1[0], c2[0], t))}, ${Math.round(lerp(c1[1], c2[1], t))}, ${Math.round(lerp(c1[2], c2[2], t))})`;
}

const TOP_BASE = [247, 245, 240];
const TOP_PEAK = [242, 102, 56];
const LEFT_BASE = [219, 213, 200];
const LEFT_PEAK = [204, 74, 36];
const RIGHT_BASE = [194, 187, 173];
const RIGHT_PEAK = [166, 54, 24];

function drawDiamond(x, y, rx, ry) {
  ctx.beginPath();
  ctx.moveTo(x, y - ry);
  ctx.lineTo(x + rx, y);
  ctx.lineTo(x, y + ry);
  ctx.lineTo(x - rx, y);
  ctx.closePath();
}

function stepAndRender(dt) {
  const substeps = Math.max(1, Math.min(8, Math.ceil(dt / (1 / 60))));
  const h = dt / substeps;
  let peakLift = 0;
  let peakTile = null;

  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i];
    let target = 0;
    if (pointer.active) {
      const dist = Math.hypot(tile.c - pointer.isoC, tile.r - pointer.isoR);
      target = MAX_LIFT * Math.exp(-((dist / RADIUS) ** 2));
    }
    for (let s = 0; s < substeps; s++) {
      tile.vel += ((target - tile.lift) * SPRING_K - tile.vel * SPRING_D) * h;
      tile.lift += tile.vel * h;
    }
    if (tile.lift > peakLift) {
      peakLift = tile.lift;
      peakTile = tile;
    }
  }

  ctx.clearRect(0, 0, width, height);
  const tw = TILE_W * scale;
  const th = TILE_H * scale;
  const gap = 0.88;
  const rx = tw * gap;
  const ry = th * gap;
  const depth = SLAB_DEPTH * scale;

  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i];
    const base = isoToScreen(tile.c, tile.r);
    const liftPx = Math.max(0, tile.lift * scale);
    const t = Math.max(0, Math.min(1, tile.lift / MAX_LIFT));

    // Recessed ground socket outline.
    drawDiamond(base.x, base.y + depth * 0.55, rx * 0.97, ry * 0.97);
    ctx.fillStyle = 'rgba(130, 122, 108, 0.14)';
    ctx.fill();

    // Multi-layered soft ambient drop shadow cast onto the ground plane as the tile rises.
    if (liftPx > 0.6) {
      const shiftX = liftPx * 0.16;
      const shiftY = depth * 0.65 + liftPx * 0.14;
      for (let layer = 3; layer >= 1; layer--) {
        const expand = 0.94 + layer * (0.045 + t * 0.06);
        const alpha = (0.045 + t * 0.08) * (1.2 - layer * 0.25);
        drawDiamond(base.x + shiftX * layer * 0.45, base.y + shiftY, rx * expand, ry * expand);
        ctx.fillStyle = `rgba(34, 27, 20, ${alpha.toFixed(3)})`;
        ctx.fill();
      }
    }

    const ty = base.y - liftPx;

    // Left extruded side face.
    ctx.beginPath();
    ctx.moveTo(base.x - rx, ty);
    ctx.lineTo(base.x, ty + ry);
    ctx.lineTo(base.x, ty + ry + depth);
    ctx.lineTo(base.x - rx, ty + depth);
    ctx.closePath();
    ctx.fillStyle = mixRgb(LEFT_BASE, LEFT_PEAK, t);
    ctx.fill();

    // Right extruded side face.
    ctx.beginPath();
    ctx.moveTo(base.x + rx, ty);
    ctx.lineTo(base.x, ty + ry);
    ctx.lineTo(base.x, ty + ry + depth);
    ctx.lineTo(base.x + rx, ty + depth);
    ctx.closePath();
    ctx.fillStyle = mixRgb(RIGHT_BASE, RIGHT_PEAK, t);
    ctx.fill();

    // Top ceramic diamond face.
    drawDiamond(base.x, ty, rx, ry);
    ctx.fillStyle = mixRgb(TOP_BASE, TOP_PEAK, t);
    ctx.fill();
    ctx.strokeStyle = t > 0.2 ? 'rgba(255, 240, 230, 0.55)' : 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Crisp inner architectural bevel tick on lifted tiles.
    if (t > 0.14) {
      drawDiamond(base.x, ty, rx * 0.56, ry * 0.56);
      ctx.strokeStyle = `rgba(255, 248, 242, ${(t * 0.55).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  if (peakTile && peakLift > 0.8) {
    tileEl.textContent = `${String(peakTile.c + 1).padStart(2, '0')} / ${String(peakTile.r + 1).padStart(2, '0')}`;
    liftEl.textContent = `+${peakLift.toFixed(1).padStart(4, '0')} mm`;
  } else {
    tileEl.textContent = '-- / --';
    liftEl.textContent = '+00.0 mm';
  }
}

resize();
stepAndRender(0.016);
new ResizeObserver(resize).observe(stage);

let lastNow = performance.now();
function frame(now) {
  const dt = Math.min(0.12, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  stepAndRender(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
