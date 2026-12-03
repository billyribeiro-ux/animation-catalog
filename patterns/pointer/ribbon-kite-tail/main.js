/**
 * Ribbon kite tail.
 * A geometric paper kite smoothly tracks the pointer and banks along its instantaneous
 * travel heading, pulling an 18-node follow-chain ribbon tail that flutters gently in the wind.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_SPEED = 6.2; // exponential kite tracking responsiveness
const TURN_SPEED = 10.5; // angular steering speed along heading
const TAIL_SEGMENTS = 18; // number of articulated segments in the tail
const SEGMENT_LEN = 14; // px distance between adjacent tail nodes
const FLUTTER_AMP = 18; // wind flutter amplitude at the tip of the tail
const FLUTTER_FREQ = 6.2; // wind flutter oscillation frequency (rad/s)
const KITE_SIZE = 28; // half-length of the geometric kite head
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const headingEl = document.querySelector('[data-heading]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let targetX = 0;
let targetY = 0;
let kiteX = 0;
let kiteY = 0;
let angle = -0.48;
let targetAngle = -0.48;
let hasMoved = false;

const tail = [];

function initTail(x, y, heading) {
  tail.length = 0;
  const backX = -Math.cos(heading);
  const backY = -Math.sin(heading);
  const attachX = x + backX * KITE_SIZE * 0.92;
  const attachY = y + backY * KITE_SIZE * 0.92;
  for (let i = 0; i <= TAIL_SEGMENTS; i++) {
    tail.push({
      x: attachX + backX * i * SEGMENT_LEN,
      y: attachY + backY * i * SEGMENT_LEN,
    });
  }
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  if (!hasMoved) {
    kiteX = width * 0.68;
    kiteY = height * 0.42;
    targetX = kiteX;
    targetY = kiteY;
    initTail(kiteX, kiteY, angle);
  }
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  targetX = event.clientX - rect.left;
  targetY = event.clientY - rect.top;
  hasMoved = true;
});

function wrapAngleDiff(from, to) {
  let diff = (to - from + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

function step(dt, timeSec) {
  const ease = 1 - Math.exp(-FOLLOW_SPEED * dt);
  const prevX = kiteX;
  const prevY = kiteY;
  kiteX += (targetX - kiteX) * ease;
  kiteY += (targetY - kiteY) * ease;

  const vx = kiteX - prevX;
  const vy = kiteY - prevY;
  const speed = Math.hypot(vx, vy) / Math.max(0.001, dt);

  if (speed > 18) {
    targetAngle = Math.atan2(vy, vx);
  }
  const turnEase = 1 - Math.exp(-TURN_SPEED * dt);
  angle += wrapAngleDiff(angle, targetAngle) * turnEase;

  // Anchor node 0 at the kite's rear tail point.
  const backX = -Math.cos(angle);
  const backY = -Math.sin(angle);
  tail[0].x = kiteX + backX * KITE_SIZE * 0.92;
  tail[0].y = kiteY + backY * KITE_SIZE * 0.92;

  // Gentle breeze drift so the tail stays gracefully unfurled even at rest.
  const windX = backX * 48 - 18;
  const windY = backY * 48 + 26;

  for (let i = 1; i < tail.length; i++) {
    const prev = tail[i - 1];
    const curr = tail[i];
    const t = i / TAIL_SEGMENTS;
    const flutter = Math.sin(timeSec * FLUTTER_FREQ - i * 0.52) * FLUTTER_AMP * t;

    // Apply breeze + perpendicular flutter force before constraining segment length.
    curr.x += (windX + -backY * flutter * 2.2) * dt;
    curr.y += (windY + backX * flutter * 2.2) * dt;

    const dx = curr.x - prev.x;
    const dy = curr.y - prev.y;
    const dist = Math.hypot(dx, dy) || 1;
    curr.x = prev.x + (dx / dist) * SEGMENT_LEN;
    curr.y = prev.y + (dy / dist) * SEGMENT_LEN;
  }
}

function drawSkyDraftLines() {
  ctx.save();
  ctx.strokeStyle = 'rgba(20, 29, 41, 0.055)';
  ctx.lineWidth = 1;
  ctx.setLineDash([6, 10]);
  ctx.beginPath();
  ctx.arc(width * 0.68, height * 0.42, Math.min(width, height) * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawTail() {
  // Draw tapered segmented ribbon tail.
  for (let i = 1; i < tail.length; i++) {
    const a = tail[i - 1];
    const b = tail[i];
    const t = 1 - i / tail.length;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(20, 29, 41, 0.78)' : 'rgba(217, 70, 38, 0.82)';
    ctx.lineWidth = 1.4 + t * 3.4;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // Draw crisp paper bows along alternating tail segments.
  const bowColors = ['#d94626', '#2157c7', '#e5a00d', '#141d29'];
  for (let i = 3; i < tail.length - 1; i += 3) {
    const prev = tail[i - 1];
    const curr = tail[i];
    const segAngle = Math.atan2(curr.y - prev.y, curr.x - prev.x);
    const scale = 1 - (i / tail.length) * 0.35;
    const color = bowColors[Math.floor(i / 3) % bowColors.length];

    ctx.save();
    ctx.translate(curr.x, curr.y);
    ctx.rotate(segAngle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-7 * scale, -8.5 * scale);
    ctx.lineTo(6 * scale, -5.5 * scale);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-7 * scale, 8.5 * scale);
    ctx.lineTo(6 * scale, 5.5 * scale);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, 2.2 * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#eff5fa';
    ctx.fill();
    ctx.restore();
  }
}

function drawKite() {
  ctx.save();
  ctx.translate(kiteX, kiteY);
  ctx.rotate(angle);

  // Soft shadow cast slightly below the kite.
  ctx.save();
  ctx.translate(4, 9);
  ctx.beginPath();
  ctx.moveTo(KITE_SIZE * 1.15, 0);
  ctx.lineTo(0, -KITE_SIZE * 0.78);
  ctx.lineTo(-KITE_SIZE * 0.92, 0);
  ctx.lineTo(0, KITE_SIZE * 0.78);
  ctx.closePath();
  ctx.fillStyle = 'rgba(20, 29, 41, 0.12)';
  ctx.fill();
  ctx.restore();

  // Four faceted paper quadrants (top/bottom vermilion & deep coral + cream & cobalt rear).
  const noseX = KITE_SIZE * 1.15;
  const tailX = -KITE_SIZE * 0.92;
  const wingY = KITE_SIZE * 0.78;

  // Front-top facet
  ctx.beginPath();
  ctx.moveTo(noseX, 0);
  ctx.lineTo(0, -wingY);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fillStyle = '#e54b2c';
  ctx.fill();

  // Front-bottom facet
  ctx.beginPath();
  ctx.moveTo(noseX, 0);
  ctx.lineTo(0, wingY);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fillStyle = '#c4371c';
  ctx.fill();

  // Rear-top facet
  ctx.beginPath();
  ctx.moveTo(tailX, 0);
  ctx.lineTo(0, -wingY);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fillStyle = '#f8fafc';
  ctx.fill();

  // Rear-bottom facet
  ctx.beginPath();
  ctx.moveTo(tailX, 0);
  ctx.lineTo(0, wingY);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fillStyle = '#2157c7';
  ctx.fill();

  // Crisp spar lines and outline.
  ctx.strokeStyle = '#141d29';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(noseX, 0);
  ctx.lineTo(0, -wingY);
  ctx.lineTo(tailX, 0);
  ctx.lineTo(0, wingY);
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(20, 29, 41, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(noseX, 0);
  ctx.lineTo(tailX, 0);
  ctx.moveTo(0, -wingY);
  ctx.lineTo(0, wingY);
  ctx.stroke();

  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, width, height);
  drawSkyDraftLines();
  drawTail();
  drawKite();

  const deg = Math.round((angle * 180) / Math.PI);
  const sign = deg >= 0 ? '+' : '-';
  headingEl.textContent = `${sign}${String(Math.abs(deg)).padStart(3, '0')}°`;
}

new ResizeObserver(resize).observe(stage);
resize();

let prevTime = performance.now();
function frame(now) {
  const elapsed = Math.min(0.25, Math.max(0, (now - prevTime) / 1000));
  prevTime = now;
  let remaining = elapsed;
  let clock = now / 1000;
  while (remaining > 0.0001) {
    const sub = Math.min(0.016, remaining);
    step(sub, clock);
    remaining -= sub;
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
