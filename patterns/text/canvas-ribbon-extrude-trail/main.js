/**
 * Ribbon extrusion trail. The wordmark travels across the stage in fixed simulation
 * sub-steps; every sub-step paints a short rainbow extrusion stack onto a persistent
 * layer that is never cleared, so the wake is a continuous layered ribbon regardless of
 * frame rate. Hue is keyed to position and time, and the path bobs on a sine.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'VOLT';
const SPEED = 300; // px per second the wordmark travels
const STEP = 1 / 30; // simulation sub-step (seconds)
const MAX_STEPS = 8; // sub-steps rendered per frame at most
const LAYERS = 9; // copies in one extrusion stack
const GAP = 5; // px between extrusion layers
const HUE_STEP = 8; // hue shift between layers
const HUE_PER_PX = 0.32; // hue shift along the path
const HUE_DRIFT = 12; // hue degrees per second
const BOB = 0.075; // vertical bob, share of stage height
const BOB_SPEED = 1.8; // radians per second of the bob
// -----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const DISPLAY = '"Mona Sans Var", "Inter Var", system-ui, sans-serif';
const trail = document.createElement('canvas');
const tctx = trail.getContext('2d');

let w = 1;
let h = 1;
let halfW = 0;
let x = 0;
let simT = 0;
let acc = 0;
let lastNow = 0;

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  trail.width = canvas.width;
  trail.height = canvas.height;
  tctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  tctx.textAlign = 'center';
  tctx.textBaseline = 'middle';
  const fontPx = Math.round(Math.min(w * 0.3, h * 0.34));
  const font = `900 ${fontPx}px ${DISPLAY}`;
  tctx.font = font;
  ctx.font = font;
  halfW = tctx.measureText(WORD).width / 2;
  x = Math.min(Math.max(x, -halfW - 60), w + halfW + 60);
}

// One simulation sub-step: advance the mark and paint its extrusion stack (far layers first,
// near layers over them; layer 0 is left off so the live headline stays crisp on top).
function substep() {
  simT += STEP;
  x += SPEED * STEP;
  if (x - halfW > w + 90) x = -90 - halfW;
  const y = h * 0.5 + Math.sin(simT * BOB_SPEED) * h * BOB;
  for (let i = LAYERS - 1; i >= 1; i--) {
    const hue = (((x * HUE_PER_PX + simT * HUE_DRIFT + i * HUE_STEP) % 360) + 360) % 360;
    tctx.globalAlpha = 0.86 - (i / LAYERS) * 0.5;
    tctx.fillStyle = `hsl(${hue.toFixed(1)} 92% 58%)`;
    tctx.fillText(WORD, x - i * GAP, y + i * GAP * 0.45);
  }
  tctx.globalAlpha = 1;
  return y;
}

function frame(now) {
  const dt = Math.min(0.5, Math.max(0, (now - lastNow) / 1000));
  lastNow = now;
  acc = Math.min(acc + dt, STEP * 2);
  let y = h * 0.5 + Math.sin(simT * BOB_SPEED) * h * BOB;
  let steps = Math.min(MAX_STEPS, Math.floor(acc / STEP));
  acc -= steps * STEP;
  while (steps-- > 0) y = substep();

  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(trail, 0, 0, w, h);
  ctx.fillStyle = '#f7f4ff';
  ctx.fillText(WORD, x, y);
  ctx.lineWidth = Math.max(2, w * 0.0025);
  ctx.strokeStyle = 'rgba(10, 6, 22, 0.5)';
  ctx.strokeText(WORD, x, y);

  readout.textContent = `x ${Math.round(x)} px · hue ${Math.round((((x * HUE_PER_PX + simT * HUE_DRIFT) % 360) + 360) % 360)}°`;
  requestAnimationFrame(frame);
}

new ResizeObserver(() => layout()).observe(hero);
document.fonts.ready.then(() => {
  layout();
  x = w * 0.18;
  requestAnimationFrame(frame);
});
