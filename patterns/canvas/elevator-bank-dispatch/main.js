/**
 * Elevator bank dispatch. A scripted stream of hall calls lights floor lamps; the
 * nearest idle car claims each call, eases to the floor with accelerating and braking
 * speed, stands with doors open for a beat and a half, then returns to ready. The
 * building section is drawn like an architect's sheet: ink lines on paper.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FLOORS = 8;
const CAR_COUNT = 4;
const CAR_SPEED = 2.3;   // floors per second at top speed
const CAR_ACCEL = 3.4;   // floors per second squared
const DOOR_OPEN = 0.55;  // s to slide the doors open
const DOOR_HOLD = 1.5;   // s the doors stand open
const DOOR_CLOSE = 0.6;  // s to close again
const LOOP = 32;         // s before the call script repeats
const SCRIPT = [
  [0.2, 5], [1.6, 2], [3.4, 7], [5.2, 3], [7.4, 6], [9.2, 1], [11.2, 8], [13.4, 4],
  [16.2, 2], [18.4, 7], [20.6, 5], [23.2, 1], [25.6, 6], [28.2, 3],
];
// ---------------------------------------------------------------------------------------------

const PAPER = '#f2ecdf';
const INK = '#262620';
const FAINT = 'rgba(38, 38, 32, 0.45)';
const RED = '#b8432e';

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let left = 0;
let right = 0;
let top = 0;
let bottom = 0;
let floorH = 54;
let shaftW = 0;
let carWid = 0;
let carHgt = 0;
let lastNow = 0;

const cars = [];
const START = [1, 4, 6, 8];
for (let i = 0; i < CAR_COUNT; i++) cars.push({ y: START[i], target: START[i], state: 'idle', doorT: 0 });
const pending = [];
let spawnCursor = 0;
let prevTl = 0;
// One call is already waiting when the page opens, so the bank is alive on frame one.
pending.push({ floor: 4, claimed: -1 });

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  left = W * 0.46;
  right = W - 76;
  top = H * 0.24;
  floorH = Math.min(54, (H * 0.58) / FLOORS);
  bottom = top + floorH * FLOORS;
  shaftW = (right - left) / CAR_COUNT;
  carWid = shaftW * 0.62;
  carHgt = floorH * 0.62;
}

function update(dt, tl) {
  if (tl < prevTl) {
    pending.length = 0;
    spawnCursor = 0;
  }
  prevTl = tl;
  while (spawnCursor < SCRIPT.length && SCRIPT[spawnCursor][0] <= tl) {
    pending.push({ floor: SCRIPT[spawnCursor][1], claimed: -1 });
    spawnCursor++;
  }
  // Dispatch: the nearest idle car claims each unclaimed call.
  for (let c = 0; c < pending.length; c++) {
    const call = pending[c];
    if (call.claimed >= 0) continue;
    let best = -1;
    let bestDist = Infinity;
    for (let i = 0; i < CAR_COUNT; i++) {
      if (cars[i].state !== 'idle') continue;
      const d = Math.abs(cars[i].y - call.floor);
      if (d < bestDist) { bestDist = d; best = i; }
    }
    if (best >= 0) {
      call.claimed = best;
      cars[best].state = 'move';
      cars[best].target = call.floor;
    }
  }
  for (let i = 0; i < CAR_COUNT; i++) {
    const car = cars[i];
    if (car.state === 'move') {
      const dy = car.target - car.y;
      const dist = Math.abs(dy);
      if (dist < 0.02) {
        car.y = car.target;
        car.state = 'doors';
        car.doorT = 0;
      } else {
        // Accelerate from rest, brake into the landing: speed never overshoots.
        const v = Math.min(CAR_SPEED, Math.sqrt(2 * CAR_ACCEL * dist));
        car.y += Math.sign(dy) * v * dt;
      }
    } else if (car.state === 'doors') {
      car.doorT += dt;
      if (car.doorT >= DOOR_OPEN + DOOR_HOLD + DOOR_CLOSE) {
        for (let k = pending.length - 1; k >= 0; k--) {
          if (pending[k].claimed === i) pending.splice(k, 1);
        }
        car.state = 'idle';
      }
    }
  }
}

const doorOpen = (car) => {
  if (car.state !== 'doors') return 0;
  const d = car.doorT;
  if (d < DOOR_OPEN) {
    const e = d / DOOR_OPEN;
    return 1 - (1 - e) ** 2;
  }
  if (d < DOOR_OPEN + DOOR_HOLD) return 1;
  return Math.max(0, 1 - (d - DOOR_OPEN - DOOR_HOLD) / DOOR_CLOSE);
};

function isLit(f) {
  for (let k = 0; k < pending.length; k++) if (pending[k].floor === f) return true;
  return false;
}

function render(nowMs) {
  const t = nowMs / 1000;
  const dt = Math.min(0.08, (nowMs - lastNow) / 1000 || 0.016);
  lastNow = nowMs;
  update(dt, t % LOOP);

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  // Faint drafting grid
  ctx.strokeStyle = 'rgba(38, 38, 32, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 44; x < W; x += 44) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
  for (let y = 44; y < H; y += 44) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
  ctx.stroke();

  // Machine room band above the shafts
  ctx.fillStyle = 'rgba(38, 38, 32, 0.07)';
  ctx.fillRect(left, top - 26, right - left, 26);
  ctx.fillStyle = '#6e685a';
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('MACHINE ROOM', left + 10, top - 13);

  // Shaft walls and floor slabs (slabs stop at each shaft so cars pass through)
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i <= CAR_COUNT; i++) {
    const x = left + i * shaftW;
    ctx.moveTo(x, top - 26);
    ctx.lineTo(x, bottom);
  }
  ctx.moveTo(left, bottom);
  ctx.lineTo(right, bottom);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.strokeStyle = FAINT;
  ctx.beginPath();
  for (let f = 1; f < FLOORS; f++) {
    const y = bottom - f * floorH;
    for (let i = 0; i < CAR_COUNT; i++) {
      ctx.moveTo(left + i * shaftW + 4, y);
      ctx.lineTo(left + (i + 1) * shaftW - 4, y);
    }
  }
  ctx.stroke();

  // Ground line and hatching
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.moveTo(left - 46, bottom + 6);
  ctx.lineTo(right + 24, bottom + 6);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.strokeStyle = FAINT;
  ctx.beginPath();
  for (let x = left - 40; x < right + 24; x += 14) {
    ctx.moveTo(x, bottom + 6);
    ctx.lineTo(x - 8, bottom + 15);
  }
  ctx.stroke();

  // Floor numbers and call lamps
  ctx.font = '500 14px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let f = 1; f <= FLOORS; f++) {
    const y = bottom - (f - 0.5) * floorH;
    ctx.fillStyle = '#54503f';
    ctx.fillText(String(f), left - 74, y);
    ctx.beginPath();
    ctx.arc(left - 40, y, 5.5, 0, Math.PI * 2);
    if (isLit(f)) {
      ctx.fillStyle = RED;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(left - 40, y, 9 + Math.sin((t * Math.PI * 2) / 1.8) * 1.5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(184, 67, 46, 0.5)';
      ctx.stroke();
    } else {
      ctx.strokeStyle = FAINT;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // Per-car status line above the bank
  ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < CAR_COUNT; i++) {
    const car = cars[i];
    let st = 'READY';
    let col = '#8a8570';
    if (car.state === 'move') {
      st = `TO ${car.target} ${car.target > car.y ? '▲' : '▼'}`;
      col = INK;
    } else if (car.state === 'doors') {
      st = 'DOORS';
      col = RED;
    }
    ctx.fillStyle = col;
    ctx.fillText(st, left + (i + 0.5) * shaftW, top - 44);
  }

  // Cars with sliding doors
  for (let i = 0; i < CAR_COUNT; i++) {
    const car = cars[i];
    const sx = left + i * shaftW;
    const cx0 = sx + (shaftW - carWid) / 2;
    const cy = bottom - (car.y - 0.5) * floorH;
    const oy = cy - carHgt / 2;
    ctx.beginPath();
    ctx.roundRect(cx0, oy, carWid, carHgt, 4);
    ctx.fillStyle = '#fbf7ee';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const o = doorOpen(car);
    if (o > 0.02) {
      // The cab interior glimpsed through the opening, with its ceiling light.
      ctx.fillStyle = '#efe6d0';
      ctx.fillRect(cx0 + carWid / 2 - (carWid / 2 - 2) * o, oy + 2, (carWid - 4) * o, carHgt - 4);
      ctx.fillStyle = '#e8b54a';
      ctx.fillRect(cx0 + carWid / 2 - 6, oy + 5, 12, 3);
    }
    const p = carWid / 2;
    const off = o * (p - 3);
    ctx.fillStyle = '#e7dec9';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(cx0, oy, p - off, carHgt, 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(cx0 + p + off, oy, p - off, carHgt, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#8a8570';
    ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`CAR ${i + 1}`, sx + shaftW / 2, oy - 10);
  }

  // Title block, like a drawing sheet
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.strokeRect(right - 258, bottom + 26, 258, 58);
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('ASHFORD TOWER · VERTICAL TRANSPORT', right - 246, bottom + 44);
  ctx.fillStyle = '#54503f';
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('FOUR CARS · EIGHT LANDINGS · NEAREST-FIRST', right - 246, bottom + 58);
  ctx.fillStyle = '#8a8570';
  ctx.fillText('SCALE 1:200 · SHEET A-304 · REV C', right - 246, bottom + 72);
  ctx.textBaseline = 'alphabetic';
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
