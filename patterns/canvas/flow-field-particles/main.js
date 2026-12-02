/**
 * Flow field. Thousands of particles ride a gradient-noise field on a 2D canvas: each one
 * samples the curl of the noise where it stands, turns that way and leaves a short line behind
 * it. A translucent wash each frame fades older lines into glowing threads. Inside the
 * pointer's reach the field is bent toward it, so the threads gather into a slow whirlpool that
 * unwinds again as the pointer leaves.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 3200; // particles in the field
const SCALE = 0.0021; // noise frequency; larger gives tighter curls
const DETAIL = 0.5; // share of the second, finer noise octave
const DRIFT = 0.05; // how fast the noise slides, in noise units per second
const SPEED = [60, 125]; // px/s: slowest and fastest particle
const STEER = 4; // how quickly a particle turns toward the direction it reads, per second
const FADE = 2.6; // how quickly old lines are washed out, per second
const WIDTH = 1.5; // line width in px
const REACH = 250; // px: radius in which the pointer bends the field
const BEND = 0.92; // how far the pointer overrides the field at its centre, 0 to 1
const PULL = 0.8; // share of the bend that aims at the pointer
const SWIRL = 0.6; // share of the bend that orbits the pointer
const EYE = 46; // px: inside this ring the pull fades, leaving a clear eye
const LIFESPAN = [5, 11]; // seconds a particle lives before it is reborn elsewhere
const CORAL_EVERY = 18; // every n-th particle is coral; the rest are aqua
const PALETTE = ['#0e6b7c', '#16a3ad', '#38d6c4', '#a2f3e4', '#eafffb', '#ff8f6e'];
const BACKGROUND = '#04121b';
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

// Gradient noise in [-1, 1]: hashed lattice gradients joined by a quintic curve. It allocates
// nothing, so it is safe to call tens of thousands of times per frame.
const GRAD = new Float32Array(512);
for (let index = 0; index < 256; index++) {
  const angle = (index / 256) * TAU;
  GRAD[index * 2] = Math.cos(angle);
  GRAD[index * 2 + 1] = Math.sin(angle);
}
const lattice = (x, y) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) & 255;
};
function noise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
  const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  let k = lattice(xi, yi) * 2;
  const a = GRAD[k] * xf + GRAD[k + 1] * yf;
  const c = GRAD[k] * xf + GRAD[k + 1] * (yf - 1);
  k = lattice(xi + 1, yi) * 2;
  const b = GRAD[k] * (xf - 1) + GRAD[k + 1] * yf;
  const d = GRAD[k] * (xf - 1) + GRAD[k + 1] * (yf - 1);
  const top = a + (b - a) * u;
  return (top + (c + (d - c) * u - top) * v) * 1.4;
}

const px = new Float32Array(COUNT);
const py = new Float32Array(COUNT);
const vx = new Float32Array(COUNT);
const vy = new Float32Array(COUNT);
const pace = new Float32Array(COUNT);
const age = new Float32Array(COUNT);
const life = new Float32Array(COUNT);
const fromX = new Float32Array(COUNT);
const fromY = new Float32Array(COUNT);
const toX = new Float32Array(COUNT);
const toY = new Float32Array(COUNT);
const ink = new Uint8Array(COUNT);
const shown = new Uint8Array(COUNT);

// The wash is picked from a fixed set of strings so the frame loop allocates nothing.
const WASH = Array.from({ length: 257 }, (_, index) => `rgba(4, 18, 27, ${(index / 256).toFixed(4)})`);

for (let index = 0; index < COUNT; index++) {
  pace[index] = SPEED[0] + Math.random() * (SPEED[1] - SPEED[0]);
  life[index] = LIFESPAN[0] + Math.random() * (LIFESPAN[1] - LIFESPAN[0]);
  age[index] = Math.random() * life[index];
  ink[index] = index % CORAL_EVERY === 0 ? PALETTE.length - 1 : (index * 7) % (PALETTE.length - 1);
}

const pointer = { x: 0, y: 0, toX: 0, toY: 0, weight: 0, on: false };
let W = 1;
let H = 1;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.lineCap = 'round';
  ctx.lineWidth = WIDTH;
  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, W, H);
  for (let index = 0; index < COUNT; index++) {
    px[index] = Math.random() * W;
    py[index] = Math.random() * H;
    vx[index] = 0;
    vy[index] = 0;
  }
}

window.addEventListener(
  'pointermove',
  (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer.toX = event.clientX - rect.left;
    pointer.toY = event.clientY - rect.top;
    pointer.on = true;
  },
  { passive: true },
);
window.addEventListener('pointerout', (event) => {
  if (!event.relatedTarget) pointer.on = false;
});
window.addEventListener('blur', () => {
  pointer.on = false;
});

let last = performance.now();
let time = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;

  // Older lines sink back into the background.
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = WASH[Math.min(256, Math.round((1 - Math.exp(-FADE * dt)) * 256))];
  ctx.fillRect(0, 0, W, H);

  const follow = 1 - Math.exp(-dt * 10);
  pointer.x += (pointer.toX - pointer.x) * follow;
  pointer.y += (pointer.toY - pointer.y) * follow;
  pointer.weight += ((pointer.on ? 1 : 0) - pointer.weight) * (1 - Math.exp(-dt * 5));

  const reach2 = REACH * REACH;
  const bend = BEND * pointer.weight;
  const turn = 1 - Math.exp(-dt * STEER);
  const slide = time * DRIFT;
  const ex = 0.35; // offset of the two samples that form each derivative

  for (let index = 0; index < COUNT; index++) {
    const x = px[index];
    const y = py[index];

    // Direction from the curl of the noise, in two octaves: this keeps the flow free of
    // sources and sinks, so the threads braid instead of piling up.
    const nx = x * SCALE;
    const ny = y * SCALE + slide;
    const mx = nx * 2.6 + 9.2;
    const my = ny * 2.6 + 4.1;
    let dirX = noise(nx, ny + ex) - noise(nx, ny - ex) + DETAIL * (noise(mx, my + ex) - noise(mx, my - ex));
    let dirY = -(noise(nx + ex, ny) - noise(nx - ex, ny) + DETAIL * (noise(mx + ex, my) - noise(mx - ex, my)));
    let length = Math.sqrt(dirX * dirX + dirY * dirY);
    if (length < 1e-4) {
      dirX = 1;
      length = 1;
    }
    dirX /= length;
    dirY /= length;

    // Inside its reach the pointer bends the field toward itself and around itself.
    if (bend > 0.001) {
      const dx = pointer.x - x;
      const dy = pointer.y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < reach2) {
        const d = Math.sqrt(d2) || 1;
        const near = 1 - d / REACH;
        const k = near * near * bend;
        const ux = dx / d;
        const uy = dy / d;
        const pull = PULL * Math.min(1, d / EYE);
        const sweep = Math.sqrt(pull * pull + SWIRL * SWIRL);
        dirX = dirX * (1 - k) + ((ux * pull + uy * SWIRL) / sweep) * k;
        dirY = dirY * (1 - k) + ((uy * pull - ux * SWIRL) / sweep) * k;
        const norm = Math.sqrt(dirX * dirX + dirY * dirY) || 1;
        dirX /= norm;
        dirY /= norm;
      }
    }

    const speed = pace[index];
    vx[index] += (dirX * speed - vx[index]) * turn;
    vy[index] += (dirY * speed - vy[index]) * turn;

    let nextX = x + vx[index] * dt;
    let nextY = y + vy[index] * dt;
    shown[index] = 1;
    if (nextX < 0) {
      nextX += W;
      shown[index] = 0;
    } else if (nextX >= W) {
      nextX -= W;
      shown[index] = 0;
    }
    if (nextY < 0) {
      nextY += H;
      shown[index] = 0;
    } else if (nextY >= H) {
      nextY -= H;
      shown[index] = 0;
    }

    age[index] += dt;
    if (age[index] > life[index]) {
      nextX = Math.random() * W;
      nextY = Math.random() * H;
      age[index] = 0;
      life[index] = LIFESPAN[0] + Math.random() * (LIFESPAN[1] - LIFESPAN[0]);
      vx[index] = 0;
      vy[index] = 0;
      shown[index] = 0;
    }

    fromX[index] = x;
    fromY[index] = y;
    toX[index] = nextX;
    toY[index] = nextY;
    px[index] = nextX;
    py[index] = nextY;
  }

  // One path per colour: a handful of strokes for thousands of lines.
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.8;
  for (let shade = 0; shade < PALETTE.length; shade++) {
    ctx.beginPath();
    for (let index = 0; index < COUNT; index++) {
      if (shown[index] && ink[index] === shade) {
        ctx.moveTo(fromX[index], fromY[index]);
        ctx.lineTo(toX[index], toY[index]);
      }
    }
    ctx.strokeStyle = PALETTE[shade];
    ctx.stroke();
  }

  // A small reticle marks the pointer the field is bending toward.
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineWidth = 1.5;
  if (pointer.weight > 0.02) {
    ctx.globalAlpha = 0.85 * pointer.weight;
    ctx.strokeStyle = '#d9fff6';
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 24, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#d9fff6';
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 3, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = WIDTH;
  requestAnimationFrame(frame);
}

layout();
window.addEventListener('resize', layout);

gsap.from('.copy > *', { autoAlpha: 0, y: 24, duration: 1, stagger: 0.08, ease: 'power3.out' });
gsap.from('.topbar, .meta', { autoAlpha: 0, duration: 1.2, ease: 'power2.out' });
requestAnimationFrame(frame);
