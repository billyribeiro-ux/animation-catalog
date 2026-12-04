/**
 * Breath on glass. A canvas above the artwork holds the condensation: hovering the frame
 * starts a breath cycle — fog blooms in, holds, then an expanding radial clear wipes it
 * from the middle outward before the glass re-hazes. The clear follows the pointer softly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BREATH_IN = 0.55;  // seconds for the exhale to bloom
const HOLD = 0.18;       // seconds of full fog before the clear starts
const CLEAR_TIME = 1.2;  // seconds for the clear to open fully
const REST = 0.5;        // pause between breaths
const BASE_FOG = 0.26;   // haze that never quite leaves the glass
const FOG_MAX = 1;       // peak density of an exhale
const CLEAR_SHARE = 0.95; // clear radius as a share of the half-diagonal
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const wrap = frame.querySelector('.art-wrap');
const canvas = frame.querySelector('[data-fog-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-fog]');

const CYCLE = BREATH_IN + HOLD + CLEAR_TIME + REST;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOut = (t) => 1 - (1 - t) * (1 - t);
const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;

// One soft cloud sprite, built once from the smooth noise texture: luminance becomes alpha.
const sprite = document.createElement('canvas');
sprite.width = 640;
sprite.height = 400;
{
  const sctx = sprite.getContext('2d');
  const build = (img) => {
    sctx.drawImage(img, 0, 0, sprite.width, sprite.height);
    const data = sctx.getImageData(0, 0, sprite.width, sprite.height);
    const px = data.data;
    for (let i = 0; i < px.length; i += 4) {
      const alpha = Math.pow(px[i] / 255, 1.6) * 255;
      px[i] = 255;
      px[i + 1] = 255;
      px[i + 2] = 255;
      px[i + 3] = alpha;
    }
    sctx.putImageData(data, 0, 0);
  };
  const img = new Image();
  img.src = '/assets/noise.png';
  if (img.complete && img.naturalWidth) build(img);
  else img.addEventListener('load', () => build(img), { once: true });
}

let w = 1;
let h = 1;

function size() {
  const box = wrap.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  w = Math.max(1, Math.round(box.width));
  h = Math.max(1, Math.round(box.height));
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
size();
window.addEventListener('resize', size);

let hovered = false;
let px = 0;
let py = 0;
let cx = 0;
let cy = 0;
let breathAt = -10;
let density = BASE_FOG;
let hole = 0;
let lastT = performance.now() / 1000;

const local = (event) => {
  const box = wrap.getBoundingClientRect();
  return [event.clientX - box.left, event.clientY - box.top];
};

frame.addEventListener('pointerenter', (event) => {
  hovered = true;
  [px, py] = local(event);
  cx = px;
  cy = py;
  breathAt = performance.now() / 1000;
});
frame.addEventListener('pointermove', (event) => {
  [px, py] = local(event);
});
frame.addEventListener('pointerleave', () => {
  hovered = false;
});

function render(nowMs) {
  const t = nowMs / 1000;
  const dt = Math.min(0.05, Math.max(0.001, t - lastT));
  lastT = t;
  cx += (px - cx) * Math.min(1, dt * 5);
  cy += (py - cy) * Math.min(1, dt * 5);

  let target = BASE_FOG;
  let holeTarget = 0;
  if (hovered) {
    const ph = (t - breathAt) % CYCLE;
    const clearP = clamp01((ph - BREATH_IN - HOLD) / CLEAR_TIME);
    if (ph < BREATH_IN) target = BASE_FOG + (FOG_MAX - BASE_FOG) * easeOut(ph / BREATH_IN);
    else if (ph < BREATH_IN + HOLD) target = FOG_MAX;
    else target = FOG_MAX + (0.35 - FOG_MAX) * easeInOutSine(clearP);
    holeTarget = easeInOutSine(clearP) * Math.hypot(w, h) * 0.5 * CLEAR_SHARE;
  }
  density += (target - density) * Math.min(1, dt * 4);
  hole += (holeTarget - hole) * Math.min(1, dt * 6);
  if (!hovered) hole *= Math.max(0, 1 - dt * 2.5);

  ctx.clearRect(0, 0, w, h);
  if (density > 0.01) {
    ctx.globalAlpha = Math.min(1, density * (0.94 + 0.06 * Math.sin(t * 0.7)));
    ctx.drawImage(sprite, 0, 0, w, h);
    ctx.globalAlpha = Math.min(1, density * 0.5);
    ctx.drawImage(sprite, Math.sin(t * 0.11) * 40 - 40, Math.cos(t * 0.09) * 30 - 30, w + 80, h + 60);
  }
  if (hole > 2) {
    ctx.globalCompositeOperation = 'destination-out';
    const g = ctx.createRadialGradient(cx, cy, hole * 0.45, cx, cy, hole);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.72, 'rgba(0,0,0,0.9)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.globalAlpha = 1;

  const text = `fog ${Math.round(density * 100)}%`;
  if (readout.textContent !== text) readout.textContent = text;
  requestAnimationFrame(render);
}
requestAnimationFrame(render);
