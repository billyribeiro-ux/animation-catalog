/**
 * Ghost Echo Circles Trail.
 * Stamps concentric circle echoes at regular distance intervals along the interpolated
 * pointer path. Each echo expands and fades smoothly over its wall-clock lifetime, linked
 * by a delicate spine curve and led by a damped concentric reticle.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ECHO_SPACING = 24; // distance (px) between stamped ghost circle nodes
const LIFETIME = 2.8; // seconds each echo lingers while decaying
const BASE_RADIUS = 18; // initial outer radius (px) of each echo
const GROWTH = 34; // extra radius (px) gained over lifetime
const RINGS_PER_ECHO = 3; // concentric rings rendered per echo node
const FOLLOW_LERP = 0.22; // smooth follow speed of the leading reticle
const RING_COLOR = '237, 241, 247'; // chalk white RGB
const ACCENT_COLOR = '245, 185, 66'; // warm amber RGB
const COOL_COLOR = '96, 184, 255'; // blueprint blue RGB
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const coordsEl = document.querySelector('[data-coords]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let viewW = 1;
let viewH = 1;

const echoes = [];
const pointer = {
  active: false,
  targetX: 0,
  targetY: 0,
  x: 0,
  y: 0,
  lastStampX: 0,
  lastStampY: 0,
  lastEventTime: 0,
  distCarry: 0,
};

function resize() {
  viewW = Math.max(1, stage.clientWidth);
  viewH = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(viewW * DPR);
  canvas.height = Math.round(viewH * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function addEcho(x, y, born, speedNorm) {
  echoes.push({
    x,
    y,
    born,
    radiusBoost: speedNorm * 16,
    angle: Math.atan2(y - pointer.lastStampY, x - pointer.lastStampX),
  });
  if (echoes.length > 90) echoes.shift();
}

function onPointerMove(e) {
  const rect = stage.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const now = performance.now() / 1000;

  if (!pointer.active) {
    pointer.active = true;
    pointer.x = x;
    pointer.y = y;
    pointer.targetX = x;
    pointer.targetY = y;
    pointer.lastStampX = x;
    pointer.lastStampY = y;
    pointer.lastEventTime = now;
    addEcho(x, y, now, 0.25);
    return;
  }

  const dx = x - pointer.targetX;
  const dy = y - pointer.targetY;
  const dist = Math.hypot(dx, dy);
  const dt = Math.max(0.008, now - pointer.lastEventTime);
  const speedNorm = Math.min(1, dist / dt / 1400);

  // Stamp evenly spaced echoes along the move vector even on coarse pointer jumps.
  let remaining = dist;
  let curX = pointer.targetX;
  let curY = pointer.targetY;
  const ux = dist > 0 ? dx / dist : 0;
  const uy = dist > 0 ? dy / dist : 0;
  let traveled = 0;

  while (pointer.distCarry + remaining >= ECHO_SPACING) {
    const step = ECHO_SPACING - pointer.distCarry;
    curX += ux * step;
    curY += uy * step;
    traveled += step;
    remaining -= step;
    pointer.distCarry = 0;
    const t = dist > 0 ? traveled / dist : 1;
    const sampleTime = pointer.lastEventTime + (now - pointer.lastEventTime) * t;
    addEcho(curX, curY, sampleTime, speedNorm);
    pointer.lastStampX = curX;
    pointer.lastStampY = curY;
  }
  pointer.distCarry += remaining;

  pointer.targetX = x;
  pointer.targetY = y;
  pointer.lastEventTime = now;
}

window.addEventListener('pointermove', onPointerMove, { passive: true });
new ResizeObserver(resize).observe(stage);
resize();

let prevTime = performance.now() / 1000;

function render(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.1, Math.max(0.001, now - prevTime));
  prevTime = now;

  ctx.clearRect(0, 0, viewW, viewH);

  // Prune expired echoes by wall-clock time.
  while (echoes.length && now - echoes[0].born > LIFETIME) {
    echoes.shift();
  }

  // Connecting trajectory spine between active echoes.
  if (echoes.length > 1) {
    ctx.beginPath();
    ctx.moveTo(echoes[0].x, echoes[0].y);
    for (let i = 1; i < echoes.length; i++) {
      ctx.lineTo(echoes[i].x, echoes[i].y);
    }
    ctx.strokeStyle = `rgba(${COOL_COLOR}, 0.2)`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Draw decaying concentric ghost echoes from oldest to newest.
  for (let i = 0; i < echoes.length; i++) {
    const echo = echoes[i];
    const age = Math.min(1, (now - echo.born) / LIFETIME);
    const eased = 1 - Math.pow(1 - age, 2.2);
    const fade = Math.pow(1 - age, 1.35);
    const outerR = BASE_RADIUS + echo.radiusBoost + eased * GROWTH;

    for (let rIdx = 0; rIdx < RINGS_PER_ECHO; rIdx++) {
      const ratio = 1 - rIdx * 0.28;
      const r = Math.max(3, outerR * ratio);
      const ringAlpha = fade * (rIdx === 0 ? 0.72 : rIdx === 1 ? 0.42 : 0.26);

      ctx.beginPath();
      if (rIdx === 1) {
        // Middle ring renders as an oriented open arc for directional clarity.
        ctx.arc(echo.x, echo.y, r, echo.angle - 1.4, echo.angle + 1.4);
        ctx.strokeStyle = `rgba(${ACCENT_COLOR}, ${(ringAlpha * 1.15).toFixed(3)})`;
      } else {
        ctx.arc(echo.x, echo.y, r, 0, Math.PI * 2);
        const col = rIdx === 0 ? RING_COLOR : COOL_COLOR;
        ctx.strokeStyle = `rgba(${col}, ${ringAlpha.toFixed(3)})`;
      }
      ctx.lineWidth = rIdx === 0 ? 1.45 - age * 0.65 : 1;
      ctx.stroke();
    }

    // Center registration dot.
    ctx.beginPath();
    ctx.arc(echo.x, echo.y, 1.8 * fade, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${ACCENT_COLOR}, ${(fade * 0.85).toFixed(3)})`;
    ctx.fill();
  }

  // Live spring-lagged concentric reticle around active pointer.
  if (pointer.active) {
    const follow = 1 - Math.pow(1 - FOLLOW_LERP, dt * 60);
    pointer.x += (pointer.targetX - pointer.x) * follow;
    pointer.y += (pointer.targetY - pointer.y) * follow;

    const pulse = (now * 0.75) % 1;
    const rippleR = 14 + pulse * 40;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, rippleR, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(${ACCENT_COLOR}, ${((1 - pulse) * 0.55).toFixed(3)})`;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 16, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(${RING_COLOR}, 0.9)`;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${ACCENT_COLOR}, 1)`;
    ctx.fill();

    countEl.textContent = String(echoes.length).padStart(2, '0');
    coordsEl.textContent = `${Math.round(pointer.x)} · ${Math.round(pointer.y)}`;
  }

  requestAnimationFrame(render);
}

requestAnimationFrame(render);
