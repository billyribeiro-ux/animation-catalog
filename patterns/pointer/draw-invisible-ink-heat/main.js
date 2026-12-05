/**
 * Invisible ink developed by the heat of a held pointer.
 *
 * Three coarse grids (3 px cells) carry the simulation: ink accumulates under a held,
 * moving pointer; heat pours into a wide disc under the pointer while the button is down
 * and decays everywhere once it lifts; development is the per-cell minimum of ink and heat
 * and is permanent. Developed cells are painted to a coarse buffer in a light-tan to deep
 * sepia ramp and scaled up with smoothing, so the revealed line looks browned into the
 * paper rather than drawn on it. A faint cold sheen marks unwritten ink, and a warm disc
 * (multiplied over the paper) shows where the hand is heating the page.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 3; // px per simulation cell
const HEAT_RATE = 5.5; // heat gained per second at the disc's centre while held
const HEAT_R = 27; // heat disc radius in cells (~81 px)
const HEAT_DECAY = 0.55; // exponential cooling rate once the pointer lifts
const INK_RATE = 0.65; // ink laid per stamp under the pointer
const INK_R = 2.2; // ink stamp radius in cells
// ---------------------------------------------------------------------------------------------

const paper = document.querySelector('[data-paper]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const warmth = document.querySelector('[data-warmth]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
canvas.width = Math.round(430 * DPR);
canvas.height = Math.round(560 * DPR);
const W = 430;
const H = 560;
const gw = Math.ceil(W / CELL);
const gh = Math.ceil(H / CELL);
const N = gw * gh;

const ink = new Float32Array(N);
const heat = new Float32Array(N);
const dev = new Float32Array(N);

let paperTex = null;
const sheenCanvas = document.createElement('canvas');
sheenCanvas.width = gw;
sheenCanvas.height = gh;
const sheenCtx = sheenCanvas.getContext('2d');
const sheenImg = sheenCtx.createImageData(gw, gh);
const devCanvas = document.createElement('canvas');
devCanvas.width = gw;
devCanvas.height = gh;
const devCtx = devCanvas.getContext('2d');
const devImg = devCtx.createImageData(gw, gh);
let sheenDirty = false;
let devDirty = false;

const heatDisc = document.createElement('canvas');
heatDisc.width = 256;
heatDisc.height = 256;
{
  const g = heatDisc.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255, 158, 64, 0.55)');
  grad.addColorStop(0.55, 'rgba(240, 150, 70, 0.22)');
  grad.addColorStop(1, 'rgba(240, 150, 70, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
}

function buildPaper() {
  paperTex = document.createElement('canvas');
  paperTex.width = Math.round(W * DPR);
  paperTex.height = Math.round(H * DPR);
  const g = paperTex.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = '#faf4e4';
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 1400; i++) {
    g.strokeStyle = Math.random() > 0.5 ? 'rgba(190, 165, 120, 0.10)' : 'rgba(255, 255, 245, 0.14)';
    const x = Math.random() * W;
    const y = Math.random() * H;
    const a = Math.random() * Math.PI;
    const l = 1.5 + Math.random() * 4;
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  g.strokeStyle = 'rgba(150, 120, 90, 0.13)';
  g.lineWidth = 1;
  for (let y = 92; y < H - 40; y += 36) {
    g.beginPath();
    g.moveTo(28, y);
    g.lineTo(W - 28, y);
    g.stroke();
  }
  g.strokeStyle = 'rgba(196, 92, 70, 0.22)';
  g.beginPath();
  g.moveTo(64, 70);
  g.lineTo(64, H - 30);
  g.stroke();
  g.fillStyle = 'rgba(150, 120, 85, 0.5)';
  g.font = '500 10px "Inter Var", sans-serif';
  g.fillText('Lemon & Co. · pure cotton rag · tissue-lined', 28, H - 16);
}

function stampInk(x, y) {
  const gx = (x / CELL) | 0;
  const gy = (y / CELL) | 0;
  const R = Math.ceil(INK_R);
  for (let dy = -R; dy <= R; dy++) {
    for (let dx = -R; dx <= R; dx++) {
      const px = gx + dx;
      const py = gy + dy;
      if (px < 0 || py < 0 || px >= gw || py >= gh) continue;
      const dist = Math.hypot(dx, dy);
      if (dist > INK_R) continue;
      const i = py * gw + px;
      const add = INK_RATE * (1 - dist / INK_R);
      if (ink[i] < 1) ink[i] = Math.min(1, ink[i] + add);
      const o = i * 4;
      if (sheenImg.data[o + 3] < 26) {
        sheenImg.data[o] = 108;
        sheenImg.data[o + 1] = 138;
        sheenImg.data[o + 2] = 162;
        sheenImg.data[o + 3] = 26;
        sheenDirty = true;
      }
    }
  }
}

function stampHeat(x, y, dt) {
  const gx = (x / CELL) | 0;
  const gy = (y / CELL) | 0;
  for (let dy = -HEAT_R; dy <= HEAT_R; dy++) {
    const py = gy + dy;
    if (py < 0 || py >= gh) continue;
    for (let dx = -HEAT_R; dx <= HEAT_R; dx++) {
      const px = gx + dx;
      if (px < 0 || px >= gw) continue;
      const dist = Math.hypot(dx, dy);
      if (dist > HEAT_R) continue;
      const fall = 1 - dist / HEAT_R;
      const i = py * gw + px;
      const v = heat[i] + dt * HEAT_RATE * fall * fall;
      heat[i] = v > 1 ? 1 : v;
    }
  }
}

const pointer = { x: W / 2, y: H / 2, down: false };
let localHeat = 0;

canvas.addEventListener('pointerdown', (e) => {
  pointer.down = true;
  canvas.setPointerCapture(e.pointerId);
  const rect = canvas.getBoundingClientRect();
  pointer.x = (e.clientX - rect.left) * (W / rect.width);
  pointer.y = (e.clientY - rect.top) * (H / rect.height);
  stampInk(pointer.x, pointer.y);
});
canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  const nx = (e.clientX - rect.left) * (W / rect.width);
  const ny = (e.clientY - rect.top) * (H / rect.height);
  if (pointer.down) {
    const dist = Math.hypot(nx - pointer.x, ny - pointer.y);
    const steps = Math.max(1, Math.ceil(dist / (CELL * 1.2)));
    for (let s = 1; s <= steps; s++) {
      stampInk(pointer.x + ((nx - pointer.x) * s) / steps, pointer.y + ((ny - pointer.y) * s) / steps);
    }
  }
  pointer.x = nx;
  pointer.y = ny;
});
const lift = () => {
  pointer.down = false;
};
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);

let readoutAt = 0;
let last = performance.now();
function frameLoop(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (pointer.down) stampHeat(pointer.x, pointer.y, dt);

  const decay = Math.exp(-dt * HEAT_DECAY);
  let maxHeat = 0;
  for (let i = 0; i < N; i++) {
    const h = (heat[i] *= decay);
    if (h > maxHeat) maxHeat = h;
    const inkV = ink[i];
    if (inkV > 0.02) {
      const d = inkV < h ? inkV : h;
      if (d > dev[i]) {
        dev[i] = d;
        const o = i * 4;
        devImg.data[o] = 232 - 118 * d;
        devImg.data[o + 1] = 180 - 104 * d;
        devImg.data[o + 2] = 120 - 74 * d;
        devImg.data[o + 3] = Math.min(255, 90 + 380 * d);
        devDirty = true;
      }
    }
  }
  const gi = Math.min(N - 1, ((pointer.y / CELL) | 0) * gw + ((pointer.x / CELL) | 0));
  localHeat = heat[gi];

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(paperTex, 0, 0, W, H);
  ctx.imageSmoothingEnabled = true;
  if (sheenDirty) {
    sheenCtx.putImageData(sheenImg, 0, 0);
    sheenDirty = false;
  }
  ctx.drawImage(sheenCanvas, 0, 0, W, H);
  if (devDirty) {
    devCtx.putImageData(devImg, 0, 0);
    devDirty = false;
  }
  ctx.drawImage(devCanvas, 0, 0, W, H);
  if (localHeat > 0.02) {
    const R = HEAT_R * CELL;
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = Math.min(0.85, localHeat * 0.9 + 0.06) * (0.92 + 0.08 * Math.sin(now * 21));
    ctx.drawImage(heatDisc, pointer.x - R, pointer.y - R, R * 2, R * 2);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
  if (now - readoutAt > 0.15) {
    readoutAt = now;
    warmth.textContent = `${Math.round(maxHeat * 100)}%`;
  }
  requestAnimationFrame(frameLoop);
}

buildPaper();
document.fonts.ready.then(buildPaper);
requestAnimationFrame(frameLoop);
