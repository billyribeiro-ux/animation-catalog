/**
 * Convex hull wrap. Four particle clusters orbit slowly drifting centres with breathing
 * orbit radii; a gift-wrapping (Jarvis march) pass recomputes the tight convex boundary
 * around the whole swarm every frame, so the lime shell stretches and snaps to keep the
 * outermost particles caught. One hull edge at a time glows, tracing the wrap in motion.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CLUSTERS = 4; // orbiting particle clusters
const PER_CLUSTER = 44; // particles in each cluster
const ORBIT = 58; // pixels of mean orbit radius at unit cluster scale
const WOBBLE = 0.42; // how much each orbit breathes during its cycle
const WANDER = 0.08; // fraction of the frame a cluster centre roams
const SWEEP_SPEED = 1.8; // hull edges the highlight walks per second
const WARMUP = 2.2; // seconds of age the scene starts with
const LIME = '#d3f36a';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

let state = 13;
const random = () => {
  state = (state * 16807) % 2147483647;
  return state / 2147483647;
};

const clusters = [];
const particles = [];
for (let c = 0; c < CLUSTERS; c++) {
  clusters.push({
    fx: 0.38 + 0.24 * (c / (CLUSTERS - 1)) + (random() - 0.5) * 0.04,
    fy: 0.32 + 0.3 * random(),
    wf1: 0.16 + random() * 0.14,
    wf2: 0.13 + random() * 0.14,
    p1: random() * Math.PI * 2,
    p2: random() * Math.PI * 2,
    scale: 0.85 + random() * 0.4,
    ex: 0.85 + random() * 0.4,
    ey: 0.85 + random() * 0.4,
    cx: 0,
    cy: 0,
  });
  for (let i = 0; i < PER_CLUSTER; i++) {
    particles.push({
      cluster: c,
      rj: 0.7 + random() * 0.5,
      sp: (0.5 + random() * 1.1) * (random() < 0.5 ? -1 : 1),
      ph: random() * Math.PI * 2,
      x: 0,
      y: 0,
    });
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function cross(o, a, b) {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

function dist2(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

// Jarvis march: from the leftmost point, repeatedly step to the candidate that makes the
// widest counter-clockwise swing, and the walk visits exactly the hull vertices.
function giftWrap(pts) {
  const n = pts.length;
  let start = 0;
  for (let i = 1; i < n; i++) {
    if (pts[i].x < pts[start].x || (pts[i].x === pts[start].x && pts[i].y < pts[start].y)) start = i;
  }
  const hull = [];
  let p = start;
  do {
    hull.push(p);
    let q = (p + 1) % n;
    for (let i = 0; i < n; i++) {
      const c = cross(pts[p], pts[q], pts[i]);
      if (c > 0 || (c === 0 && dist2(pts[p], pts[i]) > dist2(pts[p], pts[q]))) q = i;
    }
    p = q;
  } while (p !== start);
  return hull;
}

function render(time) {
  for (const c of clusters) {
    c.cx = width * (c.fx + WANDER * Math.sin(time * c.wf1 + c.p1));
    c.cy = height * (c.fy + WANDER * 0.8 * Math.sin(time * c.wf2 + c.p2));
  }
  for (const p of particles) {
    const c = clusters[p.cluster];
    const th = time * p.sp + p.ph;
    const r = ORBIT * c.scale * p.rj * (1 + WOBBLE * Math.sin(time * 1.1 + p.ph * 2));
    p.x = c.cx + Math.cos(th) * r * c.ex;
    p.y = c.cy + Math.sin(th) * r * c.ey;
  }

  const hull = giftWrap(particles);

  ctx.fillStyle = '#0d0f11';
  ctx.fillRect(0, 0, width, height);

  // Faint orbit guides around each cluster centre.
  ctx.setLineDash([2, 7]);
  ctx.strokeStyle = 'rgba(238, 242, 230, 0.09)';
  ctx.lineWidth = 1;
  for (const c of clusters) {
    ctx.beginPath();
    ctx.arc(c.cx, c.cy, ORBIT * c.scale * 1.25, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Particles.
  ctx.fillStyle = 'rgba(245, 248, 238, 0.95)';
  for (const p of particles) ctx.fillRect(p.x - 1.3, p.y - 1.3, 2.6, 2.6);

  // Cluster centres as small plus marks.
  ctx.strokeStyle = 'rgba(211, 243, 106, 0.5)';
  ctx.beginPath();
  for (const c of clusters) {
    ctx.moveTo(c.cx - 5, c.cy);
    ctx.lineTo(c.cx + 5, c.cy);
    ctx.moveTo(c.cx, c.cy - 5);
    ctx.lineTo(c.cx, c.cy + 5);
  }
  ctx.stroke();

  // The hull: soft fill, a wide halo stroke, then the bright shell.
  ctx.beginPath();
  ctx.moveTo(particles[hull[0]].x, particles[hull[0]].y);
  for (let i = 1; i < hull.length; i++) ctx.lineTo(particles[hull[i]].x, particles[hull[i]].y);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgba(211, 243, 106, 0.05)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(211, 243, 106, 0.16)';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = LIME;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Hull vertices.
  ctx.fillStyle = LIME;
  for (const index of hull) {
    const p = particles[index];
    ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
  }

  // One edge at a time glows brighter, walking the wrap.
  const edge = Math.floor(time * SWEEP_SPEED) % hull.length;
  const a = particles[hull[edge]];
  const b = particles[hull[(edge + 1) % hull.length]];
  ctx.strokeStyle = 'rgba(255, 255, 250, 0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();

  // Shoelace area for the readout.
  let area = 0;
  for (let i = 0; i < hull.length; i++) {
    const p = particles[hull[i]];
    const q = particles[hull[(i + 1) % hull.length]];
    area += p.x * q.y - q.x * p.y;
  }
  area = Math.abs(area) / 2;

  readout.textContent = `HULL ${String(hull.length).padStart(2, '0')} · EDGE ${String(edge + 1).padStart(2, '0')}/${hull.length} · AREA ${Math.round(area / 1000)}k px²`;
}

function frame(now) {
  render(now / 1000 + WARMUP);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
render(WARMUP);
requestAnimationFrame(frame);
