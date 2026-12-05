/**
 * Lensball refraction.
 *
 * A glass sphere follows the pointer and shows the photograph behind it as an inverted
 * miniature: the scene is drawn into the ball rotated 180 degrees and zoomed out, so the
 * whole frame fits inside the glass. Spherical shading, a dark rim, two specular highlights
 * and a chromatic fringe sell the glass. The ball lerps toward the pointer, so it keeps
 * travelling briefly after the pointer stops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 6.5; // per-second lerp stiffness of the pointer follow
const MINI_SCALE = 0.8; // fraction of the scene's short side visible inside the ball
const RADIUS_FRACTION = 0.155; // ball radius as a fraction of the viewport's short side
const BOB = 4; // px of idle float
const SCENE_SCALE = 0.5; // offscreen scene buffer scale
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const copyEl = document.querySelector('.copy');
const posLabel = document.querySelector('[data-pos]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const scene = document.createElement('canvas');
const sctx = scene.getContext('2d');

// Sprites are rendered once; nothing is allocated in the frame loop.
function makeSprite(size, paint) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  paint(c.getContext('2d'), size);
  return c;
}
const shadeSprite = makeSprite(256, (g, s) => {
  const r = s / 2;
  const grad = g.createRadialGradient(r, r, r * 0.52, r, r, r);
  grad.addColorStop(0, 'rgba(4, 8, 14, 0)');
  grad.addColorStop(0.72, 'rgba(4, 8, 14, 0.12)');
  grad.addColorStop(0.94, 'rgba(4, 8, 14, 0.55)');
  grad.addColorStop(1, 'rgba(4, 8, 14, 0.78)');
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
});
const specular = makeSprite(128, (g, s) => {
  const grad = g.createRadialGradient(s * 0.42, s * 0.38, 0, s * 0.42, s * 0.38, s * 0.45);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.28)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
});
const shadowSprite = makeSprite(256, (g, s) => {
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.6)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.save();
  g.translate(s / 2, s / 2);
  g.scale(1, 0.24);
  g.translate(-s / 2, -s / 2);
  g.fillRect(0, 0, s, s);
  g.restore();
});

function paintScene() {
  const w = Math.max(2, Math.round(stage.clientWidth * SCENE_SCALE));
  const h = Math.max(2, Math.round(stage.clientHeight * SCENE_SCALE));
  if (scene.width !== w || scene.height !== h) {
    scene.width = w;
    scene.height = h;
  }
  const img = sceneImage;
  if (img && img.complete && img.naturalWidth) {
    // cover-fit the photograph into the scene buffer
    const ia = img.naturalWidth / img.naturalHeight;
    const sa = w / h;
    let dw;
    let dh;
    if (ia > sa) {
      dh = h;
      dw = h * ia;
    } else {
      dw = w;
      dh = w / ia;
    }
    sctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  } else {
    const grad = sctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#131c30');
    grad.addColorStop(0.5, '#3c2c4e');
    grad.addColorStop(1, '#0c1220');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, w, h);
  }
}

let sceneImage = null;
const photo = new Image();
photo.onload = paintScene;
photo.onerror = paintScene;
photo.src = '/assets/abstract-02.jpg';
sceneImage = photo;

// Fallback scene before the photo decodes, so the first frame is never blank.
paintScene();

let width = 1;
let height = 1;
function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  paintScene();
}
layout();

let pointerX = width * 0.72;
let pointerY = height * 0.3;
let ballX = width * 0.35;
let ballY = height * 0.62;
window.addEventListener('pointermove', (event) => {
  pointerX = event.clientX;
  pointerY = event.clientY;
});
window.addEventListener('pointerdown', (event) => {
  pointerX = event.clientX;
  pointerY = event.clientY;
});

function render(time, dt) {
  const w = canvas.width;
  const h = canvas.height;
  const r = Math.max(70, Math.min(170, Math.min(width, height) * RADIUS_FRACTION)) * DPR;
  const k = 1 - Math.exp(-dt * FOLLOW);
  ballX += (pointerX * DPR - ballX) * k;
  ballY += (pointerY * DPR - ballY) * k;
  // Keep-out: the ball rolls with the pointer but never parks over the copy column.
  if (copyEl) {
    const keepOut = (copyEl.offsetLeft + copyEl.offsetWidth + 26) * DPR + r;
    if (ballX < keepOut) ballX = keepOut;
  }
  const bob = Math.sin(time * 1.1) * BOB * DPR;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  // backdrop: the scene photo, cover-fit
  const ia = scene.width / scene.height;
  const sa = w / h;
  let dw;
  let dh;
  if (ia > sa) {
    dh = h;
    dw = h * ia;
  } else {
    dw = w;
    dh = w / ia;
  }
  ctx.drawImage(scene, (w - dw) / 2, (h - dh) / 2, dw, dh);

  const by = ballY + bob;

  // contact shadow under the ball
  ctx.globalAlpha = 0.4;
  ctx.drawImage(shadowSprite, ballX - r * 1.25, by + r * 0.78, r * 2.5, r * 0.85);
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.beginPath();
  ctx.arc(ballX, by, r, 0, Math.PI * 2);
  ctx.clip();

  // the refraction: the whole scene, inverted, drawn as a wide miniature inside the glass
  const side = Math.min(scene.width, scene.height) * MINI_SCALE;
  const sx = (scene.width - side) / 2;
  const sy = (scene.height - side) / 2;
  const over = r * 1.08;
  ctx.translate(ballX, by);
  ctx.rotate(Math.PI);
  ctx.drawImage(scene, sx, sy, side, side, -over, -over, over * 2, over * 2);
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  // glass shading and speculars
  ctx.drawImage(shadeSprite, ballX - r, by - r, r * 2, r * 2);
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.85;
  ctx.drawImage(specular, ballX - r * 0.92, by - r * 1.02, r * 1.05, r * 1.05);
  ctx.globalAlpha = 0.3;
  ctx.drawImage(specular, ballX + r * 0.18, by + r * 0.26, r * 0.55, r * 0.55);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.restore();

  // chromatic fringe and rim light
  ctx.lineWidth = Math.max(1, r * 0.03);
  ctx.strokeStyle = 'rgba(255, 96, 72, 0.4)';
  ctx.beginPath();
  ctx.arc(ballX, by, r - ctx.lineWidth * 0.8, -2.4, 0.6);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(96, 208, 255, 0.42)';
  ctx.beginPath();
  ctx.arc(ballX, by, r - ctx.lineWidth * 1.6, 0.7, 3.6);
  ctx.stroke();
  ctx.lineWidth = Math.max(1, r * 0.02);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.beginPath();
  ctx.arc(ballX, by, r - ctx.lineWidth, Math.PI * 1.05, Math.PI * 1.6);
  ctx.stroke();

  if (posLabel) {
    posLabel.textContent = `x ${Math.round(ballX / DPR)} · y ${Math.round(by / DPR)}`;
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  render(now / 1000, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

new ResizeObserver(layout).observe(stage);
