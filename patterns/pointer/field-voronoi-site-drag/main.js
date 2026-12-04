/**
 * Voronoi field: the pointer is a live site in a stained-glass tessellation. Each cell is
 * its site's half-plane intersection against every other site, recomputed each frame, so
 * the panes reshape around the cursor as it moves. Fixed sites drift slowly on their own
 * so the glass always breathes a little.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_X = 4; // site lattice columns
const GRID_Y = 4; // site lattice rows
const SKIP = [3, 8, 13]; // lattice cells left empty so the layout is irregular
const LEAD = 5; // px width of the lead came between panes
const FOLLOW = 6.5; // how quickly the pointer site chases the cursor
const DRIFT = 7; // px a fixed site wanders
const GOLD = '#ffd98a'; // the pointer's own pane
const GLASS = [
  '#94353d', '#c07b2f', '#d9ad4a', '#3f7a52', '#375f8e', '#6d4390', '#b04a6e',
  '#3e8a80', '#8e5a2f', '#5a8e3a', '#8e3a6d', '#42658e', '#a04a2c',
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-stage]');
const ctx = canvas.getContext('2d');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

let sites = [];
let width = 1;
let height = 1;
let targetX = window.innerWidth / 2;
let targetY = window.innerHeight / 2;
let pointerX = targetX;
let pointerY = targetY;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  sites = [];
  let k = 0;
  for (let gy = 0; gy < GRID_Y; gy++) {
    for (let gx = 0; gx < GRID_X; gx++) {
      const empty = SKIP.includes(k);
      k++;
      if (empty) continue;
      sites.push({
        bx: ((gx + 0.5) / GRID_X) * width + (random() - 0.5) * width * 0.16,
        by: ((gy + 0.5) / GRID_Y) * height + (random() - 0.5) * height * 0.18,
        phase: random() * Math.PI * 2,
        color: GLASS[sites.length % GLASS.length],
      });
    }
  }
}

// Keep the points of poly closer to (ax, ay) than to (bx, by): Sutherland-Hodgman against
// the bisector half-plane. Points are a flat [x, y, x, y, ...] list.
function clipHalfPlane(poly, ax, ay, bx, by) {
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2;
  const nx = bx - ax;
  const ny = by - ay;
  const out = [];
  const count = poly.length / 2;
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count;
    const px = poly[i * 2];
    const py = poly[i * 2 + 1];
    const qx = poly[j * 2];
    const qy = poly[j * 2 + 1];
    const dp = (px - mx) * nx + (py - my) * ny;
    const dq = (qx - mx) * nx + (qy - my) * ny;
    if (dp <= 0) out.push(px, py);
    if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) {
      const t = dp / (dp - dq);
      out.push(px + (qx - px) * t, py + (qy - py) * t);
    }
  }
  return out;
}

window.addEventListener('pointermove', (event) => {
  targetX = event.clientX;
  targetY = event.clientY;
});
window.addEventListener('resize', layout);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  const k = 1 - Math.exp(-FOLLOW * dt);
  pointerX += (targetX - pointerX) * k;
  pointerY += (targetY - pointerY) * k;

  ctx.fillStyle = '#17100a';
  ctx.fillRect(0, 0, width, height);

  const pts = [{ x: pointerX, y: pointerY, color: GOLD }];
  for (const site of sites) {
    pts.push({
      x: site.bx + Math.sin(time * 0.5 + site.phase) * DRIFT,
      y: site.by + Math.cos(time * 0.4 + site.phase * 1.7) * DRIFT,
      color: site.color,
    });
  }

  const polys = [];
  for (let i = 0; i < pts.length; i++) {
    let poly = [-40, -40, width + 40, -40, width + 40, height + 40, -40, height + 40];
    for (let j = 0; j < pts.length && poly.length > 0; j++) {
      if (j === i) continue;
      poly = clipHalfPlane(poly, pts[i].x, pts[i].y, pts[j].x, pts[j].y);
    }
    polys.push(poly);
  }
  ctx.lineJoin = 'round';
  for (let i = 0; i < polys.length; i++) {
    const poly = polys[i];
    if (poly.length < 6) continue;
    ctx.beginPath();
    ctx.moveTo(poly[0], poly[1]);
    for (let v = 2; v < poly.length; v += 2) ctx.lineTo(poly[v], poly[v + 1]);
    ctx.closePath();
    ctx.fillStyle = pts[i].color;
    ctx.fill();
  }
  ctx.lineWidth = LEAD;
  ctx.strokeStyle = '#190f08';
  for (const poly of polys) {
    if (poly.length < 6) continue;
    ctx.beginPath();
    ctx.moveTo(poly[0], poly[1]);
    for (let v = 2; v < poly.length; v += 2) ctx.lineTo(poly[v], poly[v + 1]);
    ctx.closePath();
    ctx.stroke();
  }
  for (let i = 1; i < pts.length; i++) {
    ctx.beginPath();
    ctx.arc(pts[i].x, pts[i].y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(24, 14, 8, 0.9)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(pts[i].x, pts[i].y, 2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 236, 190, 0.8)';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(pointerX, pointerY, 9, 0, Math.PI * 2);
  ctx.strokeStyle = '#2a180c';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pointerX, pointerY, 4, 0, Math.PI * 2);
  ctx.fillStyle = GOLD;
  ctx.fill();

  requestAnimationFrame(frame);
}

layout();
if (!reduced) requestAnimationFrame(frame);
