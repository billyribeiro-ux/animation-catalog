/**
 * Magnetic orb cluster.
 *
 * Simulates seven floating refractive glass orbs governed by pairwise elastic repulsion and
 * gentle spring attraction toward the pointer. Pre-renders crisp shaded glass sprites once
 * so software-composited rendering stays smooth at every frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PULL_STRENGTH = 14.5; // spring acceleration pulling orbs toward the pointer
const REPULSION_PAD = 16; // px minimum buffer maintained between adjacent glass orbs
const REPULSION_FORCE = 42; // stiffness pushing overlapping orbs cleanly apart
const DAMPING = 0.84; // velocity damping per 60fps tick
const ORB_SPECS = [
  { r: 58, tint: [98, 152, 255], rim: '#93c5ff', label: '01' },
  { r: 46, tint: [164, 122, 255], rim: '#c7b0ff', label: '02' },
  { r: 52, tint: [72, 198, 214], rim: '#9aeef5', label: '03' },
  { r: 42, tint: [244, 146, 114], rim: '#ffd1be', label: '04' },
  { r: 64, tint: [86, 134, 246], rim: '#aacaff', label: '05' },
  { r: 44, tint: [122, 196, 168], rim: '#b4f0d8', label: '06' },
  { r: 50, tint: [196, 134, 232], rim: '#e4c2fb', label: '07' },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let lastTime = performance.now();

const pointer = { x: 0, y: 0, active: false };
const orbs = [];

// Pre-render each glass orb onto a small offscreen canvas for crisp, fast compositing
function makeOrbSprite(spec) {
  const pad = 28;
  const size = Math.ceil((spec.r + pad) * 2);
  const off = document.createElement('canvas');
  off.width = Math.round(size * DPR);
  off.height = Math.round(size * DPR);
  const octx = off.getContext('2d');
  octx.scale(DPR, DPR);

  const cx = size / 2;
  const cy = size / 2;
  const r = spec.r;
  const [cr, cg, cb] = spec.tint;

  // Soft ambient contact shadow
  const shadow = octx.createRadialGradient(cx + 6, cy + r * 0.42, r * 0.15, cx + 6, cy + r * 0.42, r * 1.18);
  shadow.addColorStop(0, `rgba(${Math.round(cr * 0.32)}, ${Math.round(cg * 0.36)}, ${Math.round(cb * 0.48)}, 0.24)`);
  shadow.addColorStop(1, 'rgba(30, 42, 70, 0)');
  octx.fillStyle = shadow;
  octx.beginPath();
  octx.arc(cx + 6, cy + r * 0.42, r * 1.18, 0, Math.PI * 2);
  octx.fill();

  // Translucent glass body gradient
  const body = octx.createRadialGradient(cx - r * 0.32, cy - r * 0.34, r * 0.08, cx, cy, r);
  body.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
  body.addColorStop(0.32, `rgba(${cr}, ${cg}, ${cb}, 0.28)`);
  body.addColorStop(0.76, `rgba(${cr}, ${cg}, ${cb}, 0.56)`);
  body.addColorStop(0.95, `rgba(${Math.round(cr * 0.72)}, ${Math.round(cg * 0.76)}, ${Math.round(cb * 0.95)}, 0.74)`);
  body.addColorStop(1, 'rgba(255, 255, 255, 0.9)');
  octx.fillStyle = body;
  octx.beginPath();
  octx.arc(cx, cy, r, 0, Math.PI * 2);
  octx.fill();

  // Lower-right caustic refraction glow
  const caustic = octx.createRadialGradient(cx + r * 0.36, cy + r * 0.42, 2, cx + r * 0.36, cy + r * 0.42, r * 0.58);
  caustic.addColorStop(0, 'rgba(255, 255, 255, 0.82)');
  caustic.addColorStop(0.5, `rgba(${cr}, ${cg}, ${cb}, 0.25)`);
  caustic.addColorStop(1, 'rgba(255, 255, 255, 0)');
  octx.save();
  octx.beginPath();
  octx.arc(cx, cy, r - 1, 0, Math.PI * 2);
  octx.clip();
  octx.fillStyle = caustic;
  octx.fillRect(cx - r, cy - r, r * 2, r * 2);
  octx.restore();

  // Crisp upper-left specular highlight
  octx.save();
  octx.translate(cx - r * 0.34, cy - r * 0.36);
  octx.rotate(-0.68);
  octx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  octx.beginPath();
  octx.ellipse(0, 0, r * 0.28, r * 0.13, 0, 0, Math.PI * 2);
  octx.fill();
  octx.restore();

  // Glass rim hairline
  octx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
  octx.lineWidth = 1.6;
  octx.beginPath();
  octx.arc(cx, cy, r - 0.8, 0, Math.PI * 2);
  octx.stroke();

  return { canvas: off, half: size / 2 };
}

function initOrbs() {
  orbs.length = 0;
  const cx = width * 0.54;
  const cy = height * 0.5;
  const spreadX = Math.min(width * 0.32, 340);
  const spreadY = Math.min(height * 0.29, 200);

  ORB_SPECS.forEach((spec, idx) => {
    const angle = (idx / ORB_SPECS.length) * Math.PI * 2 - 0.4;
    const ring = idx === 4 ? 0.18 : 1;
    const x = cx + Math.cos(angle) * spreadX * ring;
    const y = cy + Math.sin(angle) * spreadY * ring;
    orbs.push({
      ...spec,
      x,
      y,
      homeX: x,
      homeY: y,
      vx: 0,
      vy: 0,
      phase: idx * 1.15,
      sprite: makeOrbSprite(spec),
    });
  });
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (orbs.length === 0) {
    initOrbs();
  }
}

window.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
  pointer.active = true;
  readout.textContent = `WELL · ${Math.round(pointer.x)} , ${Math.round(pointer.y)}`;
});

function stepPhysics(dt, timeSec) {
  const substeps = Math.min(8, Math.max(1, Math.ceil(dt / 0.016)));
  const h = dt / substeps;

  for (let s = 0; s < substeps; s++) {
    for (let i = 0; i < orbs.length; i++) {
      const a = orbs[i];
      const tx = pointer.active ? pointer.x : a.homeX + Math.cos(timeSec * 0.9 + a.phase) * 10;
      const ty = pointer.active ? pointer.y : a.homeY + Math.sin(timeSec * 1.1 + a.phase) * 10;
      const pull = pointer.active ? PULL_STRENGTH : 5.5;

      a.vx += (tx - a.x) * pull * h;
      a.vy += (ty - a.y) * pull * h;

      // Pairwise mutual glass-shell repulsion
      for (let j = i + 1; j < orbs.length; j++) {
        const b = orbs[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dist = Math.hypot(dx, dy);
        const minDist = a.r + b.r + REPULSION_PAD;

        if (dist < 0.001) {
          dx = 1;
          dy = 0;
          dist = 1;
        }
        if (dist < minDist) {
          const overlap = (minDist - dist) / minDist;
          const force = overlap * REPULSION_FORCE * minDist * h;
          const nx = dx / dist;
          const ny = dy / dist;
          a.vx -= nx * force;
          a.vy -= ny * force;
          b.vx += nx * force;
          b.vy += ny * force;
        }
      }
    }

    const damp = Math.pow(DAMPING, h * 60);
    for (const o of orbs) {
      o.vx *= damp;
      o.vy *= damp;
      o.x += o.vx * h;
      o.y += o.vy * h;

      // Keep orbs gracefully inside the viewport bounds
      const pad = o.r + 16;
      if (o.x < pad) {
        o.x = pad;
        o.vx *= -0.4;
      } else if (o.x > width - pad) {
        o.x = width - pad;
        o.vx *= -0.4;
      }
      if (o.y < pad) {
        o.y = pad;
        o.vy *= -0.4;
      } else if (o.y > height - pad) {
        o.y = height - pad;
        o.vy *= -0.4;
      }
    }
  }
}

function render(now) {
  const dt = Math.min(0.18, (now - lastTime) / 1000);
  lastTime = now;
  const timeSec = now / 1000;

  stepPhysics(dt, timeSec);

  ctx.clearRect(0, 0, width, height);

  // Subtle magnetic field rings around active pointer
  if (pointer.active) {
    ctx.save();
    ctx.strokeStyle = 'rgba(63, 99, 216, 0.16)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 6]);
    for (const rad of [64, 132, 206]) {
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Fine attraction tethers from each orb to pointer
    ctx.strokeStyle = 'rgba(63, 99, 216, 0.18)';
    ctx.lineWidth = 1;
    for (const o of orbs) {
      ctx.beginPath();
      ctx.moveTo(o.x, o.y);
      ctx.lineTo(pointer.x, pointer.y);
      ctx.stroke();
    }
  }

  // Draw the seven refractive glass orbs
  for (const o of orbs) {
    ctx.drawImage(o.sprite.canvas, o.x - o.sprite.half, o.y - o.sprite.half, o.sprite.half * 2, o.sprite.half * 2);
  }

  // Crisp pointer well dot when active
  if (pointer.active) {
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#3f63d8';
    ctx.fill();
  }

  requestAnimationFrame(render);
}

new ResizeObserver(resize).observe(stage);
resize();
requestAnimationFrame(render);
