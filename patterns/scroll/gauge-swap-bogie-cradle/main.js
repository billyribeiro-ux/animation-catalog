/**
 * Break-of-gauge bogie swap.
 *
 * A fixed full-viewport canvas draws the pit in flat elevation and the scroll works the
 * swap as one clockwork sequence: the carriage stands jacked on screw cradles, the worn
 * bogies roll out clear to the left while the broad-gauge bogie waits at the right, then
 * the new pair rolls under and the body is lowered onto it, cradles sinking into the pit.
 * Every position is a pure function of scroll progress, so the stops settle instantly and
 * the pit-status readout always agrees with the drawing.
 */

// --- Tunables ---
const TRACK_VH = 640;
const RAIL_Y = 560; // world y of the rail top
const PIT_L = 0.4; // pit mouth, fractions of the width
const PIT_R = 0.82;
const PIT_FLOOR = 648;
const RAISE = 240; // how far the carriage is jacked above its seated position, px
const OLD_ROLL = [0.1, 0.48]; // progress span in which the old bogies roll clear
const NEW_ROLL_A = [0.56, 0.84]; // first new bogie rolls under
const NEW_ROLL_B = [0.62, 0.92]; // second new bogie rolls in behind it
const LOWER = [0.55, 0.92]; // the body comes down onto the new pair
const CRADLE_SINK = [0.78, 1.0]; // cradles sink into the pit as it seats
const BOGIE_W = 190;
const UNDER_1 = 0.48; // bogie centres under the carriage, fractions of width
const UNDER_2 = 0.655;
const PARK_1 = 0.09; // where the old bogies park, clear of the pit
const PARK_2 = 0.246;
const WAIT_X = 0.91; // where the new bogie waits, right of the pit
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1280;
let H = 720;

function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(320, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
layout();
window.addEventListener('resize', layout);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (p, a, b) => clamp((p - a) / (b - a), 0, 1);

function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
}

const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

function stageLabel(p) {
  if (p < OLD_ROLL[0]) return 'STAGE 1/3 · JACKED ON CRADLES';
  // each label fits the readout's one line (29 characters at most), so none wraps
  if (p < OLD_ROLL[1]) return 'STAGE 2/3 · OLD PAIR ROLLING';
  if (p < NEW_ROLL_A[0]) return 'OLD PAIR CLEAR · NEW ONE DUE';
  if (p < LOWER[1]) return 'STAGE 3/3 · NEW PAIR ROLLING';
  return 'SEATED · READY FOR WIDE RAIL';
}

