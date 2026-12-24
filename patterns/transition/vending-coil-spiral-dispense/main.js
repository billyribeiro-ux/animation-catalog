/**
 * Vending coil dispense. A click starts the vend: the chrome coil behind packet B2 turns a
 * full spiral, the packet tips over the shelf edge, drops down the chute, bounces on the
 * delivery flap (which springs open) and settles in the tray while the credit counts down.
 * Every frame is a pure function of the time since the click, so the pass can be replayed
 * with the restock button.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CREDIT_START = 1.5; // credit shown before the vend
const COUNTDOWN_S = 0.7; // credit reaches 0.00 this long after the click
const COIL_TURN_S = 1.9; // seconds for the coil's one full spiral
const TIP_A = 0.8; // packet starts tipping over the shelf edge
const TIP_B = 1.45; // packet leaves the coil and starts to fall
const FALL_END = 1.66; // packet reaches the tray, flap starts opening
const FLAP_END = 1.9; // flap fully open
const SETTLE_S = 1.9; // everything at rest
// -----------------------------------------------------------------------------------------------

const W = 1280,
  H = 720;
const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const btn = document.querySelector('[data-vend]');

const RED = '#b3271c',
  RED_DK = '#8f1e14',
  RED_MD = '#a8241a',
  RED_UND = '#6d130c';
const CHROME = '#d8dde2',
  CHROME_DK = '#9aa3ac';
const AMBER = '#ffb020',
  AMBER_DIM = '#c98f3a';
const YELLOW = '#ffce38',
  YELLOW_DK = '#dda410';
const INTERIOR = '#2b1512',
  HOLE = '#1a0e0a';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const outCubic = (u) => 1 - (1 - u) ** 3;

function fit() {
  const s = Math.min(window.innerWidth / W, window.innerHeight / H);
  stage.style.setProperty('--s', String(s));
}
window.addEventListener('resize', fit);
fit();

document.fonts.load('700 34px "Inter Var"');
document.fonts.load('800 14px "Inter Var"');
document.fonts.load('600 13px "Inter Var"');

let phase = 'idle'; // idle | vend | done
let clickAt = 0;

btn.addEventListener('click', () => {
  if (phase === 'idle') {
    phase = 'vend';
    clickAt = performance.now();
    btn.disabled = true;
    btn.textContent = 'VENDING…';
  } else if (phase === 'done') {
    phase = 'idle';
    btn.textContent = 'VEND B2 · 1.50';
    btn.classList.remove('is-done');
  }
});

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(1, w), Math.max(1, h), r);
}

// The chosen packet: a yellow bag with a B2 label, drawn about its centre.
function drawPacket(x, y, w, h, rot, sc) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(sc, sc);
  ctx.translate(-w / 2, -h / 2);
  roundRect(0, 0, w, h, 7);
  ctx.fillStyle = YELLOW;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = YELLOW_DK;
  ctx.stroke();
  ctx.fillStyle = YELLOW_DK;
  ctx.fillRect(3, 3, w - 6, 9);
  ctx.fillStyle = 'rgba(120, 74, 8, 0.35)';
  for (let i = 1; i < 4; i++) ctx.fillRect((w / 4) * i, 4, 1.5, 7);
  roundRect(w / 2 - 23, h / 2 - 14, 46, 28, 5);
  ctx.fillStyle = '#f7f1e2';
  ctx.fill();
  ctx.fillStyle = '#b3271c';
  ctx.font = '800 14px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('B2', w / 2, h / 2 + 1);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  roundRect(7, 16, 8, h - 30, 4);
  ctx.fill();
  ctx.restore();
}

// The other packets on the shelves.
function drawSimplePacket(cx, cy, w, h, color) {
  ctx.save();
  ctx.translate(cx, cy);
  roundRect(-w / 2, -h / 2, w, h, 7);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(60, 30, 8, 0.35)';
  ctx.stroke();
  ctx.fillStyle = 'rgba(60, 30, 8, 0.22)';
  ctx.fillRect(-w / 2 + 3, -h / 2 + 3, w - 6, 9);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
  roundRect(-w / 2 + 7, -h / 2 + 17, 7, h - 32, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.beginPath();
  ctx.arc(0, 4, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// One coil: a sine spring seen from the side. The wire passes behind the packet on half of
// each wave and in front of it on the other half, so the turn reads on the packet itself.
function coilPath(cx, cy, w, loops, ph, amp) {
  const lam = w / loops;
  const x0 = cx - w / 2;
  const pts = [];
  for (let i = 0; i <= 48; i++) {
    const x = x0 + (w * i) / 48;
    const th = (2 * Math.PI * (x - x0)) / lam + ph;
    pts.push([x, cy + amp * Math.sin(th), Math.cos(th)]);
  }
  return pts;
}
function strokePts(pts, color, lw) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.stroke();
}
function drawCoilBack(cx, cy, w, loops, ph, amp) {
  const pts = coilPath(cx, cy, w, loops, ph, amp);
  strokePts(pts, CHROME_DK, 8);
  strokePts(pts, CHROME, 5.5);
}
function drawCoilFront(cx, cy, w, loops, ph, amp) {
  const pts = coilPath(cx, cy, w, loops, ph, amp);
  let run = null;
  const flush = () => {
    strokePts(run, '#b9c1c9', 8);
    strokePts(run, '#e2e7ec', 5.5);
    run = null;
  };
  for (let i = 0; i <= 48; i++) {
    const front = i < 48 && pts[i][2] > 0;
    if (front) (run || (run = [])).push(pts[i]);
    else if (run) flush();
  }
  if (run) flush();
}

const SLOTS_X = [606, 687, 768, 849, 930]; // packet left x per slot (w 72)
const CHOSEN = 3; // slot index of B2
const SHELF_TOP = 356,
  SHELF_BOT = 496;
const COIL_CY = 310;
const TOP_COLS = ['#e2762c', '#efe3c8', '#c05a2a', null, '#e8b23a'];

function render(now) {
  let t = 0;
  if (phase === 'vend') t = (now - clickAt) / 1000;
  else if (phase === 'done') t = SETTLE_S;
  const vend = phase !== 'idle';

  const credit = vend ? Math.max(0, CREDIT_START * (1 - clamp01(t / COUNTDOWN_S))) : CREDIT_START;
  const coilPh = vend ? 2 * Math.PI * clamp01(t / COIL_TURN_S) : 0;

  // Packet state: seated, tipping over the shelf edge, falling, bouncing in the tray.
  let px = 885,
    py = 310,
    prot = 0,
    psc = 1;
  if (vend) {
    if (t < TIP_A) {
      py = 310;
    } else if (t < TIP_B) {
      const p = outCubic(clamp01((t - TIP_A) / (TIP_B - TIP_A)));
      px = 885 - 2 * p;
      py = 310 + 44 * p;
      prot = -0.44 * p;
      psc = 1 + 0.1 * p;
    } else if (t < FALL_END) {
      const q = clamp01((t - TIP_B) / (FALL_END - TIP_B));
      px = 885 + (860 - 885) * q;
      py = 354 + (646 - 354) * q * q;
      prot = -0.42 + 0.28 * q;
      psc = 1.1 - 0.1 * q;
    } else {
      const u = clamp01((t - FALL_END) / 0.2);
      px = 860;
      py = 646 - 14 * Math.sin(Math.PI * u);
      prot = -0.14 + 0.06 * u;
    }
  }
  const flap = vend ? outCubic(clamp01((t - FALL_END) / (FLAP_END - FALL_END))) : 0;
  const status = !vend ? 'SELECT ITEM' : t >= COIL_TURN_S ? 'READY · B2' : 'VENDING';

  ctx.clearRect(0, 0, W, H);

  // Floor shadow and feet.
  ctx.fillStyle = 'rgba(60, 40, 16, 0.16)';
  ctx.beginPath();
  ctx.ellipse(876, 712, 330, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2a1e';
  ctx.fillRect(592, 700, 62, 14);
  ctx.fillRect(1092, 700, 62, 14);

  // Body.
  roundRect(560, 26, 624, 674, 18);
  ctx.fillStyle = RED;
  ctx.fill();
  const shade = ctx.createLinearGradient(560, 0, 660, 0);
  shade.addColorStop(0, 'rgba(0, 0, 0, 0.28)');
  shade.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shade;
  roundRect(560, 26, 624, 674, 18);
  ctx.fill();
  roundRect(560, 26, 624, 674, 18);
  ctx.strokeStyle = 'rgba(40, 8, 4, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = CHROME;
  roundRect(584, 40, 576, 8, 4);
  ctx.fill();

  // Tray opening (a hole in the front) and the chute mouth above it.
  roundRect(700, 578, 250, 112, 8);
  ctx.fillStyle = HOLE;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  roundRect(810, 562, 100, 18, 4);
  ctx.fillStyle = HOLE;
  ctx.fill();

  // Display panel.
  roundRect(596, 54, 300, 64, 8);
  ctx.fillStyle = '#17100c';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 176, 32, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = AMBER_DIM;
  ctx.font = '600 11px "Inter Var", sans-serif';
  ctx.letterSpacing = '3px';
  ctx.fillText('CREDIT', 610, 74);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = AMBER;
  ctx.font = '700 34px "Inter Var", sans-serif';
  ctx.fillText(credit.toFixed(2), 610, 106);

  // Brand plate.
  roundRect(906, 54, 240, 64, 8);
  ctx.fillStyle = RED_DK;
  ctx.fill();
  ctx.fillStyle = 'rgba(248, 238, 218, 0.92)';
  ctx.font = '700 17px "Inter Var", sans-serif';
  ctx.fillText('SNACK·O·MATIC', 922, 84);
  ctx.fillStyle = 'rgba(248, 238, 218, 0.6)';
  ctx.font = '600 10px "Inter Var", sans-serif';
  ctx.letterSpacing = '2px';
  ctx.fillText('VEND POINT 04', 922, 104);
  ctx.letterSpacing = '0px';

  // Status line.
  ctx.fillStyle = vend ? AMBER : AMBER_DIM;
  ctx.font = '600 13px "Inter Var", sans-serif';
  ctx.letterSpacing = '3px';
  ctx.fillText(status, 598, 142);
  ctx.letterSpacing = '0px';

  // Keypad: B2 is the lit selection.
  ctx.fillStyle = 'rgba(248, 238, 218, 0.75)';
  ctx.font = '600 10px "Inter Var", sans-serif';
  ctx.letterSpacing = '3px';
  ctx.fillText('SELECT', 1036, 190);
  ctx.letterSpacing = '0px';
  ['A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3'].forEach((k, i) => {
    const kx = 1036 + (i % 3) * 40;
    const ky = 200 + Math.floor(i / 3) * 32;
    const on = k === 'B2';
    roundRect(kx, ky, 34, 25, 5);
    ctx.fillStyle = on ? YELLOW : 'rgba(248, 238, 218, 0.14)';
    ctx.fill();
    ctx.fillStyle = on ? '#5c3c06' : 'rgba(248, 238, 218, 0.8)';
    ctx.font = '700 11px "Inter Var", sans-serif';
    ctx.fillText(k, kx + 9, ky + 17);
  });

  // Window interior.
  ctx.save();
  roundRect(596, 168, 420, 396, 10);
  ctx.clip();
  const ig = ctx.createLinearGradient(0, 168, 0, 564);
  ig.addColorStop(0, '#331a14');
  ig.addColorStop(1, '#1d0d09');
  ctx.fillStyle = ig;
  ctx.fillRect(596, 168, 420, 396);

  // Vend light: the machine lights the chosen bay and the chute while it turns the coil.
  const glowA = vend ? 0.2 * (t < TIP_B ? 1 : Math.max(0, 1 - (t - TIP_B) / 0.15)) : 0;
  if (glowA > 0) {
    ctx.fillStyle = `rgba(255, 206, 56, ${glowA})`;
    roundRect(815, 235, 140, 142, 10);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 206, 56, ${glowA * 0.55})`;
    ctx.fillRect(816, 372, 88, 190);
  }

  // Chute rails.
  ctx.strokeStyle = 'rgba(216, 221, 226, 0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(818, 372);
  ctx.lineTo(818, 562);
  ctx.moveTo(902, 372);
  ctx.lineTo(902, 562);
  ctx.stroke();

  // Shelves (bottom shelf is broken where the chute passes).
  const board = (x, w, y) => {
    ctx.fillStyle = CHROME;
    ctx.fillRect(x, y, w, 11);
    ctx.fillStyle = '#6f7880';
    ctx.fillRect(x, y + 11, w, 3);
  };
  board(600, 412, SHELF_TOP);
  board(600, 168, SHELF_BOT);
  board(922, 90, SHELF_BOT);

  // Empty slot marks in the bottom-shelf gap.
  ctx.strokeStyle = 'rgba(255, 220, 180, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(768.5, 408.5, 71, 87);
  ctx.strokeRect(849.5, 408.5, 71, 87);

  // Static coils behind the other top-shelf packets.
  SLOTS_X.forEach((sx, i) => {
    if (i !== CHOSEN) drawCoilBack(sx + 36, COIL_CY, 80, 3.5, 0, 14);
  });
  // Static packets, top and bottom shelves.
  SLOTS_X.forEach((sx, i) => {
    if (i !== CHOSEN) drawSimplePacket(sx + 36, 310, 76, 92, TOP_COLS[i]);
  });
  [[606, '#efe3c8'], [687, '#e2762c'], [930, '#c05a2a']].forEach(([sx, c]) =>
    drawSimplePacket(sx + 36, 450, 76, 92, c)
  );
  // Front passes of the static coils.
  SLOTS_X.forEach((sx, i) => {
    if (i !== CHOSEN) drawCoilFront(sx + 36, COIL_CY, 80, 3.5, 0, 14);
  });

  // Slot tag under the chosen packet.
  roundRect(849, 372, 40, 20, 4);
  ctx.fillStyle = '#f2e9d6';
  ctx.fill();
  ctx.fillStyle = '#b3271c';
  ctx.font = '800 11px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('B2', 869, 387);
  ctx.textAlign = 'left';
  ctx.restore();

  // Chosen coil back, then the packet, then the coil's front pass.
  drawCoilBack(885, COIL_CY, 84, 3.5, coilPh, 16);
  drawPacket(px, py, 76, 92, prot, psc);
  drawCoilFront(885, COIL_CY, 84, 3.5, coilPh, 16);

  // Glass sheen (inside the window bounds).
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.beginPath();
  ctx.moveTo(660, 168);
  ctx.lineTo(740, 168);
  ctx.lineTo(640, 564);
  ctx.lineTo(580, 564);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(900, 168);
  ctx.lineTo(930, 168);
  ctx.lineTo(830, 564);
  ctx.lineTo(800, 564);
  ctx.closePath();
  ctx.fill();

  // Delivery flap, hinged at its top edge, opening outward on impact.
  const fh = 112 - 78 * flap;
  if (flap > 0.02) {
    ctx.fillStyle = RED_UND;
    ctx.fillRect(700, 578 + fh, 250, 12);
  }
  roundRect(700, 578, 250, fh, 6);
  ctx.fillStyle = RED_MD;
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 8, 4, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = CHROME;
  roundRect(788, 578 + fh - 12, 74, 6, 3);
  ctx.fill();
  if (fh > 90) {
    ctx.fillStyle = 'rgba(248, 238, 218, 0.85)';
    ctx.font = '700 11px "Inter Var", sans-serif';
    ctx.letterSpacing = '3px';
    ctx.fillText('PUSH', 800, 578 + fh / 2 + 4);
    ctx.letterSpacing = '0px';
  }
}

function frame(now) {
  if (phase === 'vend' && (now - clickAt) / 1000 >= SETTLE_S) {
    phase = 'done';
    btn.disabled = false;
    btn.classList.add('is-done');
    btn.textContent = 'RESTOCK · REFUND';
  }
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
