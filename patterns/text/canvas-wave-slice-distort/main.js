/**
 * Wave slice distortion. The headline is rasterised once to an offscreen layer, then redrawn
 * every frame as 4px horizontal strips, each displaced by two travelling sine waves. A faint
 * counter-phase ghost of the same layer sits behind the line, so the shear reads as depth.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LINE = 'UNDERTOW';
const STRIP = 4; // px height of one horizontal slice
const AMP = 26; // main wave amplitude, px
const FREQ = 0.016; // main wave frequency, radians per px of y
const SPEED = 1.6; // main wave speed, radians per second
const AMP2 = 9; // secondary ripple amplitude, px
const FREQ2 = 0.043; // secondary ripple frequency
const SPEED2 = 1.15; // secondary ripple speed (counter-phase)
const GHOST = 0.16; // opacity of the ghost echo
// -----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const DISPLAY = '"Mona Sans Var", "Inter Var", system-ui, sans-serif';

let w = 1;
let h = 1;
let layer = document.createElement('canvas');

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  layer.width = canvas.width;
  layer.height = canvas.height;
  const lctx = layer.getContext('2d');
  lctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  lctx.clearRect(0, 0, w, h);
  lctx.textAlign = 'center';
  lctx.textBaseline = 'middle';
  lctx.fillStyle = '#17130e';
  lctx.font = `900 100px ${DISPLAY}`;
  const width = Math.max(1, lctx.measureText(LINE).width);
  const size = Math.min(((w * 0.88) / width) * 100, h * 0.32);
  lctx.font = `900 ${Math.round(size)}px ${DISPLAY}`;
  lctx.fillText(LINE, w / 2, h * 0.46);
}

function render(t) {
  ctx.clearRect(0, 0, w, h);
  const lw = layer.width;
  // Ghost pass: the same slices displaced against the main phase.
  ctx.globalAlpha = GHOST;
  for (let sy = 0; sy < h; sy += STRIP) {
    const sh = Math.min(STRIP, h - sy);
    const dx = -(AMP * Math.sin(sy * FREQ + t * SPEED) + AMP2 * Math.sin(sy * FREQ2 + t * SPEED2 * 1.25));
    ctx.drawImage(layer, 0, sy * DPR, lw, sh * DPR, dx, sy, w, sh);
  }
  // Main pass.
  ctx.globalAlpha = 1;
  let maxOffset = 0;
  for (let sy = 0; sy < h; sy += STRIP) {
    const sh = Math.min(STRIP, h - sy);
    const dx = AMP * Math.sin(sy * FREQ + t * SPEED) + AMP2 * Math.sin(sy * FREQ2 - t * SPEED2);
    if (Math.abs(dx) > maxOffset) maxOffset = Math.abs(dx);
    ctx.drawImage(layer, 0, sy * DPR, lw, sh * DPR, dx, sy, w, sh);
  }
  return maxOffset;
}

function frame(now) {
  const t = now / 1000;
  const offset = render(t);
  readout.textContent = `offset ${offset.toFixed(1)} px · ${(t % 100).toFixed(1)} s`;
  requestAnimationFrame(frame);
}

new ResizeObserver(() => layout()).observe(hero);
document.fonts.ready.then(() => {
  layout();
  render(0);
  requestAnimationFrame(frame);
});
