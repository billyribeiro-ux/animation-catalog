/**
 * Tethered panel.
 *
 * The card is one underdamped spring toward a target: while held the target is the pointer
 * (minus the grab offset), on release it is the anchor rest point, so the same spring both
 * follows the drag and oscillates home. The elastic cord is an SVG quadratic from the ring
 * to the card's attach point: slack sags the curve, stretch thins the stroke, and a taut
 * fast-moving cord vibrates. The card leans into the displacement.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPRING_K = 95; // tether stiffness
const SPRING_D = 7.2; // tether damping; lower means more oscillation on release
const SLACK = 1.18; // resting cord length as a multiple of the straight distance
const TILT_PER_PX = 0.032; // degrees the card leans per pixel of displacement
const TILT_MAX = 10; // cap on the lean
const CORD_W = 4.2; // resting cord stroke width
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const tag = document.querySelector('[data-tag]');
const cordMain = document.querySelector('[data-cord-main]');
const cordCore = document.querySelector('[data-cord-core]');
const knotA = document.querySelector('[data-knot-a]');
const knotB = document.querySelector('[data-knot-b]');
const anchorEl = document.querySelector('[data-anchor]');
const tensionOut = document.querySelector('[data-tension]');

let W = 1;
let H = 1;
let tagW = tag.offsetWidth;
let tagH = tag.offsetHeight;
let ax = 0;
let ay = 0; // anchor point
let restX = 0;
let restY = 0; // card rest centre
let restLen = 1; // cord length at rest (with slack)
let attach = { x: tagW * 0.36, y: -tagH * 0.5 }; // attach point relative to card centre

let cx = 0;
let cy = 0;
let vx = 0;
let vy = 0;
let tx = 0;
let ty = 0;
let pressed = false;
let grabDX = 0;
let grabDY = 0;
let moved = false;
let rot = 0;

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  ax = W * 0.78;
  ay = H * 0.16;
  restX = W * 0.44;
  restY = H * 0.58;
  anchorEl.style.left = `${ax}px`;
  anchorEl.style.top = `${ay}px`;
  restLen = Math.hypot(restX + attach.x - ax, restY + attach.y - ay) * SLACK;
  if (!moved) {
    cx = restX;
    cy = restY;
    tx = restX;
    ty = restY;
  }
}
new ResizeObserver(layout).observe(stage);
layout();

tag.addEventListener('pointerdown', (event) => {
  pressed = true;
  moved = true;
  tag.setPointerCapture(event.pointerId);
  tag.classList.add('dragging');
  grabDX = event.clientX - cx;
  grabDY = event.clientY - cy;
  event.preventDefault();
});

tag.addEventListener('pointermove', (event) => {
  if (!pressed) return;
  tx = Math.min(W - tagW * 0.35, Math.max(tagW * 0.35, event.clientX - grabDX));
  ty = Math.min(H - tagH * 0.55, Math.max(tagH * 0.55, event.clientY - grabDY));
});

const release = () => {
  if (!pressed) return;
  pressed = false;
  tag.classList.remove('dragging');
  tx = restX;
  ty = restY;
};
tag.addEventListener('pointerup', release);
tag.addEventListener('pointercancel', release);

function render(time) {
  const dispX = cx - restX;
  rot = Math.max(-TILT_MAX, Math.min(TILT_MAX, dispX * TILT_PER_PX));
  const rad = (rot * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const wx = cx + attach.x * cos - attach.y * sin;
  const wy = cy + attach.x * sin + attach.y * cos;

  tag.style.transform = `translate3d(${(cx - tagW / 2).toFixed(1)}px, ${(cy - tagH / 2).toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;

  // Cord: sag while slack, thin while stretched, vibrate while taut and fast.
  const dist = Math.hypot(wx - ax, wy - ay);
  const stretch = Math.max(0, dist - restLen);
  const sag = Math.max(2, (restLen - dist) * 0.55);
  const speed = Math.hypot(vx, vy);
  const taut = Math.min(1, stretch / 260);
  const midX = (ax + wx) / 2;
  const midY = (ay + wy) / 2 + sag + Math.sin(time * 42) * 1.6 * taut * Math.min(1, speed / 320);
  const d = `M ${ax.toFixed(1)} ${ay.toFixed(1)} Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${wx.toFixed(1)} ${wy.toFixed(1)}`;
  cordMain.setAttribute('d', d);
  cordCore.setAttribute('d', d);
  const width = dist > restLen ? Math.max(1.2, CORD_W * Math.pow(restLen / dist, 0.7)) : CORD_W;
  cordMain.setAttribute('stroke-width', width.toFixed(2));
  cordCore.setAttribute('stroke-width', (width * 0.4).toFixed(2));
  knotA.setAttribute('cx', ax);
  knotA.setAttribute('cy', ay);
  knotB.setAttribute('cx', wx.toFixed(1));
  knotB.setAttribute('cy', wy.toFixed(1));

  const tension = Math.min(1, stretch / (restLen * 0.85));
  tensionOut.textContent = `${String(Math.round(tension * 100)).padStart(3, '0')}%`;
}

let prev = performance.now();
function frame(now) {
  const dt = Math.min(0.032, Math.max(0.001, (now - prev) / 1000));
  prev = now;
  vx += ((tx - cx) * SPRING_K - vx * SPRING_D) * dt;
  vy += ((ty - cy) * SPRING_K - vy * SPRING_D) * dt;
  cx += vx * dt;
  cy += vy * dt;
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
