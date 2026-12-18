/**
 * Tug of war rope. The pointer's height in the pit is your side's effort: hold it low and your
 * team heaves the taut rope toward your line while heels furrow the mud; past your line the
 * rope yanks into the mud pit and stays. Raise the pointer and the rivals take rope back.
 * A click resets the bout.
 */

// --- Tunables ---------------------------------------------------------------------------------
const EFFORT_MIN = 0.2;   // pointer height where heaving starts (fraction of the pit)
const EFFORT_SPAN = 0.7;  // pointer height that reaches full effort
const FOLLOW = 6;         // how fast the pull follows the pointer's height
const VICTORY_AT = 0.6;   // pull that carries the flag over your line
const YANK_MS = 520;      // duration of the victory yank
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const tensionEl = document.querySelector('[data-tension]');
const statusEl = document.querySelector('[data-status]');

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutCubic = (t) => 1 - (1 - t) ** 3;

let W = 1;
let H = 1;
let DPR = 1;

function resize() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

const S = {
  pull: 0,
  inside: false,
  px: -1,
  py: -1,
  victory: false,
  yankAt: 0,
};

window.addEventListener('pointermove', (e) => {
  S.px = e.clientX;
  S.py = e.clientY;
  S.inside = true;
});

window.addEventListener('pointerdown', () => {
  if (S.victory) {
    S.victory = false;
    S.pull = 0;
    S.gesture = 0;
  }
});

new ResizeObserver(resize).observe(stage);
resize();

let prev = performance.now();
let lastTension = '';
let lastStatus = '';

function syncPanel() {
  const t = String(Math.round((S.victory ? 1 : S.pull) * 100)).padStart(3, '0');
  if (t !== lastTension) {
    lastTension = t;
    tensionEl.textContent = t;
  }
  const status = S.victory
    ? 'Line taken — your side'
    : S.pull > 0.12
      ? 'Your side is taking it'
      : 'Even — level rope';
  if (status !== lastStatus) {
    lastStatus = status;
    statusEl.textContent = status;
    statusEl.classList.toggle('taken', S.victory);
  }
}

function figure(x, groundY, u, lean, jersey, armTo) {
  ctx.save();
  ctx.translate(x, groundY);
  ctx.rotate(lean);
  ctx.strokeStyle = '#241d12';
  ctx.lineWidth = 9 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-5 * u, -62 * u);
  ctx.lineTo(-28 * u, 0);
  ctx.moveTo(5 * u, -62 * u);
  ctx.lineTo(30 * u, 0);
  ctx.stroke();
  ctx.strokeStyle = jersey;
  ctx.lineWidth = 27 * u;
  ctx.beginPath();
  ctx.moveTo(0, -64 * u);
  ctx.lineTo(2 * u, -104 * u);
  ctx.stroke();
  ctx.fillStyle = '#c99e76';
  ctx.beginPath();
  ctx.arc(3 * u, -120 * u, 11 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const sx = x + Math.sin(lean) * 104 * u;
  const sy = groundY - Math.cos(lean) * 104 * u;
  ctx.strokeStyle = jersey;
  ctx.lineWidth = 8 * u;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(armTo[0], armTo[1]);
  ctx.stroke();
}