function draw(p) {
  backdrop();
  ground();

  const oldF = seg(p, OLD_ROLL[0], OLD_ROLL[1]);
  const bb = RAIL_Y - 100 - RAISE * (1 - seg(p, LOWER[0], LOWER[1]));
  const sink = seg(p, CRADLE_SINK[0], CRADLE_SINK[1]) * 340;

  // Cradles first, bogies in front of them, carriage last.
  cradle(W * 0.475, bb, sink);
  cradle(W * 0.745, bb, sink);

  const o1 = lerp(W * UNDER_1, W * PARK_1, oldF);
  const o2 = lerp(W * UNDER_2, W * PARK_2, oldF);
  bogie(o1, false, (W * (UNDER_1 - PARK_1)) * oldF);
  bogie(o2, false, (W * (UNDER_2 - PARK_2)) * oldF);
  // coupling chain between the old pair
  ctx.strokeStyle = '#3a352e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(o1 + BOGIE_W / 2 - 6, RAIL_Y - 34);
  ctx.quadraticCurveTo((o1 + o2) / 2, RAIL_Y - 16, o2 - BOGIE_W / 2 + 6, RAIL_Y - 34);
  ctx.stroke();

  const nA = seg(p, NEW_ROLL_A[0], NEW_ROLL_A[1]);
  const nB = seg(p, NEW_ROLL_B[0], NEW_ROLL_B[1]);
  bogie(lerp(W * WAIT_X, W * UNDER_1, nA), true, (W * (WAIT_X - UNDER_1)) * nA);
  bogie(lerp(W * (WAIT_X + 0.3), W * UNDER_2, nB), true, (W * (WAIT_X + 0.3 - UNDER_2)) * nB);

  carriage(bb);
  chevrons();

  function chevrons() {
    // painted on the ballast, pointing the way the old bogies went
    ctx.strokeStyle = 'rgba(232, 223, 200, 0.8)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let c = 0; c < 2; c++) {
      const cx = W * 0.155 - c * 30;
      ctx.moveTo(cx + 12, RAIL_Y + 24);
      ctx.lineTo(cx, RAIL_Y + 32);
      ctx.lineTo(cx + 12, RAIL_Y + 40);
    }
    ctx.stroke();
  }

  function backdrop() {
    ctx.fillStyle = '#cfc8b6';
    ctx.fillRect(0, 0, W, RAIL_Y + 8);
    ctx.strokeStyle = 'rgba(96, 89, 74, 0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = W * 0.12; x < W * 0.98; x += W * 0.16) {
      ctx.moveTo(x, 92);
      ctx.lineTo(x, RAIL_Y + 8);
    }
    ctx.stroke();
    // painted shed sign, above the waiting bogie's standing height
    ctx.fillStyle = 'rgba(74, 66, 52, 0.55)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '700 22px "Mona Sans", Inter, sans-serif';
    ctx.fillText('BREAK OF GAUGE', W * 0.905, 168);
    ctx.font = '500 13px Inter, sans-serif';
    ctx.fillText('SHED 2 · THROUGH TRACK', W * 0.905, 190);
    ctx.textAlign = 'left';
    // roof trusses
    ctx.strokeStyle = '#3d4450';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 26);
    ctx.lineTo(W, 26);
    ctx.moveTo(0, 84);
    ctx.lineTo(W, 84);
    ctx.stroke();
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let x = 0; x < W + 96; x += 96) {
      ctx.moveTo(x, 84);
      ctx.lineTo(x + 48, 26);
      ctx.lineTo(x + 96, 84);
    }
    ctx.stroke();
    // hanging lamps over the pit
    for (const fx of [0.5, 0.72]) {
      const lx = W * fx;
      ctx.strokeStyle = '#2e333b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(lx, 84);
      ctx.lineTo(lx, 126);
      ctx.stroke();
      const cone = ctx.createLinearGradient(0, 130, 0, RAIL_Y);
      cone.addColorStop(0, 'rgba(255, 214, 150, 0.17)');
      cone.addColorStop(1, 'rgba(255, 214, 150, 0.02)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(lx - 10, 130);
      ctx.lineTo(lx + 10, 130);
      ctx.lineTo(lx + 120, RAIL_Y);
      ctx.lineTo(lx - 120, RAIL_Y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd9a0';
      ctx.beginPath();
      ctx.arc(lx, 133, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function ground() {
    const pl = W * PIT_L;
    const pr = W * PIT_R;
    // pit recess
    ctx.fillStyle = '#23262b';
    ctx.fillRect(pl, RAIL_Y - 2, pr - pl, PIT_FLOOR - RAIL_Y + 44);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = pl + 20; x < pr - 14; x += 60) {
      ctx.moveTo(x, PIT_FLOOR - 8);
      ctx.lineTo(x + 30, PIT_FLOOR - 8);
    }
    ctx.stroke();
    // ballast and sleepers outside the pit
    ctx.fillStyle = '#8d8374';
    ctx.fillRect(0, RAIL_Y + 8, pl, 42);
    ctx.fillRect(pr, RAIL_Y + 8, W - pr, 42);
    ctx.fillStyle = '#6e6456';
    for (let x = 8; x < pl - 24; x += 44) ctx.fillRect(x, RAIL_Y + 12, 20, 12);
    for (let x = pr + 6; x < W - 22; x += 44) ctx.fillRect(x, RAIL_Y + 12, 20, 12);
    // pit lip
    ctx.fillStyle = '#4a4e55';
    ctx.fillRect(pl, PIT_FLOOR, pr - pl, 26);
    ctx.fillStyle = '#3b3f45';
    ctx.fillRect(pl, PIT_FLOOR, pr - pl, 7);
    ctx.fillStyle = 'rgba(232, 228, 216, 0.6)';
    ctx.font = '600 12px Inter, sans-serif';
    ctx.fillText('PIT 2', pl + 16, PIT_FLOOR + 18);
    // rails, continuous through the pit so every wheel sits on steel
    ctx.fillStyle = '#9aa1ab';
    ctx.fillRect(0, RAIL_Y, W, 7);
    ctx.fillStyle = '#dde1e7';
    ctx.fillRect(0, RAIL_Y, W, 2);
    // coping shoulders
    ctx.fillStyle = '#565b63';
    ctx.fillRect(pl - 10, RAIL_Y - 14, 10, 32);
    ctx.fillRect(pr, RAIL_Y - 14, 10, 32);
  }

  function cradle(cx, bodyBottom, sink) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, PIT_FLOOR);
    ctx.clip();
    const baseY = PIT_FLOOR - 6 + sink;
    const topY = bodyBottom + 2 + sink;
    ctx.strokeStyle = '#3a4049';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(cx - 60, baseY);
    ctx.lineTo(cx, topY);
    ctx.moveTo(cx + 60, baseY);
    ctx.lineTo(cx, topY);
    ctx.stroke();
    ctx.lineWidth = 4.5;
    const midY = (baseY + topY) / 2;
    ctx.beginPath();
    ctx.moveTo(cx - 44, midY - 24);
    ctx.lineTo(cx + 44, midY + 24);
    ctx.moveTo(cx + 44, midY - 24);
    ctx.lineTo(cx - 44, midY + 24);
    ctx.stroke();
    ctx.fillStyle = '#2e333b';
    ctx.fillRect(cx - 76, baseY - 8, 34, 14);
    ctx.fillRect(cx + 42, baseY - 8, 34, 14);
    // screw jack: thread shows while the body is high, closes as it seats
    ctx.strokeStyle = '#596373';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx, baseY - 8);
    ctx.lineTo(cx, topY - 8);
    ctx.stroke();
    ctx.strokeStyle = '#828e9e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let ty = baseY - 4; ty < topY - 14; ty += 9) {
      ctx.moveTo(cx - 7, ty);
      ctx.lineTo(cx + 7, ty + 5);
    }
    ctx.stroke();
    ctx.fillStyle = '#454c57';
    ctx.beginPath();
    ctx.roundRect(cx - 38, topY - 16, 76, 18, 6);
    ctx.fill();
    ctx.restore();
  }

  function bogie(cx, isNew, dist) {
    const r = isNew ? 34 : 30;
    const w = BOGIE_W;
    const x0 = cx - w / 2;
    const axY = RAIL_Y - r;
    const frameTop = axY - 62;
    ctx.fillStyle = isNew ? '#a4432c' : '#5f584d';
    ctx.fillRect(x0, frameTop, w, 32);
    ctx.fillStyle = isNew ? '#8a3722' : '#4e483f';
    ctx.fillRect(x0 + 14, frameTop + 32, w - 28, 16);
    const ax1 = cx - w * 0.3;
    const ax2 = cx + w * 0.3;
    for (const ax of [ax1, ax2]) {
      ctx.fillStyle = '#26292f';
      for (let s = 0; s < 4; s++) ctx.fillRect(ax - 15, frameTop + 6 + s * 5, 30, 3);
      ctx.fillStyle = '#33383f';
      ctx.fillRect(ax - 11, frameTop + 26, 22, 26);
    }
    // chalk mark on every wheel so the roll reads
    const ang = -dist / r;
    for (const ax of [ax1, ax2]) {
      ctx.fillStyle = '#22252b';
      ctx.beginPath();
      ctx.arc(ax, axY, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isNew ? '#7e3421' : '#575046';
      ctx.beginPath();
      ctx.arc(ax, axY, r * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d9d2c4';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(ax, axY);
      ctx.lineTo(ax + Math.cos(ang) * r * 0.88, axY + Math.sin(ang) * r * 0.88);
      ctx.stroke();
      ctx.fillStyle = '#d9d2c4';
      ctx.beginPath();
      ctx.arc(ax + Math.cos(ang) * r * 0.55, axY + Math.sin(ang) * r * 0.55, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function carriage(bodyBottom) {
    const x0 = W * 0.4;
    const x1 = W * 0.82;
    const bh = 175;
    const top = bodyBottom - bh;
    // underframe and buffers
    ctx.fillStyle = '#2b2f36';
    ctx.fillRect(x0 + 26, bodyBottom, x1 - x0 - 52, 20);
    ctx.fillStyle = '#33383f';
    ctx.fillRect(x0 - 26, bodyBottom + 24, 30, 12);
    ctx.fillRect(x1 - 4, bodyBottom + 24, 30, 12);
    ctx.fillStyle = '#99a0ad';
    ctx.fillRect(x0 - 31, bodyBottom + 20, 15, 20);
    ctx.fillRect(x1 + 14, bodyBottom + 20, 15, 20);
    // body shell and roof cap
    const bodyG = ctx.createLinearGradient(0, top, 0, bodyBottom);
    bodyG.addColorStop(0, '#3c6c5c');
    bodyG.addColorStop(1, '#2b5146');
    ctx.fillStyle = bodyG;
    ctx.beginPath();
    ctx.roundRect(x0, top, x1 - x0, bh - 10, [10, 10, 3, 3]);
    ctx.fill();
    ctx.fillStyle = '#22392f';
    ctx.beginPath();
    ctx.ellipse((x0 + x1) / 2, top + 2, (x1 - x0) / 2 + 10, 18, 0, Math.PI, 2 * Math.PI);
    ctx.fill();
    // windows
    for (let wi = 0; wi < 5; wi++) {
      const wx = x0 + 62 + (wi * ((x1 - x0) - 164)) / 4;
      ctx.fillStyle = '#1e3038';
      ctx.beginPath();
      ctx.roundRect(wx, top + 32, 54, 46, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(226, 240, 232, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx + 8, top + 70);
      ctx.lineTo(wx + 40, top + 40);
      ctx.stroke();
    }
    // doors
    ctx.fillStyle = '#274a40';
    ctx.fillRect(x0 + 8, top + 26, 44, bh - 44);
    ctx.fillRect(x1 - 52, top + 26, 44, bh - 44);
    ctx.strokeStyle = 'rgba(20, 30, 26, 0.6)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x0 + 14, top + 34, 32, 40);
    ctx.strokeRect(x1 - 46, top + 34, 32, 40);
    // livery stripe, number board, gauge plate
    ctx.fillStyle = '#e6dcc2';
    ctx.fillRect(x0, top + bh * 0.66, x1 - x0, 9);
    ctx.fillRect(736, top + 126, 92, 24);
    ctx.fillRect(560, top + 126, 130, 24);
    ctx.fillStyle = '#24251f';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 13px "Mona Sans", Inter, sans-serif';
    ctx.fillText('No. 1107', 782, top + 138);
    ctx.font = '600 11px "Mona Sans", Inter, sans-serif';
    ctx.fillText('1435 → 1668 MM', 625, top + 138);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
}

function frame() {
  const p = progress();
  if (frame.lastP === undefined || Math.abs(p - frame.lastP) > 0.0004) {
    draw(p);
    readout.textContent = stageLabel(p);
    fill.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    frame.lastP = p;
  }
  requestAnimationFrame(frame);
}
draw(0);
requestAnimationFrame(frame);
