/**
 * Constellation web mesh.
 *
 * A drifting field of starlight nodes continuously checks mutual proximity near the pointer.
 * Whenever three nodes fall within the link threshold inside the cursor halo, a glowing
 * translucent triangular facet and crisp wireframe edges weave seamlessly between them.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NODE_COUNT = 104; // drifting constellation nodes across the viewport
const DRIFT_SPEED = 24; // ambient node drift speed in px/s
const LINK_DIST = 165; // maximum edge length to form a triangular facet
const POINTER_RADIUS = 295; // radius around the pointer where glowing facets crystallise
const POINTER_PULL = 14; // gentle gravitational gathering toward the pointer halo
const MAX_FACETS = 90; // cap on drawn triangular facets per frame for clarity
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const facetsEl = document.querySelector('[data-facets]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
const nodes = [];
const pointer = { x: -9999, y: -9999, smoothX: -9999, smoothY: -9999, active: false };

let seed = 31337;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

function buildNodes() {
  seed = 31337;
  nodes.length = 0;
  const cols = Math.round(Math.sqrt(NODE_COUNT * (width / height)));
  const rows = Math.ceil(NODE_COUNT / cols);
  const cw = width / cols;
  const ch = height / rows;

  for (let i = 0; i < NODE_COUNT; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = (col + 0.15 + rand() * 0.7) * cw;
    const y = (row + 0.15 + rand() * 0.7) * ch;
    const ang = rand() * Math.PI * 2;
    const spd = DRIFT_SPEED * (0.45 + rand() * 0.85);
    nodes.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      r: 1.8 + rand() * 2.1,
      tint: rand(),
    });
  }
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildNodes();
  draw();
}

function step(dt) {
  if (pointer.active) {
    const k = 1 - Math.exp(-14 * dt);
    pointer.smoothX += (pointer.x - pointer.smoothX) * k;
    pointer.smoothY += (pointer.y - pointer.smoothY) * k;
  }

  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (pointer.active) {
      const dx = pointer.smoothX - n.x;
      const dy = pointer.smoothY - n.y;
      const d = Math.hypot(dx, dy);
      if (d > 42 && d < POINTER_RADIUS * 1.15) {
        const pull = (1 - d / (POINTER_RADIUS * 1.15)) * POINTER_PULL * dt;
        n.x += (dx / d) * pull;
        n.y += (dy / d) * pull;
      }
    }
    n.x += n.vx * dt;
    n.y += n.vy * dt;
    if (n.x < 12 || n.x > width - 12) {
      n.vx *= -1;
      n.x = Math.max(12, Math.min(width - 12, n.x));
    }
    if (n.y < 12 || n.y > height - 12) {
      n.vy *= -1;
      n.y = Math.max(12, Math.min(height - 12, n.y));
    }
  }
}

function draw() {
  ctx.clearRect(0, 0, width, height);

  // Subtle ambient constellation links across the whole drifting field
  const linkSq = LINK_DIST * LINK_DIST;
  const ambientSq = (LINK_DIST * 0.72) * (LINK_DIST * 0.72);
  ctx.lineWidth = 0.8;
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j];
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < ambientSq) {
        const alpha = (1 - Math.sqrt(d2) / (LINK_DIST * 0.72)) * 0.14;
        ctx.strokeStyle = `rgba(130, 175, 224, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  }

  let facetCount = 0;

  // Gather candidate vertices inside the pointer radius and weave glowing triangular facets.
  if (pointer.active) {
    const px = pointer.smoothX;
    const py = pointer.smoothY;
    const local = [{ x: px, y: py, r: 3.6, tint: 0.9, isPtr: true }];

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (Math.hypot(n.x - px, n.y - py) < POINTER_RADIUS) {
        local.push(n);
      }
    }

    const m = local.length;
    for (let i = 0; i < m && facetCount < MAX_FACETS; i++) {
      const a = local[i];
      for (let j = i + 1; j < m && facetCount < MAX_FACETS; j++) {
        const b = local[j];
        const dab2 = (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
        if (dab2 > linkSq) continue;
        for (let k = j + 1; k < m && facetCount < MAX_FACETS; k++) {
          const c = local[k];
          const dac2 = (a.x - c.x) * (a.x - c.x) + (a.y - c.y) * (a.y - c.y);
          if (dac2 > linkSq) continue;
          const dbc2 = (b.x - c.x) * (b.x - c.x) + (b.y - c.y) * (b.y - c.y);
          if (dbc2 > linkSq) continue;

          const cx = (a.x + b.x + c.x) / 3;
          const cy = (a.y + b.y + c.y) / 3;
          const distPtr = Math.hypot(cx - px, cy - py);
          if (distPtr > POINTER_RADIUS) continue;

          const maxEdge = Math.sqrt(Math.max(dab2, dac2, dbc2));
          const prox = 1 - distPtr / POINTER_RADIUS;
          const tightness = 1 - maxEdge / LINK_DIST;
          const strength = Math.pow(prox, 0.85) * (0.35 + tightness * 0.65);

          // Subtle iridescent facet palette shifting between teal, aqua and indigo
          const hue = 168 + ((i * 19 + j * 11 + k * 7) % 54);
          const fillAlpha = 0.04 + strength * 0.28;
          const edgeAlpha = 0.14 + strength * 0.62;

          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.lineTo(c.x, c.y);
          ctx.closePath();
          ctx.fillStyle = `hsla(${hue}, 82%, 62%, ${fillAlpha.toFixed(3)})`;
          ctx.fill();
          ctx.strokeStyle = `hsla(${hue - 8}, 92%, 74%, ${edgeAlpha.toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.stroke();

          facetCount++;
        }
      }
    }

    // Subtle glowing pointer apex node
    ctx.beginPath();
    ctx.arc(px, py, 12, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.42)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#d4fff7';
    ctx.fill();
  }

  // Draw all starlight vertices, illuminating those within the active mesh zone
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const d = pointer.active ? Math.hypot(n.x - pointer.smoothX, n.y - pointer.smoothY) : Infinity;
    const glow = d < POINTER_RADIUS ? 1 - d / POINTER_RADIUS : 0;

    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r + glow * 1.8, 0, Math.PI * 2);
    ctx.fillStyle = glow > 0.05
      ? `rgba(176, 252, 240, ${(0.55 + glow * 0.45).toFixed(2)})`
      : 'rgba(182, 206, 238, 0.56)';
    ctx.fill();
  }

  facetsEl.textContent = String(facetCount).padStart(3, '0');
}

stage.addEventListener('pointermove', (e) => {
  const rect = stage.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  if (!pointer.active) {
    pointer.smoothX = px;
    pointer.smoothY = py;
  }
  pointer.x = px;
  pointer.y = py;
  pointer.active = true;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

new ResizeObserver(resize).observe(stage);
resize();

let last = performance.now();
function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  const steps = Math.max(1, Math.ceil(elapsed / (1 / 60)));
  const dt = elapsed / steps;
  for (let s = 0; s < steps; s++) step(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
