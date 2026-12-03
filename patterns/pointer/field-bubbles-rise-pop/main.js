/**
 * Bubble wake. Moving the pointer seeds bubbles at the hand (the rate follows pointer
 * speed); each bubble rises with a sine wobble, gently accelerating, and pops when it
 * reaches the surface line or ages out — the pop is a thin ring that expands and fades.
 * A slow ambient seep keeps bubbles arriving even when the pointer rests. Pools are
 * preallocated; nothing is created inside the frame loop.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_BUBBLES = 120; // pool size
const MAX_RINGS = 40; // simultaneous pop rings
const SPAWN_RATE = 30; // bubbles per second at full pointer speed
const AMBIENT_RATE = 3.5; // bubbles per second rising on their own
const SURFACE = 0.18; // fraction of hero height where bubbles pop
const RISE = 46; // base rise speed, px/s
const RING_TIME = 0.55; // seconds a pop ring lives
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let surfaceY = 0;
let backdrop = null;
const pointer = { x: 0, y: 0, sx: 0, sy: 0, speed: 0 };
let time = 0;
let emit = 0;
let lastMove = 0;
let scan = 0;
let ringScan = 0;

const bx = new Float32Array(MAX_BUBBLES);
const by = new Float32Array(MAX_BUBBLES);
const br = new Float32Array(MAX_BUBBLES);
const bvy = new Float32Array(MAX_BUBBLES);
const bwob = new Float32Array(MAX_BUBBLES);
const bphase = new Float32Array(MAX_BUBBLES);
const bage = new Float32Array(MAX_BUBBLES);
const blife = new Float32Array(MAX_BUBBLES);
const balive = new Uint8Array(MAX_BUBBLES);

const rx = new Float32Array(MAX_RINGS);
const ry = new Float32Array(MAX_RINGS);
const rr = new Float32Array(MAX_RINGS);
const rt = new Float32Array(MAX_RINGS);
const ralive = new Uint8Array(MAX_RINGS);

function resize() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  surfaceY = H * SURFACE;
  pointer.x = W / 2;
  pointer.y = H / 2;
  backdrop = ctx.createLinearGradient(0, 0, 0, H);
  backdrop.addColorStop(0, '#062f35');
  backdrop.addColorStop(0.55, '#043a40');
  backdrop.addColorStop(1, '#032528');
}

function spawn(x, y, r) {
  for (let n = 0; n < MAX_BUBBLES; n++) {
    const i = (scan + n) % MAX_BUBBLES;
    if (balive[i]) continue;
    scan = (i + 1) % MAX_BUBBLES;
    balive[i] = 1;
    bx[i] = x;
    by[i] = y;
    br[i] = r;
    bvy[i] = RISE * (0.7 + r / 16);
    bwob[i] = 13 + r * 2.1;
    bphase[i] = Math.random() * Math.PI * 2;
    bage[i] = 0;
    blife[i] = 4 + Math.random() * 4;
    return;
  }
}

function pop(i) {
  balive[i] = 0;
  for (let n = 0; n < MAX_RINGS; n++) {
    const j = (ringScan + n) % MAX_RINGS;
    if (ralive[j]) continue;
    ringScan = (j + 1) % MAX_RINGS;
    ralive[j] = 1;
    rx[j] = bx[i];
    ry[j] = by[i];
    rr[j] = br[i];
    rt[j] = 0;
    return;
  }
}

function step(dt) {
  // Emission: pointer speed plus a constant ambient seep from the bottom.
  emit += dt * (AMBIENT_RATE + SPAWN_RATE * Math.min(1, pointer.speed / 700));
  while (emit >= 1) {
    emit -= 1;
    if (Math.random() < 0.5 && pointer.speed > 40) {
      spawn(pointer.sx + (Math.random() - 0.5) * 44, pointer.sy + (Math.random() - 0.5) * 30, 3 + Math.random() * 11);
    } else {
      spawn(Math.random() * W, H + 6, 3 + Math.random() * 9);
    }
  }
  pointer.speed *= Math.exp(-2.4 * dt);

  for (let i = 0; i < MAX_BUBBLES; i++) {
    if (!balive[i]) continue;
    bage[i] += dt;
    bvy[i] += 10 * dt;
    by[i] -= bvy[i] * dt;
    bx[i] += Math.sin(time * 2.1 + bphase[i]) * bwob[i] * dt;
    if (by[i] < surfaceY + br[i] || bage[i] > blife[i]) pop(i);
  }
  for (let j = 0; j < MAX_RINGS; j++) {
    if (!ralive[j]) continue;
    rt[j] += dt;
    if (rt[j] > RING_TIME) ralive[j] = 0;
  }
}

function draw() {
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, W, H);

  // The surface line bubbles pop against.
  ctx.fillStyle = 'rgba(180, 240, 235, 0.2)';
  ctx.fillRect(0, surfaceY, W, 1);
  ctx.beginPath();
  for (let x = 40; x < W; x += 90) ctx.rect(x, surfaceY + 4, 1, 7);
  ctx.fillStyle = 'rgba(180, 240, 235, 0.28)';
  ctx.fill();

  ctx.lineWidth = 1.3;
  ctx.strokeStyle = 'rgba(219, 246, 249, 0.66)';
  ctx.beginPath();
  for (let i = 0; i < MAX_BUBBLES; i++) {
    if (!balive[i]) continue;
    ctx.moveTo(bx[i] + br[i], by[i]);
    ctx.arc(bx[i], by[i], br[i], 0, Math.PI * 2);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(235, 250, 252, 0.85)';
  for (let i = 0; i < MAX_BUBBLES; i++) {
    if (!balive[i] || br[i] < 5) continue;
    ctx.fillRect(bx[i] - br[i] * 0.38, by[i] - br[i] * 0.5, 2, 2);
  }

  for (let j = 0; j < MAX_RINGS; j++) {
    if (!ralive[j]) continue;
    const share = 1 - rt[j] / RING_TIME;
    ctx.beginPath();
    ctx.arc(rx[j], ry[j], rr[j] + rt[j] * 90, 0, Math.PI * 2);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = `rgba(150, 235, 225, ${(share * 0.8).toFixed(3)})`;
    ctx.stroke();
  }
}

window.addEventListener('pointermove', (event) => {
  const box = hero.getBoundingClientRect();
  pointer.x = event.clientX - box.left;
  pointer.y = event.clientY - box.top;
  const now = performance.now();
  const span = Math.max(16, now - lastMove);
  const moved = Math.hypot(pointer.x - pointer.sx, pointer.y - pointer.sy);
  pointer.speed = Math.max(pointer.speed, Math.min(1600, (moved / span) * 1000));
  lastMove = now;
});

new ResizeObserver(resize).observe(hero);
resize();
// The spring is already awake when the page opens: a dozen beads mid-rise.
for (let i = 0; i < 14; i++) {
  spawn(Math.random() * W, surfaceY + 50 + Math.random() * (H - surfaceY - 80), 3 + Math.random() * 9);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  time += dt;
  pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-11 * dt));
  pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-11 * dt));
  step(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
