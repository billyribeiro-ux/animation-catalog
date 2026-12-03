/**
 * Grass field. Every blade is an underdamped angular spring around its base: the pointer's
 * repulsion sets a target bend with a gaussian falloff, the spring chases it, and when the
 * hand moves on each blade oscillates back to rest on its own. Two depth layers and a slow
 * two-sine wind keep the meadow moving between touches.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BACK_BLADES = 70; // shorter, paler layer behind
const FRONT_BLADES = 85; // taller, darker layer in front
const REPEL = 200; // radius of the pointer's push, px
const PUSH = 0.9; // bend at the core, as a fraction of blade height
const STIFFNESS = 30; // spring stiffness, 1/s²
const DAMPING = 2.7; // spring damping, 1/s (well under critical, so blades overshoot)
const WIND = 0.11; // ambient wind bend at full height
// ---------------------------------------------------------------------------------------------

const TONES = [
  ['#4f7a52', '#5c8a5e', '#486e4a'], // back layer
  ['#1e3625', '#16302a', '#25422b'], // front layer
];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const TOTAL = BACK_BLADES + FRONT_BLADES;
const baseX = new Float32Array(TOTAL);
const height = new Float32Array(TOTAL);
const width = new Float32Array(TOTAL);
const bend = new Float32Array(TOTAL);
const vel = new Float32Array(TOTAL);
const phase = new Float32Array(TOTAL);
const tone = new Uint8Array(TOTAL);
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
  pointer.x = W / 2;
  pointer.y = H / 2;
  let seed = 11;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < TOTAL; i++) {
    const back = i < BACK_BLADES;
    baseX[i] = random() * W;
    height[i] = back ? H * (0.16 + random() * 0.16) : H * (0.24 + random() * 0.3);
    width[i] = back ? 2 + random() * 2 : 2.6 + random() * 2.6;
    phase[i] = random() * Math.PI * 2;
    tone[i] = Math.floor(random() * 3);
    bend[i] = 0;
    vel[i] = 0;
  }
}

function step(dt) {
  for (let i = 0; i < TOTAL; i++) {
    const midY = H - height[i] * 0.45;
    const dx = baseX[i] - pointer.sx;
    const dy = midY - pointer.sy;
    const d = Math.sqrt(dx * dx + dy * dy);
    const fall = Math.exp(-((d / REPEL) ** 2));
    const push = (dx >= 0 ? 1 : -1) * PUSH * fall;
    const gust = WIND * (Math.sin(time * 1.15 + baseX[i] * 0.011 + phase[i]) * 0.65 +
      Math.sin(time * 0.47 + baseX[i] * 0.004) * 0.35) * (height[i] / (H * 0.54));
    const acc = STIFFNESS * (push + gust - bend[i]);
    vel[i] += acc * dt;
    vel[i] *= Math.exp(-DAMPING * dt);
    bend[i] = Math.max(-1.3, Math.min(1.3, bend[i] + vel[i] * dt));
  }
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  for (let layer = 0; layer < 2; layer++) {
    const from = layer === 0 ? 0 : BACK_BLADES;
    const to = layer === 0 ? BACK_BLADES : TOTAL;
    for (let i = from; i < to; i++) {
      const h = height[i];
      const tipX = baseX[i] + bend[i] * h * 0.95;
      const tipY = H - h * (1 - 0.28 * Math.abs(bend[i]));
      const ctlX = baseX[i] + bend[i] * h * 0.22;
      const ctlY = H - h * 0.58;
      const w = width[i];
      ctx.beginPath();
      ctx.moveTo(baseX[i] - w, H + 2);
      ctx.quadraticCurveTo(ctlX - w * 0.55, ctlY, tipX, tipY);
      ctx.quadraticCurveTo(ctlX + w * 0.55, ctlY, baseX[i] + w, H + 2);
      ctx.closePath();
      ctx.fillStyle = TONES[layer][tone[i]];
      ctx.fill();
    }
    if (layer === 0) {
      // Ground band between the two layers roots the meadow.
      ctx.fillStyle = 'rgba(22, 36, 26, 0.55)';
      ctx.fillRect(0, H - 14, W, 16);
    }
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
  pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-10 * dt));
  pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-10 * dt));
  step(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
