/**
 * Verlet curtain. Thirty-four chains of point masses hang from a rail, integrated with
 * Verlet and tightened by distance constraints; nodes inside the pointer's radius are
 * displaced outward with a squared falloff, so the curtain parts around the hand. Verlet's
 * stored previous positions turn that displacement into a swing that settles, and a slow
 * breeze sways the curtain when nothing else touches it.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CHAINS = 34; // chains hung from the rail
const LINKS = 15; // segments per chain
const ITERATIONS = 4; // constraint relaxation passes
const GRAVITY = 1600; // px/s²
const DRAG = 0.97; // velocity kept per substep
const POINTER_R = 115; // radius of the hand's push, px
const PUSH = 16; // max per-frame sideways displacement at the core, px
const BREEZE = 900; // horizontal breeze force, px/s²
const DROP = 0.68; // curtain depth as a fraction of hero height
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const NODES = CHAINS * (LINKS + 1);
const nx = new Float32Array(NODES);
const ny = new Float32Array(NODES);
const ox = new Float32Array(NODES);
const oy = new Float32Array(NODES);
const anchorX = new Float32Array(CHAINS);
let segLen = 10;
let railY = 64;
const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
let W = 1;
let H = 1;
let time = 0;

function resize() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const margin = W * 0.05;
  const step = (W - margin * 2) / (CHAINS - 1);
  railY = Math.round(H * 0.09);
  segLen = (H * DROP - railY) / LINKS;
  for (let c = 0; c < CHAINS; c++) {
    anchorX[c] = margin + step * c;
    const base = c * (LINKS + 1);
    for (let j = 0; j <= LINKS; j++) {
      const i = base + j;
      nx[i] = anchorX[c];
      ny[i] = railY + j * segLen;
      ox[i] = nx[i];
      oy[i] = ny[i];
    }
  }
  pointer.x = W / 2;
  pointer.y = H / 2;
  pointer.sx = W / 2;
  pointer.sy = H / 2;
}

function integrate(h) {
  for (let c = 0; c < CHAINS; c++) {
    const breeze = BREEZE * Math.sin(time * 0.7 + c * 0.37) * h * h;
    const base = c * (LINKS + 1);
    for (let j = 1; j <= LINKS; j++) {
      const i = base + j;
      const vx = (nx[i] - ox[i]) * DRAG;
      const vy = (ny[i] - oy[i]) * DRAG;
      ox[i] = nx[i];
      oy[i] = ny[i];
      nx[i] += vx + breeze;
      ny[i] += vy + GRAVITY * h * h;
    }
  }
}

function repel() {
  // Curtain logic: the hand parts beads sideways only. Pushing nodes vertically as well
  // folds a chain over itself, and distance constraints cannot undo a crossing.
  for (let c = 0; c < CHAINS; c++) {
    const base = c * (LINKS + 1);
    for (let j = 1; j <= LINKS; j++) {
      const i = base + j;
      const dx = nx[i] - pointer.sx;
      const dy = ny[i] - pointer.sy;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > 0.001 && d < POINTER_R) {
        const f = 1 - d / POINTER_R;
        nx[i] += (dx >= 0 ? 1 : -1) * PUSH * f * f;
      }
    }
  }
}

function constrain() {
  for (let pass = 0; pass < ITERATIONS; pass++) {
    for (let c = 0; c < CHAINS; c++) {
      const base = c * (LINKS + 1);
      for (let j = 0; j < LINKS; j++) {
        const a = base + j;
        const b = a + 1;
        let dx = nx[b] - nx[a];
        let dy = ny[b] - ny[a];
        const d = Math.sqrt(dx * dx + dy * dy) || 0.001;
        const diff = (d - segLen) / d;
        if (j === 0) {
          nx[b] -= dx * diff;
          ny[b] -= dy * diff;
        } else {
          const half = diff * 0.5;
          nx[a] += dx * half;
          ny[a] += dy * half;
          nx[b] -= dx * half;
          ny[b] -= dy * half;
        }
      }
    }
  }
}

function draw() {
  ctx.fillStyle = '#e9e6df';
  ctx.fillRect(0, 0, W, H);
  const margin = W * 0.05;

  // Rail and mounts.
  ctx.fillStyle = '#2b2823';
  ctx.fillRect(margin - 12, railY - 7, W - margin * 2 + 24, 4);
  ctx.beginPath();
  for (let c = 0; c < CHAINS; c++) ctx.rect(anchorX[c] - 2, railY - 3, 4, 3);
  ctx.fill();

  // Chains and their end clasps.
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  for (let c = 0; c < CHAINS; c++) {
    const base = c * (LINKS + 1);
    ctx.beginPath();
    ctx.moveTo(nx[base], ny[base]);
    for (let j = 1; j <= LINKS; j++) ctx.lineTo(nx[base + j], ny[base + j]);
    ctx.strokeStyle = c % 8 === 4 ? '#b0622f' : '#35332c';
    ctx.stroke();
    ctx.fillStyle = c % 8 === 4 ? '#8a4a20' : '#23211d';
    ctx.fillRect(nx[base + LINKS] - 2, ny[base + LINKS], 4, 4);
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
  const dt = Math.min(0.032, (now - last) / 1000);
  last = now;
  time += dt;
  pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-10 * dt));
  pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-10 * dt));
  integrate(dt / 2);
  integrate(dt / 2);
  repel();
  constrain();
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
