/**
 * Recaman sequence arc ribbon.
 *
 * Computes Recaman's sequence (step backward by n if positive and unvisited, else forward by n)
 * and renders each jump as an alternating semicircular arc above and below the number line.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TOTAL_STEPS = 72; // number of Recaman jumps in the sequence
const STEPS_PER_SECOND = 10; // arcs drawn per second
const WARMUP_STEPS = 20; // arcs already drawn on first paint
const HOLD_SECONDS = 1.6; // pause at the end before restarting
const UPPER_COLOR = '#d94826'; // vermilion for odd-index upper arcs
const LOWER_COLOR = '#1d4e89'; // cobalt for even-index lower arcs
// ---------------------------------------------------------------------------------------------

// Precompute Recaman sequence and running max value for smooth camera scaling
const seq = [0];
const maxAt = [0];
const visited = new Set([0]);
for (let n = 1; n <= TOTAL_STEPS; n++) {
  const prev = seq[n - 1];
  const back = prev - n;
  const next = back > 0 && !visited.has(back) ? back : prev + n;
  visited.add(next);
  seq.push(next);
  maxAt.push(Math.max(maxAt[n - 1], next));
}

const CYCLE_SECONDS = (TOTAL_STEPS - WARMUP_STEPS) / STEPS_PER_SECOND + HOLD_SECONDS;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const stepEl = document.querySelector('[data-step]');
const valEl = document.querySelector('[data-val]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(now) {
  const t = now % CYCLE_SECONDS;
  const rawStep = Math.min(TOTAL_STEPS, WARMUP_STEPS + t * STEPS_PER_SECOND);
  const fullSteps = Math.floor(rawStep);
  const frac = rawStep - fullSteps;

  // Smoothly interpolate horizontal domain scale as the sequence reaches new maxima
  const curMax = Math.max(
    45,
    maxAt[fullSteps] + (fullSteps < TOTAL_STEPS ? (maxAt[fullSteps + 1] - maxAt[fullSteps]) * frac : 0)
  );
  const padX = width * 0.06;
  const axisY = height * 0.56;
  const scale = (width - padX * 2) / (curMax * 1.06);

  ctx.fillStyle = '#faf7f2';
  ctx.fillRect(0, 0, width, height);

  // Number line and subtle ticks
  ctx.strokeStyle = 'rgba(22, 21, 19, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX, axisY);
  ctx.lineTo(width - padX, axisY);
  ctx.stroke();

  const tickStep = curMax > 120 ? 20 : 10;
  ctx.fillStyle = 'rgba(22, 21, 19, 0.35)';
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  for (let v = 0; v <= curMax; v += tickStep) {
    const tx = padX + v * scale;
    ctx.beginPath();
    ctx.moveTo(tx, axisY - 4);
    ctx.lineTo(tx, axisY + 4);
    ctx.stroke();
    ctx.fillText(String(v), tx, axisY + 18);
  }

  // Draw completed arcs + active partial arc
  ctx.lineCap = 'round';
  for (let i = 1; i <= fullSteps + (frac > 0 && fullSteps < TOTAL_STEPS ? 1 : 0); i++) {
    const a = seq[i - 1];
    const b = seq[i];
    const progress = i <= fullSteps ? 1 : frac;
    const mid = ((a + b) * 0.5) * scale + padX;
    const radius = Math.abs(b - a) * 0.5 * scale;
    const upper = i % 2 === 1;
    const forward = b > a;

    // Start and end angles for semicircular arc
    let startAngle;
    let endAngle;
    let anticlockwise;
    if (upper) {
      startAngle = forward ? Math.PI : 0;
      endAngle = forward ? Math.PI + Math.PI * progress : -Math.PI * progress;
      anticlockwise = !forward;
    } else {
      startAngle = forward ? Math.PI : 0;
      endAngle = forward ? Math.PI - Math.PI * progress : Math.PI * progress;
      anticlockwise = forward;
    }

    const age = (rawStep - i) / TOTAL_STEPS;
    ctx.strokeStyle = upper ? UPPER_COLOR : LOWER_COLOR;
    ctx.globalAlpha = i > fullSteps ? 0.95 : Math.max(0.28, 0.85 - age * 0.45);
    ctx.lineWidth = i > fullSteps ? 2.6 : 1.7;
    ctx.beginPath();
    ctx.arc(mid, axisY, radius, startAngle, endAngle, anticlockwise);
    ctx.stroke();

    // Active gliding tip dot
    if (i > fullSteps) {
      const tipX = mid + Math.cos(endAngle) * radius;
      const tipY = axisY + Math.sin(endAngle) * radius;
      ctx.globalAlpha = 1;
      ctx.fillStyle = upper ? UPPER_COLOR : LOWER_COLOR;
      ctx.beginPath();
      ctx.arc(tipX, tipY, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  stepEl.textContent = String(fullSteps).padStart(2, '0');
  valEl.textContent = String(seq[fullSteps]).padStart(3, '0');
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
