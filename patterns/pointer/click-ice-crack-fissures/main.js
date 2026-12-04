/**
 * Ice crack fissures. Each click freezes the pane: a ring of jagged fissures races outward
 * from the impact on an ease-out front, branches spawn off the main rays, a frost bloom
 * settles at the centre, and glints keep twinkling along the cracks afterwards.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FISSURE_COUNT = 9; // main rays of cracks per impact
const REACH_MIN = 170; // px, shortest main fissure
const REACH_MAX = 430; // px, longest main fissure
const GROW_TIME = 2.2; // seconds a fissure takes to race out
const BRANCH_CHANCE = 0.6; // chance a crack segment spawns a branch
const GLINT_SPACING = 30; // px between candidate glints along a ray
const BLOOM_RADIUS = 230; // px radius of the frost bloom at the impact
const SPECK_COUNT = 46; // ambient drifting frost specks
const MAX_IMPACTS = 5; // fracture webs kept on screen
// ---------------------------------------------------------------------------------------------

const pane = document.querySelector('.pane');
const canvas = document.querySelector('[data-ice]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
const impacts = [];
const specks = [];

// One pre-rendered glint sprite, blitted per twinkle.
const sprite = document.createElement('canvas');
sprite.width = 48;
sprite.height = 48;
{
  const s = sprite.getContext('2d');
  const g = s.createRadialGradient(24, 24, 0, 24, 24, 24);
  g.addColorStop(0, 'rgba(238, 250, 255, 0.95)');
  g.addColorStop(0.35, 'rgba(190, 226, 250, 0.5)');
  g.addColorStop(1, 'rgba(190, 226, 250, 0)');
  s.fillStyle = g;
  s.fillRect(0, 0, 48, 48);
}

function seedSpecks() {
  specks.length = 0;
  for (let i = 0; i < SPECK_COUNT; i++) {
    specks.push({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: -3 - Math.random() * 6,
      vy: -1 - Math.random() * 4,
      phase: Math.random() * 6.28,
      size: 1 + Math.random() * 1.8,
    });
  }
}

function resize() {
  width = Math.max(1, pane.clientWidth);
  height = Math.max(1, pane.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  seedSpecks();
}

function addRay(list, x, y, angle, reach, rayWidth, delay) {
  const pts = [[x, y]];
  const cum = [0];
  let cx = x;
  let cy = y;
  let a = angle;
  let travelled = 0;
  while (travelled < reach) {
    const step = 13 + Math.random() * 26;
    a += (Math.random() - 0.5) * 0.45;
    cx += Math.cos(a) * step;
    cy += Math.sin(a) * step;
    travelled += step;
    pts.push([cx, cy]);
    cum.push(travelled);
    const room = 1 - travelled / reach;
    if (travelled > 34 && Math.random() < BRANCH_CHANCE * room * 0.55) {
      addRay(list, cx, cy, a + (Math.random() < 0.5 ? 1 : -1) * (0.65 + Math.random() * 0.75), reach * (0.22 + Math.random() * 0.3), rayWidth * 0.55, delay + 0.1 + Math.random() * 0.22);
    }
  }
  const glints = [];
  for (let d = 16; d < travelled; d += GLINT_SPACING * (0.6 + Math.random() * 0.9)) {
    glints.push({ at: d / travelled, phase: Math.random() * 6.28, size: 7 + Math.random() * 15, speed: 2.5 + Math.random() * 4 });
  }
  list.push({ pts, cum, width: rayWidth, delay, len: travelled, glints });
}

function freeze(x, y) {
  const rays = [];
  const base = Math.random() * Math.PI * 2;
  for (let i = 0; i < FISSURE_COUNT; i++) {
    const angle = base + (i / FISSURE_COUNT) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
    addRay(rays, x, y, angle, REACH_MIN + Math.random() * (REACH_MAX - REACH_MIN), 2.6, 0);
  }
  const dust = [];
  for (let i = 0; i < 90; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * BLOOM_RADIUS;
    dust.push([x + Math.cos(a) * r, y + Math.sin(a) * r * 0.85, Math.random() * 6.28]);
  }
  impacts.push({ x, y, born: performance.now() / 1000, rays, dust });
  if (impacts.length > MAX_IMPACTS) impacts.shift();
}

function pointAt(ray, f) {
  const target = f * ray.len;
  for (let i = 1; i < ray.cum.length; i++) {
    if (ray.cum[i] >= target) {
      const t = (target - ray.cum[i - 1]) / (ray.cum[i] - ray.cum[i - 1] || 1);
      const ax = ray.pts[i - 1][0];
      const ay = ray.pts[i - 1][1];
      const bx = ray.pts[i][0];
      const by = ray.pts[i][1];
      return [ax + (bx - ax) * t, ay + (by - ay) * t];
    }
  }
  return ray.pts[ray.pts.length - 1];
}

const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

function draw(now) {
  ctx.clearRect(0, 0, width, height);

  // Ambient drifting frost specks, always alive a little.
  for (const s of specks) {
    s.x += s.vx * 0.016;
    s.y += s.vy * 0.016;
    if (s.x < -4) s.x = width + 4;
    if (s.y < -4) s.y = height + 4;
    ctx.globalAlpha = 0.22 + 0.5 * (0.5 + 0.5 * Math.sin(now * 1.7 + s.phase));
    ctx.fillStyle = 'rgba(214, 236, 250, 0.9)';
    ctx.fillRect(s.x, s.y, s.size, s.size);
  }
  ctx.globalAlpha = 1;

  for (const imp of impacts) {
    const t = now - imp.born;

    // Frost bloom at the impact.
    const br = BLOOM_RADIUS * easeOutCubic(Math.min(1, t / 0.9));
    const bAlpha = 0.5 * Math.exp(-t / 1.4) + 0.12;
    const g = ctx.createRadialGradient(imp.x, imp.y, 0, imp.x, imp.y, Math.max(1, br));
    g.addColorStop(0, `rgba(205, 233, 250, ${bAlpha})`);
    g.addColorStop(1, 'rgba(205, 233, 250, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(imp.x, imp.y, br, 0, Math.PI * 2);
    ctx.fill();

    // Settled frost dust around the strike.
    const dustA = 0.16 + 0.5 * Math.exp(-t / 1.2);
    ctx.fillStyle = 'rgba(224, 242, 252, 1)';
    for (const d of imp.dust) {
      ctx.globalAlpha = dustA * (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(now * 2 + d[2])));
      ctx.fillRect(d[0], d[1], 1.6, 1.6);
    }
    ctx.globalAlpha = 1;

    // Impact flash.
    if (t < 0.22) {
      ctx.fillStyle = `rgba(240, 250, 255, ${0.85 * (1 - t / 0.22)})`;
      ctx.beginPath();
      ctx.arc(imp.x, imp.y, 42 * (1 - t / 0.22) + 8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fissures, revealed up to the racing front.
    for (const ray of imp.rays) {
      const front = ray.len * easeOutCubic(Math.min(1, Math.max(0, (t - ray.delay) / GROW_TIME)));
      if (front < 2) continue;
      const n = ray.pts.length;
      let ax = ray.pts[0][0];
      let ay = ray.pts[0][1];
      for (let i = 1; i < n; i++) {
        const segLen = ray.cum[i] - ray.cum[i - 1];
        let bx = ray.pts[i][0];
        let by = ray.pts[i][1];
        if (ray.cum[i] > front) {
          const part = (front - ray.cum[i - 1]) / segLen;
          if (part <= 0) break;
          bx = ax + (bx - ax) * part;
          by = ay + (by - ay) * part;
        }
        const w = ray.width * (1 - (ray.cum[i] / ray.len) * 0.72);
        ctx.strokeStyle = 'rgba(196, 226, 245, 0.28)';
        ctx.lineWidth = w + 2.2;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(238, 250, 255, 0.92)';
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
        ax = bx;
        ay = by;
        if (ray.cum[i] >= front) break;
      }
      // Twinkling glints along the grown part of the ray.
      for (const gl of ray.glints) {
        if (gl.at * ray.len > front) continue;
        const tw = Math.sin(now * gl.speed + gl.phase);
        if (tw <= 0.05) continue;
        const pos = pointAt(ray, gl.at);
        const s = gl.size * (0.8 + 0.3 * tw);
        ctx.globalAlpha = tw * 0.9;
        ctx.drawImage(sprite, pos[0] - s / 2, pos[1] - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
    }
  }
}

pane.addEventListener('pointerdown', (e) => {
  const rect = pane.getBoundingClientRect();
  freeze(e.clientX - rect.left, e.clientY - rect.top);
});

window.addEventListener('resize', resize);
resize();

function frame(nowMs) {
  draw(nowMs / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
