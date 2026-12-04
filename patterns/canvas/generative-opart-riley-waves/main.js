/**
 * Op-art Riley waves. Vertical monochrome stripes warp themselves with two
 * counter-drifting sine fields and a travelling pinch bulge, so a flat stripe
 * pattern shimmers like a Bridget Riley canvas. Every frame is a pure function
 * of the clock, so the motion is identical at any frame rate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STRIPES = 66;        // vertical stripes across the frame
const ROWS = 46;           // samples along each stripe edge
const AMP = 0.6;           // warp amplitude, as a fraction of stripe width
const FREQ_Y = 4.6;        // warp waves per frame height
const FREQ_X = 1.6;        // warp waves across the phase field
const SPEED_A = 0.62;      // rad/s drift of the primary swell
const SPEED_B = -0.44;     // rad/s counter-drift of the second harmonic
const PINCH_DEPTH = 0.5;   // strength of the travelling pinch bulge
const PINCH_SPEED = 0.5;   // rad/s of the pinch travelling up the frame
const PINCH_WIDTH = 0.16;  // pinch width, as a fraction of frame height
const PAPER = '#f3efe4';
const INK = '#15140f';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const disp = new Float32Array((STRIPES + 1) * (ROWS + 1));
let width = 1;
let height = 1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(t) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);
  const sw = width / STRIPES;
  const rowStep = height / ROWS;
  const cols = STRIPES + 1;
  const cy = height * (0.5 + 0.36 * Math.sin(t * PINCH_SPEED));

  for (let col = 0; col < cols; col++) {
    const x = col * sw;
    const phaseX = (x / width) * FREQ_X * Math.PI * 2;
    for (let row = 0; row <= ROWS; row++) {
      const y = row * rowStep;
      const phase = (y / height) * FREQ_Y * Math.PI * 2 + phaseX;
      const pinch = 1 + PINCH_DEPTH * Math.exp(-(((y - cy) / (height * PINCH_WIDTH)) ** 2));
      disp[col * (ROWS + 1) + row] =
        AMP * sw * (0.58 * Math.sin(phase + t * SPEED_A) + 0.42 * Math.sin(phase * 1.73 + 2.4 + t * SPEED_B)) * pinch;
    }
  }

  ctx.fillStyle = INK;
  ctx.beginPath();
  for (let i = 0; i < STRIPES; i += 2) {
    for (let row = 0; row <= ROWS; row++) {
      const x = i * sw + disp[i * (ROWS + 1) + row];
      if (row === 0) ctx.moveTo(x, 0);
      else ctx.lineTo(x, row * rowStep);
    }
    for (let row = ROWS; row >= 0; row--) {
      ctx.lineTo((i + 1) * sw + disp[(i + 1) * (ROWS + 1) + row], row * rowStep);
    }
    ctx.closePath();
  }
  ctx.fill();
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
