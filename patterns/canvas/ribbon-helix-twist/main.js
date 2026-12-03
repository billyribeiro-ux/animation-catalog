/**
 * Ribbon Helix Twist.
 * Two intertwined glowing sine ribbons revolve around a horizontal axis. Every segment
 * is projected with depth scaling and sorted back-to-front so front crossings shade and
 * cleanly occlude the rear strand.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEGMENTS = 108; // quad segments per ribbon
const TWIST_TURNS = 2.35; // full helical turns across the viewport
const AMPLITUDE = 0.21; // vertical amplitude as a fraction of viewport height
const RIBBON_WIDTH = 22; // base ribbon thickness in CSS pixels
const SPIN_SPEED = 2.15; // radians per second
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

// Pre-allocated segment pool to avoid allocations in the frame loop.
const pool = [];
for (let i = 0; i < SEGMENTS * 2; i++) {
  pool.push({
    strand: 0,
    x0: 0, y0: 0, w0: 0,
    x1: 0, y1: 0, w1: 0,
    z: 0,
    crossFade: 1,
    u: 0,
  });
}

function makeGlow(core, outer) {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  grad.addColorStop(0, core);
  grad.addColorStop(0.45, outer);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 96, 96);
  return c;
}

const glowCyan = makeGlow('rgba(95, 245, 255, 0.55)', 'rgba(42, 130, 255, 0.16)');
const glowRose = makeGlow('rgba(255, 110, 170, 0.55)', 'rgba(255, 92, 110, 0.16)');

let bgGrad = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  bgGrad = ctx.createRadialGradient(width * 0.5, height * 0.46, 20, width * 0.5, height * 0.46, width * 0.65);
  bgGrad.addColorStop(0, '#161128');
  bgGrad.addColorStop(0.55, '#0c0917');
  bgGrad.addColorStop(1, '#090710');
}

function strandPoint(u, strand, t, startX, spanX, cy, amp) {
  const phase = u * TWIST_TURNS * Math.PI * 2 - t * SPIN_SPEED + strand * Math.PI;
  // Gentle axial envelope tapers slightly at the viewport edges.
  const env = 0.72 + 0.28 * Math.sin(u * Math.PI);
  const wobble = Math.sin(u * Math.PI * 3 - t * 0.9) * amp * 0.08;
  const x = startX + u * spanX;
  const y = cy + Math.sin(phase) * amp * env + wobble;
  const z = Math.cos(phase);
  // Ribbon twists smoothly around its tangent, varying apparent thickness.
  const persp = 0.66 + 0.34 * ((z + 1) * 0.5);
  const tilt = 0.46 + 0.54 * Math.abs(Math.cos(phase * 0.5 + strand * 0.4));
  const halfW = RIBBON_WIDTH * 0.5 * persp * tilt * (0.75 + 0.25 * env);
  return { x, y, z, halfW, phase };
}

function render(now) {
  const t = now + 0.9;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  const cy = height * 0.46;
  const amp = height * AMPLITUDE;
  const startX = -width * 0.04;
  const spanX = width * 1.08;

  // Delicate calibrated spine axis behind the helix.
  ctx.strokeStyle = 'rgba(220, 210, 255, 0.09)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(width * 0.055, cy);
  ctx.lineTo(width * 0.945, cy);
  ctx.stroke();

  for (let tick = 0; tick <= 24; tick++) {
    const tx = width * 0.055 + (tick / 24) * width * 0.89;
    const h = tick % 4 === 0 ? 9 : 4;
    ctx.beginPath();
    ctx.moveTo(tx, cy - h);
    ctx.lineTo(tx, cy + h);
    ctx.stroke();
  }

  // Soft transverse connector rungs between the two strands.
  ctx.lineWidth = 1;
  for (let r = 1; r < 24; r++) {
    const u = r / 24;
    const a = strandPoint(u, 0, t, startX, spanX, cy, amp);
    const b = strandPoint(u, 1, t, startX, spanX, cy, amp);
    const rungAlpha = 0.06 + 0.12 * (1 - Math.abs(a.z));
    ctx.strokeStyle = `rgba(215, 200, 255, ${rungAlpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // Build segments for both strands.
  let idx = 0;
  for (let strand = 0; strand < 2; strand++) {
    let prev = strandPoint(0, strand, t, startX, spanX, cy, amp);
    for (let i = 1; i <= SEGMENTS; i++) {
      const u = i / SEGMENTS;
      const curr = strandPoint(u, strand, t, startX, spanX, cy, amp);
      const item = pool[idx++];
      item.strand = strand;
      item.x0 = prev.x;
      item.y0 = prev.y;
      item.w0 = prev.halfW;
      item.x1 = curr.x;
      item.y1 = curr.y;
      item.w1 = curr.halfW;
      item.z = (prev.z + curr.z) * 0.5;
      // Proximity to crossover (y near center line) darkens the rear strand as occlusion shadow.
      const distFromAxis = Math.abs(((prev.y + curr.y) * 0.5 - cy) / Math.max(1, amp));
      item.crossFade = item.z < 0 ? 0.45 + 0.55 * Math.min(1, distFromAxis * 1.45) : 1;
      item.u = u;
      prev = curr;
    }
  }

  // Depth-sort back to front so front ribbon segments cleanly overlap back segments.
  pool.sort((a, b) => a.z - b.z);

  for (let i = 0; i < pool.length; i++) {
    const s = pool[i];
    const depth = (s.z + 1) * 0.5; // 0 = far back, 1 = full front
    const light = (0.28 + 0.72 * depth) * s.crossFade;

    // Soft additive aura on front-facing segments (every 3rd segment keeps fill-rate cheap).
    if (depth > 0.52 && i % 3 === 0) {
      const halo = (s.w0 + s.w1) * (1.8 + depth * 1.2);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (depth - 0.5) * 0.48;
      ctx.drawImage(
        s.strand === 0 ? glowCyan : glowRose,
        (s.x0 + s.x1) * 0.5 - halo,
        (s.y0 + s.y1) * 0.5 - halo,
        halo * 2,
        halo * 2
      );
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    // Main shaded ribbon body quad (slightly overlapped along x to eliminate hairline seams).
    const dx = s.x1 - s.x0;
    const dy = s.y1 - s.y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const overlap = 0.65;
    const ex = (dx / len) * overlap;
    const ey = (dy / len) * overlap;

    let r, g, b;
    if (s.strand === 0) {
      // Aqua cyan -> deep sapphire
      r = Math.round((32 + 78 * depth) * light);
      g = Math.round((150 + 105 * depth) * light);
      b = Math.round((215 + 40 * depth) * light);
    } else {
      // Coral magenta -> luminous rose-gold
      r = Math.round((210 + 45 * depth) * light);
      g = Math.round((56 + 110 * depth * depth) * light);
      b = Math.round((128 + 64 * depth) * light);
    }

    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.beginPath();
    ctx.moveTo(s.x0 - ex + nx * s.w0, s.y0 - ey + ny * s.w0);
    ctx.lineTo(s.x1 + ex + nx * s.w1, s.y1 + ey + ny * s.w1);
    ctx.lineTo(s.x1 + ex - nx * s.w1, s.y1 + ey - ny * s.w1);
    ctx.lineTo(s.x0 - ex - nx * s.w0, s.y0 - ey - ny * s.w0);
    ctx.closePath();
    ctx.fill();

    // Specular ridge along the sunlit upper third of each ribbon.
    if (depth > 0.35) {
      const specAlpha = (depth - 0.35) * 0.9 * s.crossFade;
      ctx.strokeStyle = s.strand === 0
        ? `rgba(220, 252, 255, ${specAlpha.toFixed(3)})`
        : `rgba(255, 224, 236, ${specAlpha.toFixed(3)})`;
      ctx.lineWidth = Math.max(1.2, (s.w0 + s.w1) * 0.16);
      ctx.beginPath();
      ctx.moveTo(s.x0 + nx * s.w0 * 0.22, s.y0 + ny * s.w0 * 0.22);
      ctx.lineTo(s.x1 + nx * s.w1 * 0.22, s.y1 + ny * s.w1 * 0.22);
      ctx.stroke();
    }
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
