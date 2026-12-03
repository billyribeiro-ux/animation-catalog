/**
 * Magnetic pendulum forest. Each pendulum is a damped angular spring hanging from a rail:
 * inside the pointer's influence radius the bob feels a torque that steers it toward the
 * hand, outside that radius it swings free on gravity alone and settles. A slow per-pendulum
 * breeze keeps the forest breathing when nothing else moves.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 46; // pendulums hung from the rail
const GRAVITY = 1500; // restoring pull at the bob, px/s² (divided by cord length)
const DAMPING = 1.15; // angular velocity decay per second
const INFLUENCE = 210; // radius of the pointer's magnet, px
const PULL = 11; // torque toward the pointer at the magnet's core, rad/s²
const SWAY = 0.02; // ambient breeze amplitude, rad/s²
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
const anchorX = new Float32Array(COUNT);
const anchorY = new Float32Array(COUNT);
const length = new Float32Array(COUNT);
const angle = new Float32Array(COUNT);
const vel = new Float32Array(COUNT);
const bobR = new Float32Array(COUNT);
const iron = new Uint8Array(COUNT);
const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
let time = 0;

function resize() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const margin = W * 0.06;
  const step = (W - margin * 2) / (COUNT - 1);
  for (let i = 0; i < COUNT; i++) {
    anchorX[i] = margin + step * i + Math.sin(i * 12.9898) * 6;
    anchorY[i] = 66 + (i % 3) * 5;
    length[i] = H * (0.28 + 0.52 * ((i * 7919) % 100) / 100);
    bobR[i] = 5 + (length[i] / H) * 5;
    iron[i] = i % 9 === 4 ? 1 : 0;
  }
  pointer.x = W / 2;
  pointer.y = H / 2;
}

function step(dt) {
  for (let i = 0; i < COUNT; i++) {
    // Gravity pulls the cord back to vertical; length sets the pace of the swing.
    let acc = -(GRAVITY / length[i]) * Math.sin(angle[i]);
    const bx = anchorX[i] + Math.sin(angle[i]) * length[i];
    const by = anchorY[i] + Math.cos(angle[i]) * length[i];
    const dx = bx - pointer.sx;
    const dy = by - pointer.sy;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < INFLUENCE) {
      const fall = Math.exp(-((d / INFLUENCE) ** 2));
      const target = Math.atan2(pointer.sx - anchorX[i], pointer.sy - anchorY[i]);
      acc += PULL * fall * Math.sin(target - angle[i]);
    }
    acc += SWAY * Math.sin(time * 0.55 + i * 0.61);
    vel[i] += acc * dt;
    vel[i] *= Math.exp(-DAMPING * dt);
    vel[i] = Math.max(-7, Math.min(7, vel[i]));
    angle[i] += vel[i] * dt;
  }
}

function draw() {
  ctx.fillStyle = '#f1ece2';
  ctx.fillRect(0, 0, W, H);
  const margin = W * 0.06;

  // Rail and mounts.
  ctx.fillStyle = '#2a261f';
  ctx.fillRect(margin - 10, 58, W - margin * 2 + 20, 3);
  ctx.beginPath();
  for (let i = 0; i < COUNT; i++) ctx.rect(anchorX[i] - 1, 61, 2, 5);
  ctx.fill();

  // Cords, batched into one stroke.
  ctx.beginPath();
  for (let i = 0; i < COUNT; i++) {
    ctx.moveTo(anchorX[i], anchorY[i]);
    ctx.lineTo(anchorX[i] + Math.sin(angle[i]) * length[i], anchorY[i] + Math.cos(angle[i]) * length[i]);
  }
  ctx.strokeStyle = 'rgba(32, 29, 24, 0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Bobs.
  for (let i = 0; i < COUNT; i++) {
    const bx = anchorX[i] + Math.sin(angle[i]) * length[i];
    const by = anchorY[i] + Math.cos(angle[i]) * length[i];
    ctx.beginPath();
    ctx.arc(bx, by, bobR[i], 0, Math.PI * 2);
    ctx.fillStyle = iron[i] ? '#26231e' : '#a8742e';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = iron[i] ? '#111009' : '#5e3d10';
    ctx.stroke();
  }
}

window.addEventListener('pointermove', (event) => {
  const box = hero.getBoundingClientRect();
  pointer.x = event.clientX - box.left;
  pointer.y = event.clientY - box.top;
});

new ResizeObserver(resize).observe(hero);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  time += dt;
  pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-9 * dt));
  pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-9 * dt));
  step(dt / 2);
  step(dt / 2);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
