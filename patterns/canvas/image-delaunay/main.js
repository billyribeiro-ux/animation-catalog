/**
 * Image Delaunay. Rebuilds an image from a live Bowyer–Watson Delaunay triangulation of
 * drifting vertices, sampling each triangle's centroid color and overlaying a crisp wireframe.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-02.jpg';
const SAMPLE_W = 240;
const SAMPLE_H = 150;
const INTERIOR_POINTS = 84; // drifting interior vertices
const ORBIT_PX = 24; // vertex orbit radius in CSS pixels
const ORBIT_SPEED = 0.85; // radians per second
const WIRE_COLOR = 'rgba(239, 236, 229, 0.34)';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let pixels = null;

// Deterministic vertices: 4 corners + border anchors + interior drifting points
let seed = 4201;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const nodes = [
  { u: 0, v: 0, fixed: true },
  { u: 1, v: 0, fixed: true },
  { u: 1, v: 1, fixed: true },
  { u: 0, v: 1, fixed: true },
];
for (let i = 1; i < 6; i++) {
  const t = i / 6;
  nodes.push({ u: t, v: 0, fixed: true }, { u: t, v: 1, fixed: true });
}
for (let i = 1; i < 4; i++) {
  const t = i / 4;
  nodes.push({ u: 0, v: t, fixed: true }, { u: 1, v: t, fixed: true });
}
for (let i = 0; i < INTERIOR_POINTS; i++) {
  nodes.push({
    u: 0.06 + rand() * 0.88,
    v: 0.06 + rand() * 0.88,
    fixed: false,
    px: rand() * Math.PI * 2,
    py: rand() * Math.PI * 2,
    fx: 0.7 + rand() * 0.6,
    fy: 0.7 + rand() * 0.6,
  });
}

function circumcircle(pts, a, b, c) {
  const ax = pts[a].x, ay = pts[a].y;
  const bx = pts[b].x, by = pts[b].y;
  const cx = pts[c].x, cy = pts[c].y;
  const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
  if (Math.abs(d) < 1e-6) return { x: 0, y: 0, r2: 1e18 };
  const a2 = ax * ax + ay * ay;
  const b2 = bx * bx + by * by;
  const c2 = cx * cx + cy * cy;
  const ux = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d;
  const uy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d;
  const dx = ax - ux;
  const dy = ay - uy;
  return { x: ux, y: uy, r2: dx * dx + dy * dy };
}

function triangulate(pts) {
  const n = pts.length;
  const st0 = n;
  const st1 = n + 1;
  const st2 = n + 2;
  const all = pts.concat([
    { x: -width * 2, y: -height * 2 },
    { x: width * 4, y: -height * 2 },
    { x: width * 0.5, y: height * 4 },
  ]);

  let tris = [{ a: st0, b: st1, c: st2, cc: circumcircle(all, st0, st1, st2) }];

  for (let i = 0; i < n; i++) {
    const p = all[i];
    const bad = [];
    const next = [];
    for (let j = 0; j < tris.length; j++) {
      const tr = tris[j];
      const dx = p.x - tr.cc.x;
      const dy = p.y - tr.cc.y;
      if (dx * dx + dy * dy <= tr.cc.r2) bad.push(tr);
      else next.push(tr);
    }

    const edges = [];
    const addEdge = (u, v) => {
      for (let k = 0; k < edges.length; k++) {
        if ((edges[k][0] === u && edges[k][1] === v) || (edges[k][0] === v && edges[k][1] === u)) {
          edges.splice(k, 1);
          return;
        }
      }
      edges.push([u, v]);
    };

    for (let j = 0; j < bad.length; j++) {
      const tr = bad[j];
      addEdge(tr.a, tr.b);
      addEdge(tr.b, tr.c);
      addEdge(tr.c, tr.a);
    }

    for (let j = 0; j < edges.length; j++) {
      const [u, v] = edges[j];
      next.push({ a: u, b: v, c: i, cc: circumcircle(all, u, v, i) });
    }
    tris = next;
  }

  return tris.filter((tr) => tr.a < n && tr.b < n && tr.c < n);
}

function sampleImage(img) {
  const off = document.createElement('canvas');
  off.width = SAMPLE_W;
  off.height = SAMPLE_H;
  const octx = off.getContext('2d');
  octx.drawImage(img, 0, 0, SAMPLE_W, SAMPLE_H);
  pixels = octx.getImageData(0, 0, SAMPLE_W, SAMPLE_H).data;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function draw(now) {
  ctx.fillStyle = '#efece5';
  ctx.fillRect(0, 0, width, height);
  if (!pixels) return;

  const t = now * ORBIT_SPEED;
  const pts = nodes.map((nd) => {
    if (nd.fixed) return { x: nd.u * width, y: nd.v * height };
    return {
      x: Math.max(6, Math.min(width - 6, nd.u * width + Math.cos(t * nd.fx + nd.px) * ORBIT_PX)),
      y: Math.max(6, Math.min(height - 6, nd.v * height + Math.sin(t * nd.fy + nd.py) * ORBIT_PX)),
    };
  });

  const tris = triangulate(pts);

  ctx.lineWidth = 1;
  ctx.strokeStyle = WIRE_COLOR;
  for (let i = 0; i < tris.length; i++) {
    const tr = tris[i];
    const pa = pts[tr.a];
    const pb = pts[tr.b];
    const pc = pts[tr.c];

    const cx = (pa.x + pb.x + pc.x) / 3;
    const cy = (pa.y + pb.y + pc.y) / 3;
    const sx = Math.max(0, Math.min(SAMPLE_W - 1, Math.floor((cx / width) * SAMPLE_W)));
    const sy = Math.max(0, Math.min(SAMPLE_H - 1, Math.floor((cy / height) * SAMPLE_H)));
    const p = (sy * SAMPLE_W + sx) * 4;

    ctx.fillStyle = `rgb(${pixels[p]},${pixels[p + 1]},${pixels[p + 2]})`;
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.lineTo(pc.x, pc.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(239, 236, 229, 0.72)';
  for (let i = 0; i < pts.length; i++) {
    ctx.beginPath();
    ctx.arc(pts[i].x, pts[i].y, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

const img = new Image();
img.src = IMAGE_SRC;
img.onload = () => sampleImage(img);
if (img.complete && img.naturalWidth > 0) sampleImage(img);

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  draw(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
