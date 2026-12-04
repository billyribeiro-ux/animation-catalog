/**
 * Venus flytrap proximity field. Each head idles with a slow sway, turns its face toward the
 * pointer, and raises an "awareness" while the pointer lingers inside its range — at full
 * awareness it snaps shut in a fraction of a second, holds while the pointer stays, and
 * reopens slowly once it drifts away. Canvas 2D: stems, lobes and cilia drawn per frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RANGE = 205;         // px: distance at which a head notices the pointer
const AROUSE_TIME = 0.45;  // seconds of lingering to reach full awareness
const AROUSE_SLOW = 1.6;   // arousal time while the pointer is still moving fast
const CALM_TIME = 2.4;     // seconds to forget once the pointer leaves
const REOPEN_SPEED = 1.05; // how fast a shut head relaxes open again (1/s)
const SNAP_SPEED = 22;     // how fast the lobes slam shut (1/s)
const TRACK_MAX = 0.55;    // radians a head can turn toward the pointer
const LOBE_OPEN = 0.52;    // radians each lobe swings at full open
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const awakeEl = document.querySelector('[data-awake]');
const shutEl = document.querySelector('[data-shut]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;

const heads = [];
const SLOTS = [0.08, 0.2, 0.31, 0.43, 0.55, 0.66, 0.78, 0.9];

function buildHeads() {
  heads.length = 0;
  SLOTS.forEach((u, i) => {
    const size = 0.88 + (((i * 37) % 10) / 10) * 0.55;
    heads.push({
      bx: W * u + (((i * 53) % 40) - 20),
      by: H * 0.78 + (((i * 29) % 26) - 13),
      size,
      stem: 112 + ((i * 71) % 70),
      phase: i * 1.7,
      restTilt: -0.14 + (((i * 13) % 10) / 10) * 0.28,
      hx: 0,
      hy: 0,
      track: 0,
      aware: 0,
      open: 1,
      shut: false,
      snapAt: -10,
    });
  });
}

function resize() {
  W = stage.clientWidth || 2;
  H = stage.clientHeight || 2;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildHeads();
}
new ResizeObserver(resize).observe(stage);
resize();

// --- Pointer ----------------------------------------------------------------------------------
let px = -1;
let py = -1;
let speed = 0;
let lastPX = 0;
let lastPY = 0;
let hasLast = false;

window.addEventListener('pointermove', (event) => {
  px = event.clientX;
  py = event.clientY;
});

// --- Simulation -------------------------------------------------------------------------------
const wrapAngle = (a) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

function update(now, dt) {
  // Pointer speed, smoothed, decides whether a hover counts as "lingering".
  if (px >= 0 && hasLast) {
    const inst = Math.hypot(px - lastPX, py - lastPY) / Math.max(dt, 0.001);
    speed += (inst - speed) * (1 - Math.exp(-dt * 6));
  }
  lastPX = px;
  lastPY = py;
  hasLast = px >= 0;
  const pointerIn = px >= 0;

  for (const h of heads) {
    const sway = Math.sin(now * 0.6 + h.phase);
    h.hx = h.bx + sway * 7;
    h.hy = h.by - h.stem * h.size + Math.sin(now * 0.9 + h.phase) * 3;

    // Turn toward the pointer, limited to a comfortable neck range.
    if (pointerIn) {
      const want = Math.atan2(py - h.hy, px - h.hx);
      const rest = -Math.PI / 2 + h.restTilt;
      const delta = wrapAngle(want - rest);
      const target = Math.max(-TRACK_MAX, Math.min(TRACK_MAX, delta));
      h.track += (target - h.track) * (1 - Math.exp(-dt * 6));
    } else {
      h.track += (0 - h.track) * (1 - Math.exp(-dt * 2));
    }

    // Awareness: rises while the pointer lingers in range, drains once it leaves.
    const dist = pointerIn ? Math.hypot(px - h.hx, py - h.hy) : Infinity;
    if (dist < RANGE) {
      const linger = speed < 260;
      h.aware += (dt / (linger ? AROUSE_TIME : AROUSE_TIME * AROUSE_SLOW));
    } else {
      h.aware -= dt / CALM_TIME;
    }
    h.aware = Math.max(0, Math.min(1, h.aware));

    if (!h.shut && h.aware >= 1) {
      h.shut = true;
      h.snapAt = now;
    } else if (h.shut && h.aware < 0.5) {
      h.shut = false;
    }
    const openTarget = h.shut ? 0 : 1;
    h.open += (openTarget - h.open) * (1 - Math.exp(-dt * (h.shut ? SNAP_SPEED : REOPEN_SPEED)));
  }
}

// --- Render -----------------------------------------------------------------------------------
function drawBed(now) {
  const top = H * 0.755;
  const hgt = H * 0.115;
  const left = W * 0.03;
  const wid = W * 0.94;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(left, top, wid, hgt, 14);
  ctx.fillStyle = '#463426';
  ctx.fill();
  ctx.strokeStyle = 'rgba(34, 24, 16, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.clip();
  // Soil speckle, deterministic per slot.
  let seed = 11;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  ctx.fillStyle = 'rgba(28, 20, 14, 0.55)';
  for (let i = 0; i < 260; i++) {
    ctx.fillRect(left + rand() * wid, top + rand() * hgt, 2, 2);
  }
  ctx.fillStyle = 'rgba(120, 96, 70, 0.4)';
  for (let i = 0; i < 26; i++) {
    ctx.beginPath();
    ctx.ellipse(left + rand() * wid, top + rand() * hgt, 5 + rand() * 7, 2 + rand() * 3, rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHead(h, now) {
  const s = h.size;
  const angle = -Math.PI / 2 + h.restTilt + h.track + Math.sin(now * 1.3 + h.phase) * 0.022;
  const shutJitter = now - h.snapAt < 0.35 ? Math.sin(now * 46) * 0.03 * (1 - (now - h.snapAt) / 0.35) : 0;

  // Shadow on the soil.
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = '#1d130b';
  ctx.beginPath();
  ctx.ellipse(h.bx + 6, h.by + 5, 16 * s, 5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Moss tuft at the base.
  ctx.fillStyle = 'rgba(92, 122, 69, 0.65)';
  ctx.beginPath();
  ctx.ellipse(h.bx, h.by + 2, 13 * s, 5 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Stem.
  ctx.strokeStyle = '#3f6b3a';
  ctx.lineWidth = 5 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(h.bx, h.by);
  ctx.quadraticCurveTo(
    h.bx + (h.hx - h.bx) * 0.25 + Math.sin(now * 0.6 + h.phase) * 12 * s,
    h.by - (h.by - h.hy) * 0.45,
    h.hx,
    h.hy
  );
  ctx.stroke();

  // Base leaves.
  ctx.fillStyle = '#4b7a44';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(h.bx, h.by);
    ctx.quadraticCurveTo(
      h.bx + side * 26 * s,
      h.by - 4 * s,
      h.bx + side * 34 * s,
      h.by + 3 * s
    );
    ctx.quadraticCurveTo(h.bx + side * 16 * s, h.by + 5 * s, h.bx, h.by + 3 * s);
    ctx.fill();
  }

  // Head.
  ctx.save();
  ctx.translate(h.hx, h.hy);
  ctx.rotate(angle + shutJitter);
  const L = 36 * s;
  const bulge = 13 * s;
  const open = h.open;

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.rotate(side * open * LOBE_OPEN);
    // Lobe body.
    const grad = ctx.createLinearGradient(0, 0, L, 0);
    grad.addColorStop(0, '#2f5a33');
    grad.addColorStop(1, '#3c7040');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(L * 0.3, side * bulge * 0.5, L * 0.65, side * bulge, L, side * bulge * 0.5);
    ctx.bezierCurveTo(L * 0.85, side * bulge * 0.12, L * 0.3, 0, 0, 0);
    ctx.fill();
    // Red inner face, strongest on aware heads.
    const blush = 0.22 + 0.78 * h.aware;
    ctx.globalAlpha = open * blush;
    ctx.fillStyle = '#c3442c';
    ctx.beginPath();
    ctx.moveTo(L * 0.08, side * 1.5);
    ctx.bezierCurveTo(L * 0.32, side * bulge * 0.3, L * 0.6, side * bulge * 0.62, L * 0.9, side * bulge * 0.34);
    ctx.bezierCurveTo(L * 0.72, side * bulge * 0.1, L * 0.3, side * 1, L * 0.08, side * 1.5);
    ctx.fill();
    ctx.globalAlpha = 1;
    // Cilia along the outer edge.
    ctx.strokeStyle = '#24471f';
    ctx.lineWidth = 1.6 * s;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const t = 0.18 + i * 0.14;
      const cx = L * t;
      const cy = side * bulge * (0.25 + t * 0.55);
      const nx = 0.35;
      const ny = side * 0.9;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + nx * 7 * s, cy + ny * 7 * s);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Snapped shut: a swollen lens with a red seam, still quivering from the snap.
  if (open < 0.3) {
    const pulse = now - h.snapAt < 0.5 ? 1 + Math.sin(now * 40) * 0.06 : 1;
    ctx.save();
    ctx.scale(1, pulse);
    ctx.fillStyle = '#3c7040';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(L * 0.5, -bulge * 0.95, L, 0);
    ctx.quadraticCurveTo(L * 0.5, bulge * 0.95, 0, 0);
    ctx.fill();
    ctx.strokeStyle = '#c3442c';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.lineTo(L * 0.95, 0);
    ctx.stroke();
    ctx.strokeStyle = '#24471f';
    ctx.lineWidth = 1.4 * s;
    for (let i = 0; i < 6; i++) {
      const t = 0.16 + i * 0.14;
      ctx.beginPath();
      ctx.moveTo(L * t, 0);
      ctx.lineTo(L * t + 4, (i % 2 ? 1 : -1) * 6 * s);
      ctx.stroke();
    }
    ctx.restore();
  } else {
    ctx.strokeStyle = 'rgba(232, 226, 200, 0.85)';
    ctx.lineWidth = 1 * s;
    for (const off of [-4, 0, 4]) {
      ctx.beginPath();
      ctx.moveTo(L * 0.28, off);
      ctx.lineTo(L * 0.62, off + 3);
      ctx.stroke();
    }
  }

  // Hinge node.
  ctx.fillStyle = '#2c5230';
  ctx.beginPath();
  ctx.arc(0, 0, 5.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Snap flash.
  const since = now - h.snapAt;
  if (since >= 0 && since < 0.3) {
    const t = since / 0.3;
    ctx.globalAlpha = (1 - t) * 0.5;
    ctx.strokeStyle = '#e8dcba';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(h.hx, h.hy, 14 * s + t * 26 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function render(now) {
  ctx.clearRect(0, 0, W, H);

  // Drifting pollen for ambient life.
  ctx.fillStyle = 'rgba(70, 84, 58, 1)';
  for (let i = 0; i < 9; i++) {
    const sx = ((i * 173) % 97) / 97;
    const sy = (((i * 61) % 89) / 89 + now * 0.012) % 1;
    ctx.globalAlpha = 0.1 + 0.06 * Math.sin(now * 0.8 + i * 2.2);
    ctx.beginPath();
    ctx.arc(sx * W, (1 - sy) * H * 0.82, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawBed(now);
  for (const h of heads) drawHead(h, now);

  let awake = 0;
  let shut = 0;
  for (const h of heads) {
    if (h.aware > 0.18) awake++;
    if (h.shut) shut++;
  }
  awakeEl.textContent = `${awake}/8`;
  shutEl.textContent = `${shut}/8`;
}

let lastFrame = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, (nowMs - lastFrame) / 1000);
  lastFrame = nowMs;
  update(now, dt);
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
