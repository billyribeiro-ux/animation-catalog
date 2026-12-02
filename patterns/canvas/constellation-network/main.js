/**
 * Constellation Network.
 * Drifting nodes connect with distance-weighted hairline edges and luminous pulse packets
 * traveling along active links.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NODE_COUNT = 74; // number of drifting network nodes
const LINK_DIST = 165; // maximum distance in px for an edge
const DRIFT_SPEED = 42; // node drift speed in px/s
const PULSE_COUNT = 16; // simultaneous pulse packets traveling along links
const PULSE_SPEED = 0.72; // edge traversals per second
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;

const nx = new Float32Array(NODE_COUNT);
const ny = new Float32Array(NODE_COUNT);
const vx = new Float32Array(NODE_COUNT);
const vy = new Float32Array(NODE_COUNT);
const nr = new Float32Array(NODE_COUNT);

const pulses = Array.from({ length: PULSE_COUNT }, () => ({ a: 0, b: 1, t: 0, speed: PULSE_SPEED }));

let seed = 7723;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Pre-bake a small radial glow sprite so we never allocate gradients in the loop
const glowSprite = document.createElement('canvas');
glowSprite.width = 32;
glowSprite.height = 32;
const gctx = glowSprite.getContext('2d');
const grad = gctx.createRadialGradient(16, 16, 0, 16, 16, 16);
grad.addColorStop(0, 'rgba(169, 215, 255, 0.95)');
grad.addColorStop(0.35, 'rgba(110, 175, 255, 0.45)');
grad.addColorStop(1, 'rgba(110, 175, 255, 0)');
gctx.fillStyle = grad;
gctx.fillRect(0, 0, 32, 32);

function initNodes() {
  for (let i = 0; i < NODE_COUNT; i++) {
    nx[i] = rand() * width;
    ny[i] = rand() * height;
    const a = rand() * Math.PI * 2;
    const spd = DRIFT_SPEED * (0.5 + rand() * 0.7);
    vx[i] = Math.cos(a) * spd;
    vy[i] = Math.sin(a) * spd;
    nr[i] = 1.8 + rand() * 2.2;
  }
  for (let p = 0; p < PULSE_COUNT; p++) {
    pulses[p].t = rand();
    assignPulse(pulses[p]);
  }
}

function assignPulse(p) {
  const linkSq = LINK_DIST * LINK_DIST;
  for (let tries = 0; tries < 24; tries++) {
    const a = Math.floor(rand() * NODE_COUNT);
    for (let b = 0; b < NODE_COUNT; b++) {
      if (a === b) continue;
      const dx = nx[b] - nx[a];
      const dy = ny[b] - ny[a];
      if (dx * dx + dy * dy < linkSq) {
        p.a = a;
        p.b = b;
        p.speed = PULSE_SPEED * (0.75 + rand() * 0.6);
        return;
      }
    }
  }
}

function step(dt) {
  for (let i = 0; i < NODE_COUNT; i++) {
    nx[i] += vx[i] * dt;
    ny[i] += vy[i] * dt;
    if (nx[i] < 0) {
      nx[i] = 0;
      vx[i] *= -1;
    } else if (nx[i] > width) {
      nx[i] = width;
      vx[i] *= -1;
    }
    if (ny[i] < 0) {
      ny[i] = 0;
      vy[i] *= -1;
    } else if (ny[i] > height) {
      ny[i] = height;
      vy[i] *= -1;
    }
  }

  for (let i = 0; i < PULSE_COUNT; i++) {
    const p = pulses[i];
    p.t += p.speed * dt;
    if (p.t >= 1) {
      p.t = 0;
      assignPulse(p);
    }
  }
}

function draw() {
  ctx.fillStyle = '#080c14';
  ctx.fillRect(0, 0, width, height);

  const linkSq = LINK_DIST * LINK_DIST;

  // Distance-weighted hairline edges
  ctx.lineWidth = 1;
  for (let i = 0; i < NODE_COUNT; i++) {
    for (let j = i + 1; j < NODE_COUNT; j++) {
      const dx = nx[j] - nx[i];
      const dy = ny[j] - ny[i];
      const dSq = dx * dx + dy * dy;
      if (dSq < linkSq) {
        const alpha = (1 - Math.sqrt(dSq) / LINK_DIST) * 0.42;
        ctx.strokeStyle = `rgba(130, 177, 255, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(nx[i], ny[i]);
        ctx.lineTo(nx[j], ny[j]);
        ctx.stroke();
      }
    }
  }

  // Pulse packets traveling along links
  for (let i = 0; i < PULSE_COUNT; i++) {
    const p = pulses[i];
    const ax = nx[p.a];
    const ay = ny[p.a];
    const bx = nx[p.b];
    const by = ny[p.b];
    if (Math.hypot(bx - ax, by - ay) > LINK_DIST * 1.15) continue;
    const px = ax + (bx - ax) * p.t;
    const py = ay + (by - ay) * p.t;
    ctx.drawImage(glowSprite, px - 12, py - 12, 24, 24);
  }

  // Nodes
  ctx.fillStyle = '#dce8ff';
  for (let i = 0; i < NODE_COUNT; i++) {
    ctx.beginPath();
    ctx.arc(nx[i], ny[i], nr[i], 0, Math.PI * 2);
    ctx.fill();
  }
}

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  initNodes();
  draw();
}

resize();
new ResizeObserver(resize).observe(hero);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.12, Math.max(0.008, (now - last) / 1000));
  last = now;
  step(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
