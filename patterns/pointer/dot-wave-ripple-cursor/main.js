/**
 * Dot wave ripple cursor.
 * A fine uniform grid of dots pulses in continuous radial sine waves radiating outward
 * from the smoothly tracked pointer position, scaling and tinting crests in cobalt and teal.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_SPACING = 24; // px between lattice points (~1,590 dots at 1280x720)
const BASE_RADIUS = 1.65; // resting dot radius in px
const CREST_BOOST = 4.2; // additional radius at peak wave crest
const WAVE_FREQ = 0.068; // spatial angular frequency (rad/px)
const WAVE_SPEED = 5.4; // outward wave propagation speed (rad/s)
const RIPPLE_RADIUS = 290; // Gaussian attenuation radius around the epicenter
const DISPLACE_PX = 5.5; // outward radial push at wave peaks
const FOLLOW_SPEED = 9.0; // exponential pointer follow speed
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const epicenterEl = document.querySelector('[data-epicenter]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cols = 0;
let rows = 0;
let offsetX = 0;
let offsetY = 0;

let focusX = 0;
let focusY = 0;
let targetX = 0;
let targetY = 0;
let hasMoved = false;

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  cols = Math.floor(width / GRID_SPACING) + 1;
  rows = Math.floor(height / GRID_SPACING) + 1;
  offsetX = (width - (cols - 1) * GRID_SPACING) * 0.5;
  offsetY = (height - (rows - 1) * GRID_SPACING) * 0.5;

  if (!hasMoved) {
    targetX = width * 0.72;
    targetY = height * 0.48;
    focusX = targetX;
    focusY = targetY;
  }
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  targetX = event.clientX - rect.left;
  targetY = event.clientY - rect.top;
  hasMoved = true;
});

function render(timeSec) {
  ctx.clearRect(0, 0, width, height);

  // Draw resting ambient dots first in one fast batched path, and active wave dots individually.
  const activeLimit = RIPPLE_RADIUS * 2.15;
  const phase = timeSec * WAVE_SPEED;

  ctx.fillStyle = 'rgba(130, 148, 178, 0.38)';
  ctx.beginPath();

  const activeDots = [];
  for (let r = 0; r < rows; r++) {
    const gy = offsetY + r * GRID_SPACING;
    const dy = gy - focusY;
    const dy2 = dy * dy;

    for (let c = 0; c < cols; c++) {
      const gx = offsetX + c * GRID_SPACING;
      const dx = gx - focusX;
      const dist = Math.hypot(dx, dy);

      if (dist > activeLimit) {
        ctx.moveTo(gx + BASE_RADIUS, gy);
        ctx.arc(gx, gy, BASE_RADIUS, 0, Math.PI * 2);
      } else {
        const envelope = Math.exp(-((dist / RIPPLE_RADIUS) ** 2));
        const wave = Math.sin(dist * WAVE_FREQ - phase);
        const crest = Math.max(0, wave) * envelope;
        const radius = BASE_RADIUS + crest * CREST_BOOST + envelope * 0.65;
        const push = wave * envelope * DISPLACE_PX;
        const invDist = dist > 0.001 ? 1 / dist : 0;
        activeDots.push({
          x: gx + dx * invDist * push,
          y: gy + dy * invDist * push,
          r: Math.max(0.9, radius),
          crest,
          envelope,
        });
      }
    }
  }
  ctx.fill();

  // Render wave-modulated dots with cobalt-to-teal crest tinting.
  for (let i = 0; i < activeDots.length; i++) {
    const d = activeDots[i];
    const mix = Math.min(1, d.crest * 1.15);
    const red = Math.round(130 + (27 - 130) * mix);
    const green = Math.round(148 + (92 - 148) * mix + d.crest * 52);
    const blue = Math.round(178 + (255 - 178) * mix);
    const alpha = 0.38 + d.envelope * 0.22 + d.crest * 0.4;

    ctx.fillStyle = `rgba(${red}, ${Math.min(255, green)}, ${blue}, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp epicenter marker at the tracked pointer.
  ctx.beginPath();
  ctx.arc(focusX, focusY, 10 + Math.sin(phase) * 2.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(27, 92, 255, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(focusX, focusY, 3, 0, Math.PI * 2);
  ctx.fillStyle = '#1b5cff';
  ctx.fill();

  epicenterEl.textContent = `EPICENTER ${(focusX / width).toFixed(2)}, ${(focusY / height).toFixed(2)}`;
}

new ResizeObserver(resize).observe(stage);
resize();

let prevTime = performance.now();
function frame(now) {
  const dt = Math.min(0.15, Math.max(0, (now - prevTime) / 1000));
  prevTime = now;
  const ease = 1 - Math.exp(-FOLLOW_SPEED * dt);
  focusX += (targetX - focusX) * ease;
  focusY += (targetY - focusY) * ease;
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
