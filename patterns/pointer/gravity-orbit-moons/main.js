/**
 * Gravity orbit moons.
 * Five distinct colored moons orbit the pointer along tilted elliptical paths that stretch
 * along the pointer's velocity vector as it moves, with short luminous phase trails and
 * subtle foreground/background depth cues.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MOONS = [
  { rx: 56, ry: 22, tilt: -0.42, speed: 2.35, phase: 0.4, r: 5.5, color: '#ff6b57' },
  { rx: 84, ry: 32, tilt: 0.32, speed: -1.75, phase: 2.1, r: 6.4, color: '#4de8ff' },
  { rx: 112, ry: 44, tilt: -0.78, speed: 1.38, phase: 4.0, r: 5.8, color: '#ffd166' },
  { rx: 142, ry: 52, tilt: 0.68, speed: -1.12, phase: 1.2, r: 6.8, color: '#c77dff' },
  { rx: 172, ry: 60, tilt: -0.18, speed: 0.92, phase: 5.3, r: 5.2, color: '#5ef2a6' },
];
const FOLLOW_SPEED = 7.4; // exponential tracking of gravity center toward pointer
const STRETCH_GAIN = 0.0014; // orbital elongation per px/s of pointer speed
const MAX_STRETCH = 0.92; // max added eccentricity factor (1.0 -> 1.92x)
const STRETCH_DECAY = 2.1; // relaxation speed back to resting ellipse proportions
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const stretchEl = document.querySelector('[data-stretch]');
const wellEl = document.querySelector('[data-well]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let centerX = 0;
let centerY = 0;
let targetX = 0;
let targetY = 0;
let hasMoved = false;

let stretchAmount = 0;
let motionAngle = -0.35;

// Static background starfield generated once deterministically.
const stars = [];
let seed = 4201;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}
for (let i = 0; i < 85; i++) {
  stars.push({
    nx: rand(),
    ny: rand(),
    r: 0.6 + rand() * 1.25,
    a: 0.16 + rand() * 0.42,
  });
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  if (!hasMoved) {
    targetX = width * 0.68;
    targetY = height * 0.48;
    centerX = targetX;
    centerY = targetY;
  }
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  targetX = event.clientX - rect.left;
  targetY = event.clientY - rect.top;
  hasMoved = true;
});

function moonPosition(moon, theta, stretchScale, unit) {
  const rx = moon.rx * unit * stretchScale;
  const ry = moon.ry * unit * (1 - (stretchScale - 1) * 0.18);
  const lx = Math.cos(theta) * rx;
  const ly = Math.sin(theta) * ry;

  // Blend the moon's natural inclination slightly toward the current motion vector while stretched.
  const blend = Math.min(0.45, (stretchScale - 1) * 0.5);
  const effectiveTilt = moon.tilt * (1 - blend) + motionAngle * blend;
  const cosT = Math.cos(effectiveTilt);
  const sinT = Math.sin(effectiveTilt);

  return {
    x: centerX + lx * cosT - ly * sinT,
    y: centerY + lx * sinT + ly * cosT,
    depth: Math.sin(theta), // -1 = far side, +1 = near side
    rx,
    ry,
    tilt: effectiveTilt,
  };
}

function render(timeSec) {
  ctx.clearRect(0, 0, width, height);
  const unit = Math.max(0.7, Math.min(1.15, Math.min(width / 1280, height / 720)));
  const stretchScale = 1 + stretchAmount;

  // Subtle ambient starfield.
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    ctx.fillStyle = `rgba(218, 224, 255, ${s.a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s.nx * width, s.ny * height, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw all five tilted elliptical orbit tracks first.
  const evaluated = MOONS.map((moon) => {
    const theta = moon.phase + timeSec * moon.speed;
    const pos = moonPosition(moon, theta, stretchScale, unit);

    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(pos.tilt);
    ctx.beginPath();
    ctx.ellipse(0, 0, pos.rx, pos.ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(215, 225, 255, 0.15)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    return { moon, theta, pos };
  });

  // Back-side moons (depth < 0) drawn before the central gravity core.
  const drawMoon = ({ moon, theta, pos }) => {
    // Short luminous arc trail behind the moon.
    const trailSteps = 10;
    const dir = Math.sign(moon.speed);
    ctx.save();
    ctx.lineCap = 'round';
    for (let s = 1; s <= trailSteps; s++) {
      const a0 = theta - dir * (s - 1) * 0.085;
      const a1 = theta - dir * s * 0.085;
      const p0 = moonPosition(moon, a0, stretchScale, unit);
      const p1 = moonPosition(moon, a1, stretchScale, unit);
      const fade = 1 - s / (trailSteps + 1);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.strokeStyle = moon.color;
      ctx.globalAlpha = fade * (0.45 + (pos.depth + 1) * 0.22);
      ctx.lineWidth = Math.max(1, moon.r * 0.65 * fade);
      ctx.stroke();
    }
    ctx.restore();

    const radius = moon.r * unit * (0.82 + (pos.depth + 1) * 0.18);
    // Soft outer halo.
    ctx.save();
    ctx.globalAlpha = 0.26;
    ctx.fillStyle = moon.color;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius * 2.4, 0, Math.PI * 2);
    ctx.fill();

    // Crisp moon sphere + highlight dot.
    ctx.globalAlpha = 0.72 + (pos.depth + 1) * 0.14;
    ctx.fillStyle = moon.color;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(pos.x - radius * 0.28, pos.y - radius * 0.28, radius * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  evaluated.filter((m) => m.pos.depth < 0).forEach(drawMoon);

  // Central pointer gravity well nucleus.
  ctx.save();
  ctx.beginPath();
  ctx.arc(centerX, centerY, 16 * unit, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(138, 174, 255, 0.16)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(centerX, centerY, 7 * unit, 0, Math.PI * 2);
  ctx.fillStyle = '#eef4ff';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(centerX, centerY, 22 * unit, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(123, 232, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  // Front-side moons (depth >= 0) drawn over the gravity core.
  evaluated.filter((m) => m.pos.depth >= 0).forEach(drawMoon);

  stretchEl.textContent = `${stretchScale.toFixed(2)}×`;
  wellEl.textContent = `${(centerX / width).toFixed(2)} / ${(centerY / height).toFixed(2)}`;
}

new ResizeObserver(resize).observe(stage);
resize();

let prevTime = performance.now();
function frame(now) {
  const dt = Math.min(0.15, Math.max(0.001, (now - prevTime) / 1000));
  prevTime = now;

  const prevX = centerX;
  const prevY = centerY;
  const ease = 1 - Math.exp(-FOLLOW_SPEED * dt);
  centerX += (targetX - centerX) * ease;
  centerY += (targetY - centerY) * ease;

  const vx = (centerX - prevX) / dt;
  const vy = (centerY - prevY) / dt;
  const speed = Math.hypot(vx, vy);

  const desiredStretch = Math.min(MAX_STRETCH, speed * STRETCH_GAIN);
  if (desiredStretch > stretchAmount) {
    stretchAmount += (desiredStretch - stretchAmount) * Math.min(1, dt * 12);
  } else {
    stretchAmount *= Math.exp(-STRETCH_DECAY * dt);
  }

  if (speed > 24) {
    const targetAng = Math.atan2(vy, vx);
    let diff = (targetAng - motionAngle + Math.PI) % (Math.PI * 2);
    if (diff < 0) diff += Math.PI * 2;
    motionAngle += (diff - Math.PI) * Math.min(1, dt * 7);
  }

  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
