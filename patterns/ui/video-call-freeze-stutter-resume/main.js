/**
 * Video call freeze-stutter-resume. The speaker's feed is drawn on a canvas as a pure
 * function of the call clock: crisp while the bars are full, frozen mid-gesture and
 * smeared into displaced macroblocks when the bandwidth collapses, then recovering in
 * three stutter-jumps as the signal bars refill. The bars, the status text and the
 * frozen badge are all derived from the same clock, so the readouts always agree with
 * the drawing in any captured frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 6.8;          // seconds for one degrade-and-recover round
const CRISP_END = 1.3;     // crisp speaking until
const FREEZE_AT = 1.55;    // the pose freezes mid-gesture here
const SMEAR_RELEASE = 2.9; // the frozen smear lets go and the jumps start
const JUMPS = [2.9, 3.22, 3.54]; // stutter-jumps: the picture leaps forward each time
const CLEAN_AT = 3.8;      // the feed is fully crisp again by
const GESTURE_RATE = 0.9;  // speed of the speaker's gesture cycle while live
const BLOCK_PX = 26;       // macroblock size on screen
// ----------------------------------------------------------------------------------------------

const tile = document.querySelector('[data-tile]');
const canvas = document.querySelector('[data-feed]');
const ctx = canvas.getContext('2d');
const net = document.querySelector('[data-net]');
const barsEls = [...net.querySelectorAll('.bars i')];
const statusEl = document.querySelector('[data-status]');
const frozenEl = document.querySelector('[data-frozen]');
const elapsedEl = document.querySelector('[data-elapsed]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
const off = document.createElement('canvas');
const octx = off.getContext('2d');

function resize() {
  const box = tile.getBoundingClientRect();
  W = Math.max(2, Math.round(box.width));
  H = Math.max(2, Math.round(box.height));
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  off.width = Math.max(2, Math.round(W / 2));
  off.height = Math.max(2, Math.round(H / 2));
}
new ResizeObserver(resize).observe(tile);
resize();

const hash = (x, y, s) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

// The call state at time t: gesture phase, corruption amount, smear seed, bar level.
function stateAt(t) {
  const j1 = JUMPS[0];
  const j2 = JUMPS[1];
  const j3 = JUMPS[2];
  let phase;
  if (t < FREEZE_AT) phase = t * GESTURE_RATE;
  else if (t < j1) phase = FREEZE_AT * GESTURE_RATE;
  else if (t < j2) phase = (FREEZE_AT + 1.4) * GESTURE_RATE;
  else if (t < j3) phase = (FREEZE_AT + 2.8) * GESTURE_RATE;
  else phase = (FREEZE_AT + 4.2) * GESTURE_RATE + (t - (j3 + 0.16)) * GESTURE_RATE;

  let c;
  if (t < CRISP_END) c = 0;
  else if (t < SMEAR_RELEASE - 1.0) c = (t - CRISP_END) / 0.6; // ramps 1.3 -> 1.9
  else if (t < j1) c = 1;
  else if (t < j1 + 0.12) c = 0.08;
  else if (t < j2) c = 0.55;
  else if (t < j2 + 0.12) c = 0.08;
  else if (t < j3) c = 0.45;
  else if (t < j3 + 0.05) c = 0.1;
  else if (t < j3 + 0.13) c = 0.1 * (1 - (t - (j3 + 0.05)) / 0.08); // the last smear clears a beat before the third still
  else c = 0;

  const seed = t < j1 ? 1 : t < j2 ? 2 : 3;
  let level;
  if (t < 1.3) level = 4;
  else if (t < 1.5) level = 3;
  else if (t < 1.7) level = 2;
  else if (t < 3.2) level = 1;
  else if (t < 3.9) level = 2;
  else if (t < 4.6) level = 3;
  else level = 4;

  const frozen = t >= 1.45 && t < j1;
  return { phase, c, seed, level, frozen };
}

// The speaker and her room, drawn in CSS pixels at the given gesture phase.
function drawScene(c, w, h, phase) {
  const wall = c.createLinearGradient(0, 0, 0, h);
  wall.addColorStop(0, '#39414d');
  wall.addColorStop(1, '#272d38');
  c.fillStyle = wall;
  c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(255, 255, 255, 0.05)';
  c.beginPath();
  c.moveTo(w * 0.58, 0);
  c.lineTo(w * 0.72, 0);
  c.lineTo(w * 0.52, h);
  c.lineTo(w * 0.34, h);
  c.closePath();
  c.fill();

  // Bookshelf, left.
  c.fillStyle = '#1e242e';
  for (const sy of [0.2, 0.42, 0.64]) {
    c.fillRect(0, h * sy, w * 0.2, Math.max(3, h * 0.014));
  }
  const spines = ['#54465e', '#3e4a56', '#6a5140', '#44543e', '#5d4a4a', '#365045', '#514238'];
  for (let i = 0; i < 16; i++) {
    const col = i % 8;
    const row = Math.floor(i / 8);
    const sw = w * 0.018;
    const sh = h * (0.09 + hash(i, 3, 7) * 0.05);
    c.fillStyle = spines[i % spines.length];
    c.fillRect(w * 0.012 + col * (sw + 3), h * [0.2, 0.42, 0.64][row] - sh, sw, sh);
  }

  // Plant, right.
  c.fillStyle = '#4d3e30';
  c.beginPath();
  c.moveTo(w * 0.84, h * 0.68);
  c.lineTo(w * 0.94, h * 0.68);
  c.lineTo(w * 0.92, h * 0.82);
  c.lineTo(w * 0.86, h * 0.82);
  c.closePath();
  c.fill();
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.42;
    c.save();
    c.translate(w * 0.89, h * 0.68);
    c.rotate(a + Math.sin(phase * 0.7 + i) * 0.05);
    c.fillStyle = i % 2 === 0 ? '#3f5a44' : '#34503c';
    c.beginPath();
    c.ellipse(0, -h * 0.09, w * 0.028, h * 0.095, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  // Dana, framed from the waist up, gesturing with her right hand.
  const cx = w * 0.5;
  const bob = Math.sin(phase * 2.1) * h * 0.008;
  const headR = h * 0.115;
  const headX = cx;
  const headY = h * 0.33 + bob;
  const shY = h * 0.52 + bob;
  c.fillStyle = '#46503f';
  c.beginPath();
  c.roundRect(cx - w * 0.21, shY, w * 0.42, h * 0.62, [w * 0.05, w * 0.05, 0, 0]);
  c.fill();
  c.fillStyle = '#d8a077';
  c.fillRect(cx - h * 0.045, headY + headR * 0.75, h * 0.09, h * 0.07);
  c.beginPath();
  c.arc(headX, headY, headR, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#3a2e26';
  c.beginPath();
  c.arc(headX, headY - headR * 0.12, headR * 1.04, Math.PI * 1.05, Math.PI * 1.95);
  c.fill();
  // Glasses and face.
  c.strokeStyle = '#20262e';
  c.lineWidth = Math.max(2, h * 0.006);
  for (const side of [-1, 1]) {
    c.beginPath();
    c.arc(headX + side * headR * 0.36, headY - headR * 0.02, headR * 0.26, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = '#20262e';
    c.beginPath();
    c.arc(headX + side * headR * 0.36, headY - headR * 0.02, headR * 0.075, 0, Math.PI * 2);
    c.fill();
  }
  c.beginPath();
  c.moveTo(headX - headR * 0.1, headY - headR * 0.02);
  c.lineTo(headX + headR * 0.1, headY - headR * 0.02);
  c.stroke();
  const talk = 0.4 + 0.6 * Math.abs(Math.sin(phase * 4.5));
  c.fillStyle = '#7c4636';
  c.beginPath();
  c.ellipse(headX, headY + headR * 0.45, headR * 0.16, headR * 0.09 * talk, 0, 0, Math.PI * 2);
  c.fill();

  // Resting left arm.
  const sweater = '#3a4236';
  c.lineCap = 'round';
  c.strokeStyle = sweater;
  c.lineWidth = h * 0.055;
  c.beginPath();
  c.moveTo(cx - w * 0.185, shY + h * 0.03);
  c.lineTo(cx - w * 0.21, shY + h * 0.17);
  c.lineTo(cx - w * 0.12, shY + h * 0.23);
  c.stroke();

  // Gesturing right arm: two segments and an open hand.
  const armA = -0.25 + 1.45 * (0.5 + 0.5 * Math.sin(phase));
  const rsX = cx + w * 0.185;
  const rsY = shY + h * 0.025;
  const l1 = h * 0.155;
  const l2 = h * 0.14;
  const elbowX = rsX + Math.sin(armA) * l1;
  const elbowY = rsY + Math.cos(armA) * l1;
  const foreA = armA * 0.5 + 0.55;
  const handX = elbowX + Math.sin(foreA) * l2;
  const handY = elbowY - Math.cos(foreA) * l2;
  c.strokeStyle = sweater;
  c.lineWidth = h * 0.055;
  c.beginPath();
  c.moveTo(rsX, rsY);
  c.lineTo(elbowX, elbowY);
  c.stroke();
  c.lineWidth = h * 0.047;
  c.beginPath();
  c.moveTo(elbowX, elbowY);
  c.lineTo(handX, handY);
  c.stroke();
  c.fillStyle = '#d8a077';
  c.beginPath();
  c.arc(handX, handY, h * 0.028, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#d8a077';
  c.lineWidth = Math.max(4, h * 0.011);
  for (const fan of [-0.5, 0, 0.5]) {
    c.beginPath();
    c.moveTo(handX, handY);
    c.lineTo(handX + Math.sin(foreA + fan) * h * 0.045, handY - Math.cos(foreA + fan) * h * 0.045);
    c.stroke();
  }
}

function renderClean(phase) {
  octx.setTransform(0.5, 0, 0, 0.5, 0, 0);
  octx.clearRect(0, 0, W, H);
  drawScene(octx, W, H, phase);
}

function render(t) {
  const { phase, c, seed } = stateAt(t);
  renderClean(phase);
  ctx.imageSmoothingEnabled = true;
  ctx.clearRect(0, 0, W, H);
  if (c <= 0.015) {
    ctx.drawImage(off, 0, 0, W, H);
    return;
  }
  ctx.imageSmoothingEnabled = false;
  const bs = Math.max(16, Math.round((BLOCK_PX * Math.min(W / 900, 1.3))));
  const sb = bs / 2;
  const cols = Math.ceil(W / bs);
  const rows = Math.ceil(H / bs);
  const sw = off.width;
  const sh = off.height;
  for (let by = 0; by < rows; by++) {
    for (let bx = 0; bx < cols; bx++) {
      const r = hash(bx, by, seed);
      const sx = Math.min(sw - sb, Math.max(0, bx * sb));
      const sy = Math.min(sh - sb, Math.max(0, by * sb));
      const dx = bx * bs;
      const dy = by * bs;
      if (r < c * 0.42) {
        // Displaced block, lifted from a neighbouring row of the frame.
        const ox = Math.round((hash(bx, by, seed + 11) - 0.5) * 7) * sb;
        const oy = Math.round((hash(bx, by, seed + 5) - 0.5) * 3) * sb;
        ctx.drawImage(off, Math.min(sw - sb, Math.max(0, sx + ox)), Math.min(sh - sb, Math.max(0, sy + oy)), sb, sb, dx, dy, bs, bs);
      } else if (r < c * 0.72) {
        // Smeared block: a thin slice stretched across two cells.
        ctx.drawImage(off, sx, Math.min(sh - 4, sy + sb * 0.35), Math.max(3, sb * 0.22), Math.max(3, sb * 0.3), dx, dy, bs * 2, bs);
      } else {
        ctx.drawImage(off, sx, sy, sb, sb, dx, dy, bs, bs);
      }
    }
  }
  ctx.fillStyle = `rgba(112, 126, 142, ${0.1 * c})`;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = `rgba(6, 8, 12, ${0.55 * Math.min(1, c * 1.4)})`;
  for (let y = 0; y < rows; y += 3) {
    ctx.fillRect(0, y * bs + bs - 1, W, 1);
  }
  ctx.imageSmoothingEnabled = true;
}

const statusFor = (level, frozen) => {
  if (frozen) return 'Poor · 0.4 Mbps';
  if (level >= 4) return 'Excellent · 4.8 Mbps';
  if (level === 3) return 'Fair · 2.6 Mbps';
  return 'Reconnecting · 1.2 Mbps';
};

function updateChrome(t) {
  const { level, frozen } = stateAt(t);
  net.dataset.level = String(level);
  barsEls.forEach((bar, i) => bar.classList.toggle('lit', i < level));
  const next = statusFor(level, frozen);
  if (statusEl.textContent !== next) statusEl.textContent = next;
  frozenEl.classList.toggle('show', frozen);
  const total = 14 * 60 + 22 + Math.floor(t);
  const mm = String(Math.floor(total / 60) % 60).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  elapsedEl.textContent = `00:${mm}:${ss}`;
}

let t0 = performance.now();

function frame(nowMs) {
  const t = ((nowMs - t0) / 1000 + LOOP) % LOOP;
  render(t);
  updateChrome(t);
  // The round closes on a brief dim, then the call comes back crisp.
  if (t > 6.2) {
    ctx.fillStyle = `rgba(8, 10, 14, ${Math.min(1, (t - 6.2) / 0.5)})`;
    ctx.fillRect(0, 0, W, H);
  }
  requestAnimationFrame(frame);
}

async function start() {
  try {
    await document.fonts.ready;
  } catch (err) {
    /* keep going with fallback metrics */
  }
  t0 = performance.now();
  render(0.2);
  updateChrome(0.2);
  requestAnimationFrame(frame);
}
start();
