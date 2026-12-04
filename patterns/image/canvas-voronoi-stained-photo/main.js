/**
 * Stained-glass Voronoi. The photograph is triangulated once (Bowyer–Watson Delaunay over a
 * jittered grid of sites, plus far "guard" points so border cells clip off-canvas). Each
 * frame the sites breathe on their own slow sine, the Voronoi cell of every site is rebuilt
 * from the circumcenters of its incident triangles, filled with the average photo colour
 * under the site and stroked as a lead line — so the picture re-forms, cell by cell, as a
 * window of shifting stained glass.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE = '/assets/abstract-08.jpg';
const SITE_TARGET = 470; // panes of glass; cells get smaller as this grows
const JITTER = 9; // px a pane may drift from its resting point
const BREATH_MIN = 0.28; // slowest breathing frequency, rad/s
const BREATH_MAX = 0.62; // fastest breathing frequency
const LEAD = 'rgba(24, 16, 9, 0.92)'; // lead came colour
const LEAD_WIDTH = 2.2; // px width of the lead lines
const SHEEN = 0.05; // strength of the light sweep across the glass
const SHEEN_PERIOD = 14; // seconds for one pass of the sweep
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('.window');
const holder = document.querySelector('.glass');
const canvas = document.querySelector('[data-canvas]');
const panesOut = document.querySelector('[data-panes]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 0;
let height = 0;
let sites = [];
let tris = [];
let incident = [];
let ready = false;

// Deterministic per-point randomness so a resize keeps the same window.
let seed = 20240;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function circum(a, b, c) {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (Math.abs(d) < 1e-7) return null;
  const a2 = a.x * a.x + a.y * a.y;
  const b2 = b.x * b.x + b.y * b.y;
  const c2 = c.x * c.x + c.y * c.y;
  return {
    x: (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
    y: (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d,
  };
}

function triangulate(points) {
  const n = points.length;
  const P = points.concat([
    { x: -4200, y: -4200 },
    { x: 6400, y: -4200 },
    { x: 0, y: 7400 },
  ]);
  const makeTri = (a, b, c) => {
    const cc = circum(P[a], P[b], P[c]);
    if (!cc) return null;
    const dx = cc.x - P[a].x;
    const dy = cc.y - P[a].y;
    return { v: [a, b, c], cc, r2: dx * dx + dy * dy };
  };
  let active = [makeTri(n, n + 1, n + 2)];
  for (let i = 0; i < n; i++) {
    const p = P[i];
    const bad = [];
    for (const t of active) {
      const dx = p.x - t.cc.x;
      const dy = p.y - t.cc.y;
      if (dx * dx + dy * dy < t.r2) bad.push(t);
    }
    const edges = new Map();
    for (const t of bad) {
      const v = t.v;
      for (let e = 0; e < 3; e++) {
        const a = v[e];
        const b = v[(e + 1) % 3];
        const key = a < b ? `${a}_${b}` : `${b}_${a}`;
        if (edges.has(key)) edges.delete(key);
        else edges.set(key, [a, b]);
      }
    }
    active = active.filter((t) => !bad.includes(t));
    for (const [a, b] of edges.values()) {
      const t = makeTri(a, b, i);
      if (t) active.push(t);
    }
  }
  return active.filter((t) => t.v.every((v) => v < n));
}

function drawCover(context, img, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  context.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

function build() {
  width = Math.max(2, holder.clientWidth);
  height = Math.max(2, holder.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Sample canvas: the photograph at pane resolution.
  const sample = document.createElement('canvas');
  sample.width = width;
  sample.height = height;
  const sctx = sample.getContext('2d');
  drawCover(sctx, img, width, height);
  const data = sctx.getImageData(0, 0, width, height).data;
  const pixel = (x, y) => {
    const xi = Math.max(0, Math.min(width - 1, Math.round(x)));
    const yi = Math.max(0, Math.min(height - 1, Math.round(y)));
    const k = (yi * width + xi) * 4;
    return [data[k], data[k + 1], data[k + 2]];
  };

  // Jittered grid of sites, plus a tight ring of guard points just outside the frame so
  // border cells stay small (far guards would fling circumcenters and draw slivers).
  sites = [];
  const cols = Math.max(2, Math.round(Math.sqrt(SITE_TARGET * (width / height))));
  const rows = Math.max(2, Math.round(SITE_TARGET / cols));
  const cw = width / cols;
  const ch = height / rows;
  seed = 20240;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = ((c + 0.5) / cols) * width + (rand() - 0.5) * cw * 0.72;
      const y = ((r + 0.5) / rows) * height + (rand() - 0.5) * ch * 0.72;
      const [cr, cg, cb] = pixel(
        Math.max(0, Math.min(width - 1, x)),
        Math.max(0, Math.min(height - 1, y))
      );
      // Lift the photo colour into jewel tones so the picture's darks read as glass, not holes.
      const lift = (v) => Math.min(255, Math.round(34 + v * 0.76 + (rand() - 0.5) * 18));
      sites.push({
        x,
        y,
        guard: false,
        col: `rgb(${lift(cr)}, ${lift(cg)}, ${lift(cb)})`,
        phase: rand() * Math.PI * 2,
        freq: BREATH_MIN + rand() * (BREATH_MAX - BREATH_MIN),
        ax: 0.55 + rand() * 0.45,
        ay: 0.55 + rand() * 0.45,
      });
    }
  }
  const mx = cw * 1.35;
  const my = ch * 1.35;
  for (const [gx, gy] of [
    [-mx, -my], [width * 0.5, -my], [width + mx, -my],
    [width + mx, height * 0.5], [width + mx, height + my], [width * 0.5, height + my],
    [-mx, height + my], [-mx, height * 0.5],
  ]) {
    sites.push({ x: gx, y: gy, guard: true, phase: 0, freq: 0, ax: 0, ay: 0, col: '#000' });
  }

  tris = triangulate(sites).filter((t) => {
    // Drop near-degenerate triangles: their far circumcenters draw needle slivers.
    const [a, b, c] = t.v.map((v) => sites[v]);
    const eMin = Math.min(
      Math.hypot(a.x - b.x, a.y - b.y),
      Math.hypot(b.x - c.x, b.y - c.y),
      Math.hypot(c.x - a.x, c.y - a.y)
    );
    return Math.sqrt(t.r2) < eMin * 5.5;
  });
  incident = sites.map(() => []);
  for (const t of tris) for (const v of t.v) if (!sites[v].guard) incident[v].push(t);

  panesOut.textContent = String(sites.length - 8);
  ready = true;
}

const positions = [];
function render(now) {
  const t = now / 1000;
  ctx.clearRect(0, 0, width, height);
  for (let i = 0; i < sites.length; i++) {
    const s = sites[i];
    const dx = s.guard ? 0 : Math.sin(t * s.freq + s.phase) * JITTER * s.ax;
    const dy = s.guard ? 0 : Math.cos(t * s.freq * 0.83 + s.phase * 1.7) * JITTER * s.ay;
    positions[i] = { x: s.x + dx, y: s.y + dy };
  }
  ctx.lineJoin = 'round';
  ctx.strokeStyle = LEAD;
  ctx.lineWidth = LEAD_WIDTH;
  for (let i = 0; i < sites.length; i++) {
    if (sites[i].guard) continue;
    const s = positions[i];
    const poly = [];
    for (const tri of incident[i]) {
      const cc = circum(positions[tri.v[0]], positions[tri.v[1]], positions[tri.v[2]]);
      if (cc) poly.push(cc);
    }
    if (poly.length < 3) continue;
    poly.sort(
      (p, q) =>
        Math.atan2(p.y - s.y, p.x - s.x) - Math.atan2(q.y - s.y, q.x - s.x)
    );
    ctx.beginPath();
    ctx.moveTo(poly[0].x, poly[0].y);
    for (let k = 1; k < poly.length; k++) ctx.lineTo(poly[k].x, poly[k].y);
    ctx.closePath();
    ctx.fillStyle = sites[i].col;
    ctx.fill();
    ctx.stroke();
  }
  // One soft light sweep travelling across the glass.
  const sweepX = width * (0.5 + 0.62 * Math.sin((t * Math.PI * 2) / SHEEN_PERIOD));
  const grad = ctx.createLinearGradient(sweepX - width * 0.28, 0, sweepX + width * 0.28, height);
  grad.addColorStop(0, 'rgba(255, 240, 210, 0)');
  grad.addColorStop(0.5, `rgba(255, 240, 210, ${SHEEN})`);
  grad.addColorStop(1, 'rgba(255, 240, 210, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}

const img = new Image();
img.onload = () => {
  build();
  render(0);
  let last = performance.now();
  const loop = (now) => {
    if (ready) render(now);
    last = now;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
};
img.src = IMAGE;

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (img.complete && img.naturalWidth) build();
  }, 220);
});
