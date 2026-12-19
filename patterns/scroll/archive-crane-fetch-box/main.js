/**
 * Archive crane. Scroll progress drives one canvas draw call: the stack crane waits at
 * its dock, climbs to row three, slides its fork under crate 12-B, lifts it off the
 * shelf, carries it down and across the hall, sets it on the reading desk and lets the
 * catalogue card print while the lid comes off. Every mark is a pure function of scroll
 * progress, so the captured stops are stable, composed pictures.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6;            // seconds the scene lags behind the scroll
const CLIMB = [0.15, 0.4];    // dock → row three
const FORK = [0.4, 0.45];     // fork plate slides under the crate
const LIFT = [0.45, 0.55];    // crate lifts off its shelf
const LIFT_PX = 40;           // how far the crate floats above the board
const DESCEND = [0.58, 0.86]; // platform carries the crate down to desk height
const TRAVEL = [0.72, 0.88];  // carriage slides right to the desk
const RELEASE = [0.88, 0.94]; // fork back, carriage retreats to rest
const CARD = [0.88, 0.975];   // catalogue card prints
const LID = [0.9, 0.95];      // lid off, crate open
const LIT = [0.88, 1];        // shelf lights warm to full
// ---------------------------------------------------------------------------------------------

const seg = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const statusEl = document.querySelector('[data-status]');
const rowEl = document.querySelector('[data-row]');
const fillEl = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1280;
let H = 720;
let U = 1;

function layout() {
  W = Math.max(320, stage.clientWidth);
  H = Math.max(240, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.min(W / 1280, H / 720);
}

// Scene geometry, in a 1280 × 720 design space.
const RACK = { x: 478, y: 46, w: 500, h: 564 };
const BAY_W = (RACK.w - 70) / 4;
const ROW_H = 80;
const ROW_PITCH = 92;
const rowFloor = (row) => RACK.y + 12 + row * ROW_PITCH + ROW_H;
const bayLeft = (col) => RACK.x + 14 + col * (BAY_W + 14);
const TARGET_ROW = 2;
const FLOOR_Y = rowFloor(TARGET_ROW);
const CRATE_W = 84;
const CRATE_H = 58;
const FOOT = 6;
const CRATE_X0 = bayLeft(2) + (BAY_W - CRATE_W) / 2;
const MAST_X = bayLeft(2) - 17;
const DOCK_X = 548;
const DESK_X = 1004;
const REST_X = 972;
const CARRY_DX = CRATE_X0 - MAST_X;
const PLATE_REST = 620;
const PLATE_MAX = 100;
const DESK = { x: 1008, y: 556, w: 220 };
const RAIL_Y = 662;
const RULER_X = 466;

// Bay contents, decided once so every frame agrees.
let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const BAY_COLORS = ['#46565a', '#5a5246', '#4e4a5c', '#53493d'];
const bays = [];
for (let row = 0; row < 6; row++) {
  for (let col = 0; col < 4; col++) {
    bays.push(row === TARGET_ROW && col === 2 ? 'target' : rnd() < 0.8 ? BAY_COLORS[Math.floor(rnd() * 4)] : null);
  }
}

function drawStaticCrate(x, floor, color) {
  ctx.fillStyle = '#2c2620';
  ctx.fillRect(x + 4, floor - FOOT, 10, FOOT);
  ctx.fillRect(x + CRATE_W - 14, floor - FOOT, 10, FOOT);
  ctx.fillStyle = color;
  ctx.fillRect(x, floor - FOOT - CRATE_H, CRATE_W, CRATE_H);
  ctx.fillStyle = 'rgba(255, 220, 170, 0.08)';
  ctx.fillRect(x, floor - FOOT - CRATE_H, CRATE_W, 4);
  ctx.fillStyle = 'rgba(14, 20, 22, 0.45)';
  ctx.fillRect(x, floor - FOOT - CRATE_H + 18, CRATE_W, 3);
  ctx.fillRect(x, floor - FOOT - CRATE_H + CRATE_H - 12, CRATE_W, 3);
}

function drawRack(lit, p) {
  ctx.fillStyle = '#1e1812';
  ctx.fillRect(RACK.x - 10, RACK.y - 10, RACK.w + 20, RACK.h + 20);
  const openA = seg(p, 0.44, 0.52) * 0.6;
  for (let row = 0; row < 6; row++) {
    const top = RACK.y + 12 + row * ROW_PITCH;
    const floor = rowFloor(row);
    for (let col = 0; col < 4; col++) {
      const left = bayLeft(col);
      ctx.fillStyle = '#120d09';
      ctx.fillRect(left, top, BAY_W, ROW_H);
      const kind = bays[row * 4 + col];
      if (kind && kind !== 'target') drawStaticCrate(left + (BAY_W - CRATE_W) / 2, floor, kind);
      if (kind === 'target' && openA > 0.01) {
        ctx.save();
        ctx.globalAlpha = openA;
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = '#8a6a3a';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(CRATE_X0 + 1, floor - FOOT - CRATE_H + 1, CRATE_W - 2, CRATE_H + FOOT - 2);
        ctx.restore();
      }
    }
    ctx.fillStyle = '#382c20';
    ctx.fillRect(RACK.x + 14, floor, RACK.w - 28, 8);
    ctx.fillStyle = '#8a6a3a';
    ctx.fillRect(RACK.x + 14, floor + 6, RACK.w - 28, 2);
  }
  ctx.fillStyle = '#2b2318';
  for (let i = 0; i <= 4; i++) ctx.fillRect(RACK.x + i * (BAY_W + 14), RACK.y, 14, RACK.h - 4);
  ctx.fillRect(RACK.x, RACK.y, RACK.w, 12);
  for (let row = 0; row < 6; row++) {
    const y = rowFloor(row) + 10;
    ctx.fillStyle = `rgba(255, 157, 74, ${0.05 + 0.07 * lit})`;
    ctx.fillRect(bayLeft(0), y, BAY_W * 4 + 42, 13);
    ctx.fillStyle = `rgba(255, 157, 74, ${0.28 + 0.4 * lit})`;
    ctx.fillRect(bayLeft(0), y, BAY_W * 4 + 42, 2.5);
  }
}

function drawRuler(pointerY, p) {
  ctx.strokeStyle = '#6b5c44';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(RULER_X, RACK.y);
  ctx.lineTo(RULER_X, 600);
  ctx.stroke();
  ctx.font = '500 11px "Inter", sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let row = 0; row < 6; row++) {
    const y = rowFloor(row) + 4;
    ctx.strokeStyle = '#8d7c62';
    ctx.beginPath();
    ctx.moveTo(RULER_X - 6, y);
    ctx.lineTo(RULER_X, y);
    ctx.stroke();
    ctx.fillStyle = row === TARGET_ROW && p >= 0.15 ? '#d9a55e' : '#8d7c62';
    ctx.fillText(`0${row + 1}`, RULER_X - 10, y);
  }
  const py = Math.min(600, Math.max(RACK.y, pointerY));
  ctx.fillStyle = '#d9a55e';
  ctx.beginPath();
  ctx.moveTo(RULER_X + 1, py);
  ctx.lineTo(RULER_X + 11, py - 5);
  ctx.lineTo(RULER_X + 11, py + 5);
  ctx.closePath();
  ctx.fill();
}

function drawCrane(cx, plateTop, plateLen) {
  ctx.fillStyle = '#241d15';
  ctx.fillRect(452, RAIL_Y, 800, 7);
  ctx.fillStyle = '#3a2f22';
  ctx.fillRect(452, RAIL_Y, 800, 2);
  ctx.fillStyle = '#241d15';
  ctx.fillRect(452, RAIL_Y - 12, 6, 14);
  ctx.fillRect(1246, RAIL_Y - 12, 6, 14);
  ctx.fillStyle = '#2e2820';
  ctx.fillRect(cx - 13, 128, 26, RAIL_Y - 128);
  ctx.fillStyle = '#4a3d2c';
  ctx.fillRect(cx - 13, 128, 3, RAIL_Y - 128);
  ctx.strokeStyle = 'rgba(120, 100, 70, 0.35)';
  ctx.lineWidth = 2;
  for (let y = 180; y < 620; y += 88) {
    ctx.beginPath();
    ctx.moveTo(cx - 12, y);
    ctx.lineTo(cx + 12, y + 34);
    ctx.stroke();
  }
  ctx.fillStyle = '#171208';
  ctx.beginPath();
  ctx.arc(cx - 14, RAIL_Y + 3, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + 14, RAIL_Y + 3, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a6a3a';
  ctx.fillRect(cx - 22, 634, 44, 28);
  ctx.fillStyle = '#5c4426';
  ctx.fillRect(cx - 22, 634, 44, 6);
  ctx.fillStyle = '#241a10';
  ctx.font = '700 9px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('07', cx, 650);
  if (plateLen > 0.5) {
    ctx.fillStyle = '#5c4a30';
    ctx.fillRect(cx + 13, plateTop - 10, 10, 14);
    ctx.fillStyle = '#9aa0a8';
    ctx.fillRect(cx + 13, plateTop, plateLen, 5);
    ctx.fillStyle = '#6d7278';
    ctx.fillRect(cx + 13, plateTop + 3, plateLen, 2);
  }
}

function drawCard(x, baseY, rise) {
  if (rise <= 0.02) return;
  const w = 84;
  const h = 92;
  const cardTop = baseY - h;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 4, cardTop + h * (1 - rise) - 2, w + 8, h * rise + 4);
  ctx.clip();
  ctx.fillStyle = '#f3ecd9';
  ctx.fillRect(x, cardTop, w, h);
  ctx.strokeStyle = 'rgba(60, 44, 24, 0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, cardTop + 0.5, w - 1, h - 1);
  const headT = seg(rise, 0.35, 0.92);
  const headY = cardTop + 14 + (h - 26) * headT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  [
    ['ACC 12-B', '700 12px "Inter", sans-serif', 20],
    ['ROW 03 · BAY 2', '500 9px "Inter", sans-serif', 36],
    ['RET. 18 DEC 26', '500 9px "Inter", sans-serif', 49],
  ].forEach(([text, font, dy]) => {
    if (headY > cardTop + dy + 3) {
      ctx.fillStyle = '#241a10';
      ctx.font = font;
      ctx.fillText(text, x + 8, cardTop + dy);
    }
  });
  if (headT > 0.02 && headT < 1) {
    ctx.fillStyle = '#241a10';
    ctx.fillRect(x + 2, headY, w - 4, 3);
  }
  ctx.fillStyle = 'rgba(60, 44, 24, 0.35)';
  ctx.fillRect(x + 8, cardTop + 58, w - 16, 1);
  if (rise > 0.93) {
    ctx.save();
    ctx.translate(x + w - 27, cardTop + h - 16);
    ctx.rotate(-0.12);
    ctx.strokeStyle = '#a33d2a';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-26, -9, 52, 18);
    ctx.fillStyle = '#a33d2a';
    ctx.font = '700 11px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ISSUED', 0, 0.5);
    ctx.restore();
  }
  ctx.restore();
}

function drawLamp(x, baseY, lit) {
  ctx.fillStyle = '#7a5a2e';
  ctx.beginPath();
  ctx.ellipse(x, baseY - 3, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const sx = x - 42;
  const sy = baseY - 108;
  const cone = ctx.createLinearGradient(sx, sy, sx - 80, sy + 150);
  cone.addColorStop(0, `rgba(255, 186, 100, ${0.32 * lit})`);
  cone.addColorStop(1, 'rgba(255, 186, 100, 0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(sx - 13, sy + 10);
  ctx.lineTo(sx + 13, sy + 10);
  ctx.lineTo(sx - 52, sy + 148);
  ctx.lineTo(sx - 118, sy + 148);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8a6a3a';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, baseY - 5);
  ctx.lineTo(x - 16, baseY - 58);
  ctx.lineTo(sx, sy);
  ctx.stroke();
  ctx.fillStyle = '#3f2f18';
  ctx.beginPath();
  ctx.moveTo(sx - 16, sy + 10);
  ctx.lineTo(sx + 16, sy + 10);
  ctx.lineTo(sx + 9, sy - 11);
  ctx.lineTo(sx - 9, sy - 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = `rgba(255, 190, 110, ${0.8 * lit})`;
  ctx.beginPath();
  ctx.ellipse(sx, sy + 10, 13, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawDeskGroup(cardRise, lit) {
  const { x, y, w } = DESK;
  ctx.fillStyle = '#4a3423';
  ctx.fillRect(x + 10, y + 28, 14, 106);
  ctx.fillRect(x + w - 24, y + 28, 14, 106);
  ctx.fillStyle = '#5d4128';
  ctx.fillRect(x, y + 12, w, 18);
  ctx.fillStyle = '#6b4a33';
  ctx.fillRect(x, y, w, 12);
  ctx.fillStyle = 'rgba(255, 224, 178, 0.14)';
  ctx.fillRect(x, y, w, 3);
  ctx.fillStyle = '#241a10';
  ctx.fillRect(x + 114, y - 5, 92, 5);
  drawCard(x + 118, y, cardRise);
  drawLamp(x + w - 10, y, lit);
}

function drawCrate(x, bottom, lidT) {
  const top = bottom - FOOT - CRATE_H;
  ctx.fillStyle = '#2c2620';
  ctx.fillRect(x + 4, bottom - FOOT, 10, FOOT);
  ctx.fillRect(x + CRATE_W - 14, bottom - FOOT, 10, FOOT);
  ctx.fillStyle = '#3f5a63';
  ctx.fillRect(x, top, CRATE_W, CRATE_H);
  ctx.fillStyle = 'rgba(255, 220, 170, 0.12)';
  ctx.fillRect(x, top, CRATE_W, 5);
  ctx.fillStyle = 'rgba(14, 20, 22, 0.5)';
  ctx.fillRect(x, top + 16, CRATE_W, 3);
  ctx.fillRect(x, top + CRATE_H - 12, CRATE_W, 3);
  ctx.fillStyle = '#c9973f';
  ctx.fillRect(x + CRATE_W / 2 - 21, top + 22, 42, 14);
  ctx.fillStyle = '#241a10';
  ctx.font = '700 9px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('12-B', x + CRATE_W / 2, top + 29.5);
  if (lidT > 0.35) {
    ctx.fillStyle = '#141317';
    ctx.fillRect(x + 4, top + 4, CRATE_W - 8, 15);
    ['#c9a86b', '#3f5e7d', '#b9802e'].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(x + 10 + i * 23, top + 6, 13, 11);
    });
  }
  if (lidT > 0.01) {
    ctx.save();
    ctx.translate(x + CRATE_W / 2 + lidT * 10, top - 4 - lidT * 6);
    ctx.rotate(lidT * 0.75);
    ctx.fillStyle = '#35505a';
    ctx.fillRect(-CRATE_W / 2, -7, CRATE_W, 7);
    ctx.restore();
  } else {
    ctx.fillStyle = '#35505a';
    ctx.fillRect(x - 2, top - 7, CRATE_W + 4, 7);
  }
}

function render(p) {
  const status =
    p < 0.15 ? 'DOCKED · AWAITING PICK' :
    p < 0.4 ? 'CLIMBING TO ROW 03' :
    p < 0.55 ? 'ROW 03 · DRAWING CRATE' :
    p < 0.72 ? 'CRATE ON FORK · DESCENDING' :
    p < 0.88 ? 'TRANSFER TO READING DESK' :
    p < 0.96 ? 'AT DESK · CARD PRINTING' :
    'DELIVERED · CARD ISSUED';
  statusEl.textContent = status;
  rowEl.textContent = p < 0.15 ? '— / 06' : p < 0.45 ? '↑ 03' : '03 / 06';
  fillEl.style.transform = `scaleX(${p})`;

  const climb = smooth(seg(p, CLIMB[0], CLIMB[1]));
  const carriageX =
    p < 0.15 ? DOCK_X :
    p < 0.72 ? lerp(DOCK_X, MAST_X, climb) :
    p < 0.88 ? lerp(MAST_X, DESK_X, smooth(seg(p, TRAVEL[0], TRAVEL[1]))) :
    p < 0.94 ? lerp(DESK_X, REST_X, smooth(seg(p, RELEASE[0], RELEASE[1]))) :
    REST_X;
  const plateTop =
    p < 0.15 ? PLATE_REST :
    p < 0.4 ? lerp(PLATE_REST, FLOOR_Y, climb) :
    p < 0.45 ? FLOOR_Y :
    p < 0.55 ? FLOOR_Y - smooth(seg(p, LIFT[0], LIFT[1])) * LIFT_PX :
    p < 0.58 ? FLOOR_Y - LIFT_PX :
    p < 0.86 ? lerp(FLOOR_Y - LIFT_PX, DESK.y, smooth(seg(p, DESCEND[0], DESCEND[1]))) :
    DESK.y;
  const plateLen =
    p < 0.4 ? 0 :
    p < 0.45 ? lerp(0, PLATE_MAX, smooth(seg(p, FORK[0], FORK[1]))) :
    p < 0.88 ? PLATE_MAX :
    p < 0.94 ? lerp(PLATE_MAX, 0, smooth(seg(p, RELEASE[0], RELEASE[1]))) :
    0;
  const crateLeft = p < 0.45 ? CRATE_X0 : p < 0.88 ? carriageX + CARRY_DX : DESK_X + CARRY_DX;
  const crateBottom = p < 0.45 ? FLOOR_Y : plateTop;
  const lidT = smooth(seg(p, LID[0], LID[1]));
  const cardRise = smooth(seg(p, CARD[0], CARD[1]));
  const lit = 0.55 + 0.45 * seg(p, LIT[0], LIT[1]);

  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.scale(U, U);
  ctx.fillStyle = '#17120d';
  ctx.fillRect(0, 0, 1280, 720);
  const vg = ctx.createRadialGradient(780, 320, 140, 780, 380, 920);
  vg.addColorStop(0, 'rgba(255, 214, 160, 0.08)');
  vg.addColorStop(1, 'rgba(0, 0, 0, 0.55)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#0e0a07';
  ctx.fillRect(0, 690, 1280, 30);
  drawRack(lit, p);
  drawRuler(plateTop - 26, p);
  drawCrane(carriageX, plateTop, plateLen);
  drawDeskGroup(cardRise, lit);
  drawCrate(crateLeft, crateBottom, lidT);
  ctx.restore();
}

const state = { p: 0 };
const timeline = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);
timeline.eventCallback('onUpdate', () => render(state.p));

layout();
render(0);
window.addEventListener('resize', () => {
  layout();
  render(state.p);
});
document.fonts.ready.then(() => render(state.p));
