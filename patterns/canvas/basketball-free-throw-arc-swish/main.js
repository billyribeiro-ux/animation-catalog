/**
 * Free throw in profile. The ball's whole routine is precomputed as chained waypoint
 * parabolas (hands, front rim, hop, through the net, floor bounces), so every frame is a
 * pure function of the clock: the sequence loops at a steady pace no matter how slow the
 * frame rate is.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRAV = 1600; // px/s^2 used to solve every waypoint parabola
const LOOP = 5.8; // seconds per free throw before it restarts
const MADE = 23; // career made-shots number the readout starts from
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readoutEl = document.querySelector('[data-readout]');
const flashEl = document.querySelector('[data-flash]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1, H = 1, BALL_R = 15;
let floorY = 0, rimX = 0, rimY = 0, rimHalf = 0, boardX = 0, netLen = 0;
let statics = null, sprite = null, spriteSize = 0;
const PX = [], PY = [], SPIN = [];
let N = 0, releaseIdx = 0, hoopIdx = 0;
let lastText = '', flashOn = false;

function arc(x0, y0, x1, y1, T, g) {
  const steps = Math.max(2, Math.round(T * 60));
  const vx = (x1 - x0) / T;
  const vy = ((y1 - y0) + 0.5 * g * T * T) / T;
  const dt = T / steps;
  for (let k = 1; k <= steps; k++) {
    const t = k * dt;
    PX.push(x0 + vx * t);
    PY.push(y0 + vy * t - 0.5 * g * t * t);
    SPIN.push((SPIN.length ? SPIN[SPIN.length - 1] : 0) + (vx / BALL_R) * dt);
  }
}

function hold(x, y, T) {
  const steps = Math.round(T * 60);
  const s = SPIN.length ? SPIN[SPIN.length - 1] : 0;
  for (let k = 0; k < steps; k++) {
    PX.push(x);
    PY.push(y);
    SPIN.push(s);
  }
}

function build() {
  PX.length = PY.length = SPIN.length = 0;
  const g = GRAV;
  const hx = W * 0.155, chest = floorY - 104, hy = floorY - 152;
  const rfx = rimX - rimHalf + 5;
  arc(hx, chest, hx, chest + 46, 0.22, g);
  arc(hx, chest + 46, hx, chest, 0.22, g);
  hold(hx, chest, 0.18);
  arc(hx, chest, hx, hy, 0.2, 600);
  releaseIdx = PX.length;
  arc(hx, hy, rfx, rimY, 0.8, g);
  arc(rfx, rimY, rimX - rimHalf * 0.12, rimY - 116, 0.3, g);
  hoopIdx = PX.length;
  arc(rimX - rimHalf * 0.12, rimY - 116, rimX + rimHalf * 0.3, rimY + 4, 0.3, g * 0.5);
  arc(rimX + rimHalf * 0.3, rimY + 4, rimX + 8, rimY + netLen, 0.42, 320);
  arc(rimX + 8, rimY + netLen, rimX + 92, floorY - BALL_R, 0.42, g);
  arc(rimX + 92, floorY - BALL_R, rimX + 190, floorY - BALL_R - 80, 0.38, g);
  arc(rimX + 190, floorY - BALL_R - 80, rimX + 268, floorY - BALL_R, 0.44, g);
  hold(rimX + 268, floorY - BALL_R, 0.55);
  N = PX.length;
}

function paintStatics() {
  statics = document.createElement('canvas');
  statics.width = canvas.width;
  statics.height = canvas.height;
  const c = statics.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0a0c11');
  sky.addColorStop(0.7, '#12151d');
  sky.addColorStop(1, '#171b25');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(255,255,255,0.045)';
  c.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const y = H * 0.1 + i * H * 0.045;
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(W, y);
    c.stroke();
  }
  const pool = c.createRadialGradient(rimX, floorY, 10, rimX, floorY, W * 0.36);
  pool.addColorStop(0, 'rgba(255,214,150,0.15)');
  pool.addColorStop(1, 'rgba(255,214,150,0)');
  c.fillStyle = pool;
  c.fillRect(0, 0, W, H);
  const wood = c.createLinearGradient(0, floorY, 0, H);
  wood.addColorStop(0, '#8a5a30');
  wood.addColorStop(1, '#5d3a1c');
  c.fillStyle = wood;
  c.fillRect(0, floorY, W, H - floorY);
  c.strokeStyle = 'rgba(30,15,5,0.35)';
  for (let x = 20; x < W; x += 46) {
    c.beginPath();
    c.moveTo(x, floorY);
    c.lineTo(x - 8, H);
    c.stroke();
  }
  c.fillStyle = 'rgba(255,235,200,0.5)';
  c.fillRect(0, floorY, W, 2);
  c.strokeStyle = 'rgba(255,235,200,0.4)';
  c.lineWidth = 2;
  c.beginPath();
  c.ellipse(W * 0.155, floorY + 26, 120, 26, 0, 0, Math.PI);
  c.stroke();
  c.fillStyle = 'rgba(230,238,248,0.13)';
  c.fillRect(boardX, rimY - 78, 12, 108);
  c.strokeStyle = 'rgba(240,246,255,0.75)';
  c.lineWidth = 3;
  c.strokeRect(boardX, rimY - 78, 12, 108);
  c.strokeStyle = 'rgba(240,246,255,0.5)';
  c.lineWidth = 2;
  c.strokeRect(boardX + 3, rimY - 18, 6, 26);
}

function makeSprite() {
  spriteSize = BALL_R * 2 + 8;
  const res = 3;
  sprite = document.createElement('canvas');
  sprite.width = sprite.height = spriteSize * res;
  const c = sprite.getContext('2d');
  c.scale(res, res);
  const r = spriteSize / 2;
  const gr = c.createRadialGradient(r - BALL_R * 0.4, r - BALL_R * 0.5, BALL_R * 0.15, r, r, BALL_R);
  gr.addColorStop(0, '#ff9a4a');
  gr.addColorStop(0.65, '#e85d17');
  gr.addColorStop(1, '#a83a06');
  c.fillStyle = gr;
  c.beginPath();
  c.arc(r, r, BALL_R, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(90,30,5,0.7)';
  c.lineWidth = 1.1;
  c.beginPath();
  c.arc(r, r, BALL_R, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  c.ellipse(r, r, BALL_R * 0.92, BALL_R * 0.38, -0.5, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  c.ellipse(r, r, BALL_R * 0.38, BALL_R * 0.92, -0.5, 0, Math.PI * 2);
  c.stroke();
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  floorY = H * 0.8;
  rimX = W * 0.74;
  rimY = H * 0.36;
  rimHalf = Math.max(36, W * 0.034);
  boardX = rimX + rimHalf + 8;
  netLen = rimHalf * 2.7;
  BALL_R = Math.max(12, Math.min(17, H * 0.024));
  build();
  paintStatics();
  makeSprite();
}

function drawPlayer(t) {
  const px0 = W * 0.155, base = floorY;
  const rel = releaseIdx / 60;
  const up = t < rel
    ? Math.max(0, Math.min(1, (t - (rel - 0.3)) / 0.3))
    : Math.max(0, Math.min(1, 1 - (t - rel - 0.5) / 0.5));
  ctx.strokeStyle = '#2e3850';
  ctx.fillStyle = '#2e3850';
  ctx.lineCap = 'round';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(px0 - 8, base - 44);
  ctx.lineTo(px0 - 12, base);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(px0 + 8, base - 44);
  ctx.lineTo(px0 + 13, base);
  ctx.stroke();
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(px0, base - 42);
  ctx.lineTo(px0 + 2, base - 88);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px0 + 2, base - 102, 9.5, 0, Math.PI * 2);
  ctx.fill();
  const ang = 1.9 + (-1.35 - 1.9) * up;
  const sx = px0 + 2, sy = base - 84;
  ctx.lineWidth = 6;
  for (let side = -1; side <= 1; side += 2) {
    const ax = sx + Math.cos(ang) * 36 * (side > 0 ? 1 : 0.8);
    const ay = sy + Math.sin(ang) * 36;
    ctx.beginPath();
    ctx.moveTo(sx + side * 8, sy + 4);
    ctx.lineTo(ax, ay);
    ctx.stroke();
  }
}

function render(nowSec) {
  const t = nowSec % LOOP;
  const alpha = Math.min(1, t / 0.25, (LOOP - t) / 0.35);
  const fidx = Math.min(N - 1.001, t * 60);
  const i0 = fidx | 0, fr = fidx - i0;
  const bx = PX[i0] + (PX[i0 + 1] - PX[i0]) * fr;
  const by = PY[i0] + (PY[i0 + 1] - PY[i0]) * fr;
  const ang = SPIN[i0] + (SPIN[i0 + 1] - SPIN[i0]) * fr;

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(statics, 0, 0, W, H);
  drawPlayer(t);

  const tr0 = Math.max(releaseIdx, i0 - 46);
  if (i0 > releaseIdx + 2 && i0 < N - 4) {
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let chunk = 0; chunk < 3; chunk++) {
      const a = tr0 + chunk * 15, b = tr0 + (chunk + 1) * 15;
      if (a >= i0) break;
      ctx.strokeStyle = 'rgba(255,196,120,' + (0.05 + chunk * 0.08).toFixed(3) + ')';
      ctx.beginPath();
      ctx.moveTo(PX[a], PY[a]);
      for (let k = a + 1; k <= Math.min(b, i0); k++) ctx.lineTo(PX[k], PY[k]);
      ctx.stroke();
    }
  }

  const hFrac = Math.max(0, Math.min(1, (floorY - BALL_R - by) / (floorY - rimY)));
  ctx.fillStyle = 'rgba(8,6,3,' + (0.34 - hFrac * 0.26).toFixed(3) + ')';
  ctx.beginPath();
  ctx.ellipse(bx, floorY + 7, 24 - hFrac * 14, 6 - hFrac * 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(bx, by);
  ctx.rotate(ang);
  ctx.drawImage(sprite, -spriteSize / 2, -spriteSize / 2, spriteSize, spriteSize);
  ctx.restore();

  // Net strands drawn over the ball so the drop reads as passing through the cords.
  let bulge = 0;
  if (by > rimY && by < rimY + netLen + 40 && Math.abs(bx - rimX) < rimHalf) {
    bulge = Math.sin(((by - rimY) / (netLen + 40)) * Math.PI) * 12;
  }
  ctx.strokeStyle = 'rgba(240,244,250,0.6)';
  ctx.lineWidth = 1.2;
  const strands = 7;
  for (let s = 0; s < strands; s++) {
    const u = s / (strands - 1);
    const sx0 = boardX - 3 - u * (rimHalf - 6);
    const ex = sx0 + (rimX + (u - 0.5) * rimHalf * 0.75 - sx0) * 0.8;
    ctx.beginPath();
    ctx.moveTo(sx0, rimY + 2);
    ctx.quadraticCurveTo((sx0 + ex) / 2, rimY + netLen * 0.55, ex, rimY + netLen + bulge);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(240,244,250,0.35)';
  ctx.beginPath();
  ctx.ellipse(rimX, rimY + netLen * 0.45, rimHalf * 0.42, 5, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#ff5a1f';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(boardX, rimY);
  ctx.lineTo(boardX - rimHalf, rimY);
  ctx.stroke();

  const loopNo = Math.floor(nowSec / LOOP);
  const made = MADE + loopNo;
  const text = 'MADE ' + made + ' · ATT ' + (made + 4) + ' · ' + Math.round((made / (made + 4)) * 100) + '%';
  if (text !== lastText) {
    readoutEl.textContent = text;
    lastText = text;
  }
  const inFlash = i0 >= hoopIdx - 4 && i0 <= hoopIdx + 62;
  if (inFlash !== flashOn) {
    flashEl.classList.toggle('on', inFlash);
    flashOn = inFlash;
  }
}

layout();
render(0);
function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
