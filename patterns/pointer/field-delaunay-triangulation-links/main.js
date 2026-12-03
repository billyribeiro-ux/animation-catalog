/**
 * Field Delaunay triangulation links.
 *
 * Maintains a drifting jittered field of nodes across the canvas. When the pointer enters,
 * nearby points plus the pointer vertex are triangulated live via Bowyer–Watson Delaunay
 * triangulation, rendering distance-weighted glowing edges, translucent facets, and node halos.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 13; // horizontal node grid divisions
const ROWS = 8; // vertical node grid divisions
const MESH_RADIUS = 310; // px radius around the pointer that connects into the Delaunay mesh
const DRIFT_AMP = 14; // px gentle ambient orbital drift of each node
const DRIFT_SPEED = 0.45; // rad/s drift frequency
const SMOOTH = 13; // exponential pointer smoothing rate (1/s)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const trisEl = document.querySelector('[data-tris]');
const edgesEl = document.querySelector('[data-edges]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let nodes = [];

// Pre-rendered glow sprites so no radial gradients are allocated inside the frame loop
function makeGlowSprite(inner, mid, outer) {
  const size = 64;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const gctx = off.getContext('2d');
  const grad = gctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.32, mid);
  grad.addColorStop(1, outer);
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);
  return off;
}

const cyanSprite = makeGlowSprite('rgba(165, 248, 255, 1)', 'rgba(56, 232, 255, 0.45)', 'rgba(56, 232, 255, 0)');
const coralSprite = makeGlowSprite('rgba(255, 224, 200, 1)', 'rgba(255, 107, 74, 0.55)', 'rgba(255, 107, 74, 0)');

function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildNodes() {
  const rand = seededRandom(42);
  nodes = [];
  const stepX = width / (COLS - 0.4);
  const stepY = height / (ROWS - 0.4);

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const bx = (c + 0.3) * stepX + (rand() - 0.5) * stepX * 0.62;
      const by = (r + 0.3) * stepY + (rand() - 0.5) * stepY * 0.62;
      nodes.push({
        bx,
        by,
        x: bx,
        y: by,
        phase: rand() * Math.PI * 2,
        speed: DRIFT_SPEED * (0.65 + rand() * 0.7),
        radius: 1.5 + rand() * 1.4,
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
  buildNodes();
}

// Bowyer-Watson Delaunay triangulation on a compact local vertex set
function delaunay(pts) {
  const n = pts.length;
  if (n < 3) return [];

  const pad = Math.max(width, height) * 2.5;
  const st0 = { x: -pad, y: -pad };
  const st1 = { x: pad * 2.4, y: -pad };
  const st2 = { x: width * 0.5, y: pad * 2.6 };
  const all = pts.concat([st0, st1, st2]);
  const s0 = n;
  const s1 = n + 1;
  const s2 = n + 2;

  function makeTri(a, b, c) {
    const ax = all[a].x;
    const ay = all[a].y;
    const bx = all[b].x;
    const by = all[b].y;
    const cx = all[c].x;
    const cy = all[c].y;
    const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
    if (Math.abs(d) < 1e-6) return null;
    const a2 = ax * ax + ay * ay;
    const b2 = bx * bx + by * by;
    const c2 = cx * cx + cy * cy;
    const ux = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d;
    const uy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d;
    const r2 = (ux - ax) * (ux - ax) + (uy - ay) * (uy - ay);
    return { a, b, c, ux, uy, r2 };
  }

  let tris = [makeTri(s0, s1, s2)];

  for (let i = 0; i < n; i++) {
    const p = all[i];
    const bad = [];
    const next = [];

    for (let t = 0; t < tris.length; t++) {
      const tri = tris[t];
      const dx = p.x - tri.ux;
      const dy = p.y - tri.uy;
      if (dx * dx + dy * dy <= tri.r2) {
        bad.push(tri);
      } else {
        next.push(tri);
      }
    }

    const edgeCounts = new Map();
    const addEdge = (u, v) => {
      const key = u < v ? `${u}_${v}` : `${v}_${u}`;
      const entry = edgeCounts.get(key);
      if (entry) {
        entry.count++;
      } else {
        edgeCounts.set(key, { u, v, count: 1 });
      }
    };

    for (let b = 0; b < bad.length; b++) {
      const tri = bad[b];
      addEdge(tri.a, tri.b);
      addEdge(tri.b, tri.c);
      addEdge(tri.c, tri.a);
    }

    for (const edge of edgeCounts.values()) {
      if (edge.count === 1) {
        const tri = makeTri(edge.u, edge.v, i);
        if (tri) next.push(tri);
      }
    }

    tris = next;
  }

  return tris.filter((t) => t.a < n && t.b < n && t.c < n);
}

const pointer = {
  x: 0,
  y: 0,
  sx: 0,
  sy: 0,
  active: false,
  strength: 0,
};

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  if (!pointer.active) {
    pointer.sx = x;
    pointer.sy = y;
  }
  pointer.x = x;
  pointer.y = y;
  pointer.active = true;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

new ResizeObserver(resize).observe(stage);
resize();

let lastTime = performance.now();

function frame(now) {
  const dt = Math.max(0, (now - lastTime) / 1000);
  lastTime = now;
  const time = now / 1000;
  const alpha = 1 - Math.exp(-SMOOTH * dt);

  pointer.sx += (pointer.x - pointer.sx) * alpha;
  pointer.sy += (pointer.y - pointer.sy) * alpha;
  pointer.strength += ((pointer.active ? 1 : 0) - pointer.strength) * alpha;

  ctx.clearRect(0, 0, width, height);

  // Subtle background ambient vignette
  ctx.fillStyle = '#050811';
  ctx.fillRect(0, 0, width, height);

  // Update node drift and gather nodes inside the active Delaunay zone
  const localPts = [];
  const gatherR = MESH_RADIUS * 1.18;

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    node.x = node.bx + Math.cos(time * node.speed + node.phase) * DRIFT_AMP;
    node.y = node.by + Math.sin(time * node.speed * 0.85 + node.phase * 1.3) * DRIFT_AMP;

    if (pointer.strength > 0.02) {
      const dist = Math.hypot(node.x - pointer.sx, node.y - pointer.sy);
      if (dist <= gatherR) {
        localPts.push({ x: node.x, y: node.y, dist, isPointer: false });
      }
    }
  }

  let triCount = 0;
  let edgeCount = 0;

  if (pointer.strength > 0.02 && localPts.length >= 2) {
    // Insert the pointer itself as the central live triangulation vertex
    const pointerIdx = localPts.length;
    localPts.push({ x: pointer.sx, y: pointer.sy, dist: 0, isPointer: true });

    const tris = delaunay(localPts);
    const seenEdges = new Map();

    // 1. Draw translucent illuminated Delaunay facets
    for (let i = 0; i < tris.length; i++) {
      const t = tris[i];
      const pa = localPts[t.a];
      const pb = localPts[t.b];
      const pc = localPts[t.c];

      const maxEdge = Math.max(
        Math.hypot(pa.x - pb.x, pa.y - pb.y),
        Math.hypot(pb.x - pc.x, pb.y - pc.y),
        Math.hypot(pc.x - pa.x, pc.y - pa.y)
      );
      if (maxEdge > MESH_RADIUS * 1.05) continue;

      const cx = (pa.x + pb.x + pc.x) / 3;
      const cy = (pa.y + pb.y + pc.y) / 3;
      const cDist = Math.hypot(cx - pointer.sx, cy - pointer.sy);
      const w = Math.max(0, 1 - cDist / MESH_RADIUS) * pointer.strength;
      if (w <= 0.01) continue;

      triCount++;
      const touchesPointer = t.a === pointerIdx || t.b === pointerIdx || t.c === pointerIdx;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.lineTo(pc.x, pc.y);
      ctx.closePath();
      ctx.fillStyle = touchesPointer
        ? `rgba(255, 107, 74, ${(0.14 * w).toFixed(3)})`
        : `rgba(56, 232, 255, ${(0.11 * w * w).toFixed(3)})`;
      ctx.fill();

      const pairs = [
        [t.a, t.b],
        [t.b, t.c],
        [t.c, t.a],
      ];
      for (const [u, v] of pairs) {
        const key = u < v ? `${u}_${v}` : `${v}_${u}`;
        if (!seenEdges.has(key)) seenEdges.set(key, [u, v]);
      }
    }

    // 2. Draw glowing Delaunay edges (wide aura pass + crisp core pass)
    ctx.lineCap = 'round';
    for (const [u, v] of seenEdges.values()) {
      const pu = localPts[u];
      const pv = localPts[v];
      const mx = (pu.x + pv.x) * 0.5;
      const my = (pu.y + pv.y) * 0.5;
      const mDist = Math.hypot(mx - pointer.sx, my - pointer.sy);
      const w = Math.max(0, 1 - mDist / MESH_RADIUS) * pointer.strength;
      if (w <= 0.015) continue;

      edgeCount++;
      const isHot = u === pointerIdx || v === pointerIdx;

      // Soft outer glow stroke
      ctx.beginPath();
      ctx.moveTo(pu.x, pu.y);
      ctx.lineTo(pv.x, pv.y);
      ctx.lineWidth = isHot ? 6 * w : 4.5 * w;
      ctx.strokeStyle = isHot
        ? `rgba(255, 107, 74, ${(0.28 * w).toFixed(3)})`
        : `rgba(56, 232, 255, ${(0.24 * w).toFixed(3)})`;
      ctx.stroke();

      // Crisp inner filament
      ctx.lineWidth = isHot ? 1.7 : 1.15;
      ctx.strokeStyle = isHot
        ? `rgba(255, 170, 130, ${(0.95 * w).toFixed(3)})`
        : `rgba(110, 238, 255, ${(0.88 * w).toFixed(3)})`;
      ctx.stroke();
    }

    // 3. Draw luminous halos on connected vertices and pointer beacon
    for (let i = 0; i < localPts.length; i++) {
      const p = localPts[i];
      const w = Math.max(0, 1 - p.dist / MESH_RADIUS) * pointer.strength;
      if (w <= 0.02) continue;
      const size = p.isPointer ? 56 * pointer.strength : (16 + 22 * w);
      ctx.globalAlpha = Math.min(1, p.isPointer ? pointer.strength : 0.85 * w);
      ctx.drawImage(p.isPointer ? coralSprite : cyanSprite, p.x - size * 0.5, p.y - size * 0.5, size, size);
    }
    ctx.globalAlpha = 1;
  }

  // 4. Draw all field nodes (quiet constellation points everywhere, brighter near pointer)
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    const dist = pointer.strength > 0.02 ? Math.hypot(node.x - pointer.sx, node.y - pointer.sy) : MESH_RADIUS;
    const prox = Math.max(0, 1 - dist / MESH_RADIUS) * pointer.strength;

    ctx.beginPath();
    ctx.arc(node.x, node.y, node.radius + prox * 1.9, 0, Math.PI * 2);
    ctx.fillStyle = prox > 0.15
      ? `rgba(215, 252, 255, ${(0.4 + 0.6 * prox).toFixed(3)})`
      : 'rgba(130, 158, 198, 0.34)';
    ctx.fill();
  }

  if (pointer.strength > 0.05) {
    ctx.beginPath();
    ctx.arc(pointer.sx, pointer.sy, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 236, 224, ${pointer.strength.toFixed(3)})`;
    ctx.fill();
  }

  trisEl.textContent = String(triCount).padStart(3, '0');
  edgesEl.textContent = String(edgeCount).padStart(3, '0');

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
