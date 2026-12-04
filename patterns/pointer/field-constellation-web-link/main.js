/**
 * Constellation web: nodes drift across a night field on their own, and every node inside
 * the pointer's radius snaps a glowing tether to it. Tethers fade with distance and the
 * pointer position is eased, so lines visibly travel with the cursor; a faint node-to-node
 * web gives the field depth. Glow is drawn with layered strokes and pre-rendered sprites,
 * never per-frame gradients.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NODE_COUNT = 84; // drifting nodes in the field
const LINK_R = 230; // px radius in which a node tethers to the pointer
const WEB_R = 92; // px distance at which neighbouring nodes web together
const SPEED = 7; // px per second of typical node drift
const FOLLOW = 6; // how fast the tether point chases the cursor
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 23;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function makeSprite(size, stops) {
  const sprite = document.createElement('canvas');
  sprite.width = size;
  sprite.height = size;
  const sctx = sprite.getContext('2d');
  const grad = sctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, size, size);
  return sprite;
}
const dot = makeSprite(26, [
  [0, '#e8f1ff'],
  [0.25, 'rgba(159, 196, 255, 0.85)'],
  [1, 'rgba(159, 196, 255, 0)'],
]);
const halo = makeSprite(240, [
  [0, 'rgba(122, 170, 255, 0.2)'],
  [1, 'rgba(122, 170, 255, 0)'],
]);

let nodes = [];
let stars = [];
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
  if (!nodes.length) {
    for (let i = 0; i < NODE_COUNT; i++) {
      const angle = random() * Math.PI * 2;
      const speed = SPEED * (0.5 + random());
      nodes.push({
        x: random() * width,
        y: random() * height,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
      });
    }
  }
  stars = [];
  for (let i = 0; i < 90; i++) stars.push([random() * width, random() * height, random()]);
  for (const node of nodes) {
    node.x = Math.min(width - 8, Math.max(8, node.x));
    node.y = Math.min(height - 8, Math.max(8, node.y));
  }
}

window.addEventListener('pointermove', (event) => {
  targetX = event.clientX;
  targetY = event.clientY;
});
window.addEventListener('resize', layout);

let last = performance.now();
let lastText = '';
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const k = 1 - Math.exp(-FOLLOW * dt);
  pointerX += (targetX - pointerX) * k;
  pointerY += (targetY - pointerY) * k;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = 'rgba(223, 232, 245, 0.35)';
  for (const [x, y, b] of stars) {
    ctx.globalAlpha = 0.12 + b * 0.3;
    ctx.fillRect(x, y, 1.4, 1.4);
  }

  for (const node of nodes) {
    node.x += node.vx * dt;
    node.y += node.vy * dt;
    if (node.x < 8 || node.x > width - 8) {
      node.vx *= -1;
      node.x = Math.min(width - 8, Math.max(8, node.x));
    }
    if (node.y < 8 || node.y > height - 8) {
      node.vy *= -1;
      node.y = Math.min(height - 8, Math.max(8, node.y));
    }
  }

  ctx.strokeStyle = '#8fb4ff';
  ctx.lineWidth = 1;
  const web2 = WEB_R * WEB_R;
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const dx = nodes[i].x - nodes[j].x;
      const dy = nodes[i].y - nodes[j].y;
      const d2 = dx * dx + dy * dy;
      if (d2 > web2) continue;
      const d = Math.sqrt(d2);
      ctx.globalAlpha = (1 - d / WEB_R) * 0.16;
      ctx.beginPath();
      ctx.moveTo(nodes[i].x, nodes[i].y);
      ctx.lineTo(nodes[j].x, nodes[j].y);
      ctx.stroke();
    }
  }

  let tethers = 0;
  const link2 = LINK_R * LINK_R;
  for (const node of nodes) {
    const dx = node.x - pointerX;
    const dy = node.y - pointerY;
    const d2 = dx * dx + dy * dy;
    if (d2 > link2) continue;
    tethers++;
    const glow = 1 - Math.sqrt(d2) / LINK_R;
    ctx.globalAlpha = 0.06 + 0.22 * glow;
    ctx.strokeStyle = 'rgba(110, 160, 255, 0.9)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(node.x, node.y);
    ctx.lineTo(pointerX, pointerY);
    ctx.stroke();
    ctx.globalAlpha = 0.35 + 0.6 * glow;
    ctx.strokeStyle = '#d7e6ff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(node.x, node.y);
    ctx.lineTo(pointerX, pointerY);
    ctx.stroke();
  }

  ctx.globalAlpha = 1;
  for (const node of nodes) ctx.drawImage(dot, node.x - 13, node.y - 13);
  ctx.drawImage(halo, pointerX - 120, pointerY - 120);
  ctx.strokeStyle = 'rgba(215, 230, 255, 0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(pointerX, pointerY, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#eef3fb';
  ctx.beginPath();
  ctx.arc(pointerX, pointerY, 3, 0, Math.PI * 2);
  ctx.fill();

  const text = `tethers ${String(tethers).padStart(2, '0')} · drift ${NODE_COUNT}`;
  if (text !== lastText) {
    readout.textContent = text;
    lastText = text;
  }
  requestAnimationFrame(frame);
}

layout();
if (!reduced) requestAnimationFrame(frame);
