/**
 * Geometric articulated ragdoll tumbling weightlessly inside a circular zero-gravity chamber.
 * Verlet particle integration with rigid bone constraints, soft structural braces, and motion trails.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CONSTRAINT_ITERS = 12; // relaxation passes per physics substep
const DRAG = 0.996; // gentle micro-gravity damping preventing runaway velocity
const WALL_BOUNCE = 0.96; // restitution off the circular chamber boundary
const ORBIT_TORQUE = 190; // pure rotational tumble torque about center of mass
const TRAIL_LENGTH = 46; // ribbon samples kept for head, hands, and feet
const LIMB_SCALE = 1.18; // overall articulated figure scale multiplier
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const spinEl = document.querySelector('[data-spin]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1280;
let height = 720;
let chamber = { cx: 830, cy: 360, r: 270 };

// 14 articulated joints: head, neck, chest, pelvis, L/R shoulder, elbow, hand, knee, foot
const JOINT_DEFS = [
  [0, -96],   // 0 head
  [0, -68],   // 1 neck
  [0, -28],   // 2 chest
  [0, 14],    // 3 pelvis
  [-24, -60], // 4 L shoulder
  [-56, -42], // 5 L elbow
  [-86, -24], // 6 L hand
  [24, -60],  // 7 R shoulder
  [56, -42],  // 8 R elbow
  [86, -24],  // 9 R hand
  [-22, 62],  // 10 L knee
  [-26, 112], // 11 L foot
  [22, 62],   // 12 R knee
  [26, 112],  // 13 R foot
];

// Primary visible limbs
const BONES = [
  [0, 1, 8, '#f4f1ea'],
  [1, 2, 13, '#f4f1ea'],
  [2, 3, 13, '#f4f1ea'],
  [1, 4, 9, '#d6d2c8'],
  [4, 5, 10, '#f4f1ea'],
  [5, 6, 8, '#e8c547'],
  [1, 7, 9, '#d6d2c8'],
  [7, 8, 10, '#f4f1ea'],
  [8, 9, 8, '#e8c547'],
  [3, 10, 11, '#f4f1ea'],
  [10, 11, 9, '#ff5c35'],
  [3, 12, 11, '#f4f1ea'],
  [12, 13, 9, '#ff5c35'],
];

// Structural cross-braces keep torso crisp and limbs articulated without collapsing
const BRACES = [
  [0, 2, 0.72],
  [4, 7, 0.95],
  [4, 2, 0.92],
  [7, 2, 0.92],
  [4, 3, 0.75],
  [7, 3, 0.75],
  [1, 3, 0.92],
  [10, 12, 0.22],
  [5, 2, 0.08],
  [8, 2, 0.08],
];

const nodes = [];
const constraints = [];
const TRAIL_INDICES = [0, 6, 9, 11, 13];
const TRAIL_COLORS = ['rgba(244,241,234,0.42)', 'rgba(232,197,71,0.58)', 'rgba(232,197,71,0.58)', 'rgba(255,92,53,0.62)', 'rgba(255,92,53,0.62)'];
const trails = TRAIL_INDICES.map(() => []);

let simTime = 0;

function updateChamber() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 900;
  chamber.cx = side ? width * 0.65 : width * 0.5;
  chamber.cy = side ? height * 0.5 : height * 0.62;
  chamber.r = Math.min(side ? width * 0.31 : width * 0.43, height * 0.42);
}

function initRagdoll() {
  nodes.length = 0;
  constraints.length = 0;
  const scale = (chamber.r / 270) * LIMB_SCALE;

  for (let i = 0; i < JOINT_DEFS.length; i++) {
    const x = chamber.cx + JOINT_DEFS[i][0] * scale - 18;
    const y = chamber.cy + JOINT_DEFS[i][1] * scale - 12;
    nodes.push({ x, y, ox: x, oy: y, r: i === 0 ? 17 * scale : 5 * scale });
  }

  // Initial weightless somersault spin + gentle central drift
  const omega = 0.048;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const rx = n.x - chamber.cx;
    const ry = n.y - chamber.cy;
    const vx = -ry * omega + 1.4;
    const vy = rx * omega - 1.1;
    n.ox = n.x - vx;
    n.oy = n.y - vy;
  }

  const addLink = (a, b, stiffness) => {
    const dist = Math.hypot(nodes[b].x - nodes[a].x, nodes[b].y - nodes[a].y);
    constraints.push({ a, b, dist, stiffness });
  };

  BONES.forEach(([a, b]) => addLink(a, b, 1));
  BRACES.forEach(([a, b, stiff]) => addLink(a, b, stiff));
  trails.forEach((t) => (t.length = 0));
}

function stepPhysics(dt) {
  simTime += dt;

  let comX = 0;
  let comY = 0;
  for (let i = 0; i < nodes.length; i++) {
    comX += nodes[i].x;
    comY += nodes[i].y;
  }
  comX /= nodes.length;
  comY /= nodes.length;

  // Soft zero-G central drift keeps the figure floating through the chamber core instead of pinning to the wall
  const targetX = chamber.cx + Math.cos(simTime * 0.95) * chamber.r * 0.28;
  const targetY = chamber.cy + Math.sin(simTime * 1.25) * chamber.r * 0.24;
  const pullX = (targetX - comX) * 2.6;
  const pullY = (targetY - comY) * 2.6;
  const spinDir = Math.sin(simTime * 0.45) >= -0.25 ? 1 : -1;
  const dt2 = dt * dt;

  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const vx = (n.x - n.ox) * DRAG;
    const vy = (n.y - n.oy) * DRAG;
    n.ox = n.x;
    n.oy = n.y;

    const rx = n.x - comX;
    const ry = n.y - comY;
    const dist = Math.max(14, Math.hypot(rx, ry));
    const limbBoost = i === 0 || i === 6 || i === 9 || i === 11 || i === 13 ? 1.25 : 0.45;
    const ax = pullX + (-ry / dist) * ORBIT_TORQUE * spinDir * limbBoost;
    const ay = pullY + (rx / dist) * ORBIT_TORQUE * spinDir * limbBoost;

    n.x += vx + ax * dt2;
    n.y += vy + ay * dt2;
  }

  // Relax bone and brace constraints + keep inside circular zero-G chamber
  for (let iter = 0; iter < CONSTRAINT_ITERS; iter++) {
    for (let c = 0; c < constraints.length; c++) {
      const link = constraints[c];
      const a = nodes[link.a];
      const b = nodes[link.b];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.max(0.001, Math.hypot(dx, dy));
      const diff = ((dist - link.dist) / dist) * 0.5 * link.stiffness;
      const ox = dx * diff;
      const oy = dy * diff;
      a.x += ox;
      a.y += oy;
      b.x -= ox;
      b.y -= oy;
    }

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const dx = n.x - chamber.cx;
      const dy = n.y - chamber.cy;
      const dist = Math.hypot(dx, dy);
      const limit = chamber.r - n.r - 6;
      if (dist > limit && dist > 0.001) {
        const nx = dx / dist;
        const ny = dy / dist;
        const vx = n.x - n.ox;
        const vy = n.y - n.oy;
        n.x = chamber.cx + nx * limit;
        n.y = chamber.cy + ny * limit;
        const vn = vx * nx + vy * ny;
        if (vn > 0) {
          const rvx = vx - (1 + WALL_BOUNCE) * vn * nx;
          const rvy = vy - (1 + WALL_BOUNCE) * vn * ny;
          n.ox = n.x - rvx;
          n.oy = n.y - rvy;
        }
      }
    }
  }

  // Record motion ribbons
  for (let t = 0; t < TRAIL_INDICES.length; t++) {
    const n = nodes[TRAIL_INDICES[t]];
    const arr = trails[t];
    arr.push(n.x, n.y);
    if (arr.length > TRAIL_LENGTH * 2) arr.splice(0, 2);
  }
}

function draw() {
  ctx.fillStyle = '#101114';
  ctx.fillRect(0, 0, width, height);

  // Architectural background crosshair grid
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.04)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 48; x < width; x += 48) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
  }
  for (let y = 48; y < height; y += 48) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }
  ctx.stroke();

  // Circular micro-gravity chamber & radial calibration ticks
  ctx.fillStyle = 'rgba(255, 255, 255, 0.02)';
  ctx.beginPath();
  ctx.arc(chamber.cx, chamber.cy, chamber.r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(244, 241, 234, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(chamber.cx, chamber.cy, chamber.r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(244, 241, 234, 0.08)';
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(chamber.cx, chamber.cy, chamber.r * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = 'rgba(244, 241, 234, 0.18)';
  ctx.lineWidth = 1;
  for (let a = 0; a < 36; a++) {
    const ang = (a / 36) * Math.PI * 2 + simTime * 0.04;
    const len = a % 3 === 0 ? 11 : 5;
    ctx.beginPath();
    ctx.moveTo(chamber.cx + Math.cos(ang) * (chamber.r + 3), chamber.cy + Math.sin(ang) * (chamber.r + 3));
    ctx.lineTo(chamber.cx + Math.cos(ang) * (chamber.r + 3 + len), chamber.cy + Math.sin(ang) * (chamber.r + 3 + len));
    ctx.stroke();
  }

  // Motion trails for head, hands, and feet
  for (let t = 0; t < trails.length; t++) {
    const arr = trails[t];
    if (arr.length < 4) continue;
    ctx.strokeStyle = TRAIL_COLORS[t];
    ctx.lineWidth = t === 0 ? 2.4 : 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(arr[0], arr[1]);
    for (let k = 2; k < arr.length; k += 2) {
      ctx.lineTo(arr[k], arr[k + 1]);
    }
    ctx.stroke();
  }

  // Subtle internal structural brace wires
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const [a, b] = BRACES[i];
    ctx.moveTo(nodes[a].x, nodes[a].y);
    ctx.lineTo(nodes[b].x, nodes[b].y);
  }
  ctx.stroke();

  // Articulated Bauhaus capsule limbs
  const scale = (chamber.r / 270) * LIMB_SCALE;
  ctx.lineCap = 'round';
  for (let i = 0; i < BONES.length; i++) {
    const [a, b, w, color] = BONES[i];
    ctx.strokeStyle = color;
    ctx.lineWidth = w * scale;
    ctx.beginPath();
    ctx.moveTo(nodes[a].x, nodes[a].y);
    ctx.lineTo(nodes[b].x, nodes[b].y);
    ctx.stroke();
  }

  // Geometric head sphere with visor line
  const head = nodes[0];
  const neck = nodes[1];
  const headAngle = Math.atan2(head.y - neck.y, head.x - neck.x);
  ctx.fillStyle = '#f4f1ea';
  ctx.beginPath();
  ctx.arc(head.x, head.y, head.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ff5c35';
  ctx.lineWidth = 2.6 * scale;
  ctx.beginPath();
  ctx.arc(head.x, head.y, head.r * 0.65, headAngle - 0.8, headAngle + 0.8);
  ctx.stroke();

  // Pin joints
  for (let i = 1; i < nodes.length; i++) {
    const n = nodes[i];
    const accent = i === 6 || i === 9 || i === 11 || i === 13;
    ctx.fillStyle = accent ? '#ff5c35' : '#101114';
    ctx.beginPath();
    ctx.arc(n.x, n.y, (accent ? 5.2 : 3.4) * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accent ? '#f4f1ea' : '#e8c547';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // Live spin readout from head-to-pelvis angular velocity
  const vx = (nodes[0].x - nodes[0].ox) * 60;
  const vy = (nodes[0].y - nodes[0].oy) * 60;
  const dx = nodes[0].x - nodes[3].x;
  const dy = nodes[0].y - nodes[3].y;
  const r2 = Math.max(100, dx * dx + dy * dy);
  const omega = Math.abs((dx * vy - dy * vx) / r2);
  spinEl.textContent = `${omega.toFixed(1)} rad/s`;
}

updateChamber();
initRagdoll();
const fixedDt = 1 / 60;
for (let s = 0; s < 40; s++) {
  stepPhysics(fixedDt);
}
draw();

hero.addEventListener('pointerdown', () => {
  for (let i = 0; i < nodes.length; i++) {
    nodes[i].ox -= (Math.random() - 0.5) * 9;
    nodes[i].oy -= (Math.random() - 0.5) * 9;
  }
});

new ResizeObserver(() => {
  updateChamber();
  initRagdoll();
  for (let s = 0; s < 30; s++) stepPhysics(fixedDt);
  draw();
}).observe(hero);

let lastTime = performance.now();
function frame(now) {
  const elapsed = Math.min(0.25, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const substeps = Math.max(1, Math.min(16, Math.ceil(elapsed / fixedDt)));
  const stepDt = elapsed / substeps;
  for (let i = 0; i < substeps; i++) {
    stepPhysics(stepDt);
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