function draw(now) {
  const u = H / 720;
  const ropeY = H * 0.575;
  const leftX = W * 0.215;
  const rightX = W * 0.785;
  const pitX = W * 0.185;
  const pitY = H * 0.775;
  const p = S.victory ? 1 : S.pull;
  const e = S.victory ? easeOutCubic(clamp((now - S.yankAt) / YANK_MS, 0, 1)) : 0;

  // Sky and field.
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.52);
  sky.addColorStop(0, '#161d12');
  sky.addColorStop(1, '#2c3722');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H * 0.52);
  ctx.fillStyle = 'rgba(224, 164, 88, 0.1)';
  ctx.beginPath();
  ctx.arc(W * 0.78, H * 0.3, 64 * u, 0, Math.PI * 2);
  ctx.fill();
  const field = ctx.createLinearGradient(0, H * 0.5, 0, H);
  field.addColorStop(0, '#3d3524');
  field.addColorStop(1, '#221d12');
  ctx.fillStyle = field;
  ctx.fillRect(0, H * 0.5, W, H * 0.5);
  ctx.fillStyle = 'rgba(16, 13, 7, 0.45)';
  for (let i = 0; i < 5; i++) ctx.fillRect(0, H * (0.58 + i * 0.08), W, 1);

  // The mud pit.
  ctx.beginPath();
  ctx.ellipse(pitX, pitY, W * 0.07, H * 0.038, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#120e07';
  ctx.fill();
  ctx.strokeStyle = 'rgba(224, 164, 88, 0.3)';
  ctx.lineWidth = 2 * u;
  ctx.stroke();

  // The defended lines: small stakes at each team's mark.
  const stake = (x, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 3 * u;
    ctx.beginPath();
    ctx.moveTo(x, H * 0.72);
    ctx.lineTo(x, H * 0.72 - 30 * u);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, H * 0.72 - 30 * u);
    ctx.lineTo(x + 16 * u, H * 0.72 - 25 * u);
    ctx.lineTo(x, H * 0.72 - 20 * u);
    ctx.closePath();
    ctx.fill();
  };
  stake(W * 0.26, '#e0a458');
  stake(W * 0.74, '#5b7896');

  // Furrows grow behind both teams' heels with the pull.
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(12, 10, 5, 0.85)';
  for (let k = 0; k < 5; k++) {
    const len = (10 + 26 * p) * (1 - k * 0.13) * u;
    ctx.lineWidth = (5 - k * 0.6) * u;
    ctx.beginPath();
    ctx.moveTo(W * 0.205 + k * 13 * u, H * 0.728 + k * 3 * u);
    ctx.lineTo(W * 0.205 + (k * 13 + 12) * u + len, H * 0.728 + k * 3 * u + 1.5);
    ctx.moveTo(W * 0.795 - k * 13 * u, H * 0.728 + k * 3 * u);
    ctx.lineTo(W * 0.795 - (k * 13 + 12) * u - len, H * 0.728 + k * 3 * u + 1.5);
    ctx.stroke();
  }

  // Teams. Yours leans back into the pull; the rivals tumble forward as they lose it.
  const ground = H * 0.715;
  const yourLean = -(0.1 + 0.32 * p) - (S.victory ? 0.24 * e : 0);
  const rivalLean = 0.1 - 0.62 * p;
  for (let i = 3; i >= 0; i--) {
    figure(W * 0.215 - 16 * u - i * 52 * u, ground, u, yourLean, '#b34f2a', [
      W * 0.215 + i * 6 * u,
      ropeY + 2,
    ]);
  }
  for (let i = 3; i >= 0; i--) {
    figure(W * 0.785 + 16 * u + i * 52 * u, ground, u, rivalLean, '#3d5a78', [
      W * 0.785 - i * 6 * u,
      ropeY + 2,
    ]);
  }

  // The rope: its midpoint crawls toward your line, then yanks down into the pit.
  const midFreeX = W * (0.5 - 0.26 * p);
  const midX = S.victory ? lerp(midFreeX, pitX, e) : midFreeX;
  const midY = S.victory ? lerp(ropeY, pitY + 8 * u, e) : ropeY;
  const sag = H * lerp(0.07, 0.02, p) * (1 - e * 0.6);
  ctx.strokeStyle = '#cdb787';
  ctx.lineWidth = 4.5 * u;
  ctx.beginPath();
  ctx.moveTo(leftX, ropeY);
  ctx.quadraticCurveTo((leftX + midX) / 2, Math.max(ropeY, midY) + sag, midX, midY);
  ctx.quadraticCurveTo((rightX + midX) / 2, Math.max(ropeY, midY) + sag, rightX, ropeY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(60, 46, 22, 0.55)';
  ctx.lineWidth = 1.6 * u;
  ctx.beginPath();
  ctx.moveTo(leftX, ropeY + 3 * u);
  ctx.quadraticCurveTo((leftX + midX) / 2, Math.max(ropeY, midY) + sag + 3 * u, midX, midY + 2 * u);
  ctx.quadraticCurveTo((rightX + midX) / 2, Math.max(ropeY, midY) + sag + 3 * u, rightX, ropeY + 3 * u);
  ctx.stroke();

  // The center flag rides the rope's midpoint.
  const poleTop = midY - 46 * u;
  ctx.strokeStyle = '#d9e0c8';
  ctx.lineWidth = 2.5 * u;
  ctx.beginPath();
  ctx.moveTo(midX, midY);
  ctx.lineTo(midX, poleTop);
  ctx.stroke();
  const droop = S.victory ? 10 * u * e : 0;
  const reach = (16 + 26 * p) * u * (1 - e * 0.5);
  ctx.fillStyle = '#e0a458';
  ctx.beginPath();
  ctx.moveTo(midX, poleTop);
  ctx.lineTo(midX - reach, poleTop + 6.5 * u + droop);
  ctx.lineTo(midX, poleTop + 13 * u + droop * 1.6);
  ctx.closePath();
  ctx.fill();

  // Mud droplets fly while the yank is in flight.
  const yt = (now - S.yankAt) / 1000;
  if (S.victory && yt < 0.55) {
    ctx.fillStyle = '#1a140a';
    for (let k = 0; k < 7; k++) {
      const tt = yt - 0.04 - k * 0.03;
      if (tt > 0 && tt < 0.5) {
        ctx.globalAlpha = clamp(1 - tt * 2, 0, 1);
        ctx.beginPath();
        ctx.arc(pitX + (k - 3) * 42 * u * tt, pitY - 90 * u * tt + 260 * u * tt * tt, 4 * u, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  // Pointer marker.
  if (S.inside) {
    ctx.strokeStyle = 'rgba(239, 243, 226, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(S.px, S.py, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(239, 243, 226, 0.8)';
    ctx.beginPath();
    ctx.arc(S.px, S.py, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;

  // Effort is positional: the lower the pointer is held in the pit, the harder your side heaves.
  let effort = 0;
  if (S.inside) effort = clamp((S.py / H - EFFORT_MIN) / EFFORT_SPAN, 0, 1);
  if (!S.victory) {
    S.pull += (effort - S.pull) * (1 - Math.exp(-dt * FOLLOW));
    S.pull = clamp(S.pull, 0, 1);
    if (S.pull >= VICTORY_AT) {
      S.victory = true;
      S.yankAt = now;
    }
  }

  syncPanel();
  draw(now);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
