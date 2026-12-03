/**
 * Isometric staircase pulse. Renders a painter-sorted grid of stepped isometric pillars whose
 * elevations rise and fall along concentric diamond wavefronts (Manhattan distance |x| + |y|),
 * with directional architectural shading and terracotta crest highlights.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_HALF = 6; // half-extent of the isometric grid (6 -> 13x13 = 169 pillars)
const WAVE_FREQ = 0.72; // spatial frequency along Manhattan diamond shells
const WAVE_SPEED = 2.6; // outward diamond ripple speed in radians per second
const BASE_HEIGHT = 24; // minimum pillar height in px (at 720px viewport)
const PULSE_HEIGHT = 112; // extra elevation gained at wave crests
const STEP_LEVELS = 7; // subtle staircase terrace quantization blended into smooth motion
const CENTER_X = 0.58; // horizontal projection center (fraction of viewport width)
const CENTER_Y = 0.55; // vertical projection center (fraction of viewport height)
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let tileW = 34;
let tileH = 18;
let unit = 1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const gridSpan = GRID_HALF * 2 + 1;
  tileW = Math.min(width * 0.62, height * 0.96) / (gridSpan * 1.12);
  tileH = tileW * 0.52;
  unit = Math.min(width / 1280, height / 720);
}

const lerp = (a, b, t) => a + (b - a) * t;
function mixRgb(c0, c1, t) {
  const r = Math.round(lerp(c0[0], c1[0], t));
  const g = Math.round(lerp(c0[1], c1[1], t));
  const b = Math.round(lerp(c0[2], c1[2], t));
  return `rgb(${r},${g},${b})`;
}

// Stone trough -> sunlit terracotta crest palettes for top, left, and right isometric faces.
const TOP_LOW = [246, 241, 231];
const TOP_HIGH = [238, 122, 82];
const LEFT_LOW = [212, 203, 189];
const LEFT_HIGH = [194, 81, 46];
const RIGHT_LOW = [154, 145, 132];
const RIGHT_HIGH = [132, 48, 25];

function drawPrism(sx, sy, hw, hh, h, topCol, leftCol, rightCol) {
  const topY = sy - h;

  // Left shaded vertical face.
  ctx.beginPath();
  ctx.moveTo(sx - hw, topY);
  ctx.lineTo(sx, topY + hh);
  ctx.lineTo(sx, sy + hh);
  ctx.lineTo(sx - hw, sy);
  ctx.closePath();
  ctx.fillStyle = leftCol;
  ctx.fill();

  // Right deeper-shadow vertical face.
  ctx.beginPath();
  ctx.moveTo(sx + hw, topY);
  ctx.lineTo(sx, topY + hh);
  ctx.lineTo(sx, sy + hh);
  ctx.lineTo(sx + hw, sy);
  ctx.closePath();
  ctx.fillStyle = rightCol;
  ctx.fill();

  // Sunlit top diamond cap.
  ctx.beginPath();
  ctx.moveTo(sx, topY - hh);
  ctx.lineTo(sx + hw, topY);
  ctx.lineTo(sx, topY + hh);
  ctx.lineTo(sx - hw, topY);
  ctx.closePath();
  ctx.fillStyle = topCol;
  ctx.fill();

  // Crisp architectural rim bevel on sunlit edges.
  ctx.strokeStyle = 'rgba(255, 252, 246, 0.45)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(sx - hw, topY);
  ctx.lineTo(sx, topY - hh);
  ctx.lineTo(sx + hw, topY);
  ctx.stroke();
}

function render(elapsed) {
  const t = elapsed;
  const ox = width * CENTER_X;
  const oy = height * CENTER_Y;
  const hw = tileW * 0.45;
  const hh = tileH * 0.45;

  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f1ece2';
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural drafting diamond underneath the pillar field.
  ctx.strokeStyle = 'rgba(28, 24, 20, 0.08)';
  ctx.lineWidth = 1;
  const bound = GRID_HALF + 1.1;
  ctx.beginPath();
  ctx.moveTo(ox, oy - bound * tileH);
  ctx.lineTo(ox + bound * tileW, oy);
  ctx.lineTo(ox, oy + bound * tileH);
  ctx.lineTo(ox - bound * tileW, oy);
  ctx.closePath();
  ctx.stroke();

  // Painter's algorithm back-to-front traversal along isometric depth (gx + gy).
  for (let gx = -GRID_HALF; gx <= GRID_HALF; gx++) {
    for (let gy = -GRID_HALF; gy <= GRID_HALF; gy++) {
      // Manhattan distance defines exact concentric diamond shells on the isometric grid.
      const diamondDist = Math.abs(gx) + Math.abs(gy);
      const rawWave = 0.5 + 0.5 * Math.sin(diamondDist * WAVE_FREQ - t * WAVE_SPEED);

      // Blend smooth sine elevation with a soft stepped terrace curve for staircase crispness.
      const stepped = Math.round(rawWave * STEP_LEVELS) / STEP_LEVELS;
      const lift = rawWave * 0.68 + stepped * 0.32;
      const elevation = (BASE_HEIGHT + lift * PULSE_HEIGHT) * unit;

      const sx = ox + (gx - gy) * (tileW * 0.5);
      const sy = oy + (gx + gy) * (tileH * 0.5);

      const tint = Math.pow(lift, 1.35);
      const topCol = mixRgb(TOP_LOW, TOP_HIGH, tint);
      const leftCol = mixRgb(LEFT_LOW, LEFT_HIGH, tint);
      const rightCol = mixRgb(RIGHT_LOW, RIGHT_HIGH, tint);

      // Main stepped pillar shaft.
      drawPrism(sx, sy, hw, hh, elevation, topCol, leftCol, rightCol);

      // Upper stepped plinth cap on elevated crest pillars for architectural staircase detail.
      if (lift > 0.35) {
        const capH = 8 * unit * Math.min(1, (lift - 0.35) / 0.35);
        drawPrism(
          sx,
          sy - elevation,
          hw * 0.66,
          hh * 0.66,
          capH,
          mixRgb([255, 250, 242], [255, 168, 128], tint),
          mixRgb(LEFT_LOW, [214, 96, 58], tint),
          mixRgb(RIGHT_LOW, [152, 58, 32], tint),
        );
      }
    }
  }
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

const start = performance.now();
function frame(now) {
  render((now - start) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
